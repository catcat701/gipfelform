import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IonApp, IonIcon, IonLabel, IonNav, IonTab, IonTabBar, IonTabButton, IonTabs, IonToast, useIonToast } from '@ionic/react';
import { barbell, barbellOutline, restaurant, restaurantOutline, snow, snowOutline, today, todayOutline } from 'ionicons/icons';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { AppContext, type AppActions, type TabId } from './AppContext';
import { isPreview } from '../core/db';
import { useProfile } from '../core/store';
import { TodayPage } from '../features/today/TodayPage';
import { NutritionPage } from '../features/nutrition/NutritionPage';
import { TrainingPage } from '../features/training/TrainingPage';
import { SkiPage } from '../features/ski/SkiPage';
import type { AddMode } from '../features/nutrition/AddFoodModal';
import { DEFAULT_MEAL_SLOTS } from '../core/store';
import { startWorkout as startWorkoutInDb, useActiveWorkout } from '../features/training/trainingStore';
import { liveTracker, useLiveTracker } from '../features/ski/live/liveTracker';
import { db } from '../core/db';
import { useWakeLock } from '../core/device';
import { native } from '../core/native';
import { formatMeters, plural } from '../core/format';
import { skiSeasonOf } from '../core/dates';

// Große Dialoge erst laden, wenn sie gebraucht werden (schnellerer Start)
const SettingsModal = lazy(() => import('../features/settings/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const OnboardingModal = lazy(() => import('../features/onboarding/OnboardingModal').then((m) => ({ default: m.OnboardingModal })));
const WorkoutModal = lazy(() => import('../features/training/WorkoutModal').then((m) => ({ default: m.WorkoutModal })));
const AddFoodModal = lazy(() => import('../features/nutrition/AddFoodModal').then((m) => ({ default: m.AddFoodModal })));
const LiveModal = lazy(() => import('../features/ski/live/LiveModal').then((m) => ({ default: m.LiveModal })));

const TAB_KEY = 'gipfelform.lastTab';
const TABS: TabId[] = ['heute', 'ernaehrung', 'training', 'ski'];

function initialTab(): TabId {
  const hashTab = location.hash.split('/')[1] as TabId | undefined;
  if (hashTab && TABS.includes(hashTab)) return hashTab;
  const stored = localStorage.getItem(TAB_KEY) as TabId | null;
  return stored && TABS.includes(stored) ? stored : 'heute';
}

// Die Seiten-Wurzeln einmal anlegen, damit IonNav sie nicht neu aufbaut.
const rootToday = () => <TodayPage />;
const rootNutrition = () => <NutritionPage />;
const rootTraining = () => <TrainingPage />;
const rootSki = () => <SkiPage />;

export function App() {
  const tabsRef = useRef<IonTabs>(null);
  const [tab, setTab] = useState<TabId>(initialTab);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Einmal geöffnet, bleibt ein Dialog geladen (sonst fehlt die Schließen-Animation)
  const [loaded, setLoaded] = useState({ settings: false, live: false, workout: false });
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [addFood, setAddFood] = useState<{ date: string; meal: string; mode: AddMode } | null>(null);
  const [liveOpen, setLiveOpen] = useState(false);
  const live = useLiveTracker();
  const [presentToast] = useIonToast();
  // Während der Ski-Aufzeichnung bleibt der Bildschirm an (sonst pausiert Safari das GPS).
  // In der iOS-App läuft das GPS im Hintergrund weiter – dort darf das iPhone sperren.
  useWakeLock((live.status === 'tracking' || live.status === 'starting') && !native.isNative);
  const activeWorkout = useActiveWorkout();
  const [onboardingRequested, setOnboardingRequested] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const profile = useProfile();
  // Beim ersten Start (noch kein Profil) die Einrichtung zeigen – einmal pro Sitzung.
  const onboardingOpen = onboardingRequested || (profile === null && !onboardingDismissed);

  // Zuletzt offenen Tab wiederherstellen (iOS-Apps machen dort weiter, wo man war).
  useEffect(() => {
    const start = initialTab();
    void customElements.whenDefined('ion-tabs').then(() => {
      requestAnimationFrame(() => tabsRef.current?.selectTabWithoutRouter(start));
    });
  }, []);

  const selectTab = useCallback((t: TabId) => {
    tabsRef.current?.selectTabWithoutRouter(t);
  }, []);

  // Nicht beendete Ski-Aufzeichnung (iOS hat die App beendet): fortsetzen oder abschließen
  useEffect(() => {
    void liveTracker.recover().then((r) => {
      if (r === 'resumed') {
        setLoaded((l) => ({ ...l, live: true }));
        setLiveOpen(true);
        void presentToast({ message: 'Ski-Aufzeichnung wird fortgesetzt.', duration: 2500, position: 'top' });
      } else if (r === 'finished') {
        void presentToast({ message: 'Die letzte Ski-Aufzeichnung wurde beendet und ausgewertet.', duration: 3000, position: 'top' });
      }
    });
  }, [presentToast]);

  const onLiveFinished = useCallback(
    async (dates: string[]) => {
      setLiveOpen(false);
      selectTab('ski');
      const day = dates[0] ? await db.skiDays.where('date').equals(dates[0]).first() : undefined;
      let records = '';
      if (day) {
        const { newRecordsOn } = await import('../features/ski/records');
        const season = (await db.skiDays.toArray()).filter((d) => skiSeasonOf(d.date) === skiSeasonOf(day.date));
        const r = newRecordsOn(day, season);
        if (r.length) records = ` Neuer Saisonrekord: ${r.map((x) => `${x.def.label} ${x.def.format(x.value)}`).join(', ')}.`;
      }
      void presentToast({
        message: day ? `Skitag gespeichert: ${plural(day.runs, 'Abfahrt', 'Abfahrten')}, ${formatMeters(day.verticalDownM)} bergab.${records}` : 'Aufzeichnung beendet.',
        duration: records ? 5000 : 3500,
        position: 'top',
      });
    },
    [presentToast, selectTab],
  );

  const actions = useMemo<AppActions>(
    () => ({
      selectTab,
      openSettings: () => {
        setLoaded((l) => ({ ...l, settings: true }));
        setSettingsOpen(true);
      },
      openOnboarding: () => setOnboardingRequested(true),
      startWorkout: async (dayId: string) => {
        await startWorkoutInDb(dayId);
        setLoaded((l) => ({ ...l, workout: true }));
        setWorkoutOpen(true);
      },
      openWorkout: () => {
        setLoaded((l) => ({ ...l, workout: true }));
        setWorkoutOpen(true);
      },
      openAddFood: (date: string, meal: string, mode: AddMode = 'suche') => setAddFood({ date, meal, mode }),
      openLive: () => {
        setLoaded((l) => ({ ...l, live: true }));
        setLiveOpen(true);
      },
    }),
    [selectTab],
  );

  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({ immediate: true });

  return (
    <AppContext.Provider value={actions}>
      <IonApp>
        <IonTabs
          ref={tabsRef}
          onIonTabsDidChange={(e) => {
            const t = e.detail.tab as TabId;
            setTab(t);
            localStorage.setItem(TAB_KEY, t);
          }}
        >
          <IonTab tab="heute">
            <IonNav root={rootToday} />
          </IonTab>
          <IonTab tab="ernaehrung">
            <IonNav root={rootNutrition} />
          </IonTab>
          <IonTab tab="training">
            <IonNav root={rootTraining} />
          </IonTab>
          <IonTab tab="ski">
            <IonNav root={rootSki} />
          </IonTab>

          <IonTabBar slot="bottom">
            <IonTabButton tab="heute">
              <IonIcon aria-hidden="true" icon={tab === 'heute' ? today : todayOutline} />
              <IonLabel>Heute</IonLabel>
            </IonTabButton>
            <IonTabButton tab="ernaehrung">
              <IonIcon aria-hidden="true" icon={tab === 'ernaehrung' ? restaurant : restaurantOutline} />
              <IonLabel>Ernährung</IonLabel>
            </IonTabButton>
            <IonTabButton tab="training">
              <IonIcon aria-hidden="true" icon={tab === 'training' ? barbell : barbellOutline} />
              <IonLabel>Training</IonLabel>
            </IonTabButton>
            <IonTabButton tab="ski">
              <IonIcon aria-hidden="true" icon={tab === 'ski' ? snow : snowOutline} />
              <IonLabel>Ski</IonLabel>
            </IonTabButton>
          </IonTabBar>
        </IonTabs>

        <Suspense fallback={null}>
          {loaded.settings && <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />}
          {(loaded.workout || (workoutOpen && !!activeWorkout)) && (
            <WorkoutModal workout={activeWorkout} isOpen={workoutOpen && !!activeWorkout} onClose={() => setWorkoutOpen(false)} />
          )}
          {addFood && (
            <AddFoodModal
              key={`${addFood.date}-${addFood.meal}-${addFood.mode}`}
              isOpen
              date={addFood.date}
              meal={addFood.meal}
              meals={profile?.mealSlots ?? DEFAULT_MEAL_SLOTS}
              initialMode={addFood.mode}
              onClose={() => setAddFood(null)}
            />
          )}
          {(loaded.live || liveOpen) && <LiveModal isOpen={liveOpen} onClose={() => setLiveOpen(false)} onFinished={(d) => void onLiveFinished(d)} />}
          {(profile === null || onboardingRequested || onboardingDismissed) && (
            <OnboardingModal
              isOpen={onboardingOpen}
              onClose={() => {
                setOnboardingRequested(false);
                setOnboardingDismissed(true);
              }}
            />
          )}
        </Suspense>

        {isPreview && <div className="gf-preview-badge">Vorschau mit Beispieldaten</div>}

        <IonToast
          isOpen={needRefresh}
          message="Eine neue Version von Gipfelform ist da."
          position="top"
          buttons={[
            { text: 'Neu laden', handler: () => void updateServiceWorker(true) },
            { text: 'Später', role: 'cancel', handler: () => setNeedRefresh(false) },
          ]}
          onDidDismiss={() => setNeedRefresh(false)}
        />
      </IonApp>
    </AppContext.Provider>
  );
}
