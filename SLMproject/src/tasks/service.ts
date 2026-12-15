import { suppliers } from '../data/suppliers.ts';
import { sampleRequests, type SampleRequest } from '../data/samples.ts';
import { onboardingCompanies } from '../data/onboarding.ts';
import { getConfig } from '../config/store.ts';
import type { TaskDestination } from '../config/types.ts';
import { dispatch, getExternalSupplierId, receive, registerInboundHandler, retryTransaction, updateSystem } from '../integration/index.ts';
import type { ReviewDecision, Task, TaskActor, TaskFilter, TaskStatus } from './types.ts';

export type TaskErrorCode = 'VALIDATION' | 'FORBIDDEN' | 'INVALID_TRANSITION' | 'NOT_FOUND';

export class TaskError extends Error {
  code: TaskErrorCode;
  constructor(code: TaskErrorCode, message: string) {
    super(message);
    this.name = 'TaskError';
    this.code = code;
  }
}

function fail(code: TaskErrorCode, message: string): never {
  throw new TaskError(code, message);
}

let tasks: Task[] = [];
let counter = 0;
let revision = 0;
const sampleVersions = new Map<string, string>();
const listeners = new Set<() => void>();

export const getRevision = () => revision;
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const notify = () => { revision += 1; listeners.forEach(listener => listener()); };

export function resetTasks(): void {
  tasks = [];
  counter = 0;
  sampleVersions.clear();
  notify();
}

const nowIso = () => new Date().toISOString();
const todayIso = () => nowIso().slice(0, 10);
const addDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const findTask = (id: string): Task => tasks.find(item => item.id === id) ?? fail('NOT_FOUND', `Task ${id} not found`);
const log = (task: Task, by: string, action: string, note?: string) => { task.updatedAt = nowIso(); task.history.push({ at: task.updatedAt, by, action, note: note || undefined }); };

// Overdue is derived from the due date while the supplier still owes a response.
export function statusOf(task: Task): TaskStatus {
  if ((task.status === 'Assigned' || task.status === 'In Progress' || task.status === 'Returned') && task.dueDate < todayIso()) return 'Overdue';
  return task.status;
}

const currentReviewerRole = (task: Task): string | undefined => {
  if (task.workflow.type === 'Auto-accept') return undefined;
  return task.reviewStep === 2 ? task.workflow.secondReviewerRole : task.workflow.reviewerRole;
};

// Read live from settings: the template's choice wins, then the task type's, then the supplier profile.
export function destinationOf(task: Task): TaskDestination {
  const template = task.templateId ? getConfig('taskTemplates').find(item => item.id === task.templateId) : undefined;
  const type = getConfig('taskTypes').find(item => item.id === task.taskTypeId);
  return template?.destination ?? type?.destination ?? 'Supplier profile';
}

export const getTaskSupplier = (supplierId: string) => suppliers.find(item => item.id === supplierId)
  ?? onboardingCompanies.find(item => item.id === supplierId)
  ?? fail('NOT_FOUND', `Supplier ${supplierId} not found`);

// ---------------------------------------------------------------- Create and assign (SLM -> Supplier Portal)

export type CreateTaskInput = { supplierId: string; taskTypeId?: string; templateId?: string; title?: string; instructions?: string; dueDate?: string; owner?: string };

