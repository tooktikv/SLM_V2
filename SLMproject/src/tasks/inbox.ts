import type { AccessApproval, AccessRequest } from '../data/accessRequests.ts';
import type { Car } from '../data/cars.ts';
import type { SrmProject, SrmRound } from '../srm/useSrmDemo.ts';
import type { Task } from './types.ts';
import { getTaskSupplier, isFavorite, isTaskClosed, statusOf } from './service.ts';
import { suppliers } from '../data/suppliers.ts';

type InboxBase = {
  key: string; id: string; title: string; type: string; supplierId?: string; supplier: string;
  owner: string; status: string; done: boolean; dueDate?: string; searchText?: string;
};
export type InboxItem = InboxBase & (
  | { kind: 'task'; task: Task }
  | { kind: 'access'; request: AccessRequest }
  | { kind: 'cap'; car: Car }
  | { kind: 'srm-project'; project: SrmProject }
  | { kind: 'srm-score'; round: SrmRound }
);
export type InboxGroup = '' | 'task' | 'access' | 'cap' | 'srm';
export type InboxCompletion = 'all' | 'pending' | 'done';
export type InboxFlag = '' | 'favorite' | 'urgent' | 'follow-up';

function capDueDate(value: string): string | undefined {
  if (value === '—') return undefined;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : new Date(`${value} UTC`).toISOString().slice(0, 10);
}

export function buildInbox(data: {
  tasks: readonly Task[]; requests: readonly AccessRequest[]; approvals: Readonly<Record<string, AccessApproval>>;
  cars: readonly Car[]; projects: readonly SrmProject[]; rounds: readonly SrmRound[]; srmGranted: boolean;
  srmSupplier: { id: string; name: string; taxId?: string; vendor?: string };
  responsibleOf: (supplierId: string) => string; capOwnerOf: (car: Car) => string; scoreOwner: string;
}): InboxItem[] {
  return [
    ...data.tasks.map<InboxItem>(task => ({
      kind: 'task', key: `task:${task.id}`, id: task.id, title: task.title, type: task.taskTypeName,
      supplierId: task.supplierId, supplier: getTaskSupplier(task.supplierId).name,
      owner: data.responsibleOf(task.supplierId), status: statusOf(task), done: isTaskClosed(task), dueDate: task.dueDate, task,
      searchText: `${task.owner} ${task.sampleRequestId ?? ''}`,
    })),
    ...data.requests.map<InboxItem>(request => ({
      kind: 'access', key: `access:${request.id}`, id: request.id, title: request.contact, type: 'Access Requests',
      supplierId: request.supplierId, supplier: getTaskSupplier(request.supplierId).name,
      owner: data.responsibleOf(request.supplierId), status: data.approvals[request.id] ? 'Approved' : 'Pending',
      done: !!data.approvals[request.id], request,
    })),
    // Review history belongs here too; approval completes the review, not the underlying CAR.
    ...data.cars.filter(car => ['Awaiting CAP review', 'Revision requested', 'CAP approved', 'CAP rejected', 'Closed'].includes(car.sqm.stage)).map<InboxItem>(car => ({
      kind: 'cap', key: `cap:${car.id}`, id: car.id, title: car.issue, type: 'CAP Review',
      supplierId: suppliers.find(supplier => supplier.name === car.supplier)?.id, supplier: car.supplier, owner: data.capOwnerOf(car),
      status: car.sqm.stage, done: ['CAP approved', 'CAP rejected', 'Closed'].includes(car.sqm.stage),
      searchText: [car.residual?.caseId, car.residual?.dimension, car.finding, car.audit, car.sqm.reference, car.sqm.capReference].join(' '),
      dueDate: capDueDate(car.cap.due), car,
    })),
    ...data.projects.map<InboxItem>(project => ({
      kind: 'srm-project', key: `srm-project:${project.id}`, id: project.id, title: project.name, type: 'SRM Project Submission',
      supplierId: data.srmSupplier.id, supplier: data.srmSupplier.name, owner: project.owner,
      searchText: `${data.srmSupplier.taxId ?? ''} ${data.srmSupplier.vendor ?? ''}`,
      status: project.acknowledgedAt ? 'Acknowledged' : 'Awaiting acknowledgement', done: !!project.acknowledgedAt,
      dueDate: project.endDate || undefined, project,
    })),
    ...data.rounds.filter(round => round.status === 'Published' || (data.srmGranted && (round.status === 'Under review' || round.status === 'Confirmed'))).map<InboxItem>(round => ({
      kind: 'srm-score', key: `srm-score:${round.period}`, id: round.period, title: round.period, type: 'SRM Score Review',
      supplierId: data.srmSupplier.id, supplier: data.srmSupplier.name, owner: data.scoreOwner,
      searchText: `${data.srmSupplier.taxId ?? ''} ${data.srmSupplier.vendor ?? ''}`,
      status: round.status, done: round.status === 'Published', round,
    })),
  ];
}

export function filterInbox(items: readonly InboxItem[], filter: {
  completion?: InboxCompletion; group?: InboxGroup; type?: string; status?: string; owner?: string; search?: string; flag?: InboxFlag; user?: string;
}): InboxItem[] {
  const terms = filter.search?.trim().toLowerCase().split(/\s+/).filter(Boolean) ?? [];
  return items.filter(item => {
    if (filter.completion === 'done' && !item.done || filter.completion === 'pending' && item.done) return false;
    if (filter.owner && item.owner !== filter.owner || filter.type && item.type !== filter.type) return false;
    if (filter.status && item.status !== filter.status) return false;
    if (filter.group && !(filter.group === 'srm' ? item.kind.startsWith('srm-') : item.kind === filter.group)) return false;
    if (filter.flag && (item.kind !== 'task' || (filter.flag === 'favorite'
      ? !isFavorite(item.task, filter.user ?? '')
      : filter.flag === 'urgent' ? !item.task.urgent : !item.task.followUps?.some(followUp => !followUp.resolvedAt)))) return false;
    const text = [item.id, item.title, item.type, item.supplierId, item.supplier, item.owner, item.status, item.searchText,
      item.kind === 'access' ? `${item.request.role} ${item.request.requestedBy}` : '',
    ].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
}

export function isInboxOverdue(item: InboxItem, now = new Date()): boolean {
  if (item.done || !item.dueDate || item.kind === 'task' && item.task.status === 'Draft') return false;
  const due = Date.parse(item.dueDate.length === 10 ? `${item.dueDate}T00:00:00Z` : item.dueDate);
  return due < Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
}
