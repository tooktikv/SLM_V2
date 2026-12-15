import { useState, useSyncExternalStore, type ReactNode } from 'react';
import Header from '../components/Header';
import { Supplier } from '../data/suppliers';
import { listCars, useCars } from '../data/cars';
import { SqmLink, SqmStageBadge } from '../components/Sqm';
import { useNavigation } from '../NavigationContext';
import { demoRows } from '../avl/demo';
import { canViewAvl, visibleAvlRows } from '../avl/report';
import { demoActors, getCurrentActor } from '../qsl/actors';
import { getRevision as getConfigRevision, subscribe as subscribeConfig } from '../config';
import { useT } from '../i18n';
import { useQslQuery } from '../qsl/useQsl';
import { getSupplierQualification } from '../qsl/services/queries';
import { ResultBadge, StandingBadge, formatDate } from './qualification/shared';
import { useIntegrationRevision } from '../integration/useIntegration';
import { getSourcing } from '../sourcing';
import { useSourcingRevision } from '../sourcing/useSourcing';
import SourcingModal from './sourcing/SourcingModal';
import { StageBadge } from './sourcing/shared';
import ContactsTab from './supplier360/ContactsTab';
import DocumentsTab from './supplier360/DocumentsTab';
import RiskTab from './supplier360/RiskTab';
import OverviewTab from './supplier360/OverviewTab';
import EnsureSupply from './supplier360/EnsureSupply';
import { lifecycleOf } from './supplier360/lifecycle';
import { activityFor } from './supplier360/overview';
import { useTasksRevision } from '../tasks/useTasks';
import { riskScoreOf } from '../data/riskProfile';
import { Avatar, BackLink, Badge, Button, Card, CardBody, CardHeader, DetailGrid, EmptyState, Eyebrow, Grid, HeadRow, Modal, Page, PageBody, PageScroll, Table, TableContainer, Tabs, Td, Tr, cx, type Tone } from '../components/ui';

const tabs = ['Overview', 'Contacts', 'Capabilities', 'Qualification', 'Risk', 'Performance', 'Documents', 'Audit', 'CAR', 'Activities'];

const badgeColumns = ['Result', 'Status', 'Decision', 'Verification', 'Rating', 'Severity', 'CAP'];
const cellTones: Record<string, Tone> = {
  Pass: 'success', Compliant: 'success', Verified: 'success', Approved: 'success', Closed: 'success', 'On target': 'success', Low: 'success',
  Conditional: 'warning', Expiring: 'warning', 'Near target': 'warning', Medium: 'warning', Minor: 'warning', 'Supplier response': 'warning', 'Awaiting supplier': 'warning',
  High: 'danger', Major: 'danger', Missing: 'danger', Overdue: 'danger', 'Below target': 'danger', 'Revision requested': 'danger',
  'Under review': 'info', 'In progress': 'info', 'CAR raised': 'info', Open: 'info',
};

// A labelled cell in the header status strip.
const Tag = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-28"><div className="mb-1 text-caption text-ink-muted">{label}</div><div className="text-body font-medium text-ink">{children}</div></div>
);

