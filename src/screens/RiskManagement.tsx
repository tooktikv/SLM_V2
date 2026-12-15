import { useState } from 'react';
import Header from '../components/Header';
import StatusBadge from '../components/StatusBadge';
import ExportButton from '../components/ExportButton';
import { suppliers } from '../data/suppliers';
import { complianceCompanies } from '../data/compliance';
import { audits } from '../data/audits';
import { listCars, useCars } from '../data/cars';
import { buildSupplierRiskRows, riskDimensions, summarizeProductRisks, type RiskDimension } from '../data/supplierRisk';
import { useNavigation } from '../NavigationContext';
import { useT } from '../i18n';
import { Badge, Button, Card, CardBody, CardHeader, DetailGrid, EmptyState, Grid, HeadRow, KpiCard, KpiGrid, Modal, Page, PageContent, SearchInput, Select, Table, TableContainer, Td, Th, Toolbar, Tr, cx, type Tone } from '../components/ui';

const riskLevels: { level: string; label: string; tone: Tone; bar: string; cell: string }[] = [
  { level: 'Critical', label: 'Critical', tone: 'danger', bar: 'bg-danger-700', cell: 'bg-danger-700 text-white' },
  { level: 'High Risk', label: 'High', tone: 'danger', bar: 'bg-danger-500', cell: 'bg-danger-500 text-white' },
  { level: 'Medium Risk', label: 'Medium', tone: 'warning', bar: 'bg-warning-500', cell: 'bg-warning-200 text-ink' },
  { level: 'Low Risk', label: 'Low', tone: 'success', bar: 'bg-success-500', cell: 'bg-success-200 text-ink' },
];

