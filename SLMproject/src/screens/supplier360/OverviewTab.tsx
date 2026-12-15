import type { ComponentType, ReactNode } from 'react';
import type { Supplier } from '../../data/suppliers';
import StatusBadge from '../../components/StatusBadge';
import { BadgeCheckIcon, BuildingIcon, CheckSquareIcon, ClipboardCheckIcon, FileSearchIcon, ShieldAlertIcon, TrendingUpIcon, UserPlusIcon, type IconProps } from '../../components/icons';
import CompanyInformation, { DbdSection } from '../../components/CompanyInformation';
import { complianceCompanies, documentCategoryOf, type ComplianceItem } from '../../data/compliance';
import { onboardingCompanies } from '../../data/onboarding';
import { performanceSuppliers } from '../../data/performance';
import { financialGradeOf, financialIndicators, portfolioStrengths, riskCategories, riskScoreOf, strengthsOf } from '../../data/riskProfile';
import { useNavigation } from '../../NavigationContext';
import { getCurrentActor } from '../../qsl/actors';
import { useQslQuery } from '../../qsl/useQsl';
import { getSupplierQualification } from '../../qsl/services/queries';
import { formatDate } from '../qualification/shared';
import { audits } from '../../data/audits';
import { listCars, useCars } from '../../data/cars';
import { workFor } from './overview';
import { Badge, Button, Card, Grid, ProgressBar, RadarChart, cx, toneFill, type Tone } from '../../components/ui';

// The audit, CAR and performance lists name suppliers in a shortened form, so the first word is compared.
const sameSupplier = (a: string, b: string) => a.toLowerCase().split(' ')[0] === b.toLowerCase().split(' ')[0];
const average = (values: number[]) => Math.round(values.reduce((total, value) => total + value, 0) / values.length);
const toneOf = (value: number | null, good: number, fair: number): Tone => (value === null ? 'neutral' : value >= good ? 'success' : value >= fair ? 'warning' : 'danger');

// Segments of the compliance status bar, in display order.
const statusSegments: { label: string; fill: string; test: (item: ComplianceItem) => boolean }[] = [
  { label: 'Valid', fill: toneFill.success, test: item => item.status === 'Verified' },
  { label: 'Pending', fill: toneFill.info, test: item => item.status === 'Pending' },
  { label: 'Expiring soon', fill: toneFill.warning, test: item => item.status === 'Expiring' },
  { label: 'Expired or missing', fill: toneFill.danger, test: item => item.status === 'Expired' || item.status === 'Missing' || item.status === 'No data received' },
];

function Panel({ title, icon: Icon, action, onAction, children }: { title: string; icon: ComponentType<IconProps>; action?: string; onAction?: () => void; children: ReactNode }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-control bg-brand-50 text-brand-600"><Icon className="h-4 w-4" /></span>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
        </div>
        {action && <Button variant="link" onClick={onAction}>{action}</Button>}
      </div>
      <div className="p-5">{children}</div>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line-subtle py-2 text-body first:pt-0 last:border-0 last:pb-0">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right font-medium text-ink">{value}</span>
    </div>
  );
}

function Tile({ value, label, tone = 'neutral' }: { value: ReactNode; label: string; tone?: Tone }) {
  return (
    <div className="rounded-control bg-canvas p-3 text-center">
      <div className={cx('text-2xl font-semibold tabular-nums', tone === 'danger' ? 'text-danger-700' : tone === 'warning' ? 'text-warning-700' : 'text-ink')}>{value}</div>
      <div className="mt-0.5 text-caption text-ink-muted">{label}</div>
    </div>
  );
}

function Score({ value, tone, label, note }: { value: number | null; tone: Tone; label: string; note: string }) {
  return (
    <div className="px-5 py-4">
      <div className="text-body font-medium text-ink-soft">{label}</div>
      <div className="mt-1 flex items-baseline gap-1"><span className={cx('text-3xl font-semibold tabular-nums', tone === 'danger' ? 'text-danger-700' : tone === 'warning' ? 'text-warning-700' : 'text-ink')}>{value ?? '—'}</span>{value !== null && <span className="text-caption text-ink-muted">/ 100</span>}</div>
      <div className="mt-2"><ProgressBar value={value ?? 0} tone={tone} size="md" label={label} /></div>
      <div className="mt-2 text-caption text-ink-muted">{note}</div>
    </div>
  );
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-body"><span className="text-ink-soft">{label}</span><span className="font-medium tabular-nums text-ink">{value}%</span></div>
      <ProgressBar value={value} tone={toneOf(value, 85, 70)} size="md" label={label} />
    </div>
  );
}

