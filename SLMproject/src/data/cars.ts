import { useSyncExternalStore } from 'react';
import { suppliers } from './suppliers.ts';
import { getSourcing } from '../sourcing/service.ts';
import { mockSqmUrl } from './sqm.ts';
import type { ResidualCarSource } from '../types.ts';

type CapStatus = 'Awaiting supplier' | 'Under review' | 'Revision requested' | 'Approved' | 'Rejected';
export const sqmStages = ['Awaiting SQM reference', 'Awaiting supplier response', 'Awaiting CAP review', 'Revision requested', 'CAP approved', 'CAP rejected', 'Closed'] as const;
export type SqmStage = typeof sqmStages[number];
export type SqmResult = {
  eventId: string; reference: string; capReference?: string; stage: SqmStage; receivedAt: string;
  respondedAt?: string; summary: string; capStatus: CapStatus; carStatus: string;
  review?: { decision: 'Approved' | 'Revision requested' | 'Rejected'; by: string; at: string; comment: string };
};
type SqmCase = {
  reference?: string; capReference?: string; stage: SqmStage; url: string;
  respondedAt?: string; receivedAt?: string; review?: SqmResult['review']; history: SqmResult[];
};
export type Car = {
  residual?: ResidualCarSource;
  evidenceRejection?: string;
  mockCap?: { targetDate: string; evidenceName: string };
  sqm: SqmCase;
  id: string;
  supplier: string;
  issue: string;
  severity: string;
  owner: string;
  due: string;
  status: string;
  rootCause: string;
  action: string;
  evidence: string;
  verification: string;
  audit: string;
  finding?: string;
  stage: number;
  cap: { status: CapStatus; due: string; submitted: string; reviewer: string; preventive: string };
};
class CarError extends Error {}

// Supplier Portal calculates questionnaire risk using the customer's Inherent Risk criteria spreadsheet.
// If the result remains High, Portal sends the result to SQM, which auto-creates the CAR.
// Suppliers respond/submit CAP in SQM; SQM returns response/results to Supplier Portal and SLM.
// SLM retains the received results/history. ALL CAR/CAP creation, response, review and approval take place in SQM,
// including audit-origin cases. These fixtures and links are demos, not a live SQM integration.
const initialCars: Omit<Car, 'sqm'>[] = [
  {
    id: 'CAR-0142', supplier: 'Apex Components Inc', issue: 'ปรับปรุงการติดตามผลตรวจคุณภาพสินค้า',
    severity: 'High', owner: 'M. Patel', due: 'Dec 18, 2026', status: 'In Progress',
    rootCause: 'บันทึกการตรวจสอบไม่ครบในบางรอบ', action: 'เพิ่มการสุ่มตรวจรายสัปดาห์และบันทึกผลในทะเบียนตรวจสินค้า',
    evidence: 'Pending', verification: 'Pending', audit: '—', stage: 2,
    residual: { caseId: 'NC0001', dimension: 'Food Quality & Safety', inherent: 10, adjustment: 0, finalScore: 10 },
    cap: { status: 'Under review', due: 'Dec 18, 2026', submitted: 'Dec 4, 2026', reviewer: 'M. Patel', preventive: 'กำหนดผู้ตรวจทวนบันทึกทุกสัปดาห์' },
    mockCap: { targetDate: 'Dec 18, 2026', evidenceName: 'Quality inspection checklist.pdf' },
  },
  { id: 'CAR-2024-121', supplier: 'Titan Industries Ltd', issue: 'Incoming material hardness below approved specification', severity: 'Critical', owner: 'S. Chen', due: 'Sep 20, 2024', status: 'Open', rootCause: 'Raw material lot variation under investigation', action: 'Contain affected lots and complete 8D analysis', evidence: 'Pending', verification: 'Pending', audit: 'AUD-2024-031', stage: 2, cap: { status: 'Awaiting supplier', due: 'Sep 27, 2024', submitted: '—', reviewer: 'S. Chen', preventive: '—' } },
  { id: 'CAR-2024-118', supplier: 'Titan Industries Ltd', issue: 'Batch QC-4411 — 12% defect rate on M8 bolts', severity: 'High', owner: 'S. Chen', due: 'Sep 25, 2024', status: 'Overdue', rootCause: 'Machine calibration drift (Press #3)', action: 'Recalibrate press and re-inspect stock', evidence: 'Pending', verification: 'Pending', audit: 'AUD-2024-022', stage: 3, cap: { status: 'Approved', due: 'Jul 15, 2024', submitted: 'Jul 12, 2024', reviewer: 'S. Chen', preventive: 'Add weekly calibration check to the maintenance schedule' } },
  { id: 'CAR-2024-112', supplier: 'Chemcore Solutions', issue: 'ESG audit finding: improper hazardous waste disposal', severity: 'Critical', owner: 'R. Okafor', due: 'Nov 1, 2024', status: 'Open', rootCause: '—', action: '—', evidence: '—', verification: '—', audit: 'AUD-2024-040', finding: 'F-01', stage: 2, cap: { status: 'Awaiting supplier', due: 'Oct 15, 2024', submitted: '—', reviewer: 'R. Okafor', preventive: '—' } },
  { id: 'CAR-2024-105', supplier: 'Apex Components Inc', issue: 'Late delivery — 4 shipments more than 5 days overdue', severity: 'Medium', owner: 'M. Patel', due: 'Oct 10, 2024', status: 'In Progress', rootCause: 'Logistics partner capacity issues', action: 'Evaluate new logistics partner and update SLA', evidence: 'Uploaded', verification: 'Pending', audit: 'AUD-2024-035', stage: 3, cap: { status: 'Approved', due: 'Sep 20, 2024', submitted: 'Sep 18, 2024', reviewer: 'M. Patel', preventive: 'Quarterly logistics partner capacity review' } },
  { id: 'CAR-2024-099', supplier: 'GlobalTech Manufacturing', issue: 'ISO 14001 non-conformance — wastewater treatment', severity: 'High', owner: 'L. Torres', due: 'Sep 30, 2024', status: 'In Progress', rootCause: 'Drainage system failure, awaiting repair', action: 'Repair drainage and retrain operators', evidence: 'Partial', verification: 'Pending', audit: 'AUD-2024-028', stage: 2, cap: { status: 'Revision requested', due: 'Sep 15, 2024', submitted: 'Sep 12, 2024', reviewer: 'L. Torres', preventive: 'Quarterly operator training on wastewater procedures' } },
  { id: 'CAR-2024-091', supplier: 'BlueSky Plastics', issue: 'Material specification deviation — PP grade substitution', severity: 'Medium', owner: 'S. Chen', due: 'Aug 30, 2024', status: 'Completed', rootCause: 'Procurement error — wrong part number in PO', action: 'Updated PO template and added QA gate', evidence: 'Uploaded', verification: 'Verified', audit: 'AUD-2024-017', stage: 5, cap: { status: 'Approved', due: 'Aug 10, 2024', submitted: 'Aug 8, 2024', reviewer: 'S. Chen', preventive: 'Mandatory part-number check at PO approval' } },
];

