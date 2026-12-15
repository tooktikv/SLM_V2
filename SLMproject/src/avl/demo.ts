import type { AvlRow } from './report.ts';

// Demo data stands in for AVL data intended to come from Pantavanij Supplier Connect; no integration is connected yet.
export const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function demoAvlRows(date = today()): AvlRow[] {
  return [
    { avlNo: 'AVL-DEMO-001', supplierId: 'SUP-0012', supplierName: 'Titan Industries Ltd', category: 'Raw Materials', avlStatus: 'Approved', supplierStatus: 'Responded', activity: 'Active', requiresAssessment: true, createdDate: shiftDate(date, -80), result: 'Pass', effectiveDate: shiftDate(date, -79), expiryDate: shiftDate(date, 15) },
    { avlNo: 'AVL-DEMO-001', supplierId: 'SUP-0067', supplierName: 'PrimeParts Co.', category: 'Raw Materials', avlStatus: 'Approved', supplierStatus: 'Responded', activity: 'Active', requiresAssessment: true, createdDate: shiftDate(date, -80), result: 'Pass', effectiveDate: shiftDate(date, -79), expiryDate: shiftDate(date, 75) },
    { avlNo: 'AVL-DEMO-002', supplierId: 'SUP-0034', supplierName: 'Apex Components Inc', category: 'Electronics', avlStatus: 'Awaiting Supplier Response', supplierStatus: 'Awaiting Supplier Response', activity: 'Active', requiresAssessment: true, createdDate: shiftDate(date, -14) },
    { avlNo: 'AVL-DEMO-003', supplierId: 'SUP-0034', supplierName: 'Apex Components Inc', category: 'Electronics', avlStatus: 'Awaiting Approval', supplierStatus: 'Responded', activity: 'Active', requiresAssessment: true, createdDate: shiftDate(date, -45) },
    { avlNo: 'AVL-DEMO-004', supplierId: 'SUP-0051', supplierName: 'GlobalTech Manufacturing', category: 'Packaging', avlStatus: 'Approved', supplierStatus: 'Not required', activity: 'Active', requiresAssessment: false, createdDate: shiftDate(date, -120), result: 'Pass', effectiveDate: shiftDate(date, -119), expiryDate: shiftDate(date, -1) },
    { avlNo: 'AVL-DEMO-005', supplierId: 'SUP-0118', supplierName: 'Chemcore Solutions', category: 'Chemicals', avlStatus: 'Rejected', result: 'Fail', supplierStatus: 'Responded', activity: 'Inactive', requiresAssessment: true, createdDate: shiftDate(date, -31) },
    { avlNo: 'AVL-DEMO-006', supplierId: 'SUP-0124', supplierName: 'Fastener World', category: 'Mechanical', avlStatus: 'Draft', supplierStatus: 'No Response', activity: 'Inactive', requiresAssessment: true, createdDate: shiftDate(date, -5) },
  ];
}

export const demoRows = demoAvlRows();
