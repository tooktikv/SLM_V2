import { useEffect, useId, useRef, useState } from 'react';
import { complianceCompanies } from '../data/compliance';
import { suppliers } from '../data/suppliers';
import { followUpSupplierMessage, isTaskClosed, listTasks, statusOf } from '../tasks';
import { useNavigation } from '../NavigationContext';
import { useTasksRevision } from '../tasks/useTasks';
import { ArrowLeftIcon, ChevronRightIcon, CloseIcon, FileSearchIcon, FlagIcon } from './icons';

type Reference = { key: string; kind: 'งาน' | 'เอกสาร'; title: string; detail: string };
type Message = { sender: 'sourcing' | 'supplier'; text: string; reference?: Reference; request?: boolean };
type Thread = { messages: Message[]; unread: number; draft: string; referenceKey?: string; requested: string[] };

const owner = 'S. Chen';
const portfolio = suppliers.filter(supplier => supplier.owner === owner);
const contacts: Record<string, { name: string; greeting: string }> = {
  'SUP-0012': { name: 'Anna Weber', greeting: 'สวัสดีค่ะ รบกวนแจ้งรายการเอกสารที่ต้องอัปเดตได้เลยค่ะ' },
  'SUP-0124': { name: 'นลิน', greeting: 'สวัสดีค่ะ ขอทราบเลขงานที่ต้องส่งข้อมูลเพิ่มเติมหน่อยค่ะ' },
};

function makeThreads() {
  return Object.fromEntries(portfolio.map(supplier => [supplier.id, {
    messages: [{ sender: 'supplier', text: contacts[supplier.id]?.greeting ?? 'สวัสดีค่ะ มีงานไหนที่ต้องให้เราติดตามเพิ่มเติมไหมคะ' }],
    unread: 1,
    draft: '',
    requested: [],
  }])) as Record<string, Thread>;
}

function referencesFor(supplierId: string): Reference[] {
  const tasks = listTasks({ supplierId }).map((task): Reference => ({
    key: task.id, kind: 'งาน', title: task.title,
    detail: [task.id, statusOf(task), task.dueDate && `ครบกำหนด ${task.dueDate}`].filter(Boolean).join(' · '),
  }));
  const documents = complianceCompanies.find(company => company.id === supplierId)?.items
    .filter(item => item.group === 'Documents')
    .map((item): Reference => ({
      key: `document:${item.type}:${item.name}`, kind: 'เอกสาร', title: item.name,
      detail: [item.status, item.expiry !== '—' && `หมดอายุ ${item.expiry}`].filter(Boolean).join(' · '),
    })) ?? [];
  return [...tasks, ...documents];
}

const secondary = 'rounded-control border border-line bg-surface px-3 py-2 font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-50';
const primary = 'rounded-control bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-50';

function ChatIcon({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.6-.75L4 20.5l1.25-4.4a9 9 0 0 1-.75-3.6A8.5 8.5 0 0 1 13 4a7.5 7.5 0 0 1 7.5 7.5Z" />
      <path d="M9 12h6" />
    </svg>
  );
}

