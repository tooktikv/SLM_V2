import type { Supplier } from '../../data/suppliers';
import type { StepState, Tone } from '../../components/ui';

const stages = ['Registered', 'Onboarded', 'Qualified', 'Approved', 'Active'];

const stageDates: Record<string, Record<string, string>> = {
  'SUP-0012': { Registered: 'Jan 12, 2021', Onboarded: 'Feb 3, 2021', Qualified: 'Mar 15, 2021', Approved: 'Apr 1, 2021', Active: 'Since Apr 1, 2021' },
};

export type LifecycleStep = { label: string; caption: string; state: StepState };

// Stage the supplier is in, with every step for the hover details.
export function lifecycleOf(supplier: Supplier): { label: string; tone: Tone; steps: LifecycleStep[] } {
  const qualification = supplier.qualificationStatus || supplier.qual;
  const needsRequalification = supplier.status === 'Active' && (qualification === 'Pending' || qualification === 'Expired');
  const current = supplier.status === 'Draft' ? 0 : supplier.status === 'Pending' || supplier.status === 'Rejected' ? 2 : stages.length;
  const dates = stageDates[supplier.id] ?? {};
  const steps: LifecycleStep[] = stages.map((stage, index) => {
    const state: StepState = index < current ? 'done' : index === current ? 'active' : 'todo';
    const fallback = state === 'done' ? 'Completed' : state === 'active' ? (supplier.status === 'Rejected' ? 'Not passed' : 'In progress') : 'Not started';
    return { label: stage, caption: dates[stage] ?? fallback, state };
  });
  steps.push({ label: 'Requalification', caption: needsRequalification ? 'Required' : 'Not required', state: 'locked' });
  return { label: supplier.status === 'Rejected' ? 'Rejected' : current >= stages.length ? 'Active' : stages[current], tone: supplier.status === 'Rejected' ? 'danger' : current >= stages.length ? 'success' : 'brand', steps };
}
