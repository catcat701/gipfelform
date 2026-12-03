/**
 * Lokale Datenbank (IndexedDB über Dexie). Alles bleibt auf dem Gerät –
 * es gibt keinen Server. `sample: 1` markiert Beispieldaten, die sich
 * mit einem Tipp wieder entfernen lassen, ohne echte Einträge anzufassen.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { DayKey } from './dates';
import type { ActivityLevel, DayType, Goal, Sex } from '../features/nutrition/targets';
import type { TrainingDayId } from '../features/training/plan';

export interface Profile {
  id: 'me';
  sex: Sex;
  /** Alter beim Eintragen; das aktuelle Alter wird daraus fortgeschrieben. */
  age: number;
  ageSetOn: DayKey;
  heightCm: number;
  /** Startgewicht. Danach zählt der Gewichtstrend aus dem Log. */
  weightKg: number;
  activity: ActivityLevel;
  goal: Goal;
  ratePctPerWeek: number;
  proteinPerKg: 'auto' | number;
  fatShare: number;
  fiberG: number;
  waterMl: number;
  waterSkiBonusMl: number;
  mealSlots: string[];
  /** Eigene Ziele statt Formel (Option „Eigene Zielwerte"). */
  manualTargets?: Partial<Record<DayType, { kcal: number; proteinG: number; fatG: number; carbsG: number }>>;
  createdAt: number;
  updatedAt: number;
}

export interface WeightEntry {
  id?: number;
  date: DayKey;
  kg: number;
  at: number;
  sample?: 1;
}

export interface WaterEntry {
  id?: number;
  date: DayKey;
  ml: number;
  at: number;
  sample?: 1;
}

/** Ein gegessenes Lebensmittel mit bereits berechneten Nährwerten. */
export interface FoodEntry {
  id?: number;
  date: DayKey;
  meal: string;
  name: string;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  at: number;
  sample?: 1;
}

export interface WorkoutSet {
  exerciseId: string;
  kg: number;
  reps: number;
  done: boolean;
}

export interface Workout {
  id?: number;
  date: DayKey;
  dayId: TrainingDayId;
  startedAt: number;
  endedAt?: number;
  durationMin?: number;
  sets: WorkoutSet[];
  note?: string;
  sample?: 1;
}

export interface SkiDay {
  id?: number;
  date: DayKey;
  areaId: string;
  distanceKm: number;
  verticalDownM: number;
  runs: number;
  maxSpeedKmh: number;
  /** Zeit in Bewegung (Abfahrten + Lift) in Minuten. */
  activeMin: number;
  extraKcal: number;
  sample?: 1;
}

export interface DayTypeOverride {
  date: DayKey;
  type: DayType;
}

export interface Setting {
  key: string;
  value: unknown;
}

export class GipfelformDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  weights!: EntityTable<WeightEntry, 'id'>;
  water!: EntityTable<WaterEntry, 'id'>;
  foodEntries!: EntityTable<FoodEntry, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  skiDays!: EntityTable<SkiDay, 'id'>;
  dayTypes!: EntityTable<DayTypeOverride, 'date'>;
  settings!: EntityTable<Setting, 'key'>;

  constructor(name = 'gipfelform') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      weights: '++id, date, sample',
      water: '++id, date, sample',
      foodEntries: '++id, date, sample',
      workouts: '++id, date, startedAt, sample',
      skiDays: '++id, date, sample',
      dayTypes: 'date',
      settings: 'key',
    });
  }
}

/** Vorschau-Modus (#vorschau): eigene Datenbank mit Beispieldaten, echte Daten bleiben unberührt. */
export const isPreview = typeof location !== 'undefined' && location.hash.startsWith('#vorschau');

export const db = new GipfelformDB(isPreview ? 'gipfelform-vorschau' : 'gipfelform');

/** Bittet den Browser, die Daten nicht bei Speicherknappheit zu löschen. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
