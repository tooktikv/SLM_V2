import { useState } from 'react';
import { suppliers } from '../../data/suppliers';
import { findRiskCar, useCars } from '../../data/cars';
import { residualResults, supplierPortalRiskResults } from '../../data/portalRisk';
import { SqmLink, SqmStageBadge } from '../../components/Sqm';
import { useNavigation } from '../../NavigationContext';
import { useT } from '../../i18n';
import type { AuditTarget } from '../../types';
import { Badge, Button, Callout, Card, DetailGrid, EmptyState, Eyebrow, HeadRow, KpiCard, KpiGrid, Modal, SearchInput, Select, Table, TableContainer, Td, Th, Toolbar, Tr } from '../../components/ui';

type RiskOverview = ReturnType<typeof supplierPortalRiskResults>[number] & { supplierId: string };

export default function PortalRiskAssessment({ focus }: { focus?: Extract<AuditTarget, { kind: 'risk' }> }) {
  const t = useT();
  useCars();
  const [search, setSearch] = useState(focus?.supplierId ?? '');
  const [inherentLevel, setInherentLevel] = useState('');
  const [residualLevel, setResidualLevel] = useState('');
  const [selected, setSelected] = useState<RiskOverview | null>(() => {
    const result = focus && supplierPortalRiskResults(focus.supplierId).find(result => result.caseId === focus.caseId && result.dimension === focus.dimension);
    return result && focus ? { ...result, supplierId: focus.supplierId } : null;
  });
  const sourceExists = !focus || supplierPortalRiskResults(focus.supplierId).some(result => result.caseId === focus.caseId && result.dimension === focus.dimension);
  const rows = suppliers.flatMap(supplier =>
    supplierPortalRiskResults(supplier.id).map(row => ({
      ...row, supplierId: supplier.id, supplierName: supplier.name,
      car: findRiskCar(supplier.id, row.caseId, row.dimension),
    })),
  ).filter(row =>
    (!inherentLevel || row.inherent.level === inherentLevel) &&
    (!residualLevel || (residualLevel === 'missing' ? !row.residual : row.residual?.level === residualLevel)) &&
    [row.supplierName, row.supplierId, row.caseId, row.dimension, t(row.dimension)].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  );
  return <>
    {!sourceExists && <Callout tone="warning" title="Source risk result not found">{focus?.supplierId} · {focus?.caseId} · {focus?.dimension}</Callout>}
    <KpiGrid cols={3}>
      <KpiCard label="Suppliers assessed" value={new Set(rows.map(row => row.supplierId)).size} note="Suppliers in the table" tone="brand" size="md" />
      <KpiCard label="High inherent risk" value={rows.filter(row => row.inherent.level === 'High').length} note="Risk dimensions in the table" tone="danger" size="md" />
      <KpiCard label="High residual risk" value={rows.filter(row => row.residual?.level === 'High').length} note="Risk dimensions in the table" tone="danger" size="md" />
    </KpiGrid>
    <Card className="overflow-hidden">
      <div className="border-b border-line-subtle p-4">
        <Toolbar title="Inherent & Residual Risk" description="Read-only Supplier Portal answers · All assessment actions take place in SQM">
          <SearchInput placeholder="Search supplier, case or risk dimension" value={search} onChange={event => setSearch(event.target.value)} />
          <Select key="inherent" aria-label="Inherent risk" value={inherentLevel} onChange={event => setInherentLevel(event.target.value)}><option value="">All risk levels</option><option value="High">High</option><option value="Medium">Medium</option></Select>
          <Select key="residual" aria-label="Residual risk" value={residualLevel} onChange={event => setResidualLevel(event.target.value)}><option value="">All risk levels</option><option value="High">High</option><option value="Low">Low</option><option value="missing">No residual result received</option></Select>
        </Toolbar>
      </div>
      <TableContainer><Table minWidth={1150}>
        <HeadRow columns={['Supplier', 'Risk dimension', 'Case reference', 'Inherent risk', 'Residual risk', 'SQM follow-up']} trailing={<Th align="right">Actions</Th>} />
        <tbody>{rows.map(row => <Tr key={`${row.supplierId}-${row.caseId}-${row.dimension}`} className={focus?.supplierId === row.supplierId && focus.caseId === row.caseId && focus.dimension === row.dimension ? 'bg-brand-50/60' : undefined}>
          <Td><div className="font-medium text-ink">{row.supplierName}</div><div className="font-mono text-caption text-ink-muted">{row.supplierId}</div></Td>
          <Td>{row.dimension}</Td>
          <Td className="font-mono text-caption text-ink-muted">{row.caseId}</Td>
          <Td><span className="font-semibold tabular-nums">{row.inherent.score}</span> · <Badge small tone={row.inherent.level === 'High' ? 'danger' : 'warning'}>{row.inherent.level}</Badge></Td>
          <Td>{row.residual
            ? <><span className="font-semibold tabular-nums">{row.residual.score}</span> · <Badge small tone={row.residual.level === 'High' ? 'danger' : 'success'}>{row.residual.level}</Badge></>
            : <span className="text-caption text-ink-muted">No residual result received</span>}</Td>
          <Td>{row.car ? <div className="space-y-1"><div className="font-mono text-caption text-ink-soft">{row.car.id}</div><SqmStageBadge stage={row.car.sqm.stage} /></div>
            : row.residual?.level === 'High' ? <Badge small tone="warning">Awaiting SQM reference</Badge>
            : <span className="text-caption text-ink-muted">{row.residual ? t('No CAR / CAP required') : '—'}</span>}</Td>
          <Td><div className="flex justify-end"><Button variant="secondary" size="xs" onClick={() => setSelected(row)}>View overview</Button></div></Td>
        </Tr>)}</tbody>
      </Table></TableContainer>
      {rows.length === 0 && <EmptyState title="No risk results match these filters" />}
    </Card>
    {selected && <RiskOverviewDialog result={selected} onClose={() => setSelected(null)} />}
  </>;
}