export default function ChatWidget() {
  const { openTask } = useNavigation();
  const panelId = useId();
  const headingId = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [threads, setThreads] = useState(makeThreads);
  const [followUpError, setFollowUpError] = useState('');
  useTasksRevision();
  const company = portfolio.find(supplier => supplier.id === selectedId);
  const thread = company ? threads[company.id] : undefined;
  const references = company ? referencesFor(company.id) : [];
  const reference = references.find(item => item.key === thread?.referenceKey);
  const requestAvailable = !!reference && !thread?.requested.includes(reference.key);
  const unread = Object.values(threads).reduce((total, item) => total + item.unread, 0);
  const contact = company ? contacts[company.id]?.name ?? 'ผู้ติดต่อ Supplier' : '';
  const companyTasks = company ? listTasks({ supplierId: company.id }) : [];
  const followUpTask = companyTasks.find(task => task.id === reference?.key && !isTaskClosed(task));

  function updateThread(id: string, update: (current: Thread) => Thread) {
    setThreads(current => ({ ...current, [id]: update(current[id]) }));
  }

  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);

  useEffect(() => {
    if (selectedId) bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedId, thread?.messages]);

  function close() {
    setOpen(false);
    setSelectedId(undefined);
    launcher.current?.focus();
  }

  function openThread(id: string) {
    setFollowUpError('');
    setSelectedId(id);
    updateThread(id, current => ({ ...current, unread: 0 }));
  }

  function send(request: boolean) {
    if (!company || !thread) return;
    const text = thread.draft.trim();
    if ((!text && !reference) || (request && (!text || !requestAvailable || !reference))) return;
    updateThread(company.id, current => ({
      ...current,
      messages: [...current.messages, { sender: 'sourcing', text, reference, request }],
      draft: '',
      referenceKey: undefined,
      requested: request && reference ? [...current.requested, reference.key] : current.requested,
    }));
    composer.current?.focus();
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-3 sm:right-6 sm:bottom-6" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        close();
      }
    }}>
      {open && (
        <section id={panelId} aria-labelledby={headingId} className={`flex h-[min(33rem,calc(100dvh-7rem))] max-w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface text-body text-ink shadow-popover ${company ? 'w-[36rem]' : 'w-[22rem]'}`}>
          <header className="flex shrink-0 items-center gap-3 bg-nav px-5 py-4 text-white">
            <span className="grid size-10 shrink-0 place-items-center rounded-card bg-nav-hover"><ChatIcon className="size-6" /></span>
            <div className="min-w-0 flex-1">
              <h2 id={headingId} className="font-semibold">Supplier Chat</h2>
              <p className="text-caption text-nav-muted">Sourcing Team · {owner}</p>
            </div>
            <span className="rounded-full border border-nav-muted/40 px-2 py-1 text-caption text-white">โหมดสาธิต</span>
            <button ref={closeButton} type="button" aria-label="ปิดแชต" className="rounded-control p-2 hover:bg-nav-hover" onClick={close}><CloseIcon className="size-5" /></button>
          </header>
          {company && thread ? (
            <>
              <div className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3">
                <button type="button" aria-label="ย้อนกลับ" title="ย้อนกลับ" className="shrink-0 rounded-control p-2 text-ink-muted hover:bg-sunken" onClick={() => setSelectedId(undefined)}><ArrowLeftIcon className="size-5" /></button>
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-card bg-brand-50 font-semibold text-brand-700">{company.name.slice(0, 1)}</span>
                <div className="min-w-0">
                  <p className="font-semibold">{company.name}</p>
                  <p className="text-caption text-ink-muted">{company.id} · {contact} · Supplier</p>
                </div>
              </div>
              <div className="grid min-h-0 flex-1 overflow-y-auto sm:grid-cols-[minmax(0,1fr)_11rem] sm:overflow-hidden">
                <div role="log" aria-label="ข้อความในบทสนทนา" className="min-w-0 space-y-4 bg-canvas p-4 sm:overflow-y-auto">
                  <p className="text-center text-caption text-ink-muted">บทสนทนา 1:1 ระหว่าง Sourcing Team กับ Supplier</p>
                  {thread.messages.map((message, index) => {
                    const messageId = `${company.id}:supplier:${index}`;
                    const trackedTask = companyTasks.find(task => task.followUps?.some(item => item.id === messageId && !item.resolvedAt));
                    return (
                    <div key={index} className={`w-fit max-w-[92%] wrap-break-word ${message.sender === 'sourcing' ? 'ml-auto' : ''}`}>
                      <p className={`mb-1.5 text-caption text-ink-muted ${message.sender === 'sourcing' ? 'text-right' : ''}`}>{message.sender === 'sourcing' ? `${owner} · Sourcing Team (คุณ)` : `${contact} · Supplier`}</p>
                      <div className={`rounded-2xl px-3.5 py-3 ${message.sender === 'sourcing' ? 'rounded-tr-sm bg-brand-600 text-white' : 'rounded-tl-sm border border-line bg-surface'}`}>
                      <p className="whitespace-pre-wrap">{message.text}</p>
                      {message.reference && <div className="mt-2 rounded-control border border-line bg-surface px-2 py-1.5">
                        <p className="text-caption text-brand-700">{message.reference.kind}อ้างอิง</p>
                        <p className="font-medium text-ink">{message.reference.title}</p>
                        <p className="text-caption text-ink-muted">{message.reference.detail}</p>
                        {message.request && <p className="text-caption text-brand-700">รอผู้ขายส่งแก้ไข · สาธิต</p>}
                      </div>}
                      </div>
                      {message.sender === 'supplier' && <div className="mt-1.5">
                        {trackedTask ? <button type="button" className="text-caption font-medium text-brand-700 hover:underline" onClick={() => { close(); openTask(trackedTask.id); }}>ติดตามแล้ว · เปิดงาน {trackedTask.id} →</button>
                          : <button type="button" disabled={!followUpTask} title="เลือกงานอ้างอิงที่ยังไม่ปิดเพื่อติดตามข้อความ" className="inline-flex items-center gap-1 text-caption text-brand-700 hover:underline disabled:text-ink-muted disabled:no-underline disabled:opacity-70" onClick={() => {
                            if (!followUpTask) return;
                            try {
                              followUpSupplierMessage({ name: owner, role: 'Buyer' }, followUpTask.id, company.id, messageId, message.text);
                              setFollowUpError('');
                            } catch (error) { setFollowUpError(error instanceof Error ? error.message : 'Something went wrong'); }
                          }}><FlagIcon className="size-3.5" />ติดตามข้อความนี้{followUpTask ? ` · ${followUpTask.id}` : ' · เลือกงานอ้างอิงก่อน'}</button>}
                      </div>}
                    </div>
                  );})}
                  {followUpError && <p role="alert" className="text-caption text-danger-700">{followUpError}</p>}
                  <div ref={bottom} />
                </div>
                <aside className="min-w-0 border-t border-line bg-surface p-3 sm:overflow-y-auto sm:border-t-0 sm:border-l">
                  <h3 className="mb-1 flex items-center gap-2 font-semibold"><FileSearchIcon className="size-4 shrink-0 text-brand-600" />งานและเอกสารอ้างอิง</h3>
                  <p className="mb-4 text-caption text-ink-muted">เลือกรายการเพื่อแนบในแชต</p>
                  {!references.length && <p className="text-caption text-ink-muted">ยังไม่มีงานหรือเอกสารของบริษัทนี้</p>}
                  {(['งาน', 'เอกสาร'] as const).map(kind => {
                    const items = references.filter(item => item.kind === kind);
                    if (!items.length) return null;
                    return <div key={kind} className="mb-2">
                      <p className="mb-1 text-caption font-semibold text-ink-muted">{kind}</p>
                      {items.map(item => <button key={item.key} type="button" aria-pressed={reference?.key === item.key} className="mb-2 block w-full rounded-control border border-line bg-surface px-3 py-2.5 text-left hover:border-brand-300 hover:bg-brand-50 aria-pressed:border-brand-500 aria-pressed:bg-brand-50" onClick={() => updateThread(company.id, current => ({
                        ...current, referenceKey: current.referenceKey === item.key ? undefined : item.key,
                      }))}>
                        <span className="block wrap-break-word font-medium">{item.title}</span>
                        <span className="block text-caption text-ink-muted">{item.detail}</span>
                      </button>)}
                    </div>;
                  })}
                </aside>
              </div>
              <form className="grid shrink-0 gap-2 border-t border-line bg-surface px-4 py-3" onSubmit={event => {
                event.preventDefault();
                send(false);
              }}>
                {reference && <p className="flex items-center gap-2 rounded-control bg-brand-50 px-3 py-2 text-caption text-brand-700" role="status"><FileSearchIcon className="size-4 shrink-0" />แนบอ้างอิง · {reference.title}</p>}
                {requestAvailable && reference && <button type="button" className="justify-self-start text-caption font-medium text-brand-700 underline" onClick={() => {
                  updateThread(company.id, current => ({ ...current, draft: `รบกวนตรวจสอบและส่งแก้ไขรายการ “${reference.title}” ตามรายการอ้างอิงนี้ค่ะ` }));
                  composer.current?.focus();
                }}>ใช้ข้อความขอแก้ไข</button>}
                <textarea ref={composer} aria-label="ข้อความ" className="w-full resize-none rounded-card border border-control bg-canvas px-3 py-2.5 placeholder:text-ink-muted focus:bg-surface" rows={2} maxLength={500} placeholder={`พิมพ์ข้อความถึง ${contact}...`} value={thread.draft} onChange={event => {
                  const draft = event.target.value;
                  updateThread(company.id, current => ({ ...current, draft }));
                }} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-caption text-ink-muted">ส่งในนาม Sourcing Team</span>
                  <div className="flex flex-wrap gap-2">
                  <button type="submit" className={requestAvailable ? secondary + ' disabled:opacity-50' : primary} disabled={!thread.draft.trim() && !reference}>ส่งแชต</button>
                  {requestAvailable && <button type="button" className={primary} disabled={!thread.draft.trim()} onClick={() => send(true)}>ส่งแชตและขอแก้ไข</button>}
                  </div>
                </div>
              </form>
            </>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="border-b border-line bg-canvas px-5 py-4">
                <p className="font-semibold">บริษัทที่รับผิดชอบ · {portfolio.length} บริษัท</p>
                <p className="mt-1 text-caption text-ink-muted">เลือก Supplier เพื่อพูดคุยและติดตามงาน</p>
              </div>
              <div className="space-y-1 p-2">
              {portfolio.map(supplier => {
                const item = threads[supplier.id];
                return <button key={supplier.id} type="button" className="flex w-full items-center gap-3 rounded-card px-3 py-4 text-left hover:bg-brand-50" onClick={() => openThread(supplier.id)}>
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-card bg-brand-50 text-lg font-semibold text-brand-700">{supplier.name.slice(0, 1)}</span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">{supplier.name}</strong>
                    <span className="block text-caption text-ink-muted">{supplier.id} · {contacts[supplier.id]?.name ?? 'ผู้ติดต่อ Supplier'}</span>
                    <span className="mt-1 block truncate text-caption text-ink-muted">{item.messages.at(-1)?.text || item.messages.at(-1)?.reference?.title}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-center gap-2">
                    {item.unread > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-caption font-semibold text-white">{item.unread} ใหม่</span>}
                    <ChevronRightIcon className="size-4 text-ink-muted" />
                  </span>
                </button>;
              })}
              </div>
            </div>
          )}
          <p className="shrink-0 border-t border-line bg-canvas px-4 py-2 text-caption text-ink-muted">แชตสาธิต · ยังไม่ได้เชื่อมต่อ Supplier Portal</p>
        </section>
      )}
      <button ref={launcher} type="button" aria-label={unread ? `แชต · ${unread} ข้อความใหม่` : 'แชต'} aria-expanded={open} aria-controls={open ? panelId : undefined} className="relative grid size-14 place-items-center rounded-full bg-brand-600 text-white shadow-popover hover:bg-brand-700" onClick={() => open ? close() : setOpen(true)}>
        {open ? <CloseIcon className="size-6" /> : <ChatIcon className="size-6" />}
        {!open && unread > 0 && <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-5 rounded-full bg-danger-600 px-1.5 py-0.5 text-caption font-semibold ring-2 ring-surface">{unread}</span>}
      </button>
    </div>
  );
}