export function createTask(actor: TaskActor, input: CreateTaskInput): Task {
  const supplier = getTaskSupplier(input.supplierId);
  const template = input.templateId ? getConfig('taskTemplates').find(item => item.id === input.templateId) : undefined;
  if (input.templateId && !template) fail('VALIDATION', 'Task template not found');
  const type = getConfig('taskTypes').find(item => item.id === (template?.taskTypeId ?? input.taskTypeId));
  if (!type || !type.active) fail('VALIDATION', 'Choose an active task type');
  const title = (input.title ?? template?.name ?? '').trim();
  if (!title) fail('VALIDATION', 'Task title is required');
  const dueDate = input.dueDate ?? addDays(type.dueDays);
  if (dueDate < todayIso()) fail('VALIDATION', 'Due date must not be in the past');
  counter += 1;
  const now = nowIso();
  const task: Task = {
    id: `TASK-${String(counter).padStart(4, '0')}`, supplierId: supplier.id, taskTypeId: type.id, taskTypeName: type.name, templateId: template?.id, title,
    instructions: (input.instructions ?? template?.instructions ?? '').trim(), requiredForms: template?.requiredForms ?? '', requiredDocuments: template?.requiredDocuments ?? '',
    owner: input.owner ?? supplier.owner, dueDate, status: 'Draft', workflow: { type: type.reviewWorkflow, reviewerRole: type.reviewerRole, secondReviewerRole: type.secondReviewerRole, allowReturn: type.allowReturn },
    reviewStep: 1, submissions: [], reviews: [], history: [], assignRevision: 0, createdAt: now, updatedAt: now,
  };
  log(task, actor.name, 'Task created');
  tasks.push(task);
  notify();
  return structuredClone(task);
}

function sendAssignment(task: Task) {
  const tx = dispatch({
    entityType: 'TaskAssignment', supplierId: task.supplierId, internalRef: task.id, revision: String(task.assignRevision),
    payload: { title: task.title, type: task.taskTypeName, instructions: task.instructions, dueDate: task.dueDate, requiredForms: task.requiredForms, requiredDocuments: task.requiredDocuments },
  });
  task.assignTransactionId = tx.transactionId;
  task.portalSync = tx.status === 'Processed' ? 'Sent' : 'Failed';
}

export function assignTask(actor: TaskActor, id: string): Task {
  const task = findTask(id);
  if (task.sampleRequestId) fail('INVALID_TRANSITION', 'Use the linked sample request actions');
  if (task.status !== 'Draft') fail('INVALID_TRANSITION', 'Only draft tasks can be assigned');
  task.assignRevision = 1;
  task.status = 'Assigned';
  sendAssignment(task);
  log(task, actor.name, 'Assigned to supplier', task.portalSync === 'Sent' ? 'Sent to Supplier Portal' : 'Supplier Portal delivery failed, resend from the task');
  notify();
  return structuredClone(task);
}

export function resendToPortal(actor: TaskActor, id: string): Task {
  const task = findTask(id);
  if (task.portalSync !== 'Failed' || !task.assignTransactionId) fail('INVALID_TRANSITION', 'Nothing to resend');
  const tx = retryTransaction(task.assignTransactionId);
  task.portalSync = tx.status === 'Processed' ? 'Sent' : 'Failed';
  log(task, actor.name, task.portalSync === 'Sent' ? 'Resent to Supplier Portal' : 'Resend failed', tx.error);
  notify();
  return structuredClone(task);
}

// ---------------------------------------------------------------- Supplier Portal responses (inbound)

type PortalEvent = { event?: 'started' | 'submitted'; answers?: Record<string, string>; files?: string[]; note?: string };

registerInboundHandler('TaskResponse', tx => {
  const task = tasks.find(item => item.id === tx.internalRef) ?? fail('NOT_FOUND', `Unknown task ${tx.internalRef ?? ''}`);
  if (task.sampleRequestId) fail('INVALID_TRANSITION', 'Use the linked sample request actions');
  if (getExternalSupplierId(task.supplierId) !== tx.externalSupplierId) fail('VALIDATION', 'The response does not belong to this task\'s supplier');
  const payload = tx.payload as PortalEvent;
  if (payload.event === 'started') {
    if (task.status !== 'Assigned') fail('INVALID_TRANSITION', 'Only an assigned task can be started');
    task.status = 'In Progress';
    log(task, 'Supplier Portal', 'Supplier started the task');
    return;
  }
  if (task.status !== 'Assigned' && task.status !== 'In Progress' && task.status !== 'Returned') fail('INVALID_TRANSITION', `A response cannot be accepted while the task is ${task.status}`);
  task.submissions.push({ revision: task.submissions.length + 1, submittedAt: tx.submittedAt, transactionId: tx.transactionId, answers: payload.answers ?? {}, files: payload.files ?? [], note: payload.note ?? '' });
  task.reviewStep = 1;
  if (task.workflow.type === 'Auto-accept') {
    task.status = 'Completed';
    log(task, 'Supplier Portal', 'Response submitted', 'Auto-accepted, no review required');
    dispatch({ entityType: 'ReviewResult', supplierId: task.supplierId, internalRef: task.id, revision: `${task.submissions.length}-Approved`, payload: { decision: 'Approved', automatic: true } });
  } else {
    task.status = 'Submitted';
    log(task, 'Supplier Portal', `Response submitted (revision ${task.submissions.length})`);
  }
  notify();
});

