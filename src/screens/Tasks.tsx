import { acknowledgeSrmProject, changeSrmDemo, demoSupplier, useSrmDemo } from '../srm/useSrmDemo';
import { ProjectDetails, SrmScoreModal } from '../srm/Details';
import { useState } from 'react';
import Header from '../components/Header';
import AccessRequests from './tasks/AccessRequests';
import CarOverviewModal from '../components/CarOverviewModal';
import { capReviewOwner, listCars, useCars } from '../data/cars';
import { SqmLink, SqmStageBadge } from '../components/Sqm';
import { NewTaskModal } from '../components/NewTaskModal';
import { SampleDetailPanel } from '../components/SampleActions';
import { FlagIcon, StarIcon } from '../components/icons';
import { findSample } from '../samples';
import { useSamplesRevision } from '../samples/useSamples';
import { notificationUser } from '../data/notifications';
import { useT } from '../i18n';
import ExportButton from '../components/ExportButton';
import { suppliers } from '../data/suppliers';
import { useNavigation } from '../NavigationContext';
import { accessRequests } from '../data/accessRequests';
import type { AccessApproval } from '../data/accessRequests';
import { buildInbox, filterInbox, isInboxOverdue, type InboxCompletion, type InboxFlag, type InboxGroup, type InboxItem } from '../tasks/inbox';
import { getSourcing, sourcingTeam } from '../sourcing';
import { useSourcingRevision } from '../sourcing/useSourcing';
import { StageBadge } from './sourcing/shared';
import { RequestCard, ResponseCard, SupplierCard, formatDate, stamp } from './tasks/TaskParts';
import {
  TaskError, assignTask, completeTask, destinationOf, getTask, listTasks, resendToPortal, statusOf,
  isDocumentTask, isFavorite, isTaskClosed, resolveSupplierFollowUp, setTaskUrgent, toggleTaskFavorite,
  getTaskSupplier,
} from '../tasks';
import type { Task, TaskActor, TaskStatus } from '../tasks';
import { useTasksRevision } from '../tasks/useTasks';
import {
  Badge, Button, Callout, Card, CardBody, CardHeader, CellStack, DetailGrid, EmptyState, Grid, HeadRow, KpiCard, KpiGrid, Modal, Page, PageContent, SearchInput, SegmentedControl, Select, Table, TableContainer, Td, Th, Toolbar, Tr, cx, type Tone,
} from '../components/ui';

const statusTone: Record<TaskStatus, Tone> = {
  Draft: 'neutral', Assigned: 'info', 'In Progress': 'info', Submitted: 'brand', 'Under Review': 'brand', Returned: 'warning', Approved: 'success', Rejected: 'danger', Completed: 'success', Overdue: 'danger',
};
const supplierName = (id: string) => getTaskSupplier(id).name;

