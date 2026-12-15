import { useEffect, useState } from 'react';
import Header from '../components/Header';
import StatusBadge from '../components/StatusBadge';
import ExportButton from '../components/ExportButton';
import PortalRiskAssessment from './audit/PortalRiskAssessment';
import { audits, auditSectionOf, findAudit, type AuditItem } from '../data/audits';
import { listAuditCars, useCars } from '../data/cars';
import { SqmLink, SqmStageBadge } from '../components/Sqm';
import type { AuditTarget } from '../types';
import { suppliers } from '../data/suppliers';
import { useNavigation } from '../NavigationContext';
import { useT } from '../i18n';
import { Badge, Button, Callout, Card, CellStack, DetailGrid, EmptyState, Eyebrow, HeadRow, KpiCard, KpiGrid, Modal, Page, PageContent, ProgressBar, SearchInput, Select, Table, TableContainer, Tabs, Td, Th, Toolbar, Tr, type Tone } from '../components/ui';

const assessmentTabs = [
  { value: 'risk-assessment', label: 'Inherent & Residual Risk', description: 'Read-only Supplier Portal answers · All assessment actions take place in SQM' },
  { value: 'site', label: 'Site Audit', description: 'On-site supplier audits and results returned from SQM' },
  { value: 'quality', label: 'Quality Audit', description: 'Quality systems, product controls and supplier quality findings' },
  { value: 'esg', label: 'ESG Audit', description: 'Environmental, social and governance audit findings' },
  { value: 'other', label: 'Other Audits', description: 'Financial, operational and cybersecurity audits' },
] as const;
type AssessmentTab = typeof assessmentTabs[number]['value'];
const gradeTone: Record<string, Tone> = { A: 'success', 'B+': 'success', B: 'info', C: 'warning', D: 'danger', '—': 'neutral' };

