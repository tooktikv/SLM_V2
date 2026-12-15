import { useState } from 'react';
import { demoRows, shiftDate, today } from '../../avl/demo';
import { avlReportValidity, buildAvlReport, canExportAvl, emptyAvlFilters, summarizeAvlRows, visibleAvlRows, type AvlFilters } from '../../avl/report';
import { Button, Callout, Card, CardBody, CardHeader, ColumnChart, EmptyState, Eyebrow, Grid, Input, KpiCard, KpiGrid, Select, Table, TableContainer, Td, Toolbar, Tr } from '../../components/ui';
import { useT } from '../../i18n';
import type { Actor } from '../../qsl/types';
import { sortReportRows } from './reportSorting';
import { nextSort, SortableHead, type Sort } from './SortableHead';
import { BarList } from './BarList';

type Preset = 'all' | '30' | '90' | 'year' | 'custom';
const columns = ['AVL Number', 'Supplier', 'AVL Category', 'AVL Status', 'Supplier Response', 'Assessment Result', 'AVL Validity', 'Active / Inactive', 'Created Date', 'Effective Date', 'Expiry Date'];

export default function AvlReport({ actor }: { actor: Actor }) {
  const t = useT();
  const [filters, setFilters] = useState<AvlFilters>(emptyAvlFilters);
  const [preset, setPreset] = useState<Preset>('all');
  const [sort, setSort] = useState<Sort>();
  const [notice, setNotice] = useState<string>();
  const date = today();
  const visible = visibleAvlRows(actor, demoRows);
  const invalidRange = !!(filters.from && filters.to && filters.from > filters.to);
  const report = invalidRange ? undefined : buildAvlReport(visible, filters, date);
  const summary = report ? summarizeAvlRows(report.rows) : undefined;
  const rows = (report?.rows ?? []).map(row => ({
    cells: [row.avlNo, row.supplierName, row.category, row.avlStatus, row.supplierStatus, row.result ?? 'No result', avlReportValidity(row, date), row.activity, row.createdDate, row.effectiveDate ?? '—', row.expiryDate ?? '—'],
    key: JSON.stringify([row.avlNo, row.supplierId, row.category]),
  }));
  const sorted = sort ? sortReportRows(rows, sort.column, sort.direction, sort.column >= 8 ? 'date' : 'value') : rows;
  const values = (field: 'avlStatus' | 'supplierStatus' | 'category') => [...new Set(visible.map(row => row[field]))].sort();
  const validityOptions = ['Effective', 'Expiring within 30 days', 'Expired', 'Upcoming', 'Not effective', 'Dates unavailable'];
  const suppliers = [...new Map(visible.map(row => [row.supplierId, row.supplierName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const setFilter = (key: keyof AvlFilters, value: string) => { setFilters(current => ({ ...current, [key]: value })); setNotice(undefined); };
  const setPeriod = (value: Preset) => {
    setPreset(value);
    setNotice(undefined);
    setFilters(current => ({
      ...current,
      from: value === '30' ? shiftDate(date, -29) : value === '90' ? shiftDate(date, -89) : value === 'year' ? `${date.slice(0, 4)}-01-01` : '',
      to: value === '30' || value === '90' || value === 'year' ? date : '',
    }));
  };
  const exportExcel = async () => {
    if (!canExportAvl(actor)) { setNotice('You do not have permission to export AVL'); return; }
    if (invalidRange) { setNotice('Start date must not be after end date'); return; }
    if (!sorted.length) { setNotice('No records match the selected filters'); return; }
    setNotice(undefined);
    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser');
      await writeExcelFile([columns, ...sorted.map(({ cells }) => cells)]).toFile('slm-avl-register.xlsx');
    } catch (error) {
      setNotice(`${t('Unable to export Excel')}${error instanceof Error ? `: ${error.message}` : ''}`);
    }
  };

  return (
    <>
      <div>
        <Toolbar
          title="AVL Dashboard & Report"
          description="Demo data only; not connected to Pantavanij"
          actions={<><Button disabled={!canExportAvl(actor)} onClick={exportExcel}>Export Excel</Button><Button onClick={() => window.print()}>Print / PDF</Button></>}
          panelExtra={preset === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="mb-1.5 block text-caption font-medium text-brand-700">{t('From date')}</span><Input type="date" aria-label={t('From date')} value={filters.from} max={filters.to || undefined} onChange={event => setFilter('from', event.target.value)} /></label>
              <label className="block"><span className="mb-1.5 block text-caption font-medium text-brand-700">{t('To date')}</span><Input type="date" aria-label={t('To date')} value={filters.to} min={filters.from || undefined} onChange={event => setFilter('to', event.target.value)} /></label>
            </div>
          )}
        >
          <Select key="date" aria-label="AVL created date" value={preset} onChange={event => setPeriod(event.target.value as Preset)}><option value="all">All time</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="year">Year to date</option><option value="custom">Custom dates</option></Select>
          <Select key="avl-status" aria-label="AVL Status" value={filters.avlStatus} onChange={event => setFilter('avlStatus', event.target.value)}><option value="">All AVL statuses</option>{[...new Set([...values('avlStatus'), 'Awaiting Supplier Response', 'Awaiting Approval'])].sort().map(value => <option key={value} value={value}>{value}</option>)}</Select>
          <Select key="supplier-status" aria-label="Supplier Response" value={filters.supplierStatus} onChange={event => setFilter('supplierStatus', event.target.value)}><option value="">All supplier responses</option>{values('supplierStatus').map(value => <option key={value} value={value}>{value}</option>)}</Select>
          <Select key="validity" aria-label="AVL Validity" value={filters.validity} onChange={event => setFilter('validity', event.target.value)}><option value="">All validity statuses</option>{validityOptions.map(value => <option key={value} value={value}>{value}</option>)}</Select>
          <Select key="result" aria-label="Assessment Result" value={filters.result} onChange={event => setFilter('result', event.target.value)}><option value="">All assessment results</option>{['Pass', 'Fail', 'No result'].map(value => <option key={value} value={value}>{value}</option>)}</Select>
          <Select key="supplier" aria-label="Supplier" value={filters.supplierId} onChange={event => setFilter('supplierId', event.target.value)}><option value="">All suppliers</option>{suppliers.map(([id, name]) => <option key={id} value={id}>{name} ({id})</option>)}</Select>
          <Select key="category" aria-label="AVL Category" value={filters.category} onChange={event => setFilter('category', event.target.value)}><option value="">All AVL categories</option>{values('category').map(value => <option key={value} value={value}>{value}</option>)}</Select>
        </Toolbar>
        <p className="mt-2 text-caption text-ink-muted">{t('Last synced from Pantavanij')}: —</p>
      </div>
      {invalidRange && <Callout tone="danger" title="Start date must not be after end date" />}
      {notice && <Callout tone="warning" title={notice} />}
      <KpiGrid cols={5}>
        {([
          ['Effective · more than 30 days', 'effective', 'success', 'Records in the table'],
          ['Expiring within 30 days', 'expiring', 'warning', 'Records in the table'],
          ['Expired', 'expired', 'warning', 'Records in the table'],
          ['Awaiting supplier response', 'awaitingSupplier', 'info', 'Includes reopened requests'],
          ['Awaiting approval', 'awaitingApproval', 'info', 'Records in the table'],
        ] as const).map(([label, metric, tone, note]) => (
          <KpiCard key={metric} label={label} value={report?.[metric] ?? '—'} note={note} tone={tone} size="md" />
        ))}
      </KpiGrid>

      <Grid cols={2}>
        <Card>
          <CardHeader title="AVL records created" description="Most recent 12 months with records in the filtered register" />
          <CardBody>
            {summary?.timeline.length ? (
              <ColumnChart values={summary.timeline.map(item => item.count)} labels={summary.timeline.map(item => item.month)} scaleMax={Math.max(...summary.timeline.map(item => item.count))} tone="brand" showValues height={110} ariaLabel={t('AVL records created')} />
            ) : <EmptyState title={invalidRange ? 'Invalid date range' : 'No records match the selected filters'} />}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="AVL records by status" description="Current status of records in the filtered register" />
          <CardBody>
            {report && summary?.statuses.length ? (
              <BarList items={summary.statuses.map(item => ({ ...item, label: t(item.label) }))} total={report.rows.length} />
            ) : <EmptyState title={invalidRange ? 'Invalid date range' : 'No records match the selected filters'} />}
          </CardBody>
        </Card>
      </Grid>

      <Card>
        <CardHeader title="Period highlights" description="Summary of records in the filtered register" />
        <CardBody>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {([
              ['AVL records', report?.rows.length],
              ['Distinct AVL numbers', summary?.avlCount],
              ['Suppliers', summary?.supplierCount],
              ['Created date range', summary?.firstDate ? `${summary.firstDate} – ${summary.lastDate}` : undefined],
            ] as const).map(([label, value]) => (
              <div key={label} className="rounded-control border border-line-subtle p-3">
                <Eyebrow>{label}</Eyebrow>
                <div className="mt-1 text-lg font-semibold tabular-nums text-ink">{value ?? '—'}</div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="AVL Register" description={report ? <>{report.rows.length} {t('records')}</> : 'Invalid date range'} />
        <TableContainer>
          <Table minWidth={1500}>
            <SortableHead columns={columns} sort={sort} onSort={column => setSort(current => nextSort(current, column))} />
            <tbody>{sorted.map(({ key, cells }) => <Tr key={key}>{cells.map((cell, index) => <Td key={index} dense className={index === 0 ? 'font-medium text-ink' : undefined}>{cell}</Td>)}</Tr>)}</tbody>
          </Table>
        </TableContainer>
        {report && !report.rows.length && <EmptyState title="No records match the selected filters" />}
      </Card>
    </>
  );
}
