import { describe, it } from 'node:test';
import { deepStrictEqual, equal } from 'node:assert/strict';
import { suppliers } from './suppliers.ts';
import { complianceCompanies } from './compliance.ts';
import { audits } from './audits.ts';
import { listCars } from './cars.ts';
import { buildSupplierRiskRows, summarizeProductRisks } from './supplierRisk.ts';

describe('Internal SLM supplier risk aggregation', () => {
  it('uses master categories and source records rather than sample risk counts or supplier display aliases', () => {
    const rows = buildSupplierRiskRows(suppliers, complianceCompanies, audits, listCars());
    const titan = rows.find(row => row.supplier.id === 'SUP-0012')!;
    equal(titan.findings.length, 2);
    equal(titan.openCars.length, 2);
    equal(titan.openCars.some(car => car.id === 'CAR-2024-118'), true);
    equal(titan.residuals.length, 0);
    equal(titan.hasResidual, true);
    const chemcore = rows.find(row => row.supplier.id === 'SUP-0118')!;
    equal(chemcore.findings.length, 3);
    equal(chemcore.documentIssues?.length, 4);
    equal(chemcore.openCars[0].id, 'CAR-2024-112');
    const category = summarizeProductRisks(rows).find(group => group.category === 'Chemicals')!;
    equal(category.total, 1);
    equal(category.atRisk, 1);
    equal(category.dimensions.find(item => item.dimension === 'Audit & Assessment')?.count, 1);
    equal(summarizeProductRisks(rows).reduce((sum, group) => sum + group.total, 0), suppliers.length);
  });

  it('does not turn closed findings, completed CARs or absent source data into risk evidence', () => {
    const master = suppliers.filter(supplier => supplier.id === 'SUP-0067' || supplier.id === 'SUP-0139');
    const rows = buildSupplierRiskRows(master, [], audits, listCars());
    const prime = rows[0];
    equal(prime.documentIssues, undefined);
    equal(prime.hasResidual, false);
    equal(prime.findings.length, 0);
    deepStrictEqual(prime.dimensions, []);
    equal(prime.atRisk, false);
    equal(rows[1].openCars.length, 0);
    equal(rows[1].atRisk, true);
    const category = summarizeProductRisks(rows).find(group => group.category === 'Mechanical')!;
    equal(category.atRisk, 0);
  });

  it('recomputes category and dimension counts from the selected records and latest CAR snapshot', () => {
    const master = suppliers.filter(supplier => supplier.category === 'Packaging');
    const closedCars = listCars().map(car => ({ ...car, status: 'Completed' }));
    const rows = buildSupplierRiskRows(master, complianceCompanies, audits, closedCars);
    const groups = summarizeProductRisks(rows);
    equal(groups.length, 1);
    equal(groups[0].total, 2);
    equal(groups[0].atRisk, 2);
    equal(groups[0].high, 1);
    equal(groups[0].dimensions.find(item => item.dimension === 'CAR / CAP')?.count, 0);
  });
});
