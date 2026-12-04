/**
 * Datenzugriff für die Oberfläche: Live-Abfragen (aktualisieren sich bei
 * jeder Änderung) und Aktionen. Die Rechenlogik selbst liegt in den
 * reinen Funktionen der Features.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, daysBetween, todayKey, type DayKey } from './dates';
import { db, type FoodEntry, type Profile, type SkiDay, type WaterEntry, type Workout } from './db';
import { latestTrend, weeklyChange, weightTrend, type TrendPoint } from '../features/body/trend';
import {
  DEFAULT_SETTINGS,
  targetsFor,
  type BodyData,
  type DayType,
  type TargetSettings,
  type Targets,
} from '../features/nutrition/targets';
import { resolveDayType } from '../features/today/streaks';
import { generateSampleData } from '../dev/sampleData';

export const DEFAULT_MEAL_SLOTS = ['Mittag', 'Abend', 'Snacks'];

/** Profil laden: `undefined` = lädt noch, `null` = noch nicht eingerichtet. */
export function useProfile(): Profile | null | undefined {
  return useLiveQuery(async () => (await db.profile.get('me')) ?? null, []);
}

/** Alter fortschreiben: jedes volle Kalenderjahr seit dem Eintragen zählt. */
export function currentAge(profile: Pick<Profile, 'age' | 'ageSetOn'>, today: DayKey = todayKey()): number {
  if (daysBetween(profile.ageSetOn, today) <= 0) return profile.age;
  const [sy, sm, sd] = profile.ageSetOn.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  const beforeAnniversary = tm < sm || (tm === sm && td < sd);
  return profile.age + (ty - sy) - (beforeAnniversary ? 1 : 0);
}

export function bodyOf(profile: Profile, trendKg?: number, today: DayKey = todayKey()): BodyData {
  return {
    sex: profile.sex,
    age: currentAge(profile, today),
    heightCm: profile.heightCm,
    weightKg: trendKg ?? profile.weightKg,
  };
}

export function settingsOf(profile: Profile): TargetSettings {
  return {
    activity: profile.activity,
    goal: profile.goal,
    ratePctPerWeek: profile.ratePctPerWeek,
    proteinPerKg: profile.proteinPerKg,
    fatShare: profile.fatShare,
    fiberG: profile.fiberG,
    waterMl: profile.waterMl,
    waterSkiBonusMl: profile.waterSkiBonusMl,
    ...(profile.tdeeOffsetKcal ? { kcalOffset: profile.tdeeOffsetKcal } : {}),
  };
}

export interface DayData {
  date: DayKey;
  food: FoodEntry[];
  totals: { kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number };
  water: WaterEntry[];
  waterMl: number;
  workouts: Workout[];
  skiDay?: SkiDay;
  override?: DayType;
  dayType: DayType;
}

