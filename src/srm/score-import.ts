export const scoreColumns = [
  ['Cost Competitiveness', 'costScore'],
  ['Quality', 'qualityScore'],
  ['Supply Assurance', 'supplyScore'],
  ['Innovation', 'innovationScore'],
  ['Sustainability', 'sustainabilityScore'],
] as const;

export const scoreHeaders = ['Tax ID', 'Quarter', ...scoreColumns.map(([label]) => label)];
export type ImportedScores = {
  period: string; costScore: number; qualityScore: number;
  supplyScore?: number; innovationScore?: number; sustainabilityScore?: number;
};
const normalize = (value: unknown) => String(value ?? '').trim().toLowerCase();
export function validateScores(rows: unknown[][], taxId: string) {
  const header = rows[0]?.map(normalize) ?? [];
  const errors: string[] = [];
  const entries: ImportedScores[] = [];
  const required = scoreHeaders.slice(0, 4);
  if (required.some(name => header.filter(cell => cell === normalize(name)).length !== 1)) {
    return { entries, errors: [`Row 1: include each required column once: ${required.join(', ')}.`] };
  }
  const seen = new Set<string>();
  rows.slice(1).forEach((row, index) => {
    if (row.every(value => !normalize(value))) return;
    const at = (name: string) => row[header.indexOf(normalize(name))];
    const period = String(at('Quarter') ?? '').trim().toUpperCase();
    const rowErrors: string[] = [];
    if (normalize(at('Tax ID')) !== normalize(taxId)) rowErrors.push('Tax ID is not linked to the demo supplier');
    if (!/^20\d\d Q[1-4]$/.test(period)) rowErrors.push('Quarter must use YYYY Q1–Q4');
    if (seen.has(period)) rowErrors.push('Duplicate Tax ID and quarter');
    seen.add(period);
    const scores: Partial<ImportedScores> = {};
    for (const [label, key] of scoreColumns) {
      const value = at(label);
      if ((value == null || value === '') && !required.includes(label)) continue;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 20) rowErrors.push(`${label} must be a numeric score from 0 to 20`);
      else scores[key] = value;
    }
    if (rowErrors.length) errors.push(`Row ${index + 2}: ${rowErrors.join('; ')}.`);
    else entries.push({ period, ...scores } as ImportedScores);
  });
  if (!entries.length && !errors.length) errors.push('The workbook has no score rows.');
  return { entries, errors };
}