function RiskOverviewDialog({ result, onClose }: { result: RiskOverview; onClose: () => void }) {
  const t = useT();
  const supplierName = suppliers.find(supplier => supplier.id === result.supplierId)?.name ?? result.supplierId;
  const { openCar } = useNavigation();
  useCars();
  const car = findRiskCar(result.supplierId, result.caseId, result.dimension);
  const response = residualResults.find(row => row.supplierId === result.supplierId && row.caseId === result.caseId && row.dimension === result.dimension)?.response;
  return <Modal title="Risk assessment overview" eyebrow={result.caseId} onClose={onClose}>
    <div>
      <div className="text-body font-semibold text-ink">{supplierName}</div>
      <div className="mt-1 font-mono text-caption text-ink-muted">{result.supplierId} · {result.caseId}</div>
      <div className="mt-3"><DetailGrid items={[
        { label: 'Risk dimension', value: result.dimension },
        { label: 'Response received', value: response?.submitted ?? t('Not received yet') },
      ]} /></div>
    </div>
    <section aria-label={t('Assessment results')} className="grid grid-cols-1 divide-y divide-line-subtle rounded-control border border-line-subtle bg-canvas sm:grid-cols-2 sm:divide-x sm:divide-y-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="text-caption text-ink-muted">{t('Inherent risk')}</span>
        <div className="flex items-center gap-2"><span className="text-lg font-semibold tabular-nums text-ink">{result.inherent.score}</span><Badge small tone={result.inherent.level === 'High' ? 'danger' : 'warning'}>{result.inherent.level}</Badge></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="text-caption text-ink-muted">{t('Residual risk')}</span>
        {result.residual ? <div className="flex items-center gap-2"><span className="text-lg font-semibold tabular-nums text-ink">{result.residual.score}</span><Badge small tone={result.residual.level === 'High' ? 'danger' : 'success'}>{result.residual.level}</Badge></div>
          : <span className="text-caption text-ink-muted">{t('No residual result received')}</span>}
      </div>
    </section>
    <section aria-label={t('Supplier answer')} className="space-y-2">
      <Eyebrow>Supplier answer</Eyebrow>
      {response ? <>
        <h3 className="text-body font-semibold leading-relaxed text-ink">{t(response.question)}</h3>
        <p className="rounded-control bg-canvas p-4 text-body leading-relaxed text-ink-soft">{t(response.answer)}</p>
      </> : <p className="rounded-control bg-canvas p-4 text-body text-ink-muted">{t('No supplier answer received for this assessment')}</p>}
    </section>
    <section aria-label={t('CAR / CAP follow-up')} className="space-y-2">
      {car ? <Callout compact tone="info" title="CAR / CAP tracking in SLM"
        actions={<Button variant="link" onClick={() => openCar({ carId: car.id })}>Track CAR / CAP in SLM</Button>}>
        <div className="flex flex-wrap items-center gap-3"><span className="font-mono">{car.id}</span><SqmStageBadge stage={car.sqm.stage} /></div>
      </Callout> : <>
        <Eyebrow>CAR / CAP follow-up</Eyebrow>
        <Callout compact tone={result.residual?.level === 'High' ? 'warning' : result.residual ? 'success' : 'info'} title={result.residual?.level === 'High' ? 'Awaiting SQM reference' : result.residual ? 'No CAR / CAP required' : 'No residual result received'} />
        {result.residual?.level === 'High' && <p className="text-caption text-ink-muted">{t('SQM automatically creates the CAR when the Portal result remains High. No SQM case reference has been received yet.')}</p>}
      </>}
    </section>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <p className="text-caption text-ink-muted">{t('Demo response and status; Supplier Portal and SQM are not connected.')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <SqmLink target={{ kind: 'risk', supplierId: result.supplierId, caseId: result.caseId, dimension: result.dimension }} label="Open assessment in SQM (demo)" />
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  </Modal>;
}
