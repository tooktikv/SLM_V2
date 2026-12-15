import { getConfig } from '../config/index.ts';
import type { Actor } from '../qsl/types.ts';

export type AvlRow = {
  avlNo: string;
  supplierId: string;
  supplierName: string;
  category: string;
  avlStatus: 'Draft' | 'Approved' | 'Awaiting Supplier Response' | 'Awaiting Supplier Response (Reopen)' | 'Awaiting Approval' | 'Upcoming' | 'No Response' | 'Cancelled' | 'Under review' | 'Rejected';
  supplierStatus: 'Awaiting Supplier Response' | 'No Response' | 'Responded' | 'Not required';
  activity: 'Active' | 'Inactive';
  requiresAssessment: boolean;
  avlType?: 'Questionnaire' | 'Non-Questionnaire';
  createdDate: string;
  result?: 'Pass' | 'Fail';
  effectiveDate?: string;
  expiryDate?: string;
};

export type AvlFilters = {
  from: string;
  to: string;
  avlStatus: string;
  supplierStatus: string;
  supplierId: string;
  category: string;
  result: string;
  validity: string;
};

export const emptyAvlFilters: AvlFilters = { from: '', to: '', avlStatus: '', supplierStatus: '', supplierId: '', category: '', result: '', validity: '' };

export const canViewAvl = (actor: Actor) => getConfig('avlAccess')[actor.role].view;
export const canExportAvl = (actor: Actor) => {
  const permissions = getConfig('avlAccess')[actor.role];
  return permissions.view && permissions.export;
};

export function visibleAvlRows(actor: Actor, rows: AvlRow[]): AvlRow[] {
  if (!canViewAvl(actor)) throw new Error('You do not have permission to view AVL');
  const seen = new Set<string>();
  const visible = rows.filter(row => row.avlStatus !== 'Draft' && (actor.role !== 'Supplier' || actor.supplierIds?.includes(row.supplierId)));
  visible.forEach(row => {
    const key = JSON.stringify([row.avlNo, row.supplierId, row.category]);
    if (seen.has(key)) throw new Error(`Duplicate AVL, supplier and category: ${row.avlNo} / ${row.supplierId}`);
    seen.add(key);
  });
  return visible;
}

export function avlValidity(row: AvlRow, today: string) {
  if (row.avlStatus !== 'Approved' || row.result !== 'Pass') return 'Not effective';
  if (!row.effectiveDate || !row.expiryDate || row.effectiveDate > row.expiryDate) return 'Dates unavailable';
  if (today < row.effectiveDate) return 'Upcoming';
  return today > row.expiryDate ? 'Expired' : 'Effective';
}

export function avlReportValidity(row: AvlRow, today: string) {
  const validity = avlValidity(row, today);
  const limit = new Date(`${today}T00:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + 30);
  return validity === 'Effective' && row.expiryDate! <= limit.toISOString().slice(0, 10) ? 'Expiring within 30 days' : validity;
}

export function buildAvlReport(rows: AvlRow[], filters: AvlFilters, today: string) {
  if (filters.from && filters.to && filters.from > filters.to) throw new Error('Start date must not be after end date');
  const filtered = rows.filter(row =>
    (!filters.from || row.createdDate >= filters.from)
    && (!filters.to || row.createdDate <= filters.to)
    && (!filters.avlStatus || row.avlStatus === filters.avlStatus)
    && (!filters.supplierStatus || row.supplierStatus === filters.supplierStatus)
    && (!filters.supplierId || row.supplierId === filters.supplierId)
    && (!filters.category || row.category === filters.category)
    && (!filters.result || (row.result ?? 'No result') === filters.result)
    && (!filters.validity || avlReportValidity(row, today) === filters.validity),
  );
  return {
    rows: filtered,
    effective: filtered.filter(row => avlReportValidity(row, today) === 'Effective').length,
    expiring: filtered.filter(row => avlReportValidity(row, today) === 'Expiring within 30 days').length,
    expired: filtered.filter(row => avlReportValidity(row, today) === 'Expired').length,
    awaitingSupplier: filtered.filter(row => row.avlStatus === 'Awaiting Supplier Response' || row.avlStatus === 'Awaiting Supplier Response (Reopen)').length,
    awaitingApproval: filtered.filter(row => row.avlStatus === 'Awaiting Approval').length,
  };
}

export function summarizeAvlRows(rows: AvlRow[]) {
  const months = new Map<string, number>();
  const statuses = new Map<string, number>();
  for (const row of rows) {
    const month = row.createdDate.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
    statuses.set(row.avlStatus, (statuses.get(row.avlStatus) ?? 0) + 1);
  }
  const timeline = [...months].sort(([a], [b]) => a.localeCompare(b));
  const dates = rows.map(row => row.createdDate).sort();
  return {
    timeline: timeline.slice(-12).map(([month, count]) => ({ month, count })),
    statuses: [...statuses].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value })),
    supplierCount: new Set(rows.map(row => row.supplierId)).size,
    avlCount: new Set(rows.map(row => row.avlNo)).size,
    firstDate: dates[0],
    lastDate: dates.at(-1),
  };
}
