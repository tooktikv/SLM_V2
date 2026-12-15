import { describe, it } from 'node:test';
import { deepStrictEqual, equal } from 'node:assert';
import { getSupplyAssurance, uniqueFailedGrs, type FailedGr } from './performance.ts';

describe('Ensure Supply data', () => {
  it('distinguishes an unavailable supplier from a round with no failed GRs', () => {
    equal(getSupplyAssurance('SUP-0034'), undefined);
    const data = getSupplyAssurance('SUP-0067');
    equal(data?.failedGrCount, 0);
    deepStrictEqual(data && uniqueFailedGrs(data.failedGrs), { rows: [] });
  });

  it('shows a repeated GR once and reports conflicting details rather than inventing results', () => {
    const gr: FailedGr = {
      grNumber: 'GR-1', poNumber: 'PO-1', poLine: '10', dueDate: '2026-09-10', receivedDate: '2026-09-20',
      requiredQuantity: 100, receivedQuantity: 60, unit: 'pieces', onTimeResult: 'Late', inFullResult: 'Short', otifResult: 'Fail',
    };
    deepStrictEqual(uniqueFailedGrs([gr, { ...gr }]), { rows: [gr] });
    deepStrictEqual(uniqueFailedGrs([gr, { ...gr, otifResult: 'Pass' }]), { rows: [], conflict: 'GR-1' });
  });
});
