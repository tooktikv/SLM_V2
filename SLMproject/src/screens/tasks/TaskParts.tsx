import { useState, type ReactNode } from 'react';
import { getConfig } from '../../config';
import { supplierProfiles } from '../../data/contacts';
import { suppliers } from '../../data/suppliers';
import { getExternalSupplierId } from '../../integration';
import { getSourcing } from '../../sourcing';
import { getTaskSupplier, statusOf } from '../../tasks';
import type { Task } from '../../tasks';
import { Badge, Button, Card, CardBody, CardHeader, DetailGrid, EmptyState, Eyebrow, SegmentedControl } from '../../components/ui';
import { StageBadge } from '../sourcing/shared';

export const formatDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00Z` : value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const stamp = (value: string) => `${formatDate(value)} ${new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

const items = (text: string) => text.split(',').map(item => item.trim()).filter(Boolean);
const daysUntil = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86_400_000);

const fileMeta = (name: string) => {
  const extension = (name.split('.').pop() ?? 'file').toUpperCase();
  return { extension, size: `${((name.length * 53) % 800) + 120} KB` };
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-b border-line-subtle py-2.5 last:border-0"><dt className="text-body text-ink-muted">{label}</dt><dd className="max-w-[28rem] text-right text-body text-ink">{children}</dd></div>;
}

