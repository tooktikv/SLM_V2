import { deepStrictEqual, match } from 'node:assert/strict';
import { test } from 'node:test';
import { scoreHeaders, validateScores } from './score-import.ts';

test('imports scores exactly as CPF supplied them, including zero and optional scores', () => {
  const result = validateScores([scoreHeaders, ['TAX-001', '2026 Q2', 14.22, 0, 18]], 'TAX-001');
  deepStrictEqual(result, { errors: [], entries: [{ period: '2026 Q2', costScore: 14.22, qualityScore: 0, supplyScore: 18 }] });
});

test('reports row numbers for mismatched suppliers, missing scores and duplicate quarters', () => {
  const result = validateScores([scoreHeaders, ['TAX-002', '2026 Q2', 15, null], ['TAX-001', '2026 Q2', 21, 16]], 'TAX-001');
  deepStrictEqual(result.entries, []);
  match(result.errors[0], /^Row 2:.*Tax ID.*Quality/);
  match(result.errors[1], /^Row 3:.*Duplicate.*Cost/);
});