export async function loadDay(date: DayKey): Promise<DayData> {
  const [food, water, workouts, skiDays, override] = await Promise.all([
    db.foodEntries.where('date').equals(date).sortBy('at'),
    db.water.where('date').equals(date).sortBy('at'),
    db.workouts.where('date').equals(date).toArray(),
    db.skiDays.where('date').equals(date).toArray(),
    db.dayTypes.get(date),
  ]);
  const totals = food.reduce(
    (t, f) => ({
      kcal: t.kcal + f.kcal,
      proteinG: t.proteinG + f.proteinG,
      carbsG: t.carbsG + f.carbsG,
      fatG: t.fatG + f.fatG,
      fiberG: t.fiberG + (f.fiberG ?? 0),
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
  );
  const skiDay = skiDays[0];
  const dayType = resolveDayType({
    ...(override ? { override: override.type } : {}),
    hasSki: skiDays.length > 0,
    hasWorkout: workouts.length > 0,
  });
  return {
    date,
    food,
    totals,
    water,
    waterMl: water.reduce((s, w) => s + w.ml, 0),
    workouts,
    ...(skiDay ? { skiDay } : {}),
    ...(override ? { override: override.type } : {}),
    dayType,
  };
}

export function useDay(date: DayKey): DayData | undefined {
  return useLiveQuery(() => loadDay(date), [date]);
}

export interface WeightInfo {
  trend: TrendPoint[];
  latestKg?: number;
  latestTrendKg?: number;
  weeklyChangeKg?: number;
}

export function useWeights(today: DayKey = todayKey()): WeightInfo | undefined {
  return useLiveQuery(async () => {
    const all = await db.weights.orderBy('date').toArray();
    const trend = weightTrend(all, today);
    const lastMeasured = all[all.length - 1];
    const info: WeightInfo = { trend };
    const lt = latestTrend(trend);
    const wc = weeklyChange(trend);
    if (lastMeasured) info.latestKg = lastMeasured.kg;
    if (lt !== undefined) info.latestTrendKg = lt;
    if (wc !== undefined) info.weeklyChangeKg = wc;
    return info;
  }, [today]);
}

/** Tagesziele inkl. manueller Zielwerte, falls in der Einrichtung gewählt. */
export function targetsForDay(profile: Profile, day: Pick<DayData, 'dayType' | 'workouts' | 'skiDay'>, trendKg?: number): Targets {
  const settings = settingsOf(profile);
  const lastWorkout = day.workouts[day.workouts.length - 1];
  const ctx = {
    ...(lastWorkout?.durationMin ? { trainingMin: lastWorkout.durationMin } : {}),
    ...(day.skiDay ? { skiExtraKcal: day.skiDay.extraKcal } : {}),
  };
  const computed = targetsFor(bodyOf(profile, trendKg), settings, day.dayType, ctx);
  const manual = profile.manualTargets?.[day.dayType];
  return manual ? { ...computed, ...manual } : computed;
}

// ---------- Aktionen ----------

export async function addWater(ml: number, date: DayKey = todayKey()): Promise<number> {
  return (await db.water.add({ date, ml, at: Date.now() })) as number;
}

export async function deleteWater(id: number): Promise<void> {
  await db.water.delete(id);
}

export async function addWeight(kg: number, date: DayKey = todayKey()): Promise<number> {
  return (await db.weights.add({ date, kg, at: Date.now() })) as number;
}

export async function deleteWeight(id: number): Promise<void> {
  await db.weights.delete(id);
}

export async function setDayType(date: DayKey, type: DayType | undefined): Promise<void> {
  if (type) await db.dayTypes.put({ date, type });
  else await db.dayTypes.delete(date);
}

export type ProfileInput = Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>;

export function defaultProfileInput(): ProfileInput {
  return {
    sex: 'male',
    age: 30,
    ageSetOn: todayKey(),
    heightCm: 180,
    weightKg: 75,
    activity: DEFAULT_SETTINGS.activity,
    goal: DEFAULT_SETTINGS.goal,
    ratePctPerWeek: DEFAULT_SETTINGS.ratePctPerWeek,
    proteinPerKg: DEFAULT_SETTINGS.proteinPerKg,
    fatShare: DEFAULT_SETTINGS.fatShare,
    fiberG: DEFAULT_SETTINGS.fiberG,
    waterMl: DEFAULT_SETTINGS.waterMl,
    waterSkiBonusMl: DEFAULT_SETTINGS.waterSkiBonusMl,
    mealSlots: DEFAULT_MEAL_SLOTS,
  };
}

export async function saveProfile(input: ProfileInput): Promise<void> {
  const existing = await db.profile.get('me');
  const now = Date.now();
  await db.profile.put({ ...input, id: 'me', createdAt: existing?.createdAt ?? now, updatedAt: now });
}

// ---------- Beispieldaten ----------

export function useHasSampleData(): boolean | undefined {
  return useLiveQuery(async () => (await db.weights.where('sample').equals(1).count()) > 0, []);
}

const SAMPLE_TABLES = () => [db.weights, db.water, db.foodEntries, db.workouts, db.skiDays, db.skiTracks];

export async function loadSampleData(today: DayKey = todayKey()): Promise<void> {
  const data = generateSampleData(today);
  await db.transaction('rw', SAMPLE_TABLES(), async () => {
    await clearSampleDataInTx();
    await db.weights.bulkAdd(data.weights);
    await db.water.bulkAdd(data.water);
    await db.foodEntries.bulkAdd(data.foodEntries);
    await db.workouts.bulkAdd(data.workouts);
    await db.skiDays.bulkAdd(data.skiDays);
  });
  // Skitage mit simulierter Aufzeichnung auf echten Liften und Pisten (wenn die Skidaten ladbar sind)
  const { addSampleSkiDays } = await import('../dev/sampleSki');
  await addSampleSkiDays(data.skiPlan);
}

async function clearSampleDataInTx(): Promise<void> {
  await Promise.all([
    db.weights.where('sample').equals(1).delete(),
    db.water.where('sample').equals(1).delete(),
    db.foodEntries.where('sample').equals(1).delete(),
    db.workouts.where('sample').equals(1).delete(),
    db.skiDays.where('sample').equals(1).delete(),
    db.skiTracks.where('sample').equals(1).delete(),
  ]);
}

export async function clearSampleData(): Promise<void> {
  await db.transaction('rw', SAMPLE_TABLES(), clearSampleDataInTx);
}

// ---------- Übersichten über mehrere Tage ----------

export interface HistoryData {
  foodDays: Set<DayKey>;
  proteinByDay: Map<DayKey, number>;
  workoutDates: DayKey[];
  lastWorkout?: Workout;
  skiDays: SkiDay[];
}

export function useHistory(today: DayKey = todayKey(), days = 120): HistoryData | undefined {
  return useLiveQuery(async () => {
    const from = addDays(today, -days);
    const [food, workouts, skiDays] = await Promise.all([
      db.foodEntries.where('date').between(from, today, true, true).toArray(),
      db.workouts.where('date').between(from, today, true, true).sortBy('startedAt'),
      db.skiDays.orderBy('date').toArray(),
    ]);
    const proteinByDay = new Map<DayKey, number>();
    for (const f of food) proteinByDay.set(f.date, (proteinByDay.get(f.date) ?? 0) + f.proteinG);
    const lastWorkout = workouts[workouts.length - 1];
    return {
      foodDays: new Set(food.map((f) => f.date)),
      proteinByDay,
      workoutDates: workouts.map((w) => w.date),
      ...(lastWorkout ? { lastWorkout } : {}),
      skiDays,
    };
  }, [today, days]);
}
