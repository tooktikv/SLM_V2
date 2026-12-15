import { createContext, useContext } from 'react';
import type { Supplier } from './data/suppliers';
import type { AuditTarget, CarTarget, Screen } from './types';
import type { Role } from './qsl/types';

// Set when a screen is opened from a task, so the app can offer a way back.
export type TaskOrigin = { taskId: string; supplierName: string };

type NavigationContextValue = {
  active: Screen;
  section: string;
  role: Role;
  navigate: (screen: Screen, section?: string, focusSupplierId?: string, from?: TaskOrigin) => void;
  focusSupplierId?: string;
  focusTaskId?: string;
  openTask: (taskId: string) => void;
  setSection: (section: string) => void;
  openSupplier: (supplier: Supplier, tab?: string, from?: TaskOrigin) => void;
  carTarget: CarTarget | null;
  openCar: (target: CarTarget) => void;
  clearCarTarget: () => void;
  auditTarget: AuditTarget | null;
  openAudit: (target: AuditTarget) => void;
  clearAuditTarget: () => void;
};

const NavigationContext = createContext<NavigationContextValue>({
  active: 'dashboard',
  section: '',
  role: 'Coordinator',
  navigate: () => undefined,
  openTask: () => undefined,
  setSection: () => undefined,
  openSupplier: () => undefined,
  carTarget: null,
  openCar: () => undefined,
  clearCarTarget: () => undefined,
  auditTarget: null,
  openAudit: () => undefined,
  clearAuditTarget: () => undefined,
});

export const NavigationProvider = NavigationContext.Provider;
export const useNavigation = () => useContext(NavigationContext);