function TaskFlags({ task, variant = 'all' }: { task: Task; variant?: 'all' | 'favorite' | 'urgent' }) {
  const t = useT();
  const favorite = isFavorite(task, notificationUser);
  const [error, setError] = useState('');
  const run = (action: () => void) => {
    try { action(); setError(''); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Something went wrong'); }
  };
  return <div onClick={event => event.stopPropagation()} className={cx('flex flex-wrap items-center gap-2', variant !== 'all' && 'justify-center')}>
    {variant !== 'urgent' && <button type="button" aria-label={`${t('Favorite task')} ${task.id}`} aria-pressed={favorite} title={t('Favorite is personal; notifications follow task activity')} className={cx('inline-flex items-center justify-center gap-1 rounded-control text-caption hover:bg-warning-50', variant === 'favorite' ? 'size-9' : 'px-2 py-1', favorite ? 'text-warning-700' : 'text-ink-muted')} onClick={() => run(() => toggleTaskFavorite(notificationUser, task.id))}>
      <StarIcon className={cx('size-4', favorite && 'fill-current')} />{variant === 'all' && t('Favorite')}
    </button>}
    {variant !== 'favorite' && isDocumentTask(task) && <button type="button" aria-label={`${t('Urgent document')} ${task.id}`} title={t('Urgent document')} aria-pressed={!!task.urgent} disabled={isTaskClosed(task)} className={cx('inline-flex items-center justify-center gap-1 rounded-control text-caption hover:bg-danger-50 disabled:opacity-50', variant === 'urgent' ? 'size-9' : 'px-2 py-1', task.urgent ? 'bg-danger-50 font-semibold text-danger-700' : 'text-ink-muted')} onClick={() => run(() => setTaskUrgent({ name: notificationUser, role: 'Buyer' }, task.id, !task.urgent))}>
      <FlagIcon className={cx('size-4', task.urgent && 'fill-current')} />{variant === 'all' && t('Urgent')}
    </button>}
    {error && <span role="alert" className="text-caption text-danger-700">{t(error)}</span>}
  </div>;
}

// Opens the module list the task belongs to, already narrowed to the task's supplier.
function useOpenInModule() {
  const { navigate, openSupplier } = useNavigation();
  return (task: Task) => {
    const from = { taskId: task.id, supplierName: supplierName(task.supplierId) };
    switch (destinationOf(task)) {
      case 'Onboarding register': return navigate('onboarding', 'register', task.supplierId, from);
      case 'Qualification list': return navigate('qualification', 'pending', task.supplierId, from);
      case 'Capability list': return navigate('qualification', 'qualified', task.supplierId, from);
      case 'Document renewal': return navigate('compliance', 'renewal', task.supplierId, from);
      case 'Supplier profile': {
        const supplier = suppliers.find(item => item.id === task.supplierId);
        if (supplier) openSupplier(supplier, 'Overview', from);
      }
    }
  };
}
function TaskDetailModal({ id, actor, onClose }: { id: string; actor: TaskActor; onClose: () => void }) {
  const openInModule = useOpenInModule();
  const { openSupplier } = useNavigation();
  useTasksRevision();
  useSamplesRevision();
  const task = getTask(id);
  const sample = task.sampleRequestId ? findSample(task.sampleRequestId).sample : undefined;
  const openProfile = (item: Task) => { const supplier = suppliers.find(entry => entry.id === item.supplierId); if (supplier) openSupplier(supplier, 'Overview', { taskId: item.id, supplierName: supplier.name }); };
  const [notice, setNotice] = useState<{ tone: 'danger' | 'success'; text: string } | null>(null);
  const run = (action: () => unknown, success: string) => { try { action(); setNotice({ tone: 'success', text: success }); } catch (error) { setNotice({ tone: 'danger', text: error instanceof TaskError || error instanceof Error ? error.message : 'Something went wrong' }); } };
  const status = statusOf(task);

  return (
    <Modal title={task.title} eyebrow={task.id} onClose={onClose}>
        <TaskFlags task={task} />
        {notice && <Callout tone={notice.tone} title={notice.text} />}
        {!sample && task.portalSync === 'Failed' && (
          <Callout tone="danger" title="The Supplier Portal did not receive this task" actions={<Button onClick={() => run(() => resendToPortal(actor, task.id), 'Resent to the Supplier Portal')}>Resend</Button>}>Check Administration → Integration → Logs for the error.</Callout>
        )}
        <Grid cols={1}>
          <div className="space-y-4">
            {sample ? <Card>
              <CardHeader title="Sample Request" description={sample.id} actions={<Badge tone={statusTone[status]}>{sample.status}</Badge>} />
              <CardBody className="space-y-5">
                <DetailGrid items={[{ label: 'Task ID', value: task.id }, { label: 'Request', value: sample.id }, { label: 'Product', value: sample.product }, { label: 'Specification', value: sample.spec }, { label: 'Quantity', value: sample.qty }, { label: 'Required by', value: <span>{sample.required}{!isTaskClosed(task) && task.status !== 'Draft' && <span className={cx('ml-2 text-caption', daysUntil(task.dueDate) < 0 ? 'text-danger-700' : 'text-ink-muted')}>{dueText(task)}</span>}</span> }, { label: 'Requested by', value: sample.requester }, { label: 'Purpose', value: sample.purpose }]} />
                <SampleDetailPanel key={sample.id} sample={sample} />
              </CardBody>
            </Card> : <>
            <RequestCard task={task} actions={<div className="flex items-center gap-3"><Button size="xs" variant="link" onClick={() => openInModule(task)}>{`Open in ${destinationOf(task)}`}</Button><Badge tone={statusTone[status]} dot>{status}</Badge></div>} />

            <ResponseCard key={`${task.id}-${task.submissions.length}`} task={task} />
            </>}
            {!!task.followUps?.length && <Card>
              <CardHeader title="Supplier follow-up" description="Messages flagged by the sourcing team" />
              <CardBody><ul className="space-y-3">{task.followUps.map((item, index) => <li key={`${item.id}-${index}`} className="rounded-control border border-line p-3">
                <p className="whitespace-pre-wrap text-ink">{item.text}</p>
                <p className="mt-1 text-caption text-ink-muted">{item.by} · {stamp(item.at)}</p>
                {item.resolvedAt ? <Badge tone="success">Follow-up resolved</Badge> : <Button size="xs" onClick={() => run(() => resolveSupplierFollowUp(actor, task.id, item.id), 'Follow-up resolved')}>Mark followed up</Button>}
              </li>)}</ul></CardBody>
            </Card>}
          </div>

          <div className="space-y-4">
            {!sample && task.status === 'Draft' && <Card padded><Button variant="primary" onClick={() => run(() => assignTask(actor, task.id), 'Assigned and sent to the Supplier Portal')}>Assign to supplier</Button></Card>}

            {!sample && task.status === 'Approved' && <Card padded><Button variant="primary" onClick={() => run(() => completeTask(actor, task.id), 'Task completed')}>Mark completed</Button></Card>}

            <SupplierCard task={task} onOpenProfile={() => openProfile(task)} />

            <Card>
              <CardHeader title="History" />
              <ol className="space-y-3 p-5">{[...task.history].reverse().map((entry, index) => (
                <li key={index} className="border-l-2 border-brand-200 pl-3">
                  <div className="text-body font-medium text-ink">{entry.action}</div>
                  <div className="text-caption text-ink-muted">{entry.by} · {stamp(entry.at)}{entry.note ? ` · ${entry.note}` : ''}</div>
                </li>
              ))}</ol>
            </Card>
          </div>
        </Grid>
        <div className="flex justify-end border-t border-line pt-4"><Button onClick={onClose}>Close</Button></div>
    </Modal>
  );
}

type Bucket = 'review' | 'supplier' | 'draft' | 'closed';
const bucketOfStatus = (state: TaskStatus): Bucket => {
  if (state === 'Draft') return 'draft';
  if (state === 'Submitted' || state === 'Under Review') return 'review';
  if (state === 'Approved' || state === 'Completed' || state === 'Rejected') return 'closed';
  return 'supplier';
};
const bucketOf = (task: Task) => bucketOfStatus(statusOf(task));
const actionLabel: Record<Bucket, string> = { review: 'Review response', supplier: 'View', draft: 'Review and send', closed: 'View' };

const EVERYONE = 'All sourcing team';
// One supplier has one responsible sourcing person; suppliers outside sourcing fall back to the supplier owner.
const responsibleOf = (supplierId: string) => getSourcing(supplierId)?.assignee ?? getTaskSupplier(supplierId).owner;

const daysUntil = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86_400_000);
const dueText = (task: Task) => {
  const days = daysUntil(task.dueDate);
  return days < 0 ? `${-days}d overdue` : days === 0 ? 'Due today' : `${days}d left`;
};

