import { describe, it } from 'node:test';
import { deepStrictEqual, equal } from 'node:assert/strict';
import { supplierPortalRiskResults } from './portalRisk.ts';

describe('Supplier Portal risk results', () => {
  it('keeps each supplier and case isolated and does not invent missing residual scores', () => {
    const titan = supplierPortalRiskResults('SUP-0012');
    equal(titan.length, 6);
    deepStrictEqual(titan[0].residual, { score: 4, level: 'Low' });
    equal(titan[1].residual, undefined);
    equal(titan.every(row => row.caseId === 'NC0002'), true);
    const apex = supplierPortalRiskResults('SUP-0034');
    deepStrictEqual(apex[4].residual, { score: 10, level: 'High' });
    equal(apex.every(row => row.caseId === 'NC0001'), true);
    deepStrictEqual(supplierPortalRiskResults('SUP-0067'), []);
  });
});