// Mock only: stands in for the Supplier Portal calling SLM.
export function simulatePortalResponse(id: string, payload: PortalEvent): Task {
  const task = findTask(id);
  const externalSupplierId = getExternalSupplierId(task.supplierId) ?? fail('NOT_FOUND', 'No External Supplier ID');
  const tx = receive({ entityType: 'TaskResponse', externalSupplierId, internalRef: task.id, revision: String(task.submissions.length + 1), payload: payload as Record<string, unknown> });
  if (tx.status !== 'Processed') fail('VALIDATION', tx.error ?? 'The response was not accepted');
  return structuredClone(findTask(id));
}

// ---------------------------------------------------------------- Review (SLM)

export type ReviewInput = { decision: ReviewDecision; comment?: string };

export function startReview(actor: TaskActor, id: string): Task {
  const task = findTask(id);
  if (task.sampleRequestId) fail('INVALID_TRANSITION', 'Use the linked sample request actions');
  assertReviewer(actor, task);
  if (task.status !== 'Submitted') fail('INVALID_TRANSITION', 'Only a submitted task can be taken into review');
  task.status = 'Under Review';
  log(task, actor.name, 'Review started', actor.role);
  notify();
  return structuredClone(task);
}

function assertReviewer(actor: TaskActor, task: Task) {
  const required = currentReviewerRole(task);
  if (!required) fail('INVALID_TRANSITION', 'This task type does not require a review');
  if (actor.role !== required) fail('FORBIDDEN', `Review step ${task.reviewStep} must be done by ${required}`);
}

export function reviewTask(actor: TaskActor, id: string, input: ReviewInput): Task {
  const task = findTask(id);
  if (task.sampleRequestId) fail('INVALID_TRANSITION', 'Use the linked sample request actions');
  if (task.status !== 'Submitted' && task.status !== 'Under Review') fail('INVALID_TRANSITION', 'There is no submission to review');
  assertReviewer(actor, task);
  const comment = (input.comment ?? '').trim();
  if (input.decision !== 'Approved' && !comment) fail('VALIDATION', 'A comment is required to return or reject');
  if (input.decision === 'Returned' && !task.workflow.allowReturn) fail('VALIDATION', 'This task type cannot be returned for correction');
  const revisionNumber = task.submissions.length;
  task.reviews.push({ step: task.reviewStep, role: actor.role, decision: input.decision, comment, by: actor.name, at: nowIso(), revision: revisionNumber });
  if (input.decision === 'Approved' && task.workflow.type === 'Two-step review' && task.reviewStep === 1) {
    task.reviewStep = 2;
    task.status = 'Under Review';
    log(task, actor.name, 'Step 1 approved', `Next: ${task.workflow.secondReviewerRole}`);
    notify();
    return structuredClone(task);
  }
  task.status = input.decision === 'Approved' ? 'Approved' : input.decision === 'Returned' ? 'Returned' : 'Rejected';
  if (input.decision === 'Returned') task.reviewStep = 1;
  log(task, actor.name, input.decision === 'Returned' ? 'Returned for correction' : input.decision === 'Approved' ? 'Approved' : 'Rejected', comment);
  dispatch({ entityType: 'ReviewResult', supplierId: task.supplierId, internalRef: task.id, revision: `${revisionNumber}-${input.decision}`, payload: { decision: input.decision, comment } });
  notify();
  return structuredClone(task);
}

export function completeTask(actor: TaskActor, id: string): Task {
  const task = findTask(id);
  if (task.sampleRequestId) fail('INVALID_TRANSITION', 'Use the linked sample request actions');
  if (task.status !== 'Approved') fail('INVALID_TRANSITION', 'Only an approved task can be completed');
  task.status = 'Completed';
  log(task, actor.name, 'Task completed');
  notify();
  return structuredClone(task);
}

