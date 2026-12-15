import { beforeEach, describe, it } from 'node:test';
import { deepStrictEqual, equal, throws } from 'node:assert';
import { resetConfig, updateConfig } from '../config/index.ts';
import { demoActors, supplierActor } from '../qsl/actors.ts';
import { demoAvlRows } from './demo.ts';
import { avlValidity, buildAvlReport, canExportAvl, emptyAvlFilters, summarizeAvlRows, visibleAvlRows, type AvlRow } from './report.ts';

const date = '2026-12-01';

describe('AVL dashboard report', () => {
  beforeEach(() => resetConfig());

  it('excludes drafts and summarizes the rows in the register', () => {
    const rows = visibleAvlRows(demoActors.Admin, demoAvlRows(date));
    const report = buildAvlReport(rows, emptyAvlFilters, date);
    equal(report.rows.length, 6);
    equal(report.awaitingSupplier, 1);
    equal(report.expiring, 1);
    equal(report.effective, 1);
    equal(report.awaitingApproval, 1);
    equal(report.expired, 1);
  });

  it('applies the same filters to rows and KPI totals', () => {
    const rows = visibleAvlRows(demoActors.Admin, demoAvlRows(date));
    const report = buildAvlReport(rows, { ...emptyAvlFilters, category: 'Electronics', avlStatus: 'Awaiting Approval', from: '2026-10-01', to: '2026-11-01' }, date);
    deepStrictEqual(report.rows.map(row => row.avlNo), ['AVL-DEMO-003']);
    deepStrictEqual([report.awaitingApproval, report.awaitingSupplier, report.expiring], [1, 0, 0]);
    throws(() => buildAvlReport(rows, { ...emptyAvlFilters, from: '2026-12-02', to: '2026-12-01' }, date), /Start date/);
  });

  it('summarizes only filtered register rows, including repeated AVL numbers', () => {
    const rows = visibleAvlRows(demoActors.Admin, demoAvlRows(date));
    const report = buildAvlReport(rows, { ...emptyAvlFilters, category: 'Raw Materials' }, date);
    const summary = summarizeAvlRows(report.rows);
    deepStrictEqual(summary.timeline, [{ month: '2026-09', count: 2 }]);
    deepStrictEqual(summary.statuses, [{ label: 'Approved', value: 2 }]);
    equal(summary.supplierCount, 2);
    equal(summary.avlCount, 1);
    equal(summary.firstDate, '2026-09-12');
    equal(summary.lastDate, '2026-09-12');
    deepStrictEqual(summarizeAvlRows([]).timeline, []);
  });

  it('limits the creation chart to the twelve most recent months with records', () => {
    const base = demoAvlRows(date)[0];
    const rows = Array.from({ length: 13 }, (_, index) => ({ ...base, createdDate: `${2025 + Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, '0')}-01` }));
    const summary = summarizeAvlRows(rows);
    equal(summary.timeline.length, 12);
    equal(summary.timeline[0].month, '2025-02');
    equal(summary.timeline.at(-1)?.month, '2026-01');
    equal(summary.firstDate, '2025-01-01');
  });

  it('counts each displayed row by its own validity, even when supplier and category repeat', () => {
    const base: AvlRow = { avlNo: 'AVL-1', supplierId: 'SUP-1', supplierName: 'Supplier', category: 'A', avlStatus: 'Approved', supplierStatus: 'No Response', activity: 'Active', requiresAssessment: true, createdDate: date, effectiveDate: '2026-11-01', result: 'Pass' };
    const rows: AvlRow[] = [
      { ...base, expiryDate: date },
      { ...base, avlNo: 'AVL-2', expiryDate: '2026-12-31', requiresAssessment: false },
      { ...base, avlNo: 'AVL-3', expiryDate: '2027-01-01', supplierStatus: 'Responded' },
      { ...base, avlNo: 'AVL-4', expiryDate: '2026-11-30' },
      { ...base, avlNo: 'AVL-5', avlStatus: 'Under review', expiryDate: date },
    ];
    const report = buildAvlReport(visibleAvlRows(demoActors.Admin, rows), emptyAvlFilters, date);
    equal(report.expiring, 2);
    equal(report.awaitingSupplier, 0);
    equal(report.effective, 1);
    equal(report.expired, 1);
    equal(avlValidity({ ...base, result: 'Fail', expiryDate: date }, date), 'Not effective');
    equal(avlValidity({ ...base, effectiveDate: '2026-12-02', expiryDate: '2026-12-31' }, date), 'Upcoming');
    equal(avlValidity(base, date), 'Dates unavailable');
    const expiring = buildAvlReport(rows, { ...emptyAvlFilters, validity: 'Expiring within 30 days' }, date);
    deepStrictEqual(expiring.rows.map(row => row.avlNo), ['AVL-1', 'AVL-2']);
    equal(expiring.expiring, 2);
    equal(expiring.effective, 0);
    const expired = buildAvlReport(rows, { ...emptyAvlFilters, validity: 'Expired' }, date);
    deepStrictEqual(expired.rows.map(row => row.avlNo), ['AVL-4']);
    equal(expired.expired, 1);
    const selected = buildAvlReport(rows, { ...emptyAvlFilters, avlStatus: 'Under review', supplierId: 'SUP-1' }, date);
    deepStrictEqual(selected.rows.map(row => row.avlNo), ['AVL-5']);
    equal(selected.expiring, 0);
    equal(selected.expired, 0);
  });

  it('counts response and approval rows including reopened requests without merging duplicate AVL numbers', () => {
    const base: AvlRow = { avlNo: 'AVL-1', supplierId: 'SUP-1', supplierName: 'Supplier', category: 'A', avlStatus: 'Awaiting Supplier Response', supplierStatus: 'No Response', activity: 'Active', requiresAssessment: true, createdDate: date };
    const rows: AvlRow[] = [base, { ...base, category: 'B', avlStatus: 'Awaiting Supplier Response (Reopen)' }, { ...base, supplierId: 'SUP-2', avlStatus: 'Awaiting Approval', supplierStatus: 'Responded' }];
    const report = buildAvlReport(visibleAvlRows(demoActors.Admin, rows), emptyAvlFilters, date);
    equal(report.awaitingSupplier, 2);
    equal(report.awaitingApproval, 1);
    const filtered = buildAvlReport(rows, { ...emptyAvlFilters, supplierStatus: 'Responded' }, date);
    equal(filtered.rows.length, 1);
    equal(filtered.awaitingSupplier, 0);
    equal(filtered.awaitingApproval, 1);
  });

  it('enforces view and export permissions and restricts suppliers to their own records', () => {
    const ownRows = visibleAvlRows(supplierActor('SUP-0034'), demoAvlRows(date));
    deepStrictEqual(ownRows.map(row => row.supplierId), ['SUP-0034', 'SUP-0034']);
    throws(() => visibleAvlRows(demoActors.Assessor, demoAvlRows(date)), /permission/);
    equal(canExportAvl(demoActors.Buyer), true);
    updateConfig('avlAccess', draft => { draft.Buyer.export = false; }, 'Change AVL permissions');
    equal(canExportAvl(demoActors.Buyer), false);
    throws(() => updateConfig('avlAccess', draft => { draft.Buyer.view = false; draft.Buyer.export = true; }, 'Invalid'), /requires view/);
  });

  it('rejects duplicate AVL and supplier pairs instead of double-counting them', () => {
    const rows = demoAvlRows(date);
    throws(() => visibleAvlRows(demoActors.Admin, [...rows, rows[0]]), /Duplicate AVL/);
  });
});
