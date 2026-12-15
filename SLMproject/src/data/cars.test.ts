import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findFindingCar, findRiskCar, listAuditCars, listCars, receiveSqmResult, resetCars } from './cars.ts';
import { findAudit } from './audits.ts';
import type { SqmResult } from './cars.ts';

describe('SQM-owned CAR / CAP results', () => {
  afterEach(resetCars);
  const result: SqmResult = {
    eventId: 'sqm-approved-0142', reference: 'SQM-CAR-0142', capReference: 'SQM-CAP-0142',
    stage: 'CAP approved', receivedAt: '2026-12-05T04:00:00Z', respondedAt: '2026-12-04T03:30:00Z',
    summary: 'CAP approval received from SQM', capStatus: 'Approved', carStatus: 'In Progress',
    review: { decision: 'Approved', by: 'M. Patel', at: '2026-12-05T03:55:00Z', comment: 'Plan accepted in SQM' },
  };

  it('matches risk follow-up by supplier, case and dimension without leaking another case', () => {
    const linked = findRiskCar('SUP-0034', 'NC0001', 'Food Quality & Safety');
    assert.ok(linked);
    assert.equal(linked.id, 'CAR-0142');
    assert.equal(linked.sqm.stage, 'Awaiting CAP review');
    assert.match(linked.sqm.url, /\/SQM-CAR-0142$/);
    assert.equal(findRiskCar('SUP-0012', 'NC0001', 'Food Quality & Safety'), undefined);
    assert.equal(findRiskCar('SUP-0034', 'NC0001', 'Climate Change'), undefined);
    assert.equal(findRiskCar('SUP-0034', 'NC0002', 'Food Quality & Safety'), undefined);
  });

  it('scopes audit overview records to the exact audit and finding, retaining legacy references', () => {
    const linked = findFindingCar('AUD-2024-040', 'F-01');
    assert.ok(linked);
    assert.ok(listAuditCars('AUD-2024-040').includes(linked));
    assert.equal(findFindingCar('AUD-2024-046', 'F-01'), undefined);
    assert.equal(findFindingCar('AUD-2024-040', 'F-02'), undefined);
    assert.equal(listAuditCars('AUD-2024-046').length, 0);
    const legacy = listAuditCars('AUD-2024-031');
    assert.ok(legacy.some(car => car.id === 'CAR-2024-121'));
    assert.equal(findAudit('AUD-2024-031'), undefined);
    assert.equal(listAuditCars('AUD-2024-040').some(car => car.id === 'CAR-2024-121'), false);
  });

  it('updates audit-linked overview stages without rewriting audit results or closing the audit', () => {
    const source = structuredClone(findAudit('AUD-2024-040'));
    const before = listCars().length;
    const approved: SqmResult = { ...result, eventId: 'approved-audit-f01', reference: 'SQM-CAR-2024-112' };
    receiveSqmResult('CAR-2024-112', approved);
    assert.equal(findFindingCar('AUD-2024-040', 'F-01')?.sqm.stage, 'CAP approved');
    assert.equal(listAuditCars('AUD-2024-040')[0].cap.status, 'Approved');
    assert.equal(findRiskCar('SUP-0034', 'NC0001', 'Food Quality & Safety')?.sqm.stage, 'Awaiting CAP review');
    assert.deepEqual(findAudit('AUD-2024-040'), source);
    receiveSqmResult('CAR-2024-112', { ...approved, eventId: 'closed-audit-f01', receivedAt: '2026-12-06T05:00:00Z', stage: 'Closed', carStatus: 'Completed' });
    assert.equal(findFindingCar('AUD-2024-040', 'F-01')?.sqm.stage, 'Closed');
    assert.equal(listCars().length, before);
    assert.deepEqual(findAudit('AUD-2024-040'), source);
  });

  it('retains the received SQM decision and prior results, and handles duplicate callbacks once', () => {
    const before = listCars().find(car => car.id === 'CAR-0142')!;
    receiveSqmResult(before.id, result);
    receiveSqmResult(before.id, result);
    const updated = listCars().find(car => car.id === before.id)!;
    assert.equal(updated.cap.status, 'Approved');
    assert.equal(updated.sqm.stage, 'CAP approved');
    assert.deepEqual(updated.sqm.review, result.review);
    assert.deepEqual(updated.sqm.history.slice(0, -1), before.sqm.history);
    assert.deepEqual(updated.sqm.history[updated.sqm.history.length - 1], result);
    assert.equal(updated.sqm.history.length, before.sqm.history.length + 1);
    assert.equal(updated.sqm.capReference, result.capReference);
  });

  it('records an older result without reverting the latest SQM stage', () => {
    receiveSqmResult('CAR-0142', result);
    const older: SqmResult = { ...result, eventId: 'older-response', receivedAt: '2026-12-04T04:00:00Z', stage: 'Awaiting CAP review', capStatus: 'Under review', review: undefined };
    receiveSqmResult('CAR-0142', older);
    const updated = listCars().find(car => car.id === 'CAR-0142')!;
    assert.equal(updated.sqm.stage, 'CAP approved');
    assert.equal(updated.cap.status, 'Approved');
    assert.deepEqual(updated.sqm.review, result.review);
    assert.ok(updated.sqm.history.some(event => event.eventId === older.eventId));
  });

  it('rejects mismatched references and invalid incoming results without changing the saved record', () => {
    const before = listCars();
    assert.throws(() => receiveSqmResult('CAR-2024-121', result), /does not match/);
    assert.throws(() => receiveSqmResult('CAR-0142', { ...result, receivedAt: 'invalid' }), /Invalid SQM result/);
    assert.equal(listCars(), before);
  });
});
