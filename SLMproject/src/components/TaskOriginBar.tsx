import { Button } from './ui';
import type { TaskOrigin } from '../NavigationContext';

// Shown above a module page that was opened from a task, so the user can go back to My Tasks in one click.
export default function TaskOriginBar({ origin, onBack }: { origin: TaskOrigin; onBack: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200 bg-brand-50 px-6 py-2 pl-16 lg:pl-6">
      <span className="text-caption text-brand-800">{`Opened from task ${origin.taskId} · ${origin.supplierName}`}</span>
      <Button size="xs" variant="link" onClick={onBack}>Back to My Tasks</Button>
    </div>
  );
}