export const isDocumentTask = (task: Task): boolean => !task.sampleRequestId && (task.taskTypeId === 'tt-doc' || !!task.requiredDocuments.trim());
export const isTaskClosed = (task: Task): boolean => ['Approved', 'Completed', 'Rejected'].includes(task.status);
export const isFavorite = (task: Task, user: string): boolean => task.favorites?.[user] !== undefined;

export function toggleTaskFavorite(user: string, id: string): void {
  if (!user.trim()) fail('VALIDATION', 'A user is required');
  const task = findTask(id);
  const favorites = (task.favorites ??= {});
  if (isFavorite(task, user)) delete favorites[user];
  else favorites[user] = task.history.length;
  notify();
}

export function setTaskUrgent(actor: TaskActor, id: string, urgent: boolean): void {
  const task = findTask(id);
  if (!isDocumentTask(task)) fail('VALIDATION', 'Only document tasks can be marked urgent');
  if (isTaskClosed(task)) fail('INVALID_TRANSITION', 'This task is closed');
  if (task.urgent === urgent) return;
  task.urgent = urgent;
  task.urgentAt = urgent ? nowIso() : undefined;
  log(task, actor.name, urgent ? 'Document marked urgent' : 'Urgent flag removed');
  notify();
}

export function followUpSupplierMessage(actor: TaskActor, id: string, supplierId: string, messageId: string, text: string): void {
  const task = findTask(id);
  if (task.supplierId !== supplierId) fail('VALIDATION', 'The message and task must belong to the same supplier');
  if (isTaskClosed(task)) fail('INVALID_TRANSITION', 'Choose an open task for follow-up');
  if (!text.trim() || !messageId) fail('VALIDATION', 'A supplier message is required');
  const followUps = (task.followUps ??= []);
  if (followUps.some(item => item.id === messageId && !item.resolvedAt)) return;
  followUps.push({ id: messageId, text: text.trim(), by: actor.name, at: nowIso() });
  log(task, actor.name, 'Supplier message flagged for follow-up', text.trim());
  notify();
}

export function resolveSupplierFollowUp(actor: TaskActor, id: string, messageId: string): void {
  const task = findTask(id);
  const followUp = task.followUps?.find(item => item.id === messageId && !item.resolvedAt);
  if (!followUp) fail('NOT_FOUND', 'No open follow-up found');
  followUp.resolvedAt = nowIso();
  log(task, actor.name, 'Supplier message follow-up resolved');
  notify();
}

// Linked tasks mirror the sample service; they never send a second assignment or own evaluation state.
export function syncSampleTask(supplierId: string, sample: SampleRequest): Task {
  const version = JSON.stringify(sample);
  const existing = tasks.find(task => task.sampleRequestId === sample.id);
  if (existing && sampleVersions.get(sample.id) === version) return structuredClone(existing);
  const status: Task['status'] = sample.closedAt ? 'Completed' : sample.portal?.sync === 'Draft' ? 'Draft'
    : ({ Requested: sample.delivery?.confirmedAt ? 'In Progress' : 'Assigned', 'In transit': 'In Progress', Received: 'Submitted', 'Under testing': 'Under Review', Approved: 'Approved', Conditional: 'Approved', Rejected: 'Rejected' } as const)[sample.status];
  const isoDate = (value: string) => new Date(`${value} UTC`).toISOString().slice(0, 10);
  const date = nowIso();
  const task: Task = existing ?? {
    id: `TASK-${String(++counter).padStart(4, '0')}`, sampleRequestId: sample.id, supplierId,
    taskTypeId: 'sample-request', taskTypeName: 'Sample Request', title: '', instructions: '',
    requiredForms: '', requiredDocuments: '', owner: getTaskSupplier(supplierId).owner, dueDate: '',
    status, workflow: { type: 'Single reviewer', reviewerRole: 'Buyer', allowReturn: false },
    reviewStep: 1, submissions: [], reviews: [], history: [], assignRevision: 0,
    createdAt: isoDate(sample.requested) + 'T00:00:00Z', updatedAt: date,
  };
  task.title = `Sample Request · ${sample.product}`;
  task.instructions = `${sample.id} · ${sample.spec} · ${sample.qty}`;
  task.dueDate = sample.requiredIso ?? isoDate(sample.required);
  task.status = status;
  task.portalSync = sample.portal?.sync === 'Draft' ? undefined : sample.portal?.sync ?? 'Sent';
  log(task, 'Sample Request', existing ? 'Sample request updated' : 'Task created', sample.note);
  if (!existing) tasks.push(task);
  sampleVersions.set(sample.id, version);
  notify();
  return structuredClone(task);
}

