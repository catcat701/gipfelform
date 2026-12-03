import { createContext, useContext } from 'react';

export type TabId = 'heute' | 'ernaehrung' | 'training' | 'ski';

export interface AppActions {
  selectTab: (tab: TabId) => void;
  openSettings: () => void;
  openOnboarding: () => void;
}

export const AppContext = createContext<AppActions>({
  selectTab: () => undefined,
  openSettings: () => undefined,
  openOnboarding: () => undefined,
});

export const useApp = () => useContext(AppContext);
