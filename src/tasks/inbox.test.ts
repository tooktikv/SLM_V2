import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { accessRequests } from '../data/accessRequests.ts';
import { listCars } from '../data/cars.ts';
import { createTask } from './service.ts';
import { buildInbox, filterInbox, isInboxOverdue } from './inbox.ts';
import type { SrmProject, SrmRound } from '../srm/useSrmDemo.ts';

const task = createTask({ name: 'Owner A', role: 'Buyer' }, { supplierId: 'SUP-0034', templateId: 'tm-2' });
const project: SrmProject = {
  id: task.id, name: 'Supplier improvement', kind: 'Supplier', projectType: 'Quality', objective: 'Improve quality',
  owner: 'Owner B', startDate: '2026-01-01', endDate: '2026-12-31', benefit: 'Quality', indicator: 'Defects',
  submittedAt: '2026-12-01', files: [],
};
const rounds: SrmRound[] = (['Draft', 'Under review', 'Confirmed', 'Published'] as const).map((status, index) => ({
  period: `2026 Q${index + 1}`, status, costScore: 10, qualityScore: 10, updatedAt: '2026-12-01', source: 'Demo',
}));
const source = () => ({
  tasks: [task, { ...task, id: 'TASK-CLOSED', status: 'Approved' as const }],
  requests: accessRequests, approvals: {}, cars: listCars(),
  projects: [project, { ...project, id: 'PROJECT-DONE', acknowledgedAt: '2026-12-02' }],
  rounds, srmGranted: true, srmSupplier: { id: 'SRM-SUP', name: 'SRM Supplier', taxId: 'TAX-001' },
  responsibleOf: () => 'Owner A', capOwnerOf: () => 'Owner B', scoreOwner: 'Owner B',
});

describe('Unified My Tasks inbox', () => {
  it('retains all sources, completed work and colliding source IDs in a single list', () => {
    const data = source();
    const items = buildInbox(data);
    assert.deepEqual(new Set(items.map(item => item.kind)), new Set(['task', 'access', 'cap', 'srm-project', 'srm-score']));
    assert.equal(items.length, data.tasks.length + data.requests.length + 5 + data.projects.length + 3);
    assert.equal(new Set(items.map(item => item.key)).size, items.length);
    assert.equal(items.filter(item => item.id === task.id).length, 2);
    const cap = items.find(item => item.id === 'CAR-2024-118')!;
    assert.equal(cap.done, true);
    assert.equal(cap.kind === 'cap' && cap.car.status, 'Overdue');
    assert.equal(items.some(item => item.id === 'CAR-2024-112'), false, 'A response not submitted yet is not a CAP review');
    assert.equal(filterInbox(items, { completion: 'pending' }).length + filterInbox(items, { completion: 'done' }).length, items.length);
  });

  it('moves approved access and acknowledged projects into done without inventing due dates or changing source decisions', () => {
    const data = source();
    const items = buildInbox({ ...data, approvals: { 'AR-0142': { by: 'Owner A', at: '2026-12-04' } } });
    const done = filterInbox(items, { completion: 'done' });
    assert.equal(done.some(item => item.id === 'AR-0142'), true);
    assert.equal(done.some(item => item.id === 'PROJECT-DONE'), true);
    assert.equal(done.some(item => item.id === task.id && item.kind === 'srm-project'), false);
    const access = items.find(item => item.id === 'AR-0143')!;
    assert.equal(access.dueDate, undefined);
    assert.equal(isInboxOverdue(access, new Date('2030-01-01')), false);
    assert.equal(isInboxOverdue(items.find(item => item.kind === 'task' && item.id === task.id)!, new Date('2030-01-01')), false, 'Drafts are not overdue');
    assert.equal(data.cars.find(car => car.id === 'CAR-2024-118')?.status, 'Overdue');
  });

  it('combines owner, category, type, status, completion, search and personal flags across the same records', () => {
    const data = source();
    const items = buildInbox({ ...data, tasks: [{ ...task, favorites: { 'Owner A': 0 } }] });
    assert.equal(filterInbox(items, { group: 'access', owner: 'Owner A', type: 'Access Requests', status: 'Pending', completion: 'pending', search: 'ar-0143 apex' }).length, 1);
    assert.equal(filterInbox(items, { flag: 'favorite', user: 'Owner A' }).length, 1);
    assert.equal(filterInbox(items, { flag: 'favorite', user: 'Owner B' }).length, 0);
    assert.equal(filterInbox(items, { group: 'cap', owner: 'Owner A' }).length, 0);
    assert.equal(filterInbox(items, { group: 'srm', search: 'TAX-001' }).length, 5);
    const withoutScoreAccess = buildInbox({ ...data, srmGranted: false });
    assert.deepEqual(withoutScoreAccess.filter(item => item.kind === 'srm-score').map(item => item.status), ['Published']);
  });

  it('keeps SQM calendar due dates on the same day and does not mark today as overdue', () => {
    const items = buildInbox(source());
    const cap = items.find(item => item.id === 'CAR-0142')!;
    assert.equal(cap.dueDate, '2026-12-18');
    assert.equal(isInboxOverdue(cap, new Date('2026-12-18T12:00:00Z')), false);
    assert.equal(isInboxOverdue(cap, new Date('2026-12-19T00:00:00Z')), true);
    assert.equal(filterInbox(items, { search: 'NC0001 Food Quality' }).some(item => item.id === cap.id), true);
  });
});
