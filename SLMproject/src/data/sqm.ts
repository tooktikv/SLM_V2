export type SqmTarget =
  | { kind: 'cars' }
  | { kind: 'audits' }
  | { kind: 'risk-assessments' }
  | { kind: 'car'; reference: string }
  | { kind: 'audit'; auditId: string; reference?: string; findingId?: string }
  | { kind: 'risk'; supplierId: string; caseId: string; dimension: string };

// Reserved demo host only. SLM never performs a transaction through these links.
export function mockSqmUrl(target: SqmTarget): string {
  const base = 'https://sqm.example';
  if (target.kind === 'cars' || target.kind === 'audits' || target.kind === 'risk-assessments') return `${base}/${target.kind}`;
  if (target.kind === 'car') return `${base}/cars/${encodeURIComponent(target.reference)}`;
  if (target.kind === 'audit') {
    const url = new URL(`${base}/audits/${encodeURIComponent(target.reference ?? target.auditId)}`);
    if (target.findingId) url.searchParams.set('finding', target.findingId);
    return url.toString();
  }
  const url = new URL(`${base}/risk-assessments/${encodeURIComponent(target.supplierId)}/${encodeURIComponent(target.caseId)}`);
  url.searchParams.set('dimension', target.dimension);
  return url.toString();
}
