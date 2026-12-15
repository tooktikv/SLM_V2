import { useSyncExternalStore } from 'react';
import type { ImportedScores } from './score-import';

export type SrmRound = ImportedScores & {
  status: 'Draft' | 'Under review' | 'Confirmed' | 'Published'; updatedAt: string; source: string;
};
export type SrmProject = {
  id: string; name: string; kind: string; projectType: string; objective: string; owner: string;
  startDate: string; endDate: string; benefit: string; indicator: string; submittedAt: string; acknowledgedAt?: string;
  files: { name: string; downloadable: boolean }[];
};
type State = { granted: boolean; records: SrmRound[]; projects: SrmProject[] };
export const demoSupplier = { id: 'SUP-20481', name: 'Asteron Industrial Supply', taxId: 'TAX-001', vendor: 'V100248' };
let state: State = { granted: false, records: [], projects: [] };
const listeners = new Set<() => void>();
let timer: number | undefined;
let loading: Promise<void> | undefined;
let version = 0;
let mutations = 0;
async function request(query?: URLSearchParams, file?: File) {
  const id = query ? ++version : version;
  if (query) mutations++;
  try {
    const response = await fetch(`/__cpf-srm-demo${query ? `?${query}` : ''}`, { method: query ? 'POST' : 'GET', body: file });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? 'SRM demo service is unavailable.');
    const result: State = await response.json();
    if (id === version && (query || !mutations) && JSON.stringify(state) !== JSON.stringify(result)) {
      state = result;
      listeners.forEach(listener => listener());
    }
  } finally {
    if (query) mutations--;
  }
}
export function loadSrmDemo() {
  if (mutations) return Promise.resolve();
  loading ??= request().finally(() => { loading = undefined; });
  return loading;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === undefined) {
    const refresh = () => { void loadSrmDemo().catch(() => undefined); };
    refresh();
    timer = window.setInterval(refresh, 1500);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { window.clearInterval(timer); timer = undefined; }
  };
}
const snapshot = () => state;
export function useSrmDemo() {
  return useSyncExternalStore(subscribe, snapshot);
}
export function importSrmScores(file: File) {
  return request(new URLSearchParams({ action: 'import', name: file.name }), file);
}
export function changeSrmDemo(action: 'grant' | 'revoke' | 'advance', round?: SrmRound) {
  return request(new URLSearchParams({ action, ...(round ? { period: round.period, expected: round.status } : {}) }));
}
export function acknowledgeSrmProject(projectId: string) {
  return request(new URLSearchParams({ action: 'acknowledge-project', project: projectId }));
}
export const pendingSrmRounds = (data: State) => data.granted ? data.records.filter(round => round.status === 'Under review' || round.status === 'Confirmed') : [];