export default function Audit() {
  const { openSupplier, openCar, section, setSection, auditTarget, clearAuditTarget } = useNavigation();
  useCars();
  const t = useT();
  const [source, setSource] = useState<AuditTarget | null>(auditTarget);
  const focus = auditTarget ?? source;
  const auditFocus = focus?.kind === 'audit' ? focus : undefined;
  const riskFocus = focus?.kind === 'risk' ? focus : undefined;
  const focusedAudit = auditFocus ? findAudit(auditFocus.auditId) : undefined;
  const focusedFinding = focusedAudit?.findings.find(finding => finding.id === auditFocus?.findingId);
  const requestedSection = auditTarget?.kind === 'risk' ? 'risk-assessment' : auditTarget?.kind === 'audit' ? auditSectionOf(findAudit(auditTarget.auditId)?.type ?? '') : section;
  const activeTab = assessmentTabs.find(tab => tab.value === requestedSection) ?? assessmentTabs[0];
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [auditType, setAuditType] = useState('');
  const [overviewId, setOverviewId] = useState<string | null>(null);
  const overview = overviewId ? findAudit(overviewId) : undefined;
  const overviewCars = overview ? listAuditCars(overview.id) : [];
  const inGroup = audits.filter(audit => auditSectionOf(audit.type) === activeTab.value);
  const visible = inGroup.filter(audit =>
    (!status || audit.status === status) && (!auditType || audit.type === auditType) &&
    [audit.id, audit.supplier, audit.type, t(audit.type), audit.auditor].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  );
  const changeTab = (tab: AssessmentTab) => {
    setSection(tab);
    setSearch('');
    setStatus('');
    setAuditType('');
    setSource(null);
  };
  useEffect(() => {
    if (!auditTarget) return;
    setSource(auditTarget);
    setSection(auditTarget.kind === 'risk' ? 'risk-assessment' : auditSectionOf(findAudit(auditTarget.auditId)?.type ?? ''));
    clearAuditTarget();
  }, [auditTarget]);
  const openSupplierProfile = (audit: AuditItem) => {
    const supplier = suppliers.find(item => item.id === audit.supplierId);
    if (supplier) openSupplier(supplier, 'Audit');
  };

  return <Page>
    <Header breadcrumb={['Improve']} title="Audit & Assessment" />
    <PageContent>
      <Callout compact tone="info" title="Read-only overview · All actions in SQM" actions={<SqmLink target={{ kind: activeTab.value === 'risk-assessment' ? 'risk-assessments' : 'audits' }} />}>
        SLM displays audit results and Supplier Portal answers only. Create, respond, review and approve in SQM.
      </Callout>
      <Tabs<AssessmentTab> label="Assessment types" value={activeTab.value} onChange={changeTab} items={assessmentTabs.map(tab => ({
        value: tab.value, label: <span lang="en" translate="no">{tab.label}</span>,
      }))} />
      <p className="text-caption text-ink-muted">{t(activeTab.description)}</p>
      {auditFocus && <Callout compact tone={!focusedAudit || (auditFocus.findingId && !focusedFinding) ? 'warning' : 'info'}
        title={!focusedAudit ? 'Source audit not found' : auditFocus.findingId ? (focusedFinding ? 'Linked source finding' : 'Source finding not found') : 'Audit source'}>
        {auditFocus.auditId}{auditFocus.findingId && ` · ${auditFocus.findingId}`}{focusedFinding && ` · ${focusedFinding.title}`}
      </Callout>}
      {activeTab.value === 'risk-assessment'
        ? <PortalRiskAssessment key={riskFocus ? `${riskFocus.supplierId}-${riskFocus.caseId}-${riskFocus.dimension}` : 'all'} focus={riskFocus} />
        : <>
          <KpiGrid cols={4}>
            <KpiCard label="Audits in view" value={visible.length} note="Current tab and filters" tone="brand" />
            <KpiCard label="In Progress" value={visible.filter(audit => audit.status === 'In Progress').length} note="Audits being performed" tone="info" />
            <KpiCard label="Completed" value={visible.filter(audit => audit.status === 'Completed').length} note="Completed audits in view" tone="success" />
            <KpiCard label="Open findings" value={visible.flatMap(audit => audit.findings).filter(finding => finding.status !== 'Closed').length} note="Open or CAR in progress" tone="warning" />
          </KpiGrid>
          <Card className="overflow-hidden">
            <div className="border-b border-line-subtle p-4">
              <Toolbar title={activeTab.label} description="Audit results from SQM · Read-only list" actions={<ExportButton filename={`slm-audits-${activeTab.value}`} columns={['Audit ID', 'Supplier', 'Audit type', 'Auditor', 'Due date', 'Progress %', 'Grade', 'Status', 'Linked CAR / CAP']} rows={visible.map(a => [a.id, a.supplier, a.type, a.auditor, a.due, a.pct, a.grade, a.status, listAuditCars(a.id).length])} />}>
                <SearchInput aria-label="Search audits" placeholder="Search supplier, audit or auditor" value={search} onChange={event => setSearch(event.target.value)} />
                <Select key="type" aria-label="Audit type" value={auditType} onChange={event => setAuditType(event.target.value)}><option value="">All audit types</option>{[...new Set(inGroup.map(audit => audit.type))].map(type => <option key={type}>{type}</option>)}</Select>
                <Select key="status" aria-label="Audit status" value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{[...new Set(inGroup.map(audit => audit.status))].map(value => <option key={value}>{value}</option>)}</Select>
              </Toolbar>
            </div>
            <TableContainer><Table minWidth={1150}>
              <HeadRow columns={['Supplier', 'Audit Type', 'Auditor', 'Due Date', 'Progress', 'Grade', 'Status', 'Findings', 'Linked CAR / CAP']} trailing={<Th align="right">Actions</Th>} />
              <tbody>{visible.map(audit => {
                const cars = listAuditCars(audit.id);
                return <Tr key={audit.id} className={auditFocus?.auditId === audit.id ? 'bg-brand-50/60' : undefined}>
                  <Td><CellStack primary={audit.supplier} secondary={audit.id} mono /></Td>
                  <Td>{audit.type}</Td>
                  <Td>{audit.auditor}</Td>
                  <Td className="whitespace-nowrap">{audit.due}</Td>
                  <Td>{audit.pct > 0 ? <div className="flex items-center gap-2"><ProgressBar value={audit.pct} tone={audit.pct === 100 ? 'success' : 'brand'} label={`${audit.supplier} audit progress`} className="w-16" /><span className="text-caption tabular-nums text-ink-muted">{audit.pct}%</span></div> : '—'}</Td>
                  <Td><Badge tone={gradeTone[audit.grade]} small strong>{audit.grade}</Badge></Td>
                  <Td><StatusBadge status={audit.status} small /></Td>
                  <Td><CellStack primary={`${audit.findings.filter(finding => finding.status !== 'Closed').length} ${t('Open findings')}`} secondary={`${audit.findings.length} ${t('Findings')}`} /></Td>
                  <Td>{cars.length ? <div className="space-y-1">
                    <div className="text-caption font-medium text-ink-soft">{cars.length} CAR / CAP</div>
                    {cars.length === 1 && <SqmStageBadge stage={cars[0].sqm.stage} />}
                  </div> : <span className="text-caption text-ink-muted">{t('No linked CAR')}</span>}</Td>
                  <Td><div className="flex justify-end"><Button variant="secondary" size="xs" onClick={() => setOverviewId(audit.id)}>View overview</Button></div></Td>
                </Tr>;
              })}</tbody>
            </Table></TableContainer>
            {!visible.length && <EmptyState title="No audits match these filters" />}
          </Card>
        </>}
      {overview && <Modal title="Audit overview" eyebrow={overview.id} onClose={() => setOverviewId(null)}>
        <Callout compact tone="info" title="Read-only results from SQM">All actions must be completed in SQM.</Callout>
        <DetailGrid items={[
          { label: 'Supplier', value: overview.supplier },
          { label: 'Audit Type', value: overview.type },
          { label: 'Status', value: <StatusBadge status={overview.status} small /> },
          { label: 'Grade', value: overview.grade },
          { label: 'Auditor', value: overview.auditor },
          { label: 'Audit date', value: overview.auditDate },
          { label: 'Due date', value: overview.due },
          { label: 'Progress', value: `${overview.pct}%` },
          { label: 'Scope', value: overview.scope },
          { label: 'Location', value: overview.location },
        ]} />
        <section className="space-y-3">
          <Eyebrow>Findings</Eyebrow>
          {overview.findings.length ? overview.findings.map(finding => <div key={finding.id} className="space-y-2 rounded-control border border-line p-3">
            <CellStack primary={finding.title} secondary={`${finding.id} · ${finding.area}`} />
            <div className="flex flex-wrap items-center gap-2"><Badge small tone={finding.severity === 'Major' ? 'danger' : finding.severity === 'Minor' ? 'warning' : 'neutral'}>{finding.severity}</Badge><Badge small>{finding.status}</Badge></div>
            <p className="text-caption text-ink-muted">{finding.evidence}</p>
          </div>) : <p className="text-caption text-ink-muted">{t('No findings recorded yet')}</p>}
        </section>
        <Callout compact tone="info" title="CAR / CAP tracking in SLM" actions={overviewCars.length > 0 && <Button variant="link" onClick={() => openCar({ auditId: overview.id })}>Track CAR / CAP in SLM</Button>}>
          {overviewCars.length ? <div className="space-y-2">{overviewCars.map(car => <div key={car.id} className="flex flex-wrap items-center gap-3">
            <Button variant="inline" size="xs" onClick={() => openCar({ carId: car.id })}>{car.id}</Button><SqmStageBadge stage={car.sqm.stage} />
          </div>)}</div> : t('No linked CAR')}
        </Callout>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <SqmLink target={{ kind: 'audit', auditId: overview.id, reference: overview.sqm?.reference, findingId: auditFocus?.auditId === overview.id ? auditFocus.findingId : undefined }} />
          <div className="flex flex-wrap gap-2"><Button variant="inline" onClick={() => openSupplierProfile(overview)}>Open Supplier Profile</Button><Button onClick={() => setOverviewId(null)}>Close</Button></div>
        </div>
      </Modal>}
    </PageContent>
  </Page>;
}