// ---------------------------------------------------------------- Queries

export function listTasks(filter: TaskFilter = {}): Task[] {
  const tokens = (filter.search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return tasks
    .filter(task => !filter.status || statusOf(task) === filter.status)
    .filter(task => !filter.supplierId || task.supplierId === filter.supplierId)
    .filter(task => !filter.taskTypeId || task.taskTypeId === filter.taskTypeId)
    .filter(task => !filter.reviewerRole || ((task.status === 'Submitted' || task.status === 'Under Review') && currentReviewerRole(task) === filter.reviewerRole))
    .filter(task => { const text = [task.id, task.sampleRequestId, task.title, task.taskTypeName, task.supplierId, getTaskSupplier(task.supplierId).name, task.owner].join(' ').toLowerCase(); return tokens.every(token => text.includes(token)); })
    .map(task => structuredClone(task))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export const getTask = (id: string): Task => structuredClone(findTask(id));

export function getTaskSummary() {
  const count = (...states: TaskStatus[]) => tasks.filter(task => states.includes(statusOf(task))).length;
  return {
    draft: count('Draft'), open: count('Assigned', 'In Progress'), awaitingReview: count('Submitted', 'Under Review'), returned: count('Returned'), overdue: count('Overdue'),
    completed: count('Approved', 'Completed'), rejected: count('Rejected'), portalFailures: tasks.filter(task => task.portalSync === 'Failed').length, total: tasks.length,
  };
}

// ---------------------------------------------------------------- Demo data

let seeded = false;
export function ensureTaskDemo(): void {
  if (seeded) return;
  seeded = true;
  const buyer: TaskActor = { name: 'James Kim', role: 'Buyer' };
  const make = (supplierId: string, templateId: string | undefined, typeId: string | undefined, title: string, due: number) => createTask(buyer, { supplierId, templateId, taskTypeId: typeId, title, dueDate: addDays(due) });
  const assign = (task: Task) => assignTask(buyer, task.id);
  const respond = (id: string, payload: PortalEvent) => simulatePortalResponse(id, payload);

  // One example per case, all for Thai suppliers: BlueSky Plastics (M. Patel), Fastener World (S. Chen), Nordex Logistics (K. Hansen), SteelForce (L. Torres) and Vertex Systems (A. Singh).
  const manager: TaskActor = { name: 'Supplier Manager', role: 'Supplier Manager' };
  const analyst: TaskActor = { name: 'Marcus Patel', role: 'Quality Analyst' };
  const authority: TaskActor = { name: 'Central Authority', role: 'Central Authority' };
  const agreed = 'รับทราบและยอมรับแล้ว';
  const backdate = (task: Task, days: number) => { tasks.find(item => item.id === task.id)!.dueDate = addDays(days); };

  // Draft: created but not sent to the supplier yet.
  make('SUP-0089', 'tm-1', undefined, 'Company profile update', 14);
  // Sent, the supplier has not started.
  assign(make('SUP-0139', undefined, 'tt-doc', 'Upload product liability insurance', 5));
  assign(make('SUP-0103', 'tm-2', undefined, 'ISO certificate renewal', 4));
  assign(make('SUP-0124', 'tm-4', undefined, 'Qualification information', 6));
  // In progress: the supplier has started.
  const started = assign(make('SUP-0089', 'tm-4', undefined, 'Qualification information', 7));
  respond(started.id, { event: 'started' });
  // Overdue with no response.
  const silent = assign(make('SUP-0142', 'tm-3', undefined, 'Code of conduct acknowledgement', 7));
  backdate(silent, -3);
  // Response received, waiting for review.
  const profile = assign(make('SUP-0139', 'tm-1', undefined, 'Company profile update', 3));
  respond(profile.id, { event: 'started' });
  respond(profile.id, { event: 'submitted', answers: { 'Company profile form': 'Completed', 'Registered address': '88 หมู่ 4 นิคมอุตสาหกรรมบางพลี ต.บางพลีใหญ่ อ.บางพลี จ.สมุทรปราการ 10540', 'Employees': '620', 'Annual revenue': 'THB 285M', 'Tax ID': '0105547139662', 'Primary contact': 'Suda Thongchai' }, files: ['company-profile-2568.pdf', 'dbd-company-certificate.pdf'], note: 'อัปเดตจำนวนพนักงานและที่อยู่โรงงานแห่งใหม่' });
  const certificate = assign(make('SUP-0124', 'tm-2', undefined, 'Upload updated ISO 14001 certificate', 9));
  respond(certificate.id, { event: 'submitted', answers: { 'Certificate number': 'TH-EMS-24-77812', 'Issuing body': 'SGS (Thailand) Limited', 'Valid until': 'Nov 2027' }, files: ['iso14001-2025.pdf'], note: 'ใบรับรองมีผลถึงเดือนพฤศจิกายน 2570' });
  // Two-step review: step 1 approved, waiting for the second reviewer.
  const capability = assign(make('SUP-0124', 'tm-6', undefined, 'Capability information: fasteners', 10));
  respond(capability.id, { event: 'submitted', answers: { 'Product information form': 'Completed', Products: 'Industrial screws, nuts', 'Monthly capacity': '2,500,000 pcs', 'Lead time': '4 weeks', 'Minimum order': '50,000 pcs', Plant: 'นิคมอุตสาหกรรมอมตะนคร จ.ชลบุรี' }, files: ['product-specification.pdf', 'machine-list.xlsx'], note: 'ตัวเลขกำลังการผลิตเป็นของโรงงานอมตะนคร' });
  reviewTask(authority, capability.id, { decision: 'Approved' });
  // Returned for correction, still within the due date.
  const product = assign(make('SUP-0139', 'tm-6', undefined, 'Product information', 9));
  respond(product.id, { event: 'submitted', answers: { 'Product information form': 'Completed', Products: 'Plastic film, food-grade bags' }, files: ['product-catalogue.pdf'], note: 'ส่งเฉพาะแคตตาล็อกสินค้า' });
  reviewTask(authority, product.id, { decision: 'Returned', comment: 'Please attach the product specification for each item.' });
  // Returned and overdue.
  const iso = assign(make('SUP-0142', 'tm-2', undefined, 'ISO certificate renewal', 20));
  respond(iso.id, { event: 'submitted', answers: { 'Certificate number': 'TH-QMS-19-40321', 'Issuing body': 'SGS (Thailand) Limited', 'Valid until': 'Mar 2024' }, files: ['iso9001-expired.pdf'], note: 'กำหนดตรวจต่ออายุในเดือนหน้า' });
  reviewTask(analyst, iso.id, { decision: 'Returned', comment: 'The uploaded certificate has expired.' });
  backdate(iso, -2);
  // Resubmitted after a revision request.
  const rates = assign(make('SUP-0103', 'tm-7', undefined, 'Rate card submission', 12));
  respond(rates.id, { event: 'submitted', answers: { 'Rate card form': 'Completed', Currency: 'USD', 'Valid until': '31 Dec 2026' }, files: ['rate-card-2026.xlsx'], note: 'อัตราค่าขนส่งต่อกิโลเมตร' });
  reviewTask(authority, rates.id, { decision: 'Returned', comment: 'Please quote all rates in THB.' });
  respond(rates.id, { event: 'submitted', answers: { 'Rate card form': 'Completed', Currency: 'THB', 'Valid until': '31 Dec 2026' }, files: ['rate-card-2026-thb.xlsx'], note: 'ปรับเป็นสกุลเงินบาทแล้ว' });
  // Approved, waiting to be marked completed.
  const approved = assign(make('SUP-0103', 'tm-1', undefined, 'Company profile update', 8));
  respond(approved.id, { event: 'submitted', answers: { 'Company profile form': 'Completed', 'Registered address': '99 ถนนบางนา-ตราด กม. 18 อ.บางพลี จ.สมุทรปราการ 10540', 'Employees': '340', 'Primary contact': 'Mali Kaewkamnerd' }, files: ['company-profile-2568.pdf'] });
  reviewTask(manager, approved.id, { decision: 'Approved' });
  // Completed: acknowledged and accepted automatically.
  const done = assign(make('SUP-0103', 'tm-3', undefined, 'Code of conduct acknowledgement', 7));
  respond(done.id, { event: 'submitted', answers: { 'Acknowledged by': 'Mali Kaewkamnerd', 'Position': 'Key Account Manager' }, note: agreed });
  const policy = assign(make('SUP-0124', 'tm-3', undefined, 'Code of conduct acknowledgement', 7));
  respond(policy.id, { event: 'submitted', answers: { 'Acknowledged by': 'Nattaya Wongsakul', 'Position': 'Sales Director' }, note: agreed });
  // Rejected.
  const wrong = assign(make('SUP-0089', 'tm-2', undefined, 'ISO certificate renewal', 15));
  respond(wrong.id, { event: 'submitted', answers: { 'Certificate number': 'TH-QMS-22-11870', 'Issuing body': 'TUV NORD (Thailand)', 'Valid until': 'Jun 2027' }, files: ['iso9001-other-company.pdf'], note: 'ส่งใบรับรองของบริษัทในเครือ' });
  reviewTask(analyst, wrong.id, { decision: 'Rejected', comment: 'The certificate was issued to a different company.' });

  // E-learning: in progress, then completed automatically.
  const course = assign(make('SUP-0124', undefined, 'tt-learn', 'Anti-bribery and corruption e-learning', 20));
  respond(course.id, { event: 'started' });
  const lesson = assign(make('SUP-0103', undefined, 'tt-learn', 'Supplier code of conduct e-learning', 25));
  respond(lesson.id, { event: 'submitted', answers: { Course: 'Supplier code of conduct', Modules: '6 of 6', Score: '92%' }, note: 'อบรมครบทุกหัวข้อ' });
  // Consent and policy: completed, and one due tomorrow.
  const pdpa = assign(make('SUP-0139', undefined, 'tt-consent', 'PDPA data protection consent', 7));
  respond(pdpa.id, { event: 'submitted', answers: { 'Acknowledged by': 'Suda Thongchai', Position: 'Managing Director' }, note: agreed });
  assign(make('SUP-0142', undefined, 'tt-consent', 'Sustainability policy acknowledgement', 1));
  // Due today.
  assign(make('SUP-0103', undefined, 'tt-doc', 'Upload business registration certificate', 0));
  // Portal delivery failed: resend from the task.
  updateSystem('SupplierPortal', { failNext: 1 });
  assign(make('SUP-0089', undefined, 'tt-doc', 'Upload environmental permit', 10));
  // In progress and overdue.
  const slow = assign(make('SUP-0142', 'tm-4', undefined, 'Qualification information', 14));
  respond(slow.id, { event: 'started' });
  backdate(slow, -1);
  // Custom task without a template.
  const audit = createTask(buyer, { supplierId: 'SUP-0142', taskTypeId: 'tt-form', title: 'Site audit preparation questionnaire', instructions: 'Answer the questionnaire ahead of the on-site audit and list the people we should meet.', dueDate: addDays(11) });
  assign(audit);
  respond(audit.id, { event: 'submitted', answers: { 'Audit date': 'ภายในสัปดาห์ที่ 2 ของเดือนธันวาคม', 'Site address': '55 ถนนสุขสวัสดิ์ อ.พระประแดง จ.สมุทรปราการ 10130', 'Contacts': 'Thanakorn Vongvanich, Plant Manager' }, files: ['site-layout.pdf'], note: 'พร้อมรับการตรวจตามวันที่เสนอ' });
  // Qualification: submitted, and approved then completed.
  const qualification = assign(make('SUP-0139', 'tm-4', undefined, 'Qualification information', 6));
  respond(qualification.id, { event: 'submitted', answers: { 'Qualification form': 'Completed', 'Years in business': '18', 'Main customers': 'Food and beverage producers in Thailand', Certifications: 'ISO 9001, BRCGS Packaging' }, files: ['iso9001.pdf', 'brcgs-packaging.pdf'] });
  const qualified = assign(make('SUP-0142', 'tm-4', undefined, 'Qualification information', 10));
  respond(qualified.id, { event: 'submitted', answers: { 'Qualification form': 'Completed', 'Years in business': '24', Certifications: 'ISO 9001, ISO 45001' }, files: ['iso45001.pdf'] });
  reviewTask(manager, qualified.id, { decision: 'Approved' });
  completeTask(buyer, qualified.id);
  // Document approved and completed.
  const insurance = assign(make('SUP-0089', undefined, 'tt-doc', 'Upload product liability insurance', 12));
  respond(insurance.id, { event: 'submitted', answers: { Insurer: 'Thai Insurance Public Company Limited', 'Coverage amount': 'THB 50M', 'Valid until': 'Aug 2027' }, files: ['liability-insurance-2569.pdf'] });
  reviewTask(analyst, insurance.id, { decision: 'Approved' });
  completeTask(buyer, insurance.id);
  // Capability tasks: waiting for step 1, returned at step 2, fully approved, completed and rejected.
  const skills = assign(make('SUP-0139', 'tm-5', undefined, 'Skill rating self-assessment', 12));
  respond(skills.id, { event: 'submitted', answers: { 'Skill rating form': 'Completed', 'Injection moulding': '5 / 5', 'Blow film extrusion': '4 / 5', 'Printing': '3 / 5' }, files: ['skill-evidence.pdf'] });
  const warehouse = assign(make('SUP-0103', 'tm-5', undefined, 'Skill rating self-assessment', 12));
  respond(warehouse.id, { event: 'submitted', answers: { 'Skill rating form': 'Completed', 'Cold chain handling': '4 / 5', 'Customs clearance': '5 / 5', 'Warehouse automation': '3 / 5' }, files: ['cold-chain-certificate.pdf'] });
  reviewTask(authority, warehouse.id, { decision: 'Approved' });
  reviewTask(buyer, warehouse.id, { decision: 'Returned', comment: 'Please attach evidence for the warehouse automation rating.' });
  const steel = assign(make('SUP-0142', 'tm-5', undefined, 'Skill rating self-assessment', 12));
  respond(steel.id, { event: 'submitted', answers: { 'Skill rating form': 'Completed', 'Hot rolling': '5 / 5', 'Heat treatment': '4 / 5' }, files: ['rolling-mill-audit.pdf'] });
  reviewTask(authority, steel.id, { decision: 'Approved' });
  reviewTask(buyer, steel.id, { decision: 'Approved' });
  const card = assign(make('SUP-0124', 'tm-7', undefined, 'Rate card submission', 14));
  respond(card.id, { event: 'submitted', answers: { 'Rate card form': 'Completed', Currency: 'THB', 'Valid until': '30 Jun 2027' }, files: ['rate-card-2569.xlsx'] });
  reviewTask(authority, card.id, { decision: 'Approved' });
  reviewTask(buyer, card.id, { decision: 'Approved' });
  completeTask(buyer, card.id);
  const outside = assign(make('SUP-0089', 'tm-6', undefined, 'Product information', 14));
  respond(outside.id, { event: 'submitted', answers: { 'Product information form': 'Completed', Products: 'Consumer electronics' }, files: ['product-catalogue.pdf'] });
  reviewTask(authority, outside.id, { decision: 'Rejected', comment: 'The products are outside the approved categories.' });
  Object.entries(sampleRequests).forEach(([supplierId, samples]) => samples.forEach(sample => syncSampleTask(supplierId, sample)));
  notify();
}