// What the supplier was asked to do, and which of the requested items have arrived.
export function RequestCard({ task, actions }: { task: Task; actions: ReactNode }) {
  const state = statusOf(task);
  const latest = task.submissions[task.submissions.length - 1];
  const template = task.templateId ? getConfig('taskTemplates').find(item => item.id === task.templateId) : undefined;
  const assigned = task.history.find(entry => entry.action === 'Assigned to supplier');
  const days = daysUntil(task.dueDate);
  const open = state === 'Assigned' || state === 'In Progress' || state === 'Returned' || state === 'Overdue' || state === 'Submitted' || state === 'Under Review';
  const forms = items(task.requiredForms);
  const documents = items(task.requiredDocuments);
  const required = [...forms.map(name => ({ name, kind: 'Form', received: !!latest && Object.keys(latest.answers).length > 0 })), ...documents.map(name => ({ name, kind: 'Document', received: !!latest && latest.files.length > 0 }))];
  const itemBadge = (received: boolean) => (state === 'Draft' ? <Badge small>Not sent</Badge> : received ? <Badge small tone="success" dot>Received</Badge> : <Badge small tone="warning" dot>Not received yet</Badge>);

  return (
    <Card>
      <CardHeader title="Request details" description="What the supplier was asked to provide" actions={actions} />
      <CardBody className="space-y-5">
        <DetailGrid items={[
          { label: 'Task ID', value: <span className="font-mono">{task.id}</span> },
          { label: 'Task type', value: task.taskTypeName },
          { label: 'Template', value: template?.name ?? 'No template' },
          { label: 'Internal owner', value: task.owner },
          { label: 'Created', value: formatDate(task.createdAt) },
          { label: 'Sent to supplier', value: assigned ? stamp(assigned.at) : 'Not sent yet' },
          { label: 'Due date', value: <span>{formatDate(task.dueDate)}{open && <span className={days < 0 ? 'ml-2 text-caption font-semibold text-danger-700' : 'ml-2 text-caption text-ink-muted'}>{days < 0 ? `${-days}d overdue` : days === 0 ? 'Due today' : `${days}d left`}</span>}</span> },
          { label: 'Supplier Portal', value: task.portalSync ? <Badge small tone={task.portalSync === 'Sent' ? 'success' : 'danger'}>{task.portalSync === 'Sent' ? 'Delivered' : 'Delivery failed'}</Badge> : 'Not sent yet' },
          { label: 'Review workflow', value: task.workflow.type === 'Auto-accept' ? 'Auto-accept (no review)' : task.workflow.type === 'Two-step review' ? `Two-step review: ${task.workflow.reviewerRole}, then ${task.workflow.secondReviewerRole}` : `Single reviewer: ${task.workflow.reviewerRole}`, wide: true },
        ]} />

        <section>
          <Eyebrow>Instructions to the supplier</Eyebrow>
          <p className="mt-2 rounded-control border border-line-subtle bg-canvas p-3 text-body text-ink-soft">{task.instructions || 'No instructions were added.'}</p>
        </section>

        <section>
          <Eyebrow>Required items</Eyebrow>
          {required.length ? (
            <ul className="mt-2 divide-y divide-line-subtle rounded-control border border-line-subtle">
              {required.map(item => (
                <li key={`${item.kind}-${item.name}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div><div className="text-body font-medium text-ink">{item.name}</div><div className="text-caption text-ink-muted">{item.kind}</div></div>
                  {itemBadge(item.received)}
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-body text-ink-muted">No specific form or document was required.</p>}
        </section>
      </CardBody>
    </Card>
  );
}

// Every submission the supplier made, with its answers, files, note and the review decision it received.
export function ResponseCard({ task }: { task: Task }) {
  const [picked, setPicked] = useState<number | null>(null);
  const state = statusOf(task);
  const count = task.submissions.length;
  const revision = Math.min(picked ?? count, count);
  const submission = task.submissions[revision - 1];
  const decisions = task.reviews.filter(review => review.revision === revision);
  const waiting = state === 'Draft' ? 'The task has not been sent to the supplier yet' : state === 'In Progress' ? 'The supplier has started and has not submitted yet' : 'Waiting for the supplier to respond';

  return (
    <Card>
      <CardHeader
        title="Supplier response"
        description={submission ? `Revision ${submission.revision} of ${count} · ${stamp(submission.submittedAt)}` : 'Nothing submitted yet'}
        actions={count > 1 ? <SegmentedControl<string> label="Submission revision" value={String(revision)} onChange={value => setPicked(Number(value))} items={task.submissions.map(item => ({ value: String(item.revision), label: `Revision ${item.revision}` }))} /> : undefined}
      />
      <CardBody className="space-y-5">
        {!submission && <EmptyState title="No response yet" description={waiting} />}
        {submission && (
          <>
            {decisions.length > 0 && (
              <div className="space-y-2">
                {decisions.map((review, index) => (
                  <div key={index} className="rounded-control border border-line-subtle bg-canvas p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><Badge small tone={review.decision === 'Approved' ? 'success' : review.decision === 'Returned' ? 'warning' : 'danger'}>{review.decision}</Badge><span className="text-caption text-ink-muted">{`Step ${review.step} · ${[review.role, review.by !== review.role ? review.by : ''].filter(Boolean).join(' · ')} · ${stamp(review.at)}`}</span></div>
                    {review.comment && <p className="mt-2 text-body text-ink-soft">{review.comment}</p>}
                  </div>
                ))}
              </div>
            )}

            <section>
              <Eyebrow>Answers</Eyebrow>
              {Object.keys(submission.answers).length
                ? <dl className="mt-1">{Object.entries(submission.answers).map(([key, value]) => <Row key={key} label={key}>{value}</Row>)}</dl>
                : <p className="mt-2 text-body text-ink-muted">No form answers were submitted.</p>}
            </section>

            <section>
              <Eyebrow>Attachments</Eyebrow>
              {submission.files.length ? (
                <ul className="mt-2 divide-y divide-line-subtle rounded-control border border-line-subtle">
                  {submission.files.map(file => {
                    const meta = fileMeta(file);
                    return (
                      <li key={file} className="flex items-center gap-3 px-3 py-2.5">
                        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-50 text-micro font-semibold text-brand-700">{meta.extension}</span>
                        <div className="min-w-0 flex-1"><div className="truncate text-body font-medium text-ink">{file}</div><div className="text-caption text-ink-muted">{`${meta.extension} file · ${meta.size}`}</div></div>
                        <Button size="xs" variant="link" disabled title="Files are not stored in this demo">View</Button>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="mt-2 text-body text-ink-muted">No file was attached.</p>}
            </section>

            {submission.note && (
              <section>
                <Eyebrow>Note from the supplier</Eyebrow>
                <p className="mt-2 rounded-control border border-line-subtle bg-canvas p-3 text-body text-ink-soft">{submission.note}</p>
              </section>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}

// Who the supplier is and who looks after it, so the task can be handled without leaving this page.
export function SupplierCard({ task, onOpenProfile }: { task: Task; onOpenProfile: () => void }) {
  const supplier = getTaskSupplier(task.supplierId);
  const hasProfile = suppliers.some(item => item.id === task.supplierId);
  const contact = supplierProfiles[task.supplierId]?.contacts.find(item => item.type === 'Primary') ?? supplierProfiles[task.supplierId]?.contacts[0];
  const sourcing = getSourcing(task.supplierId);
  if (!supplier) return null;
  return (
    <Card>
      <CardHeader title="Supplier" actions={hasProfile ? <Button size="xs" variant="link" onClick={onOpenProfile}>Open profile</Button> : <Badge small>Onboarding</Badge>} />
      <CardBody>
        <dl>
          <Row label="Name">{supplier.name}</Row>
          <Row label="Supplier ID"><span className="font-mono">{supplier.id}</span> <span className="font-mono text-caption text-ink-muted">{getExternalSupplierId(supplier.id)}</span></Row>
          <Row label="Category">{supplier.category}</Row>
          <Row label="Country">{supplier.country}</Row>
          <Row label="Responsible">{sourcing?.assignee ?? supplier.owner}</Row>
          <Row label="Sourcing stage">{sourcing ? <StageBadge stage={sourcing.stage} small /> : 'Not in sourcing'}</Row>
          {contact && <Row label="Supplier contact"><div>{contact.name}</div><div className="text-caption text-ink-muted">{contact.title}</div><a href={`mailto:${contact.email}`} className="break-all text-caption text-brand-700 hover:underline">{contact.email}</a></Row>}
        </dl>
      </CardBody>
    </Card>
  );
}