function responseOf(task: Task): { primary: string; secondary?: string } {
  const state = statusOf(task);
  if (task.sampleRequestId) {
    const sample = findSample(task.sampleRequestId).sample;
    return { primary: sample.status, secondary: sample.id };
  }
  const latest = task.submissions[task.submissions.length - 1];
  const returned = task.reviews[task.reviews.length - 1];
  if (state === 'Draft') return { primary: 'Not sent to supplier' };
  if (state === 'Submitted' || state === 'Under Review') return { primary: 'Response received', secondary: `Revision ${latest.revision} · ${formatDate(latest.submittedAt)}` };
  if (state === 'Approved' || state === 'Completed') return { primary: 'Response accepted', secondary: latest ? `Revision ${latest.revision} · ${formatDate(latest.submittedAt)}` : undefined };
  if (state === 'Rejected') return { primary: 'Response rejected', secondary: returned?.comment || undefined };
  if (task.status === 'Returned') return { primary: 'Returned for correction', secondary: returned?.comment || undefined };
  if (task.status === 'In Progress') return { primary: 'Supplier is working on it' };
  return { primary: 'Waiting for the supplier to start' };
}

export default function Tasks() {
  const t = useT();
  const { focusSupplierId, focusTaskId, navigate, section } = useNavigation();
  useCars();
  useTasksRevision();
  useSourcingRevision();
  const [selectedKey, setSelectedKey] = useState<string | undefined>(focusTaskId ? `task:${focusTaskId}` : undefined);
  const [creating, setCreating] = useState(false);
  const [viewer, setViewer] = useState(EVERYONE);
  const [completion, setCompletion] = useState<InboxCompletion>('all');
  const [group, setGroup] = useState<InboxGroup>(section === 'srm' ? 'srm' : '');
  const [approvals, setApprovals] = useState<Record<string, AccessApproval>>({});
  const srmData = useSrmDemo();
  const [search, setSearch] = useState(focusSupplierId ?? '');
  const [type, setType] = useState('');
  const [flag, setFlag] = useState<InboxFlag>('');
  const [taskStatus, setTaskStatus] = useState('');
  const [busySrm, setBusySrm] = useState('');
  const [srmError, setSrmError] = useState('');
  const everyone = viewer === EVERYONE;
  const actor: TaskActor = { name: everyone ? 'James Kim' : viewer, role: 'Buyer' };

  const inbox = buildInbox({
    tasks: listTasks(), requests: accessRequests, approvals, cars: listCars(),
    projects: srmData.projects, rounds: srmData.records, srmGranted: srmData.granted, srmSupplier: demoSupplier,
    responsibleOf, capOwnerOf: capReviewOwner, scoreOwner: notificationUser,
  });
  const scoped = filterInbox(inbox, { search, group, type, status: taskStatus, flag, user: notificationUser, owner: everyone ? undefined : viewer });
  const visible = filterInbox(scoped, { completion }).sort((a, b) => Number(a.done) - Number(b.done) || Number(isInboxOverdue(b)) - Number(isInboxOverdue(a)));
  const closed = scoped.filter(item => item.done).length;
  const overdue = scoped.filter(item => isInboxOverdue(item)).length;
  const owners = [...new Set([...sourcingTeam, ...inbox.map(item => item.owner), notificationUser])].sort();
  const types = [...new Set(inbox.map(item => item.type))].sort();
  const statuses = [...new Set(inbox.map(item => item.status))].sort();
  const selected = inbox.find(item => item.key === selectedKey);
  const viewerSelect = <Select aria-label="Responsible person" value={viewer} onChange={event => setViewer(event.target.value)}><option value={EVERYONE}>{EVERYONE}</option>{owners.map(name => <option key={name} value={name}>{name}</option>)}</Select>;

  function openItem(item: InboxItem) {
    setSrmError('');
    setSelectedKey(item.key);
  }

  const closeDetails = () => focusTaskId ? navigate('tasks') : setSelectedKey(undefined);

  async function performSrm(id: string, action: () => Promise<void>) {
    setBusySrm(id);
    setSrmError('');
    try { await action(); }
    catch (err) { setSrmError(err instanceof Error ? err.message : String(err)); }
    finally { setBusySrm(''); }
  }

  return (
    <Page>
      <Header breadcrumb={['Overview']} title="My Tasks" extra={viewerSelect} />
      <PageContent>
        <KpiGrid cols={4}>
          <KpiCard label="All tasks" value={scoped.length} note="All task categories in one place" tone="brand" />
          <KpiCard label="Not done" value={scoped.length - closed} note="Waiting, in progress or awaiting review" tone="warning" />
          <KpiCard label="Done tasks" value={closed} note="Finished according to the source workflow" tone="success" />
          <KpiCard label="Overdue" value={overdue} note="Open tasks past the due date" tone={overdue ? 'danger' : 'neutral'} />
        </KpiGrid>

        {srmError && <Callout tone="danger">{srmError}</Callout>}
        <Card className="overflow-hidden">
            <div className="border-b border-line-subtle p-4">
              <Toolbar
                title={everyone ? 'Team tasks' : 'My tasks'}
                description={`${visible.length} / ${scoped.length} ${t('Tasks')}`}
                actions={<>
                  <ExportButton filename="slm-my-tasks" columns={['Task', 'Title', 'Supplier ID', 'Supplier', 'Responsible', 'Type', 'Due', 'Status', 'Task completion']} rows={visible.map(item => [item.id, item.title, item.supplierId ?? '', item.supplier, item.owner, item.type, item.dueDate ?? '', item.status, item.done ? 'Done tasks' : 'Not done'])} />
                  <Button variant="primary" onClick={() => setCreating(true)}>+ New Task</Button>
                </>}>
                <SearchInput placeholder="Search task or supplier" value={search} onChange={event => setSearch(event.target.value)} aria-label={t('Search tasks')} />
                <Select key="group" aria-label="Task category" value={group} onChange={event => setGroup(event.target.value as InboxGroup)}><option value="">All task categories</option><option value="task">Supplier Tasks</option><option value="access">Access Requests</option><option value="cap">CAP Review</option><option value="srm">SRM Review</option></Select>
                <Select key="type" aria-label="Task type" value={type} onChange={event => setType(event.target.value)}><option value="">All task types</option>{types.map(item => <option key={item} value={item}>{item}</option>)}</Select>
                <Select key="status" aria-label="Task status" value={taskStatus} onChange={event => setTaskStatus(event.target.value)}><option value="">All statuses</option>{statuses.map(status => <option key={status} value={status}>{status}</option>)}</Select>
                <Select key="flags" aria-label="Task flags" value={flag} onChange={event => setFlag(event.target.value as InboxFlag)}><option value="">All task flags</option><option value="favorite">My favorites</option><option value="urgent">Urgent documents</option><option value="follow-up">Supplier follow-up</option></Select>
              </Toolbar>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3">
                <SegmentedControl<InboxCompletion> className="max-w-full flex-wrap" label={t('Task completion')} value={completion} onChange={setCompletion} items={[
                  { value: 'all', label: `${t('All')} (${scoped.length})` },
                  { value: 'pending', label: `${t('Not done')} (${scoped.length - closed})` },
                  { value: 'done', label: `${t('Done tasks')} (${closed})` },
                ]} />
                <p className="text-caption text-ink-muted">{t('Task types are shown in the same list. Source statuses and actions stay unchanged.')}</p>
              </div>
            </div>
            <TableContainer>
              <Table minWidth={1100}>
                <HeadRow leading={<><Th className="w-12" align="center"><span className="sr-only">Favorite</span><StarIcon className="mx-auto size-4" /></Th><Th className="w-12" align="center"><span className="sr-only">Urgent document</span><FlagIcon className="mx-auto size-4" /></Th></>} columns={['Task', 'Task type', 'Supplier', 'Due', 'Status']} trailing={<Th align="right">Actions</Th>} />
                <tbody>{visible.map(item => {
                  const reply = item.kind === 'task' ? responseOf(item.task) : undefined;
                  const sourcing = item.supplierId ? getSourcing(item.supplierId) : undefined;
                  const action = item.kind === 'task' ? actionLabel[bucketOf(item.task)] : item.kind === 'cap' ? 'View overview' : item.kind === 'srm-project' ? 'View project' : item.kind === 'srm-score' ? 'View scores' : 'View details';
                  return (
                    <Tr key={item.key} onClick={() => openItem(item)}>
                      <Td className="w-12">{item.kind === 'task' && <TaskFlags task={item.task} variant="favorite" />}</Td>
                      <Td className="w-12">{item.kind === 'task' && isDocumentTask(item.task) && <TaskFlags task={item.task} variant="urgent" />}</Td>
                      <Td className="max-w-xs"><CellStack primary={item.title} secondary={item.id} /></Td>
                      <Td><Badge small>{item.type}</Badge>{item.kind === 'access' && <p className="mt-1 text-caption text-ink-muted">{item.request.role}</p>}</Td>
                      <Td>
                        <div className="font-medium text-ink">{item.supplier}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-caption text-ink-muted">
                          {sourcing && <StageBadge stage={sourcing.stage} small />}
                          <span>{item.owner}</span>
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap"><div>{item.dueDate ? formatDate(item.dueDate) : '—'}</div>{isInboxOverdue(item) && <div className="text-caption font-semibold text-danger-700">{t('Overdue')}</div>}</Td>
                      <Td>
                        {item.kind === 'cap' ? <SqmStageBadge stage={item.car.sqm.stage} /> : <Badge tone={item.kind === 'task' ? statusTone[statusOf(item.task)] : item.done ? 'success' : 'info'} small dot>{item.status}</Badge>}
                        <p className={cx('mt-1 text-micro', item.done ? 'text-success-700' : 'text-ink-muted')}>{t(item.done ? 'Done tasks' : 'Not done')}</p>
                        {reply && <div className="mt-1 text-caption text-ink-muted"><CellStack primary={reply.primary} secondary={reply.secondary} tone="plain" /></div>}
                      </Td>
                      <Td><div className="flex flex-wrap items-center justify-end gap-2" onClick={event => event.stopPropagation()}>
                        {item.kind === 'cap' && <SqmLink car={item.car} compact />}
                        <Button size="xs" onClick={() => openItem(item)}>{action}</Button>
                        {item.kind === 'srm-project' && !item.done && <Button size="xs" variant="primary" disabled={Boolean(busySrm)} onClick={() => void performSrm(item.id, () => acknowledgeSrmProject(item.project.id))}>Acknowledge project</Button>}
                      </div></Td>
                    </Tr>
                  );
                })}</tbody>
              </Table>
            </TableContainer>
            {visible.length === 0 && <EmptyState title="No tasks match the filters" />}
        </Card>
        <p className="text-caption text-ink-muted">{t('Completion follows each source workflow. CAP review completion does not close the CAR; all CAP decisions remain in SQM.')}</p>
      </PageContent>
      {creating && <NewTaskModal actor={actor} supplierOptions={everyone ? undefined : suppliers.filter(item => responsibleOf(item.id) === viewer)} onClose={() => setCreating(false)} onCreated={id => { setCreating(false); setSelectedKey(`task:${id}`); }} />}
      {selectedKey && !selected && <Modal title="Task not found" eyebrow={selectedKey} onClose={closeDetails}><EmptyState title="Task not found" /><div className="flex justify-end"><Button onClick={closeDetails}>Close</Button></div></Modal>}
      {selected?.kind === 'task' && <TaskDetailModal key={selected.key} id={selected.task.id} actor={actor} onClose={closeDetails} />}
      {selected?.kind === 'access' && <AccessRequests key={selected.key} request={selected.request} approval={approvals[selected.id]} viewer={viewer} teamView={everyone} responsibleOf={responsibleOf} onClose={closeDetails} onApprove={approval => setApprovals(current => current[selected.id] ? current : { ...current, [selected.id]: approval })} />}
      {selected?.kind === 'cap' && <CarOverviewModal car={selected.car} onClose={closeDetails} />}
      {selected?.kind === 'srm-project' && <Modal title={selected.project.name} eyebrow={`${selected.supplier} · ${selected.id}`} badge={<Badge tone={selected.done ? 'success' : 'info'}>{selected.status}</Badge>} onClose={closeDetails}>
        <ProjectDetails project={selected.project} />
        {srmError && <Callout tone="danger">{srmError}</Callout>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button onClick={closeDetails}>Close</Button>
          {!selected.done && <Button variant="primary" disabled={Boolean(busySrm)} onClick={() => void performSrm(selected.id, () => acknowledgeSrmProject(selected.project.id))}>Acknowledge project</Button>}
        </div>
      </Modal>}
      {selected?.kind === 'srm-score' && <SrmScoreModal round={selected.round} granted={srmData.granted} busy={Boolean(busySrm)} error={srmError} onAdvance={() => void performSrm(selected.id, () => changeSrmDemo('advance', selected.round))} onClose={closeDetails} />}
    </Page>
  );
}
