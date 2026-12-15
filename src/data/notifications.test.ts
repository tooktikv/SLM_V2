import { afterEach, beforeEach, it } from 'node:test';
import assert from 'node:assert/strict';
import { resetConfig } from '../config/index.ts';
import { listTransactions, resetIntegration } from '../integration/index.ts';
import { sampleRequests } from './samples.ts';
import { listNotifications, markAllRead, markRead } from './notifications.ts';
import {
  assignTask, createTask, followUpSupplierMessage, getTask, listTasks, resetTasks, resolveSupplierFollowUp,
  reviewTask, setTaskUrgent, simulatePortalResponse, toggleTaskFavorite,
} from '../tasks/index.ts';
import {
  createSampleRequest, currentBuyer, receiveSample, sendSampleRequest, simulateSampleResponse,
  startEvaluation, submitEvaluation,
} from '../samples/index.ts';

const actor = { name: 'Sourcing', role: 'Buyer' };
const originalSamples = structuredClone(sampleRequests);
let user = '';
let testNumber = 0;
const notifications = () => listNotifications(user, new Date('2099-01-10T12:00:00Z'));
const make = (dueDate = '2099-01-13', type = 'tt-doc') => createTask(actor, { supplierId: 'SUP-0034', taskTypeId: type, title: 'Review supplier information', dueDate });

beforeEach(() => {
  resetTasks(); resetIntegration(); resetConfig();
  user = `Notification test ${++testNumber}`;
});
afterEach(() => {
  Object.keys(sampleRequests).forEach(key => delete sampleRequests[key]);
  Object.assign(sampleRequests, structuredClone(originalSamples));
});

it('links new tasks and supplier responses to exact tasks and preserves per-user read state', () => {
  const task = make();
  const created = notifications().find(item => item.category === 'New task')!;
  assert.equal(created.taskId, task.id);
  markRead(created.id, user);
  assert.equal(notifications().find(item => item.id === created.id)?.unread, false);
  assert.equal(listNotifications('Another user').find(item => item.id === created.id)?.unread, true);
  assignTask(actor, task.id);
  simulatePortalResponse(task.id, { event: 'submitted', files: ['certificate.pdf'] });
  const response = notifications().find(item => item.category === 'Supplier response')!;
  assert.equal(response.taskId, task.id);
  assert.equal(response.supplierId, task.supplierId);
  assert.equal(response.unread, true);
  markAllRead(user);
  assert.equal(listNotifications(user).some(item => item.unread), false);
});

it('uses the exact three-day boundary, includes today, and excludes drafts and closed tasks', () => {
  const due = ['2099-01-09', '2099-01-10', '2099-01-13', '2099-01-14'].map(date => assignTask(actor, make(date).id));
  make('2099-01-10');
  const closed = assignTask(actor, make('2099-01-09', 'tt-learn').id);
  simulatePortalResponse(closed.id, { event: 'submitted' });
  assert.deepEqual(notifications().filter(item => item.category === 'Due soon').map(item => item.taskId).sort(), [due[1].id, due[2].id]);
  assert.deepEqual(notifications().filter(item => item.category === 'Overdue').map(item => item.taskId), [due[0].id]);
  assert.ok(notifications().every(item => item.occurredAt <= '2099-01-10T12:00:00Z'), 'reminders must not be dated in the future');
  const reminder = notifications().find(item => item.category === 'Due soon')!;
  markRead(reminder.id, user);
  assert.equal(notifications().find(item => item.id === reminder.id)?.unread, false);
});

it('alerts on favorite activity, not starring alone, and removes the flag independently per user', () => {
  const task = make();
  toggleTaskFavorite(user, task.id);
  assert.equal(notifications().some(item => item.category === 'Favorite task'), false);
  assignTask(actor, task.id);
  const activity = notifications().find(item => item.category === 'Favorite task')!;
  assert.equal(activity.taskId, task.id);
  markRead(activity.id, user);
  assert.equal(notifications().find(item => item.id === activity.id)?.unread, false);
  simulatePortalResponse(task.id, { event: 'started' });
  assert.equal(notifications().find(item => item.category === 'Favorite task')?.unread, true);
  assert.equal(listNotifications('Someone else').some(item => item.category === 'Favorite task'), false);
  toggleTaskFavorite(user, task.id);
  assert.equal(notifications().some(item => item.category === 'Favorite task'), false);
});

