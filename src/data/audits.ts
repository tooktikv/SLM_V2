type AuditFinding = { id: string; title: string; area: string; severity: 'Major' | 'Minor' | 'Observation'; evidence: string; status: 'Open' | 'CAR raised' | 'Closed' };
export type AuditItem = { id: string; supplierId: string; supplier: string; type: string; auditor: string; due: string; status: string; grade: string; pct: number; scope: string; location: string; auditDate: string; findings: AuditFinding[]; sqm?: { reference: string; sample: string } };
export type AuditSection = 'risk-assessment' | 'site' | 'quality' | 'esg' | 'other';

// CAR links are resolved from the shared CAR store by audit ID + finding ID, never by display name.
// Audit findings/grades remain source results; CAP approval alone does not close an audit.
export const audits: AuditItem[] = [
  { id: 'AUD-EX-001', supplierId: 'SUP-0012', supplier: 'Titan Industries Ltd', type: 'Site Audit', auditor: 'S. Chen', due: '—', status: 'Awaiting SQM result', grade: '—', pct: 0, scope: 'Supplier quality system', location: 'Plant A', auditDate: '—', findings: [], sqm: { reference: 'SQM-EX-001', sample: 'SR-2024-0139' } },
  { id: 'AUD-2024-040', supplierId: 'SUP-0118', supplier: 'Chemcore Solutions', type: 'ESG Audit', auditor: 'R. Okafor', due: 'Nov 1, 2024', status: 'In Progress', grade: 'C', pct: 55, scope: 'Environmental, social and governance compliance', location: 'Lagos plant, Nigeria', auditDate: 'Oct 8–10, 2024', findings: [
    { id: 'F-01', title: 'Improper hazardous waste disposal', area: 'Environment · Waste', severity: 'Major', evidence: 'Waste manifest missing for 3 shipments; site photos', status: 'CAR raised' },
    { id: 'F-02', title: 'Code of conduct not signed by subcontractors', area: 'Governance', severity: 'Minor', evidence: 'Subcontractor contract review', status: 'Open' },
    { id: 'F-03', title: 'Overtime records exceed policy in two months', area: 'Labour', severity: 'Minor', evidence: 'Timesheet sample, Jun–Jul 2024', status: 'Open' },
  ] },
  { id: 'AUD-2024-044', supplierId: 'SUP-0051', supplier: 'GlobalTech Mfg', type: 'Quality Audit', auditor: 'L. Torres', due: 'Oct 15, 2024', status: 'Pending', grade: '—', pct: 0, scope: 'Quality management system', location: 'Monterrey plant, Mexico', auditDate: 'Oct 15, 2024', findings: [] },
  { id: 'AUD-2024-046', supplierId: 'SUP-0012', supplier: 'Titan Industries', type: 'Financial Review', auditor: 'S. Chen', due: 'Oct 31, 2024', status: 'In Progress', grade: '—', pct: 30, scope: 'Financial stability and credit exposure', location: 'Remote review', auditDate: 'Oct 14–18, 2024', findings: [
    { id: 'F-01', title: 'Debt-to-equity ratio above policy threshold', area: 'Financial health', severity: 'Major', evidence: 'FY2023 audited statements', status: 'Open' },
    { id: 'F-02', title: 'Audited statements submitted late', area: 'Financial reporting', severity: 'Observation', evidence: 'Document submission log', status: 'Open' },
  ] },
  { id: 'AUD-2024-033', supplierId: 'SUP-0067', supplier: 'PrimeParts Co.', type: 'Supplier Quality Audit', auditor: 'J. Kim', due: 'Sep 30, 2024', status: 'Completed', grade: 'A', pct: 100, scope: 'Supplier quality system', location: 'Ohio plant, USA', auditDate: 'Sep 24–26, 2024', findings: [
    { id: 'F-01', title: 'Calibration label missing on one gauge', area: 'Measurement control', severity: 'Observation', evidence: 'Floor inspection photo', status: 'Closed' },
  ] },
  { id: 'AUD-2024-029', supplierId: 'SUP-0103', supplier: 'Nordex Logistics', type: 'Operational Audit', auditor: 'K. Hansen', due: 'Aug 31, 2024', status: 'Completed', grade: 'B+', pct: 100, scope: 'Warehouse and freight operations', location: 'Laem Chabang hub, Thailand', auditDate: 'Aug 26–28, 2024', findings: [
    { id: 'F-01', title: 'Temperature log gaps on two days', area: 'Cold chain', severity: 'Minor', evidence: 'Logger export', status: 'Closed' },
    { id: 'F-02', title: 'Driver training records incomplete', area: 'People', severity: 'Minor', evidence: 'Training matrix', status: 'Closed' },
  ] },
  { id: 'AUD-2024-050', supplierId: 'SUP-0034', supplier: 'Apex Components', type: 'Cybersecurity Audit', auditor: 'M. Patel', due: 'Dec 15, 2024', status: 'Draft', grade: '—', pct: 0, scope: 'Information security controls', location: 'Hsinchu, Taiwan', auditDate: 'Dec 9–13, 2024', findings: [] },
];

export const findAudit = (id: string) => audits.find(audit => audit.id === id);
export function auditSectionOf(type: string): AuditSection {
  if (type === 'Site Audit') return 'site';
  if (type === 'Quality Audit' || type === 'Supplier Quality Audit') return 'quality';
  return type === 'ESG Audit' ? 'esg' : 'other';
}
