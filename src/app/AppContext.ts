import { createContext, useContext } from 'react';

export type TabId = 'heute' | 'ernaehrung' | 'training' | 'ski';

export interface AppActions {
  selectTab: (tab: TabId) => void;
  openSettings: () => void;
  openOnboarding: () => void;
  /** Workout für einen Trainingstag starten (oder laufendes öffnen). */
  startWorkout: (dayId: string) => Promise<void>;
  openWorkout: () => void;
  /** Lebensmittel erfassen (Suche, Foto, Barcode, Etikett, Text). */
  openAddFood: (date: string, meal: string, mode?: 'suche' | 'text' | 'scan' | 'etikett' | 'foto') => void;
  /** Live-Ansicht der Ski-Aufzeichnung öffnen. */
  openLive: () => void;
}

export const AppContext = createContext<AppActions>({
  selectTab: () => undefined,
  openSettings: () => undefined,
  openOnboarding: () => undefined,
  startWorkout: async () => undefined,
  openWorkout: () => undefined,
  openAddFood: () => undefined,
  openLive: () => undefined,
});

export const useApp = () => useContext(AppContext);