function demoSnapshot(car: Omit<Car, 'sqm'>): Car {
  const stage: SqmStage = car.status === 'Completed' ? 'Closed' : ({
    'Awaiting supplier': 'Awaiting supplier response', 'Under review': 'Awaiting CAP review',
    'Revision requested': 'Revision requested', Approved: 'CAP approved', Rejected: 'CAP rejected',
  } as const)[car.cap.status];
  const reference = `SQM-${car.id}`;
  const receivedAt = '2026-12-04T03:45:00Z';
  return { ...structuredClone(car), sqm: {
    reference, capReference: car.cap.submitted === '—' ? undefined : `SQM-CAP-${car.id.slice(4)}`,
    stage, url: mockSqmUrl({ kind: 'car', reference }),
    respondedAt: car.cap.submitted === '—' ? undefined : car.cap.submitted, receivedAt,
    history: [...(car.residual ? [{
      eventId: `demo-created-${car.id}`, reference, stage: 'Awaiting supplier response' as const,
      receivedAt: '2026-12-03T03:35:00Z', capStatus: 'Awaiting supplier' as const, carStatus: 'Open',
      summary: 'CAR auto-created in SQM from High residual risk',
    }] : []), {
      eventId: `demo-${car.id}`, reference, stage, receivedAt, capStatus: car.cap.status, carStatus: car.status,
      summary: car.residual ? 'Supplier submitted CAP in SQM; awaiting review' : 'CAR / CAP status received from SQM',
    }],
  } };
}

let records: Car[] = initialCars.map(demoSnapshot);
let revision = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const notify = () => { revision += 1; listeners.forEach(listener => listener()); };
export const useCars = () => useSyncExternalStore(subscribe, () => revision);
export const listCars = () => records;
export const listAuditCars = (auditId: string) => records.filter(car => car.audit === auditId);
export const findFindingCar = (auditId: string, findingId: string) => records.find(car => car.audit === auditId && car.finding === findingId);
export function findRiskCar(supplierId: string, caseId: string, dimension: string): Car | undefined {
  const supplier = suppliers.find(item => item.id === supplierId);
  return supplier ? records.find(car => car.supplier === supplier.name && car.residual?.caseId === caseId && car.residual.dimension === dimension) : undefined;
}

export function resetCars() {
  records = initialCars.map(demoSnapshot);
  notify();
}

export function capReviewOwner(car: Car) {
  const supplier = suppliers.find(item => item.name === car.supplier);
  return supplier ? getSourcing(supplier.id)?.assignee ?? supplier.owner : car.owner;
}

// Future inbound adapter seam only: no SLM UI may manufacture a CAP review decision.
// The backend must authenticate SQM callbacks and persist this event log; this demo stores it in memory.
export function receiveSqmResult(id: string, result: SqmResult): void {
  const car = records.find(item => item.id === id);
  if (!car) throw new CarError('CAR not found');
  if (!result.eventId.trim() || !result.reference.trim() || !Number.isFinite(Date.parse(result.receivedAt))) throw new CarError('Invalid SQM result');
  if (car.sqm.reference && car.sqm.reference !== result.reference) throw new CarError('SQM reference does not match this CAR');
  if (car.sqm.history.some(item => item.eventId === result.eventId)) return;
  const event = structuredClone(result);
  const history = [...car.sqm.history, event];
  const latest = !car.sqm.receivedAt || Date.parse(result.receivedAt) >= Date.parse(car.sqm.receivedAt);
  records = records.map(item => item.id !== id ? item : latest ? {
    ...item, status: result.carStatus, cap: { ...item.cap, status: result.capStatus, submitted: result.respondedAt ?? item.cap.submitted, reviewer: result.review?.by ?? item.cap.reviewer },
    sqm: {
      reference: result.reference, capReference: result.capReference ?? item.sqm.capReference, stage: result.stage,
      url: mockSqmUrl({ kind: 'car', reference: result.reference }),
      respondedAt: result.respondedAt ?? item.sqm.respondedAt, receivedAt: result.receivedAt,
      review: event.review ?? item.sqm.review, history,
    },
  } : { ...item, sqm: { ...item.sqm, history } });
  notify();
}
