/**
 * Lokale Datenbank (IndexedDB über Dexie). Alles bleibt auf dem Gerät –
 * es gibt keinen Server. `sample: 1` markiert Beispieldaten, die sich
 * mit einem Tipp wieder entfernen lassen, ohne echte Einträge anzufassen.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { DayKey } from './dates';
import type { ActivityLevel, DayType, Goal, Sex } from '../features/nutrition/targets';
import type { Workout } from '../features/training/workout';
import type { SkiDaySummary, TrackPoint } from '../features/ski/types';
import type { FoodItem, Recipe } from '../features/nutrition/foodTypes';

export type { Workout };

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
  /** Korrektur aus dem adaptiven Bedarf (kcal/Tag), vom Nutzer übernommen. */
  tdeeOffsetKcal?: number;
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
  /** Herkunft: "bls:B123", "off:4001234567890", "custom:5", "recipe:3", "photo" … */
  foodKey?: string;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sugarG?: number;
  saltG?: number;
  at: number;
  sample?: 1;
}

/** Ein Skitag: Zusammenfassung für Übersichten (Details in `details`). */
export interface SkiDay extends SkiDaySummary {
  id?: number;
  date: DayKey;
  areaId: string;
  trackId?: number;
  sample?: 1;
}

export interface SkiTrack {
  id?: number;
  date: DayKey;
  source: 'live' | 'gpx' | 'native';
  /** Laufende Live-Aufzeichnung: Punkte liegen stückweise in skiPoints. */
  status?: 'recording' | 'done';
  startedAt?: number;
  /** Dateiname beim GPX-Import. */
  name?: string;
  points: TrackPoint[];
  sample?: 1;
}

/** Stück einer laufenden Live-Aufzeichnung (alle paar Sekunden gespeichert). */
export interface SkiPointChunk {
  id?: number;
  trackId: number;
  points: TrackPoint[];
}

export interface Measurement {
  id?: number;
  date: DayKey;
  /** Umfänge in cm, Körperfett in %. Nur gemessene Werte sind gesetzt. */
  values: Partial<Record<'chest' | 'waist' | 'hips' | 'arm' | 'thigh' | 'calf' | 'bodyFat', number>>;
  at: number;
  sample?: 1;
}

export interface ProgressPhoto {
  id?: number;
  date: DayKey;
  blob: Blob;
  /** Kleines Vorschaubild als data-URL. */
  thumb: string;
  note?: string;
  at: number;
}

export interface CustomFood extends FoodItem {
  id?: number;
}

export interface StoredRecipe extends Recipe {
  id?: number;
}

/** Zwischenspeicher für Open-Food-Facts-Produkte (offline wieder verfügbar). */
export interface ProductCacheEntry {
  barcode: string;
  /** null = Produkt unbekannt (auch das merken wir uns). */
  item: FoodItem | null;
  fetchedAt: number;
}

/** Nutzung je Lebensmittel: zuletzt gegessen, Häufigkeit, Favorit, übliche Menge. */
export interface FoodStat {
  foodKey: string;
  name: string;
  count: number;
  lastUsed: number;
  lastGrams: number;
  favorite?: 1;
}

/** Foto-Erkennung: was du auf einem Foto bestätigt hast (fürs Lernen). */
export interface PhotoMemory {
  id?: number;
  foodKey: string;
  name: string;
  /** Bild-Merkmale des Erkennungsmodells (normiert). */
  embedding: number[];
  /** Welche Lebensmittel das Modell vorher vorgeschlagen hatte. */
  predicted: string[];
  at: number;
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
  skiTracks!: EntityTable<SkiTrack, 'id'>;
  skiPoints!: EntityTable<SkiPointChunk, 'id'>;
  dayTypes!: EntityTable<DayTypeOverride, 'date'>;
  settings!: EntityTable<Setting, 'key'>;
  measurements!: EntityTable<Measurement, 'id'>;
  photos!: EntityTable<ProgressPhoto, 'id'>;
  customFoods!: EntityTable<CustomFood, 'id'>;
  recipes!: EntityTable<StoredRecipe, 'id'>;
  productCache!: EntityTable<ProductCacheEntry, 'barcode'>;
  foodStats!: EntityTable<FoodStat, 'foodKey'>;
  photoMemory!: EntityTable<PhotoMemory, 'id'>;

  constructor(name = 'gipfelform') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      weights: '++id, date, sample',
      water: '++id, date, sample',
      foodEntries: '++id, date, foodKey, sample',
      workouts: '++id, date, status, startedAt, sample',
      skiDays: '++id, date, areaId, sample',
      skiTracks: '++id, date, sample',
      dayTypes: 'date',
      settings: 'key',
      measurements: '++id, date, sample',
      photos: '++id, date',
      customFoods: '++id, name',
      recipes: '++id, name',
      productCache: 'barcode',
      foodStats: 'foodKey, lastUsed, count',
      photoMemory: '++id, foodKey',
    });
    // Live-Aufzeichnung in Stücken, damit nichts verloren geht, wenn iOS die App beendet
    this.version(2).stores({
      skiTracks: '++id, date, status, sample',
      skiPoints: '++id, trackId',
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

// ---------- Einstellungen (Schlüssel/Wert) ----------

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}
