/**
 * Datenzugriff fürs Training: Plan (änderbar), eigene Übungen, Vorlieben,
 * laufendes Workout und Verlauf.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSetting, setSetting } from '../../core/db';
import { todayKey } from '../../core/dates';
import { PLAN, dayById, type TrainingDay } from './plan';
import { getExercise, type Exercise } from './library';
import { DEFAULT_INCREMENTS, DEFAULT_PLATES, type Increments } from './progression';
import { createWorkout, finish, sessionsFor, type Workout, type WorkoutContext } from './workout';

const PLAN_KEY = 'training.plan';
const CUSTOM_KEY = 'training.customExercises';
const PREFS_KEY = 'training.prefs';

export interface TrainingPrefs {
  increments: Increments;
  barKg: number;
  plates: number[];
  /** „Wie viele Wiederholungen wären noch gegangen?" pro Satz erfassen. */
  showRir: boolean;
  /** Bei Stagnation eine leichtere Woche vorschlagen. */
  deloadHints: boolean;
  /** Ton am Ende der Pause. */
  restSound: boolean;
}

export const DEFAULT_PREFS: TrainingPrefs = {
  increments: DEFAULT_INCREMENTS,
  barKg: 20,
  plates: DEFAULT_PLATES,
  showRir: false,
  deloadHints: false,
  restSound: true,
};

export async function loadPlan(): Promise<TrainingDay[]> {
  return getSetting<TrainingDay[]>(PLAN_KEY, PLAN);
}

export function usePlan(): TrainingDay[] {
  return useLiveQuery(loadPlan, []) ?? PLAN;
}

export async function savePlan(plan: TrainingDay[]): Promise<void> {
  await setSetting(PLAN_KEY, plan);
}

export async function resetPlan(): Promise<void> {
  await db.settings.delete(PLAN_KEY);
}

export async function loadCustomExercises(): Promise<Exercise[]> {
  return getSetting<Exercise[]>(CUSTOM_KEY, []);
}

export function useCustomExercises(): Exercise[] {
  return useLiveQuery(loadCustomExercises, []) ?? [];
}

export async function saveCustomExercise(e: Exercise): Promise<void> {
  const all = await loadCustomExercises();
  await setSetting(CUSTOM_KEY, [...all.filter((x) => x.id !== e.id), { ...e, custom: true }]);
}

export async function loadPrefs(): Promise<TrainingPrefs> {
  const stored = await getSetting<Partial<TrainingPrefs>>(PREFS_KEY, {});
  return { ...DEFAULT_PREFS, ...stored, increments: { ...DEFAULT_INCREMENTS, ...stored.increments } };
}

export function useTrainingPrefs(): TrainingPrefs {
  return useLiveQuery(loadPrefs, []) ?? DEFAULT_PREFS;
}

export async function savePrefs(patch: Partial<TrainingPrefs>): Promise<void> {
  const current = await loadPrefs();
  await setSetting(PREFS_KEY, { ...current, ...patch });
}

// ---------- Workouts ----------

export function useActiveWorkout(): Workout | null | undefined {
  return useLiveQuery(async () => (await db.workouts.where('status').equals('active').first()) ?? null, []);
}

export async function loadDoneWorkouts(): Promise<Workout[]> {
  const all = await db.workouts.where('status').equals('done').toArray();
  return all.sort((a, b) => b.startedAt - a.startedAt);
}

export function useDoneWorkouts(): Workout[] | undefined {
  return useLiveQuery(loadDoneWorkouts, []);
}

export function contextFor(done: readonly Workout[], custom: readonly Exercise[], increments: Increments): WorkoutContext {
  return {
    history: (id) => sessionsFor(done, id),
    equipment: (id) => getExercise(id, custom).equipment,
    increments,
  };
}

/** Workout starten – läuft schon eins, wird dieses zurückgegeben. */
export async function startWorkout(dayId: string, now = Date.now()): Promise<number> {
  const active = await db.workouts.where('status').equals('active').first();
  if (active?.id) return active.id;
  const [plan, custom, prefs, done] = await Promise.all([loadPlan(), loadCustomExercises(), loadPrefs(), loadDoneWorkouts()]);
  const w = createWorkout(dayById(dayId, plan), contextFor(done, custom, prefs.increments), now, todayKey(new Date(now)));
  return (await db.workouts.add(w)) as number;
}

export async function saveWorkout(w: Workout): Promise<void> {
  await db.workouts.put(w);
}

export async function finishWorkout(w: Workout, note?: string, now = Date.now()): Promise<Workout> {
  const done = finish(w, now, note);
  await db.workouts.put(done);
  return done;
}

export async function discardWorkout(id: number): Promise<void> {
  await db.workouts.delete(id);
}