function SectionCard({ title, action, onAction, children, className = '' }: { title: string; action?: string; onAction?: () => void; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader title={title} actions={action && <Button variant="link" onClick={onAction}>{action}</Button>} />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

function SimpleTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <TableContainer className="rounded-control border border-line">
      <Table minWidth={columns.length * 120}>
        <HeadRow columns={columns} />
        <tbody>
          {rows.map((row, index) => (
            <Tr key={index}>
              {row.map((cell, cellIndex) => (
                <Td key={cellIndex} dense className={cx(cellIndex === 0 && 'font-medium text-ink')}>
                  {badgeColumns.includes(columns[cellIndex]) && cellTones[cell] ? <Badge tone={cellTones[cell]} small>{cell}</Badge> : cell}
                </Td>
              ))}
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableContainer>
  );
}

export default function Supplier360({ supplier, initialTab, onBack }: { supplier: Supplier; initialTab?: string; onBack: () => void }) {
  const [tab, setTab] = useState(initialTab && tabs.includes(initialTab) ? initialTab : 'Overview');
  const { navigate, role } = useNavigation();
  const t = useT();
  useCars();
  useSyncExternalStore(subscribeConfig, getConfigRevision);
  const qualificationData = useQslQuery(() => getSupplierQualification(getCurrentActor(), supplier.id), [supplier.id]);
  useIntegrationRevision();
  useSourcingRevision();
  useTasksRevision();
  const avlActor = demoActors[role];
  const showAvl = canViewAvl(avlActor);
  const supplierAvl = showAvl ? visibleAvlRows(avlActor, demoRows).filter(row => row.supplierId === supplier.id) : [];
  const avlBadges = [...new Map(supplierAvl.map(row => [JSON.stringify([row.category, row.result]), { category: row.category, result: row.result }])).values()];
  const [sourcingOpen, setSourcingOpen] = useState(false);
  const [viewingKpi, setViewingKpi] = useState(false);
  const sourcing = getSourcing(supplier.id);
  const qslItems = qualificationData.data?.items ?? [];
  const riskValue = riskScoreOf(supplier.risk);
  const initials = supplier.name.split(' ').slice(0, 2).map(word => word[0]).join('');
  const activities = activityFor(supplier);
  const lifecycle = lifecycleOf(supplier);
  const riskTone: Tone = supplier.risk === 'Critical' || supplier.risk === 'High Risk' ? 'danger' : supplier.risk === 'Medium Risk' ? 'warning' : 'success';

  const renderTab = () => {
    if (tab === 'Overview') return <OverviewTab supplier={supplier} onOpenTab={setTab} />;

    if (tab === 'Contacts') return <ContactsTab supplier={supplier} />;

    if (tab === 'Capabilities') {
      const current = qslItems.filter(item => item.result === 'Pass' && (item.validity === 'Valid' || item.validity === 'Expiring'));
      const skills = current.flatMap(item => item.skills.map(skill => ({ item, skill })));
      return (
        <div className="space-y-5">
          <Grid cols="split5">
            <SectionCard title="Certified skills" action="Open capability register" onAction={() => navigate('qualification', 'qualified')} className="xl:col-span-3">
              {skills.length ? (
                <SimpleTable columns={['Category / skill', 'Scope', 'Verified level', 'Valid to']} rows={skills.map(({ item, skill }) => [
                  `${item.category} · ${skill.name}`, item.scope || '—', `Level ${skill.level}`, formatDate(item.expiryDate),
                ])} />
              ) : <EmptyState title={qualificationData.loading ? 'Loading qualification data...' : 'No certified skills yet'} />}
            </SectionCard>

            <SectionCard title="Registered business scope" className="xl:col-span-2">
              <div className="flex items-center justify-between gap-3 rounded-control border border-line p-3">
                <div><div className="text-body font-medium text-ink">{supplier.category}</div><div className="mt-0.5 text-caption text-ink-muted">{supplier.materialGroup || 'Primary category'}</div></div>
              </div>
              <div className="mt-4 border-t border-line-subtle pt-4">
                <Eyebrow className="mb-2">Registered products</Eyebrow>
                <div className="flex flex-wrap gap-2">
                  {(supplier.productTypes ?? []).map(product => <Badge key={product} small>{product}</Badge>)}
                </div>
              </div>
            </SectionCard>
          </Grid>
        </div>
      );
    }

    if (tab === 'Qualification') {
      if (!qslItems.length) return <EmptyState title={qualificationData.loading ? 'Loading qualification data...' : 'No qualification on record for this supplier'} />;
      return (
        <div className="space-y-5">
          {qslItems.map(item => (
            <SectionCard key={item.id} title={`Qualification · ${item.category}`} action="Open in Qualification" onAction={() => navigate('qualification', item.result === 'Pass' ? 'qualified' : 'pending')}>
              <div className="mb-5 flex flex-wrap items-center gap-3"><ResultBadge result={item.result} />{item.listed ? <StandingBadge standing={item.standing} /> : item.result === 'Pass' && <Badge small tone="info">Eligible, not published to QSL</Badge>}<span className="text-caption text-ink-muted">{item.qslNo}</span></div>
              <DetailGrid items={[
                { label: 'Scope', value: item.scope || '—' },
                { label: 'Qualification level', value: item.level ? `Level ${item.level}` : '—' },
                { label: 'Effective date', value: formatDate(item.effectiveDate) },
                { label: 'Valid until', value: item.expiryDate ? formatDate(item.expiryDate) : 'Not specified' },
                { label: 'Certified skills', value: item.skills.length ? item.skills.map(skill => `${skill.name} (L${skill.level})`).join(', ') : '—', wide: true },
              ]} />
            </SectionCard>
          ))}
        </div>
      );
    }

    if (tab === 'Risk') return <RiskTab supplier={supplier} riskValue={riskValue} />;

    if (tab === 'Performance') return (
      <div className="space-y-5">
        <EnsureSupply supplier={supplier} onViewKpi={() => setViewingKpi(true)} />
        {viewingKpi && <Modal title="KPI scorecard" eyebrow={`${supplier.name} · ${t('Demo data')}`} onClose={() => setViewingKpi(false)}>
          <SimpleTable columns={['KPI', 'Actual', 'Target', 'Trend', 'Status']} rows={[
            ['On-time delivery', '82.4%', '≥ 95%', 'Down 7.1%', 'Below target'], ['Defect rate', '2.8%', '≤ 1.0%', 'Up 0.6%', 'Below target'], ['Lead-time adherence', '89%', '≥ 90%', 'Stable', 'Near target'], ['Response time', '4.2 hrs', '≤ 8 hrs', 'Improving', 'On target'],
          ]} />
          <div className="flex justify-end"><Button variant="link" onClick={() => navigate('performance')}>{t('Open Q2 review')}</Button></div>
        </Modal>}
      </div>
    );

    if (tab === 'Documents') return <DocumentsTab supplier={supplier} />;

    if (tab === 'Audit') return (
      <Grid cols="split3">
        <SectionCard title="Audit summary">
          <DetailGrid columns={1} items={[{ label: 'Last audit', value: 'Jul 18, 2024' }, { label: 'Result', value: 'Conditional pass' }, { label: 'Score', value: '78 / 100' }, { label: 'Open findings', value: '3' }, { label: 'Next audit', value: 'Jan 20, 2025' }, { label: 'Audit owner', value: 'David Park' }]} />
        </SectionCard>
        <SectionCard title="Findings" action="View audit report" onAction={() => navigate('audit')} className="xl:col-span-2">
          <SimpleTable columns={['Finding', 'Severity', 'Owner', 'Status']} rows={[
            ['Calibration records incomplete', 'Major', 'Quality Lead', 'CAR raised'], ['Training matrix out of date', 'Minor', 'HR Manager', 'In progress'], ['Waste log retention gap', 'Minor', 'EHS Manager', 'Open'],
          ]} />
        </SectionCard>
      </Grid>
    );

    if (tab === 'CAR') return (
      <div className="space-y-5">
        <SectionCard title="CAR & CAP" action="View CAR / CAP" onAction={() => navigate('car', undefined, supplier.id)}>
          {listCars().some(item => item.supplier === supplier.name)
            ? <TableContainer><Table minWidth={900}>
              <HeadRow columns={['CAR', 'Issue', 'Severity', 'Due date', 'SQM stage', 'SQM']} />
              <tbody>{listCars().filter(item => item.supplier === supplier.name).map(item => <Tr key={item.id}>
                <Td className="font-mono text-caption">{item.id}</Td><Td>{item.issue}</Td><Td>{item.severity}</Td><Td>{item.due}</Td><Td><SqmStageBadge stage={item.sqm.stage} /></Td><Td><SqmLink car={item} /></Td>
              </Tr>)}</tbody>
            </Table></TableContainer>
            : <EmptyState title="No CAR cases for this supplier" />}
        </SectionCard>
      </div>
    );

    return (
      <SectionCard title="Complete activity log" action="Export">
        <ul>
          {activities.map((activity, index) => (
            <li key={`${activity.date}${activity.event}${index}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-subtle py-3 last:border-0">
              <div className="w-24 text-caption text-ink-muted">{activity.date}</div>
              <Avatar initials={activity.area.slice(0, 2).toUpperCase()} />
              <div className="min-w-0 flex-1"><div className="text-body font-medium text-ink">{activity.event}</div><div className="mt-0.5 text-caption text-ink-muted">{`Updated by System · ${activity.area}`}</div></div>
              <Button variant="link">View</Button>
            </li>
          ))}
        </ul>
      </SectionCard>
    );
  };

  return (
    <Page>
      <Header breadcrumb={['Supplier Management', 'Supplier Directory', supplier.id]} title={supplier.name} />
      <PageScroll>
        <div className="border-b border-line bg-surface px-4 pt-4 md:px-6">
          <BackLink onClick={onBack}>Back to supplier directory</BackLink>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar initials={initials} size="xl" shape="square" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <div className="text-xl font-semibold text-ink">{supplier.name}</div>
                  <span className="rounded-control bg-sunken px-2 py-0.5 font-mono text-caption text-ink-muted">{supplier.id}</span>
                </div>
                <div className="mt-1 text-caption text-ink-muted">{supplier.category} · {supplier.country}</div>
              </div>
            </div>
            <Button size="md" onClick={() => setSourcingOpen(true)}>{sourcing ? 'Manage sourcing' : 'Add to sourcing'}</Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-10 gap-y-3 border-t border-line-subtle py-3">
            <Tag label="Lifecycle"><Badge tone={lifecycle.tone} dot>{lifecycle.label}</Badge></Tag>
            {showAvl && <Tag label="AVL assessment (demo)"><div className="flex flex-wrap gap-1">{avlBadges.length ? avlBadges.map(({ category, result }) => <Badge key={JSON.stringify([category, result])} tone={result === 'Pass' ? 'success' : result === 'Fail' ? 'danger' : 'neutral'}>{t(category)} · {t(result ?? 'No result')}</Badge>) : <Badge>No AVL records</Badge>}</div></Tag>}
            <Tag label="Risk"><Badge tone={riskTone} dot>{supplier.risk}</Badge></Tag>
            {sourcing && <Tag label="Sourcing"><StageBadge stage={sourcing.stage} /></Tag>}
            <Tag label="Owner">{supplier.owner}</Tag>
            {supplier.segment && <Tag label="Segment">{supplier.segment}</Tag>}
          </div>
          <Tabs label="Supplier sections" value={tab} onChange={setTab} items={tabs.map(item => ({ value: item, label: item === 'CAR' ? 'CAR & CAP' : item }))} />
        </div>
        <PageBody>
        {renderTab()}
      </PageBody>
      </PageScroll>
      {sourcingOpen && <SourcingModal supplier={supplier} onClose={() => setSourcingOpen(false)} />}
    </Page>
  );
}
