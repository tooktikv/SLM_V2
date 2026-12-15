const dimensions = ['Climate Change', 'Responsible Sourcing', 'Employee Wellbeing', 'Human Rights', 'Food Quality & Safety', 'Business Ethics'];

// Demo results represent inherent risk calculated by Supplier Portal from supplier pre-screening responses.
// SLM displays the received scores and levels; no live Supplier Portal integration is connected yet.
// Portal uses the customer's Inherent Risk criteria spreadsheet to calculate questionnaire results.
// A result that remains High is sent to SQM for automatic CAR creation and supplier CAP submission.
// SQM returns response/review results to Portal and SLM; SLM stores them, but CAP review/approval is in SQM.
const portalResults = [
  { caseId: 'NC0002', supplierId: 'SUP-0012', scores: [13, 15, 15, 11, 11, 9], received: '2 Dec 2026 · 09:45 ICT' },
  { caseId: 'NC0001', supplierId: 'SUP-0034', scores: [8, 11, 8, 7, 10, 7], received: '2 Dec 2026 · 10:15 ICT' },
] as const;
const portalLevels = [
  ['High', 'High', 'High', 'Medium', 'High', 'High'],
  ['Medium', 'Medium', 'Medium', 'Medium', 'High', 'Medium'],
] as const;

// Demo questionnaire responses/results come from Portal; CAR/CAP stage comes from the linked SQM record.
export const residualResults = portalResults.flatMap((result, caseIndex) =>
  dimensions.flatMap((dimension, index) => {
    if (portalLevels[caseIndex][index] !== 'High') return [];
    const reviewed = result.caseId === 'NC0001' || index === 0;
    if (!reviewed) return [];
    return [{
      ...result, dimension, inherent: result.scores[index],
      response: index === 0
        ? { submitted: '3 Dec 2026 · 09:00 ICT', question: 'How does your company manage climate-related risks?', answer: 'We monitor climate risks and maintain a business continuity plan.', finalScore: 4, level: 'Low', followUp: 'No CAR / CAP required' }
        : { submitted: '3 Dec 2026 · 10:30 ICT', question: 'How does your company manage food quality and safety risks?', answer: 'We perform quality checks; further improvements are being planned.', finalScore: 10, level: 'High', followUp: 'Awaiting CAP review in SQM' },
    }];
  }),
);

export function supplierPortalRiskResults(supplierId: string) {
  return portalResults.flatMap((result, caseIndex) => result.supplierId !== supplierId ? [] :
    dimensions.map((dimension, index) => {
      const residual = residualResults.find(row => row.supplierId === supplierId && row.caseId === result.caseId && row.dimension === dimension);
      return {
        caseId: result.caseId, dimension,
        inherent: { score: result.scores[index], level: portalLevels[caseIndex][index] },
        residual: residual ? { score: residual.response.finalScore, level: residual.response.level } : undefined,
      };
    }),
  );
}