// One-page overview of a supplier: pictures of what each module holds for this supplier, with a link to the detail.
export default function OverviewTab({ supplier, onOpenTab }: { supplier: Supplier; onOpenTab: (tab: string) => void }) {
  useCars();
  const { navigate } = useNavigation();
  const qualificationData = useQslQuery(() => getSupplierQualification(getCurrentActor(), supplier.id), [supplier.id]);
  const work = workFor(supplier);

  // Qualification and capability
  const qslItems = qualificationData.data?.items ?? [];
  const current = qslItems.filter(item => item.result === 'Pass' && (item.validity === 'Valid' || item.validity === 'Expiring'));
  const expiries = current.map(item => item.expiryDate).filter((date): date is string => !!date).sort();

  // Risk
  const strengths = strengthsOf(supplier);
  const strength = average(strengths);
  const indicators = financialIndicators[supplier.id];
  const gradeTone = toneOf(strengths[0], 65, 45);

  // Performance
  const performance = performanceSuppliers.find(item => sameSupplier(item.name, supplier.name));
  const performanceScore = performance?.score ?? (supplier.perf || null);

  // Documents and compliance
  const company = complianceCompanies.find(item => item.id === supplier.id);
  const items = company?.items ?? [];
  const approved = items.filter(item => item.status === 'Verified' || item.status === 'Expiring');
  const documents = approved.filter(item => item.group === 'Documents' && documentCategoryOf(item) !== 'Insurance');

  // Audit and CAR
  const supplierAudits = audits.filter(item => sameSupplier(item.supplier, supplier.name));
  const supplierCars = listCars().filter(item => item.supplier === supplier.name);
  const latestAudit = [...supplierAudits].sort((a, b) => Date.parse(b.due) - Date.parse(a.due))[0];
  const overdueCars = supplierCars.filter(item => item.status === 'Overdue').length;

  // Onboarding
  const onboarding = onboardingCompanies.find(item => item.id === supplier.id);
  const required = onboarding?.documents.filter(item => item.required) ?? [];

  return (
    <div className="space-y-5">
      <Card>
        <div className="grid grid-cols-1 divide-line sm:grid-cols-3 sm:divide-x">
          <Score value={performanceScore} tone={toneOf(performanceScore, 80, 60)} label="Performance" note="Weighted score" />
          <Score value={company?.compliance ?? null} tone={toneOf(company?.compliance ?? null, 85, 70)} label="Compliance" note="Requirements met" />
          <Score value={strength} tone={toneOf(strength, 70, 50)} label="Strength" note={supplier.risk} />
        </div>
      </Card>

      <Panel title="Company information" icon={BuildingIcon}>
        <CompanyInformation supplier={supplier} withDbd={false} columns={3} />
      </Panel>

      <Card padded><DbdSection supplier={supplier} /></Card>

      <Grid cols={3}>
        <Panel title="Risk" icon={ShieldAlertIcon} action="View" onAction={() => onOpenTab('Risk')}>
          <RadarChart ariaLabel="Supplier strength by category" axes={[...riskCategories]} series={[{ label: 'Portfolio average', values: portfolioStrengths(), reference: true }, { label: supplier.name, values: strengths }]} />
          <div className="mt-3 flex items-center gap-3 border-t border-line-subtle pt-3">
            <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-lg font-semibold', gradeTone === 'success' ? 'bg-success-50 text-success-700' : gradeTone === 'warning' ? 'bg-warning-50 text-warning-700' : 'bg-danger-50 text-danger-700')}>{financialGradeOf(strengths[0])}</span>
            <div className="min-w-0 flex-1"><div className="text-body font-medium text-ink">Financial rating</div><div className="text-caption text-ink-muted">{`Risk score ${riskScoreOf(supplier.risk)}/100`}</div></div>
            <div className="flex flex-col items-end gap-1"><StatusBadge status={supplier.risk} small />{indicators && <Badge small tone={indicators.outlook === 'Negative' ? 'danger' : indicators.outlook === 'Positive' ? 'success' : 'neutral'}>{`Outlook ${indicators.outlook}`}</Badge>}</div>
          </div>
        </Panel>
        <Panel title="Performance" icon={TrendingUpIcon} action="View" onAction={() => onOpenTab('Performance')}>
          {performance ? (
            <div className="space-y-4">
              <Bar label="Delivery" value={performance.delivery} />
              <Bar label="Quality" value={performance.quality} />
              <Bar label="Cost" value={performance.cost} />
              <Bar label="Responsiveness" value={performance.resp} />
            </div>
          ) : <div className="text-body text-ink-muted">No performance data yet.</div>}
        </Panel>
        <Panel title="Documents & compliance" icon={ClipboardCheckIcon} action="View" onAction={() => onOpenTab('Documents')}>
          {items.length ? (
            <div className="space-y-4">
              <div role="img" aria-label="Status of the tracked items" className="flex h-3 overflow-hidden rounded-full bg-sunken">
                {statusSegments.map(segment => <div key={segment.label} className={segment.fill} style={{ width: `${(items.filter(segment.test).length / items.length) * 100}%` }} />)}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-caption">
                {statusSegments.map(segment => (
                  <div key={segment.label} className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-ink-muted"><span aria-hidden="true" className={cx('h-2 w-2 rounded-full', segment.fill)} />{segment.label}</span><span className="font-medium tabular-nums text-ink">{items.filter(segment.test).length}</span></div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Tile value={documents.length} label="Verified documents" />
                <Tile value={approved.filter(item => item.group !== 'Documents').length} label="Compliance passed" />
              </div>
            </div>
          ) : <div className="text-body text-ink-muted">No compliance data yet.</div>}
        </Panel>

        <Panel title="Qualification & capability" icon={BadgeCheckIcon} action="View" onAction={() => onOpenTab('Qualification')}>
          <div className="mb-4 flex items-center justify-between"><span className="text-body text-ink-muted">Status</span><StatusBadge status={supplier.qualificationStatus || supplier.qual} small /></div>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Tile value={`${current.length}/${qslItems.length}`} label="Current qualifications" />
            <Tile value={current.reduce((total, item) => total + item.skills.length, 0)} label="Certified skills" />
          </div>
          <Row label="Next expiry" value={expiries[0] ? formatDate(expiries[0]) : '—'} />
          <Row label="Registered products" value={supplier.productTypes?.join(', ') ?? '—'} />
        </Panel>

        <Panel title="Tasks & samples" icon={CheckSquareIcon} action="Manage tasks" onAction={() => navigate('tasks', undefined, supplier.id)}>
          <div className="grid grid-cols-3 gap-3">
            <Tile value={work.openTasks} label="Open tasks" tone={work.overdueTasks ? 'danger' : 'neutral'} />
            <Tile value={work.waiting} label="Waiting for review" />
            <Tile value={work.samples} label="Samples in progress" tone={work.lateSamples ? 'danger' : 'neutral'} />
          </div>
        </Panel>

        <Panel title="Audit & CAR" icon={FileSearchIcon} action="View" onAction={() => onOpenTab(supplierAudits.length ? 'Audit' : 'CAR')}>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <Tile value={supplierAudits.reduce((total, audit) => total + audit.findings.filter(finding => finding.status !== 'Closed').length, 0)} label="Open findings" />
            <Tile value={supplierCars.filter(item => item.status !== 'Completed').length} label="Open CARs" />
            <Tile value={overdueCars} label="Overdue CARs" tone={overdueCars ? 'danger' : 'neutral'} />
          </div>
          <Row label="Latest audit" value={latestAudit ? `${latestAudit.type} · ${latestAudit.status}` : 'None'} />
          {latestAudit && latestAudit.grade !== '—' && <Row label="Audit grade" value={latestAudit.grade} />}
        </Panel>

        {onboarding && (
          <Panel title="Onboarding" icon={UserPlusIcon} action="Open onboarding" onAction={() => navigate('onboarding', 'register', supplier.id)}>
            <div className="mb-4">
              <div className="mb-1 flex items-center justify-between text-body"><span className="text-ink-soft">{onboarding.step}</span><span className="font-medium tabular-nums text-ink">{onboarding.progress}%</span></div>
              <ProgressBar value={onboarding.progress} size="md" label="Onboarding progress" />
            </div>
            <Row label="Required documents verified" value={`${required.filter(item => item.status === 'Verified').length}/${required.length}`} />
            <Row label="Source" value={`${onboarding.source} · ${onboarding.lastSync}`} />
          </Panel>
        )}
      </Grid>
    </div>
  );
}