export default function RiskManagement() {
  const t = useT();
  const { openSupplier, openAudit, openCar } = useNavigation();
  useCars();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [dimension, setDimension] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const rows = buildSupplierRiskRows(suppliers, complianceCompanies, audits, listCars());
  const categories = [...new Set(suppliers.map(supplier => supplier.category))].sort();
  const filtered = rows.filter(row =>
    (!category || row.supplier.category === category)
    && (!level || row.supplier.risk === level)
    && (!dimension || row.dimensions.some(item => item === dimension))
    && [row.supplier.name, row.supplier.id, row.supplier.category, ...(row.supplier.productTypes ?? []), row.supplier.owner].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  );
  const summary = summarizeProductRisks(filtered);
  const listed = filtered.filter(row => row.atRisk).sort((a, b) => {
    const levels = riskLevels.map(item => item.level);
    return levels.indexOf(a.supplier.risk) - levels.indexOf(b.supplier.risk) || b.dimensions.length - a.dimensions.length || a.supplier.name.localeCompare(b.supplier.name);
  });
  const selected = rows.find(row => row.supplier.id === selectedId);
  const totalFor = (key: RiskDimension) => filtered.filter(row => row.dimensions.includes(key)).length;
  const columns = ['Supplier', 'Product category', 'Risk level', 'Qualification', 'Documents', 'Audit findings', 'Open CAR / CAP', 'Elevated residual results', 'Owner'];
  const exportRows = listed.map(row => [
    row.supplier.name, row.supplier.category, row.supplier.risk, row.qualification ?? 'No data',
    row.documentIssues?.length ?? 'No data', row.findings.length, row.openCars.length, row.hasResidual ? row.residuals.length : 'No data', row.supplier.owner,
  ]);
  const signalCount = (count: number | undefined) => count === undefined
    ? <span className="text-caption text-ink-muted">{t('No data')}</span>
    : <Badge small tone={count ? 'warning' : 'neutral'}>{count}</Badge>;

  return (
    <Page>
      <Header breadcrumb={['Monitor', 'Risk Management']} title="Risk Overview" />
      <PageContent>
        <p className="text-caption text-ink-muted">{t('Consolidated internal SLM risk signals by supplier product category. Filters apply to all summaries and supplier records.')}</p>
        <KpiGrid cols={5}>
          {riskLevels.map(item => <KpiCard key={item.level} label={item.level} value={filtered.filter(row => row.supplier.risk === item.level).length} note="Supplier master risk level" tone={item.tone} />)}
          <KpiCard label="Suppliers with risk" value={listed.length} note="Unique suppliers, not issue counts" tone="brand" />
        </KpiGrid>

        <Grid cols={3}>
          <Card>
            <CardHeader title="Risk by product category" />
            <CardBody>
              <div className="space-y-3">
                {summary.map(group => (
                  <div key={group.category}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-caption">
                      <span className="text-ink-soft">{t(group.category)}</span>
                      <span className="font-semibold tabular-nums text-ink">{group.atRisk} / {group.total}</span>
                    </div>
                    <div role="img" aria-label={`${t(group.category)}: ${riskLevels.map(item => `${t(item.label)} ${filtered.filter(row => row.supplier.category === group.category && row.supplier.risk === item.level).length}`).join(', ')}`} className="flex h-2 overflow-hidden rounded-full bg-sunken">
                      {riskLevels.map(item => {
                        const count = filtered.filter(row => row.supplier.category === group.category && row.supplier.risk === item.level).length;
                        return <div key={item.level} className={item.bar} style={{ width: `${count / group.total * 100}%` }} />;
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {summary.length === 0 && <EmptyState title="No suppliers match these filters" />}
              <p className="mt-3 text-caption text-ink-muted">{t('At-risk suppliers / total suppliers. Bars show supplier master risk levels.')}</p>
              <div className="mt-3 flex flex-wrap gap-3 border-t border-line-subtle pt-3">
                {riskLevels.map(item => <span key={item.level} className="flex items-center gap-1.5 text-caption text-ink-muted"><span aria-hidden="true" className={cx('h-2.5 w-2.5 rounded-sm', item.bar)} />{t(item.label)}</span>)}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Risk Heatmap" description="Unique suppliers per dimension and master risk level" />
            <CardBody>
              <div className="grid grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))] gap-1">
                <span />
                {riskLevels.map(item => <div key={item.level} className="flex items-end justify-center pb-1 text-center text-micro text-ink-muted">{t(item.label)}</div>)}
                {riskDimensions.map(item => (
                  <div key={item} className="contents">
                    <div className="flex min-h-10 items-center text-micro text-ink-muted">{t(item)}</div>
                    {riskLevels.map(risk => {
                      const count = filtered.filter(row => row.dimensions.includes(item) && row.supplier.risk === risk.level).length;
                      return <div key={risk.level} role="img" aria-label={`${t(item)} · ${t(risk.label)}: ${count}`} className={cx('flex min-h-10 items-center justify-center rounded-sm text-caption font-semibold tabular-nums', count ? risk.cell : 'bg-sunken text-ink-muted')}>{count}</div>;
                    })}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line-subtle pt-3">
                {riskDimensions.map(item => <Badge key={item} small tone={totalFor(item) ? 'warning' : 'neutral'}>{t(item)} · {totalFor(item)}</Badge>)}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Top Risk Suppliers" />
            <CardBody className="space-y-1 p-3">
              {listed.slice(0, 5).map(row => (
                <button key={row.supplier.id} type="button" onClick={() => setSelectedId(row.supplier.id)} className="flex w-full items-center gap-3 rounded-control p-2 text-left transition-colors hover:bg-canvas">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-medium text-ink">{row.supplier.name}</div>
                    <div className="text-caption text-ink-muted">{t(row.supplier.category)} · {row.supplier.owner}</div>
                  </div>
                  <StatusBadge status={row.supplier.risk} small />
                </button>
              ))}
              {listed.length === 0 && <EmptyState title="No suppliers with risk in this scope" />}
            </CardBody>
          </Card>
        </Grid>

        <Card className="overflow-hidden">
          <div className="border-b border-line-subtle p-4">
            <Toolbar title="Suppliers with risk" description="Includes suppliers above Low Risk or with unresolved SLM signals. Missing data is not counted as a confirmed risk." actions={<>
              <ExportButton filename="slm-supplier-risk-by-category" columns={columns} rows={exportRows} />
              <Button variant="ghost" disabled={!search && !category && !level && !dimension} onClick={() => { setSearch(''); setCategory(''); setLevel(''); setDimension(''); }}>Reset all filters</Button>
            </>}>
              <SearchInput placeholder="Search supplier, product or owner" value={search} onChange={event => setSearch(event.target.value)} />
              <Select key="level" aria-label="Risk level" value={level} onChange={event => setLevel(event.target.value)}><option value="">All risk levels</option>{riskLevels.map(item => <option key={item.level}>{item.level}</option>)}</Select>
              <Select key="dimension" aria-label="Risk dimension" value={dimension} onChange={event => setDimension(event.target.value)}><option value="">All risk dimensions</option>{riskDimensions.map(item => <option key={item}>{item}</option>)}</Select>
            </Toolbar>
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line-subtle pt-3">
              <label htmlFor="risk-product-category" className="text-caption font-medium text-ink-soft">{t('Product category')}</label>
              <Select id="risk-product-category" className="w-full sm:w-64" value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</Select>
            </div>
          </div>
          <TableContainer>
            <Table minWidth={1280}>
              <HeadRow columns={columns} trailing={<Th align="right">Actions</Th>} />
              <tbody>
                {listed.map(row => (
                  <Tr key={row.supplier.id}>
                    <Td><div className="font-medium text-ink">{row.supplier.name}</div><div className="font-mono text-caption text-ink-muted">{row.supplier.id}</div></Td>
                    <Td><div>{t(row.supplier.category)}</div><div className="max-w-48 text-caption text-ink-muted">{row.supplier.productTypes?.join(', ') || t('No data')}</div></Td>
                    <Td><StatusBadge status={row.supplier.risk} small /></Td>
                    <Td>{row.qualification ? <StatusBadge status={row.qualification} small /> : t('No data')}</Td>
                    <Td>{signalCount(row.documentIssues?.length)}</Td>
                    <Td>{signalCount(row.findings.length)}</Td>
                    <Td>{signalCount(row.openCars.length)}</Td>
                    <Td>{signalCount(row.hasResidual ? row.residuals.length : undefined)}</Td>
                    <Td>{row.supplier.owner}</Td>
                    <Td className="text-right"><Button variant="secondary" size="xs" onClick={() => setSelectedId(row.supplier.id)}>View overview</Button></Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableContainer>
          {listed.length === 0 && <EmptyState title="No suppliers with risk in this scope" />}
        </Card>
        <p className="text-caption text-ink-muted">{t('Internal SLM demo records only. Counts show follow-up signals, not recalculated risk levels. Unavailable data is shown as No data; Audit and CAR/CAP actions remain in SQM.')}</p>
      </PageContent>

      {selected && <Modal title="Supplier risk overview" eyebrow={selected.supplier.id} onClose={() => setSelectedId(undefined)}>
        <div className="space-y-4">
          <div className="space-y-4 rounded-control border border-line bg-canvas p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="mb-1 text-micro font-medium uppercase tracking-wide text-ink-muted">{t('Internal SLM records')}</p>
                <h3 className="break-words text-lg font-semibold text-ink">{selected.supplier.name}</h3>
              </div>
              <StatusBadge status={selected.supplier.risk} small />
            </div>
            <div className="border-t border-line-subtle pt-3">
              <DetailGrid columns={3} items={[
                { label: 'Product category', value: t(selected.supplier.category) },
                { label: 'Products', value: selected.supplier.productTypes?.join(', ') || t('No data') },
                { label: 'Owner', value: selected.supplier.owner },
              ]} />
            </div>
          </div>
          <p className="text-caption leading-relaxed text-ink-muted">{t('Source evidence is shown below. Signals do not change the supplier master risk level.')}</p>

          <section aria-label={t('Qualification')} className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line p-3">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-body font-semibold text-ink">{t('Qualification')}</h3>
              {selected.qualification ? <StatusBadge status={selected.qualification} small /> : <span className="text-caption text-ink-muted">{t('No data')}</span>}
            </div>
            <Button size="xs" onClick={() => openSupplier(selected.supplier, 'Qualification')}>View qualification</Button>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section aria-label={t('Documents')} className="min-w-0 overflow-hidden rounded-control border border-line">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle bg-canvas px-3 py-2.5">
                <div className="flex items-center gap-2"><h3 className="text-body font-semibold text-ink">{t('Documents')}</h3>{signalCount(selected.documentIssues?.length)}</div>
                <Button size="xs" onClick={() => openSupplier(selected.supplier, 'Documents')}>View documents</Button>
              </div>
              {selected.documentIssues === undefined ? <p className="p-3 text-caption text-ink-muted">{t('No data')}</p> : selected.documentIssues.length
                ? <ul className="divide-y divide-line-subtle px-3">{selected.documentIssues.map(item => (
                  <li key={`${item.type}-${item.name}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-caption">
                    <span className="min-w-0 flex-1 break-words text-ink">{item.name}</span>
                    <StatusBadge status={item.status} small />
                  </li>
                ))}</ul>
                : <p className="p-3 text-caption text-ink-muted">{t('No open risk signals')}</p>}
            </section>

            <section aria-label={t('Audit & Assessment')} className="min-w-0 overflow-hidden rounded-control border border-line">
              <div className="flex items-center gap-2 border-b border-line-subtle bg-canvas px-3 py-3">
                <h3 className="text-body font-semibold text-ink">{t('Audit & Assessment')}</h3>{signalCount(selected.findings.length)}
              </div>
              {selected.findings.length ? <ul className="divide-y divide-line-subtle px-3">{selected.findings.map(({ audit, finding }) => (
                <li key={`${audit.id}-${finding.id}`} className="space-y-2 py-3">
                  <p className="break-words text-caption font-medium leading-relaxed text-ink">{finding.title}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-micro text-ink-muted">{t(audit.type)}</span>
                    <Button size="xs" onClick={() => openAudit({ kind: 'audit', auditId: audit.id, findingId: finding.id })}>{audit.id} · {finding.id}</Button>
                  </div>
                </li>
              ))}</ul> : <p className="p-3 text-caption text-ink-muted">{t('No open risk signals')}</p>}
            </section>

            <section aria-label="CAR / CAP" className="min-w-0 overflow-hidden rounded-control border border-line">
              <div className="flex items-center gap-2 border-b border-line-subtle bg-canvas px-3 py-3">
                <h3 className="text-body font-semibold text-ink">CAR / CAP</h3>{signalCount(selected.openCars.length)}
              </div>
              {selected.openCars.length ? <ul className="divide-y divide-line-subtle px-3">{selected.openCars.map(car => (
                <li key={car.id} className="space-y-2 py-3">
                  <p className="break-words text-caption leading-relaxed text-ink">{car.issue}</p>
                  <div className="flex justify-end"><Button size="xs" onClick={() => openCar({ carId: car.id })}>{car.id}</Button></div>
                </li>
              ))}</ul> : <p className="p-3 text-caption text-ink-muted">{t('No open risk signals')}</p>}
            </section>

            <section aria-label={t('Residual Risk')} className="min-w-0 overflow-hidden rounded-control border border-line">
              <div className="flex items-center gap-2 border-b border-line-subtle bg-canvas px-3 py-3">
                <h3 className="text-body font-semibold text-ink">{t('Residual Risk')}</h3>{signalCount(selected.hasResidual ? selected.residuals.length : undefined)}
              </div>
              {selected.residuals.length ? <ul className="divide-y divide-line-subtle px-3">{selected.residuals.map(result => (
                <li key={`${result.caseId}-${result.dimension}`} className="space-y-2 py-3">
                  <p className="text-caption font-medium text-ink">{t(result.dimension)}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">{result.residual
                      ? <><span className="text-lg font-semibold tabular-nums text-ink">{result.residual.score}</span><StatusBadge status={result.residual.level} small /></>
                      : <span className="text-caption text-ink-muted">{t('No data')}</span>}</div>
                    <Button size="xs" onClick={() => openAudit({ kind: 'risk', supplierId: selected.supplier.id, caseId: result.caseId, dimension: result.dimension })}>{result.caseId}</Button>
                  </div>
                </li>
              ))}</ul> : <p className="p-3 text-caption leading-relaxed text-ink-muted">{t('No elevated residual result received')}</p>}
            </section>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-line-subtle pt-4">
            <Button variant="ghost" onClick={() => setSelectedId(undefined)}>Close</Button>
            <Button variant="primary" onClick={() => openSupplier(selected.supplier, 'Overview')}>Open Supplier Profile</Button>
          </div>
        </div>
      </Modal>}
    </Page>
  );
}
