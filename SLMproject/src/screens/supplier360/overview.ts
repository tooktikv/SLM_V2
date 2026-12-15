import type { Supplier } from '../../data/suppliers';
import { isSampleOpen, sampleRequests } from '../../data/samples';
import { listTasks, statusOf } from '../../tasks';

// Task and sample figures and the activity log of one supplier.

const dateLabel = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function workFor(supplier: Supplier) {
  const tasks = listTasks({ supplierId: supplier.id }).filter(task => !['Approved', 'Completed', 'Rejected'].includes(statusOf(task)));
  const samples = (sampleRequests[supplier.id] ?? []).filter(isSampleOpen);
  return {
    openTasks: tasks.length,
    overdueTasks: tasks.filter(task => statusOf(task) === 'Overdue').length,
    waiting: tasks.filter(task => task.status === 'Submitted' || task.status === 'Under Review').length,
    samples: samples.length,
    lateSamples: samples.filter(sample => sample.daysLeft !== null && sample.daysLeft < 0).length,
  };
}

export type Activity = { date: string; event: string; area: string; time: number };

export function activityFor(supplier: Supplier): Activity[] {
  const list: Activity[] = [];
  for (const task of listTasks({ supplierId: supplier.id })) {
    for (const entry of task.history) {
      const at = new Date(entry.at);
      list.push({ date: dateLabel(at), event: `${task.title}: ${entry.action}`, area: 'Task', time: at.getTime() });
    }
  }
  for (const sample of sampleRequests[supplier.id] ?? []) {
    for (const entry of sample.events ?? []) {
      const at = new Date(entry.date);
      if (!Number.isNaN(at.getTime())) list.push({ date: entry.date, event: `${sample.id}: ${entry.event}`, area: 'Sample', time: at.getTime() });
    }
  }
  const reviewed = new Date(supplier.lastReview);
  if (!Number.isNaN(reviewed.getTime())) list.push({ date: supplier.lastReview, event: 'Supplier review completed', area: 'Review', time: reviewed.getTime() });
  return list.sort((a, b) => b.time - a.time);
}
