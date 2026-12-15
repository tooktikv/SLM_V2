import type { Supplier } from './suppliers.ts';
import type { ComplianceCompany } from './compliance.ts';
import { needsAttention } from './compliance.ts';
import type { AuditItem } from './audits.ts';
import type { Car } from './cars.ts';
import { supplierPortalRiskResults } from './portalRisk.ts';

export const riskDimensions = ['Qualification', 'Documents', 'Audit & Assessment', 'CAR / CAP', 'Residual Risk'] as const;
export type RiskDimension = typeof riskDimensions[number];

// Report existing SLM flags and received results, without inventing a combined score.
export function buildSupplierRiskRows(master: readonly Supplier[], compliance: readonly ComplianceCompany[], audits: readonly AuditItem[], cars: readonly Car[]) {
  return master.map(supplier => {
    const qualification = supplier.qualificationStatus;
    const documents = compliance.find(company => company.id === supplier.id)?.items.filter(item => item.group === 'Documents');
    const documentIssues = documents?.filter(needsAttention);
    const findings = audits.filter(audit => audit.supplierId === supplier.id).flatMap(audit =>
      audit.findings.filter(finding => finding.status !== 'Closed').map(finding => ({ audit, finding })),
    );
    const openCars = cars.filter(car => car.supplier === supplier.name && car.status !== 'Completed' && car.status !== 'Closed' && car.sqm.stage !== 'Closed');
    const riskResults = supplierPortalRiskResults(supplier.id);
    const hasResidual = riskResults.some(result => result.residual !== undefined);
    const residuals = riskResults.filter(result => result.residual?.level === 'High' || result.residual?.level === 'Medium');
    const dimensions: RiskDimension[] = [];
    if (qualification === 'Pending' || qualification === 'Expired' || qualification === 'Rejected') dimensions.push('Qualification');
    if (documentIssues?.length) dimensions.push('Documents');
    if (findings.length) dimensions.push('Audit & Assessment');
    if (openCars.length) dimensions.push('CAR / CAP');
    if (residuals.length) dimensions.push('Residual Risk');
    return {
      supplier, qualification, documentIssues, findings, openCars, residuals, hasResidual, dimensions,
      atRisk: ['Critical', 'High Risk', 'Medium Risk'].includes(supplier.risk) || dimensions.length > 0,
    };
  });
}

export type SupplierRiskRow = ReturnType<typeof buildSupplierRiskRows>[number];

export function summarizeProductRisks(rows: readonly SupplierRiskRow[]) {
  return [...new Set(rows.map(row => row.supplier.category))].sort().map(category => {
    const group = rows.filter(row => row.supplier.category === category);
    return {
      category,
      total: group.length,
      atRisk: group.filter(row => row.atRisk).length,
      high: group.filter(row => row.supplier.risk === 'Critical' || row.supplier.risk === 'High Risk').length,
      dimensions: riskDimensions.map(dimension => ({ dimension, count: group.filter(row => row.dimensions.includes(dimension)).length })),
    };
  });
}
