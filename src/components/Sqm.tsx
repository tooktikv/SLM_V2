import type { Car, SqmStage } from '../data/cars';
import { mockSqmUrl, type SqmTarget } from '../data/sqm';
import { useT } from '../i18n';

const stageColor: Record<SqmStage, string> = {
  'Awaiting SQM reference': 'text-ink-muted', 'Awaiting supplier response': 'text-warning-700',
  'Awaiting CAP review': 'text-brand-700', 'Revision requested': 'text-warning-700',
  'CAP approved': 'text-success-700', 'CAP rejected': 'text-danger-700', Closed: 'text-success-700',
};

export function SqmStageBadge({ stage }: { stage: SqmStage }) {
  const t = useT();
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-caption font-medium ${stageColor[stage]}`}>
    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />{t(stage)}
  </span>;
}

export function SqmLink(props: ({ car: Car } | { target: SqmTarget }) & { label?: string; compact?: boolean }) {
  const t = useT();
  const href = 'car' in props ? props.car.sqm.url : mockSqmUrl(props.target);
  const label = props.label ?? (props.compact ? 'SQM (demo)' : 'car' in props && props.car.sqm.stage === 'Awaiting CAP review' ? 'Review CAP in SQM (demo)' : 'Open SQM (demo)');
  return <a href={href} target="_blank" rel="noopener noreferrer" title={t('Mock SQM link, opens in a new tab')} className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-control border text-caption font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 ${props.compact ? 'h-8 border-line bg-surface px-2.5 text-ink-soft hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700' : 'border-brand-200 bg-brand-50 px-3 py-2 text-brand-700 hover:bg-brand-100'}`}>
    {t(label)} <span aria-hidden="true">↗</span>
  </a>;
}
