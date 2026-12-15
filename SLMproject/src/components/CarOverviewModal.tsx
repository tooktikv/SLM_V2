import type { Car } from '../data/cars';
import { findAudit } from '../data/audits';
import { suppliers } from '../data/suppliers';
import { useNavigation } from '../NavigationContext';
import { useT } from '../i18n';
import StatusBadge from './StatusBadge';
import { SqmLink, SqmStageBadge } from './Sqm';
import { Badge, Button, Callout, DetailGrid, Modal } from './ui';

export default function CarOverviewModal({ car: selected, onClose }: { car: Car; onClose: () => void }) {
  const { openAudit } = useNavigation();
  const t = useT();
  const sourceAudit = findAudit(selected.audit);
  const sourceFinding = sourceAudit?.findings.find(finding => finding.id === selected.finding);
  const riskSupplier = selected.residual ? suppliers.find(item => item.name === selected.supplier) : undefined;

  return <Modal title="CAR / CAP overview" eyebrow={selected.id} onClose={onClose}>
    <Callout compact tone="info" title="Read-only results from SQM">All actions must be completed in SQM.</Callout>
    <div><div className="text-body font-semibold text-ink">{selected.supplier}</div><p className="mt-1 text-body text-ink-soft">{selected.issue}</p></div>
    <DetailGrid items={[
      { label: 'Status', value: <StatusBadge status={selected.status} small /> },
      { label: 'SQM stage', value: <SqmStageBadge stage={selected.sqm.stage} /> },
      { label: 'CAP status', value: <Badge small>{selected.cap.status}</Badge> },
      { label: 'Severity', value: selected.severity },
      { label: 'Owner', value: selected.owner },
      { label: 'Due date', value: selected.due },
      { label: 'CAP due date', value: selected.cap.due },
      { label: 'Supplier response in SQM', value: selected.sqm.respondedAt ?? t('No response received yet') },
      { label: 'SQM CAR reference', value: selected.sqm.reference ?? t('Awaiting SQM reference') },
      { label: 'SQM CAP reference', value: selected.sqm.capReference ?? '—' },
      { label: 'Latest result received in SLM', value: selected.sqm.receivedAt ? new Date(selected.sqm.receivedAt).toLocaleString() : t('No SQM result received yet') },
      ...(selected.sqm.review ? [{ label: 'SQM review result', value: `${t(selected.sqm.review.decision)} · ${selected.sqm.review.by}` }] : []),
    ]} />
    {selected.residual ? <Callout compact tone="info" title="Residual Risk · Supplier Portal → SQM" actions={riskSupplier && <Button variant="link" onClick={() => { if (selected.residual && riskSupplier) openAudit({ kind: 'risk', supplierId: riskSupplier.id, caseId: selected.residual.caseId, dimension: selected.residual.dimension }); }}>Back to Residual Risk</Button>}>
      {selected.residual.caseId} · {t(selected.residual.dimension)}
    </Callout> : selected.audit !== '—' && <Callout compact tone={sourceAudit ? 'info' : 'warning'} title={sourceAudit ? 'Audit source' : 'Source audit not available in this demo'}
      actions={sourceAudit && <Button variant="link" onClick={() => openAudit({ kind: 'audit', auditId: sourceAudit.id, findingId: selected.finding })}>Open source audit</Button>}>
      {selected.audit}{selected.finding && ` · ${selected.finding}`}{sourceFinding && ` · ${sourceFinding.title}`}
      {sourceAudit && selected.finding && !sourceFinding && <p>{t('Source finding not found')}</p>}
    </Callout>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><SqmLink car={selected} /><Button onClick={onClose}>Close</Button></div>
  </Modal>;
}
