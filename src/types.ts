export type Screen =
  | 'dashboard'
  | 'suppliers'
  | 'supplier360'
  | 'onboarding'
  | 'tasks'
  | 'qualification'
  | 'qsl'
  | 'risk'
  | 'performance'
  | 'audit'
  | 'car'
  | 'compliance'
  | 'srm'
  | 'relationship'
  | 'analytics'
  | 'administration';

export type ResidualCarSource = {
  caseId: string; dimension: string; inherent: number; adjustment: number; finalScore: number;
};

export type CarTarget = { carId: string } | { auditId: string };

export type AuditTarget =
  | { kind: 'audit'; auditId: string; findingId?: string }
  | { kind: 'risk'; supplierId: string; caseId: string; dimension: string };

