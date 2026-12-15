import type { Tone } from '../components/ui/tones.ts';
import { sampleRequests } from './samples.ts';
import { getTaskSupplier, isTaskClosed, listTasks } from '../tasks/service.ts';

export const notificationUser = 'James Kim'; // Demo signed-in Sourcing user; not the team-list viewing filter.
export const notificationCategories = ['Supplier response', 'Sample review', 'New task', 'Due soon', 'Overdue', 'Favorite task', 'Urgent document', 'Supplier follow-up'] as const;
type NotificationCategory = typeof notificationCategories[number];
export type AppNotification = {
  id: string; category: NotificationCategory; tone: Tone; title: string; detail: string;
  occurredAt: string; unread: boolean; taskId: string; supplierId: string;
};

const readByUser = new Map<string, Set<string>>();
let revision = 0;
const listeners = new Set<() => void>();
const notify = () => { revision += 1; listeners.forEach(listener => listener()); };
export const subscribeNotifications = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const getNotificationRevision = () => revision;

// In-memory demo feed derived from the actual task/sample records, not a connected event or email service.
// Due reminders include today through three days ahead; IDs stay stable after marking a reminder read.
export function listNotifications(user = notificationUser, now = new Date()): AppNotification[] {
  const items: AppNotification[] = [];
  const read = readByUser.get(user);
  const today = now.toISOString().slice(0, 10);
  for (const task of listTasks()) {
    const company = getTaskSupplier(task.supplierId).name;
    const detail = `${company} · ${task.id} · ${task.title}`;
    const add = (key: string, category: NotificationCategory, tone: Tone, title: string, occurredAt = task.updatedAt) => {
      const id = `${task.id}:${key}`;
      items.push({ id, category, tone, title, detail, occurredAt, unread: !read?.has(id), taskId: task.id, supplierId: task.supplierId });
    };
    add('new', 'New task', 'info', 'New task created', task.createdAt);
    const latest = task.submissions.at(-1);
    if (latest) add(`response:${latest.transactionId}`, 'Supplier response', 'brand', 'Supplier submitted a response', latest.submittedAt);
    const sample = task.sampleRequestId ? sampleRequests[task.supplierId]?.find(item => item.id === task.sampleRequestId) : undefined;
    if (sample?.delivery?.confirmedAt || sample?.delivery?.shippedAt) {
      add(`sample-response:${sample.retests ?? 0}:${sample.delivery.shippedAt ? 'shipped' : 'confirmed'}:${sample.delivery.shippedAt ?? sample.delivery.confirmedAt}`, 'Supplier response', 'brand', 'Supplier updated the sample request');
    }
    if (sample && (sample.status === 'Received' || sample.status === 'Under testing') && !sample.closedAt) {
      add(`sample-review:${sample.retests ?? 0}`, 'Sample review', 'warning', 'Sample request awaiting consideration');
    }
    if (!isTaskClosed(task) && task.status !== 'Draft') {
      const dueAt = Date.parse(`${task.dueDate}T00:00:00Z`);
      const days = Math.round((dueAt - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
      const reminderAt = (offset: number) => new Date(Math.max(Date.parse(task.createdAt), dueAt + offset * 86_400_000)).toISOString();
      if (days < 0) add(`overdue:${task.dueDate}`, 'Overdue', 'danger', 'Task is past its due date', reminderAt(1));
      else if (days <= 3) add(`due:${task.dueDate}`, 'Due soon', 'warning', 'Task is due within 3 days', reminderAt(-3));
    }
    const favoriteSince = task.favorites?.[user];
    if (favoriteSince !== undefined && task.history.length > favoriteSince) {
      add(`favorite:${task.history.length}`, 'Favorite task', 'brand', 'A favorite task has been updated');
    }
    if (task.urgent && !isTaskClosed(task)) add(`urgent:${task.urgentAt}:${task.history.filter(item => item.action === 'Document marked urgent').length}`, 'Urgent document', 'danger', 'Document requires urgent action', task.urgentAt);
    task.followUps?.forEach((item, index) => {
      if (!item.resolvedAt) add(`follow-up:${item.id}:${index}`, 'Supplier follow-up', 'warning', 'Supplier message requires follow-up', item.at);
    });
  }
  return items.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id));
}

export function markRead(id: string, user = notificationUser) {
  const read = readByUser.get(user) ?? new Set<string>();
  read.add(id);
  readByUser.set(user, read);
  notify();
}
export function markAllRead(user = notificationUser) {
  listNotifications(user).forEach(item => {
    const read = readByUser.get(user) ?? new Set<string>();
    read.add(item.id);
    readByUser.set(user, read);
  });
  notify();
}
