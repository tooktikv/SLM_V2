import { useEffect, useState } from 'react';
import Header from '../components/Header';
import StatusBadge from '../components/StatusBadge';
import ExportButton from '../components/ExportButton';
import CarOverviewModal from '../components/CarOverviewModal';
import { SqmLink, SqmStageBadge } from '../components/Sqm';
import { listCars, sqmStages, useCars } from '../data/cars';
import { findAudit } from '../data/audits';
import { suppliers } from '../data/suppliers';
import { useNavigation } from '../NavigationContext';
import { useT } from '../i18n';
import { Button, Callout, Card, CellStack, EmptyState, HeadRow, KpiCard, KpiGrid, Page, PageContent, SearchInput, Select, Table, TableContainer, Td, Th, Toolbar, Tr } from '../components/ui';

export default function CAR() {
  const { openAudit, carTarget, clearCarTarget, focusSupplierId } = useNavigation();
  const t = useT();
  useCars();
  const cars = listCars();
  const [auditId, setAuditId] = useState(carTarget && 'auditId' in carTarget ? carTarget.auditId : '');
  const [selectedId, setSelectedId] = useState<string | null>(carTarget && 'carId' in carTarget ? carTarget.carId : null);
  const [supplier, setSupplier] = useState(suppliers.find(item => item.id === focusSupplierId)?.name ?? '');
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const selected = cars.find(car => car.id === selectedId);
  const visible = cars.filter(car =>
    (!auditId || car.audit === auditId) && (!supplier || car.supplier === supplier) && (!stage || car.sqm.stage === stage) &&
    [car.id, car.supplier, car.issue, car.audit, car.finding, car.residual?.caseId, car.residual?.dimension, car.sqm.reference, car.sqm.capReference].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  );
  useEffect(() => {
    if (!carTarget) return;
    setAuditId('auditId' in carTarget ? carTarget.auditId : '');
    setSelectedId('carId' in carTarget ? carTarget.carId : null);
    setSupplier('');
    setSearch('');
    setStage('');
    clearCarTarget();
  }, [carTarget]);

  return <Page>
    <Header breadcrumb={['Improve']} title="CAR & CAP" />
    <PageContent>
      <Callout compact tone="info" title="Read-only overview · All actions in SQM" actions={<SqmLink target={{ kind: 'cars' }} />}>
        CAR/CAP cases are created, answered, reviewed and approved in SQM. SLM displays received overview data only.
      </Callout>
      {auditId && <Callout compact tone="info" title="Audit source" actions={<div className="flex flex-wrap gap-2">
        {findAudit(auditId) && <Button variant="link" onClick={() => openAudit({ kind: 'audit', auditId })}>Open source audit</Button>}
        <Button variant="link" onClick={() => setAuditId('')}>View all CAR / CAP</Button>
      </div>}>{auditId}{findAudit(auditId) && ` · ${findAudit(auditId)?.type}`}</Callout>}
      <KpiGrid cols={4}>
        <KpiCard label="Total CAR" value={visible.length} note="Current filters" tone="brand" />
        <KpiCard label="Open CAR" value={visible.filter(car => car.status !== 'Completed').length} />
        <KpiCard label="Awaiting CAP review" value={visible.filter(car => car.sqm.stage === 'Awaiting CAP review').length} tone="warning" />
        <KpiCard label="Completed" value={visible.filter(car => car.status === 'Completed').length} tone="success" />
      </KpiGrid>
      <Card className="overflow-hidden">
        <div className="border-b border-line-subtle p-4">
          <Toolbar title="CAR / CAP overview" description="Read-only results from SQM" actions={<ExportButton filename="slm-car-cap-overview" columns={['CAR', 'Supplier', 'Issue', 'Audit reference', 'Finding reference', 'Case reference', 'Risk dimension', 'Status', 'CAP status', 'SQM stage', 'Due date']} rows={visible.map(car => [car.id, car.supplier, car.issue, car.audit, car.finding ?? '', car.residual?.caseId ?? '', car.residual?.dimension ?? '', car.status, car.cap.status, car.sqm.stage, car.due])} />}>
            <SearchInput aria-label="Search CAR / CAP" placeholder="Search CAR, supplier or source" value={search} onChange={event => setSearch(event.target.value)} />
            <Select key="supplier" aria-label="Supplier" value={supplier} onChange={event => setSupplier(event.target.value)}><option value="">All suppliers</option>{[...new Set(cars.map(car => car.supplier))].map(name => <option key={name}>{name}</option>)}</Select>
            <Select key="stage" aria-label="SQM stage" value={stage} onChange={event => setStage(event.target.value)}><option value="">All SQM stages</option>{sqmStages.map(value => <option key={value}>{value}</option>)}</Select>
          </Toolbar>
        </div>
        <TableContainer><Table minWidth={1200}>
          <HeadRow columns={['CAR / CAP', 'Supplier', 'Source', 'Status', 'SQM stage', 'Due date']} trailing={<Th align="right">Actions</Th>} />
          <tbody>{visible.map(car => <Tr key={car.id}>
            <Td className="min-w-52 max-w-72"><CellStack primary={car.id} secondary={car.issue} mono /></Td>
            <Td>{car.supplier}</Td>
            <Td className="max-w-56"><CellStack primary={car.residual ? 'Residual Risk · Supplier Portal → SQM' : car.audit} secondary={car.residual ? `${car.residual.caseId} · ${t(car.residual.dimension)}` : car.finding} /></Td>
            <Td><StatusBadge status={car.status} small /></Td>
            <Td><SqmStageBadge stage={car.sqm.stage} /></Td>
            <Td className="whitespace-nowrap">{car.due}</Td>
            <Td><div className="flex justify-end"><Button size="xs" variant="secondary" onClick={() => setSelectedId(car.id)}>View overview</Button></div></Td>
          </Tr>)}</tbody>
        </Table></TableContainer>
        {!visible.length && <EmptyState title="No CAR / CAP match these filters" />}
      </Card>
      <p className="text-caption text-ink-muted">{t('Demo SQM snapshot and link · No live connection · History resets on reload')}</p>
      {selectedId && !selected && <Callout tone="warning" title="CAR not found" actions={<Button onClick={() => setSelectedId(null)}>Close</Button>}>{selectedId}</Callout>}
      {selected && <CarOverviewModal car={selected} onClose={() => setSelectedId(null)} />}
    </PageContent>
  </Page>;
}
