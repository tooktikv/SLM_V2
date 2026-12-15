import { suppliers, type Supplier } from './suppliers';

// MOCK: per-category risk strength until the risk provider is connected. A higher score means a stronger supplier.
export const riskCategories = ['Financial', 'Operational', 'Quality', 'Delivery', 'Cybersecurity', 'ESG', 'Regulatory', 'Geopolitical'] as const;

export const riskScoreOf = (risk: string) => (risk === 'Critical' ? 78 : risk === 'High Risk' ? 68 : risk === 'Medium Risk' ? 46 : 24);

// Offsets from the supplier's overall strength (100 - risk score) per category; each row sums to zero.
const offsets: Record<string, number[]> = {
  'SUP-0012': [10, -14, 6, 0, 22, -4, -8, -12],
  'SUP-0034': [14, -4, 0, 2, -6, 10, -8, -8],
  'SUP-0051': [18, 4, -10, -2, -14, 2, 2, 0],
  'SUP-0067': [4, 2, 6, 4, -2, -6, -4, -4],
  'SUP-0089': [-10, -4, 0, -6, 12, 4, 6, -2],
  'SUP-0103': [2, 6, 2, 10, -4, -6, 0, -10],
  'SUP-0118': [10, -6, -8, -2, 22, -14, 6, -8],
  'SUP-0124': [4, 6, 4, 4, -4, -2, -2, -10],
  'SUP-0139': [-2, 4, 2, 0, -2, -6, 6, -2],
  'SUP-0142': [-14, -12, 14, -6, 16, 12, -10, 0],
};

const clamp = (value: number) => Math.min(100, Math.max(0, value));

// Strength per category, in the order of riskCategories.
export const strengthsOf = (supplier: Supplier): number[] => riskCategories.map((_, index) => clamp(100 - riskScoreOf(supplier.risk) + (offsets[supplier.id]?.[index] ?? 0)));

export const portfolioStrengths = (): number[] => riskCategories.map((_, index) => Math.round(suppliers.reduce((total, item) => total + strengthsOf(item)[index], 0) / suppliers.length));

export type RiskLevel = 'Low Risk' | 'Medium Risk' | 'High Risk' | 'Critical';
export const riskLevelOf = (strength: number): RiskLevel => (strength >= 70 ? 'Low Risk' : strength >= 50 ? 'Medium Risk' : strength >= 30 ? 'High Risk' : 'Critical');

// Letter grade of the financial strength score.
const grades: [number, string][] = [[85, 'AA'], [75, 'A'], [65, 'BBB'], [55, 'BB'], [45, 'B'], [30, 'CCC']];
export const financialGradeOf = (strength: number) => grades.find(([min]) => strength >= min)?.[1] ?? 'CC';

export type FinancialIndicators = { outlook: 'Positive' | 'Stable' | 'Negative'; debtToEquity: string; currentRatio: string; revenueTrend: string; payment: string; reviewed: string };

export const financialIndicators: Record<string, FinancialIndicators> = {
  'SUP-0012': { outlook: 'Negative', debtToEquity: '3.2x', currentRatio: '0.9', revenueTrend: '-6.4% year on year', payment: '12 days beyond terms', reviewed: 'Sep 2, 2024' },
  'SUP-0034': { outlook: 'Stable', debtToEquity: '1.1x', currentRatio: '1.8', revenueTrend: '+9.1% year on year', payment: 'Within terms', reviewed: 'Aug 28, 2024' },
  'SUP-0051': { outlook: 'Stable', debtToEquity: '0.8x', currentRatio: '2.1', revenueTrend: '+4.2% year on year', payment: 'Within terms', reviewed: 'Sep 1, 2024' },
  'SUP-0067': { outlook: 'Stable', debtToEquity: '0.5x', currentRatio: '2.6', revenueTrend: '+6.8% year on year', payment: 'Within terms', reviewed: 'Aug 15, 2024' },
  'SUP-0089': { outlook: 'Stable', debtToEquity: '1.4x', currentRatio: '1.5', revenueTrend: '+12.3% year on year', payment: 'No payment history', reviewed: 'Sep 6, 2024' },
  'SUP-0103': { outlook: 'Positive', debtToEquity: '0.7x', currentRatio: '2.3', revenueTrend: '+8.5% year on year', payment: 'Within terms', reviewed: 'Jul 30, 2024' },
  'SUP-0118': { outlook: 'Stable', debtToEquity: '1.9x', currentRatio: '1.2', revenueTrend: '+2.1% year on year', payment: '5 days beyond terms', reviewed: 'Sep 3, 2024' },
  'SUP-0124': { outlook: 'Positive', debtToEquity: '0.6x', currentRatio: '2.5', revenueTrend: '+10.2% year on year', payment: 'Within terms', reviewed: 'Aug 20, 2024' },
  'SUP-0139': { outlook: 'Stable', debtToEquity: '1.0x', currentRatio: '1.7', revenueTrend: '+3.6% year on year', payment: 'Within terms', reviewed: 'Aug 10, 2024' },
  'SUP-0142': { outlook: 'Negative', debtToEquity: '2.8x', currentRatio: '0.8', revenueTrend: '-11.2% year on year', payment: '21 days beyond terms', reviewed: 'Jul 12, 2024' },
};
