import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mockSqmUrl } from './sqm.ts';

describe('Contextual mock SQM links', () => {
  it('opens the source audit or SQM reference and preserves an exact finding without changing the route', () => {
    const audit = new URL(mockSqmUrl({ kind: 'audit', auditId: 'AUD-EX-001', reference: 'SQM-EX-001', findingId: 'F/01 & follow-up' }));
    assert.equal(audit.pathname, '/audits/SQM-EX-001');
    assert.equal(audit.searchParams.get('finding'), 'F/01 & follow-up');
    const withoutReference = new URL(mockSqmUrl({ kind: 'audit', auditId: 'AUD-2024-040' }));
    assert.equal(withoutReference.pathname, '/audits/AUD-2024-040');
    const car = new URL(mockSqmUrl({ kind: 'car', reference: 'SQM/CAR #142' }));
    assert.equal(car.pathname, '/cars/SQM%2FCAR%20%23142');
    assert.equal(car.hash, '');
    assert.equal(audit.origin, 'https://sqm.example');
  });

  it('links every assessment by supplier, case and dimension, even without a CAR reference', () => {
    const source = { kind: 'risk' as const, supplierId: 'SUP-0034', caseId: 'NC0001', dimension: 'Food Quality & Safety' };
    const assessment = new URL(mockSqmUrl(source));
    assert.equal(assessment.pathname, '/risk-assessments/SUP-0034/NC0001');
    assert.equal(assessment.searchParams.get('dimension'), source.dimension);
    assert.notEqual(mockSqmUrl(source), mockSqmUrl({ ...source, supplierId: 'SUP-0012' }));
    assert.notEqual(mockSqmUrl(source), mockSqmUrl({ ...source, caseId: 'NC0002' }));
    assert.notEqual(mockSqmUrl(source), mockSqmUrl({ ...source, dimension: 'Climate Change' }));
  });
});