it('validates urgent documents and same-supplier follow-ups, de-duplicates and resolves follow-ups', () => {
  const task = assignTask(actor, make().id);
  const other = make('2099-01-13', 'tt-learn');
  assert.throws(() => setTaskUrgent(actor, other.id, true), /Only document/);
  setTaskUrgent(actor, task.id, true);
  assert.equal(notifications().find(item => item.category === 'Urgent document')?.taskId, task.id);
  assert.throws(() => followUpSupplierMessage(actor, task.id, 'SUP-0012', 'm1', 'Please help'), /same supplier/);
  followUpSupplierMessage(actor, task.id, task.supplierId, 'm1', 'Please review the new file');
  followUpSupplierMessage(actor, task.id, task.supplierId, 'm1', 'Please review the new file');
  assert.equal(notifications().filter(item => item.category === 'Supplier follow-up').length, 1);
  assert.equal(getTask(task.id).followUps?.length, 1);
  const firstFollowUp = notifications().find(item => item.category === 'Supplier follow-up')!;
  markRead(firstFollowUp.id, user);
  resolveSupplierFollowUp(actor, task.id, 'm1');
  assert.equal(notifications().some(item => item.category === 'Supplier follow-up'), false);
  followUpSupplierMessage(actor, task.id, task.supplierId, 'm1', 'Please review the new file');
  assert.equal(notifications().find(item => item.category === 'Supplier follow-up')?.unread, true);
  simulatePortalResponse(task.id, { event: 'submitted', files: ['new.pdf'] });
  reviewTask({ name: 'QA', role: 'Quality Analyst' }, task.id, { decision: 'Approved' });
  assert.equal(notifications().some(item => item.category === 'Urgent document'), false);
});

it('creates one linked sample task and synchronizes its review lifecycle without duplicate assignments', () => {
  const sample = createSampleRequest(currentBuyer, { supplierId: 'SUP-0034', typeId: 'st-approval', product: 'Control board', purpose: 'New product', qty: '5 units' });
  const linked = () => listTasks().filter(task => task.sampleRequestId === sample.id);
  const taskId = linked()[0].id;
  assert.ok(listTasks().some(task => task.supplierId === 'SUP-0177' && task.sampleRequestId), 'onboarding-only suppliers also have linked sample tasks');
  assert.equal(listTasks().find(task => task.sampleRequestId === 'SR-2024-0139')?.dueDate, '2024-09-12', 'display dates must not shift with the local timezone');
  assert.equal(linked()[0].status, 'Draft');
  toggleTaskFavorite(user, taskId);
  sendSampleRequest(currentBuyer, sample.id);
  assert.equal(linked()[0].status, 'Assigned');
  assert.throws(() => assignTask(actor, taskId), /linked sample/);
  simulateSampleResponse(sample.id, { event: 'confirmed' });
  const confirmed = notifications().find(item => item.taskId === taskId && item.category === 'Supplier response')!;
  markRead(confirmed.id, user);
  simulateSampleResponse(sample.id, { event: 'shipped', carrier: 'DHL', trackingNo: '123' });
  assert.equal(notifications().find(item => item.taskId === taskId && item.category === 'Supplier response')?.unread, true, 'same-day shipment is a new update after confirmation');
  receiveSample(currentBuyer, sample.id);
  startEvaluation(currentBuyer, sample.id);
  assert.equal(linked().length, 1);
  assert.equal(linked()[0].id, taskId);
  assert.equal(linked()[0].status, 'Under Review');
  assert.equal(notifications().find(item => item.category === 'Sample review' && item.taskId === taskId)?.taskId, taskId);
  assert.ok(notifications().some(item => item.category === 'Supplier response' && item.taskId === taskId));
  submitEvaluation(currentBuyer, sample.id, { scores: ['sc-1', 'sc-2', 'sc-3'].map(criterionId => ({ criterionId, score: 95 })), result: 'Accepted' });
  assert.equal(linked()[0].status, 'Approved');
  assert.equal(linked()[0].favorites?.[user] !== undefined, true);
  assert.equal(notifications().some(item => item.category === 'Sample review' && item.taskId === taskId), false);
  assert.equal(listTransactions({ entityType: 'TaskAssignment' }).length, 0);
  assert.equal(listTransactions({ entityType: 'SampleRequest' }).length, 1);
});
