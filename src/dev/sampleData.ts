/**
 * Realistische Beispieldaten für die Vorschau und zum Ausprobieren.
 * Deterministisch (fester Zufalls-Seed), damit Tests und Screenshots
 * immer gleich aussehen. Alle Datensätze tragen `sample: 1`.
 */
import { addDays, daysBetween, fromDayKey, weekdayIndex, type DayKey } from '../core/dates';
import type { FoodEntry, SkiDay, WaterEntry, WeightEntry } from '../core/db';
import { PLAN } from '../features/training/plan';
import { getExercise } from '../features/training/library';
import { completeSet, createWorkout, finish, sessionsFor, updateSet, type Workout, type WorkoutContext } from '../features/training/workout';

/** Startgewichte der Beispielperson (erste Einheit), danach übernimmt die Progression. */
const SAMPLE_START_KG: Record<string, number> = {
  'bench-press': 50, 'incline-db-press': 16, 'seated-db-press': 14, 'cable-lateral-raise': 5, 'rope-pushdown': 20,
  'overhead-cable-extension': 15, 'pull-up': 0, 'chest-supported-row': 40, 'close-grip-pulldown': 45, 'face-pull': 15,
  'ez-curl': 25, 'hammer-curl': 12, 'cable-crunch': 30, 'back-squat': 60, 'romanian-deadlift': 60, 'leg-press': 120,
  'seated-leg-curl': 35, 'standing-calf-raise': 60, 'hanging-leg-raise': 0, 'incline-bench-press': 45, 'wide-pulldown': 50,
  'seated-cable-row': 45, 'cable-fly': 10, 'db-lateral-raise': 8, 'incline-db-curl': 10, 'bar-pushdown': 22.5,
};

function sampleSkiDay(date: DayKey, areaId: string, i: number): SkiDay {
  const big = i === 0;
  return {
    date,
    areaId,
    distanceKm: big ? 38.6 : 29.4,
    pisteKm: big ? 31.2 : 23.8,
    verticalDownM: big ? 7420 : 6180,
    verticalUpM: big ? 7380 : 6150,
    runs: big ? 14 : 9,
    lifts: big ? 15 : 10,
    maxSpeedKmh: big ? 71 : 76,
    avgDownhillKmh: big ? 34 : 37,
    activeMin: big ? 268 : 231,
    timeMin: big
      ? { downhill: 118, lift: 150, break: 75, queue: 22, walk: 9 }
      : { downhill: 96, lift: 135, break: 60, queue: 14, walk: 7 },
    highestM: big ? 1967 : 2224,
    longestRunM: big ? 4100 : 7500,
    fastestRunKmh: big ? 44 : 47,
    steepestPct: big ? 52 : 61,
    extraKcal: big ? 660 : 590,
    sample: 1,
  };
}

export { seededRandom } from '../core/random';
import { seededRandom } from '../core/random';

export interface SampleData {
  weights: WeightEntry[];
  water: WaterEntry[];
  foodEntries: FoodEntry[];
  workouts: Workout[];
  /** Zusammenfassungen als Rückfall, falls die Skidaten (noch) nicht geladen werden können. */
  skiDays: SkiDay[];
  /** Skitage, die mit echten Lift-/Pistenlinien simuliert werden (siehe sampleSki.ts). */
  skiPlan: { date: DayKey; areaId: string; seed: number; start: number; end: number }[];
}

const MEALS = {
  Mittag: [
    { name: 'Hähnchenbrust mit Reis und Brokkoli', grams: 520, kcal: 760, p: 58, c: 92, f: 14 },
    { name: 'Vollkornnudeln mit Bolognese', grams: 480, kcal: 820, p: 44, c: 104, f: 22 },
    { name: 'Kässpatzen mit Salat', grams: 450, kcal: 890, p: 34, c: 86, f: 44 },
  ],
  Abend: [
    { name: 'Lachs mit Kartoffeln und Gemüse', grams: 500, kcal: 780, p: 46, c: 70, f: 32 },
    { name: 'Vollkornbrot mit Bergkäse und Schinken', grams: 260, kcal: 640, p: 38, c: 52, f: 28 },
    { name: 'Chili con Carne mit Reis', grams: 520, kcal: 810, p: 48, c: 96, f: 22 },
  ],
  Snacks: [
    { name: 'Skyr mit Haferflocken und Beeren', grams: 330, kcal: 430, p: 38, c: 56, f: 6 },
    { name: 'Banane und Erdnussbutter-Brot', grams: 210, kcal: 520, p: 16, c: 66, f: 20 },
    { name: 'Proteinshake mit Milch', grams: 350, kcal: 330, p: 40, c: 22, f: 9 },
  ],
} as const;

type MealName = keyof typeof MEALS;

function foodFor(date: DayKey, meal: MealName, rnd: () => number, at: number): FoodEntry {
  const options = MEALS[meal];
  const pick = options[Math.floor(rnd() * options.length)]!;
  const factor = 0.85 + rnd() * 0.35;
  return {
    date,
    meal,
    name: pick.name,
    grams: Math.round(pick.grams * factor),
    kcal: Math.round(pick.kcal * factor),
    proteinG: Math.round(pick.p * factor),
    carbsG: Math.round(pick.c * factor),
    fatG: Math.round(pick.f * factor),
    fiberG: Math.round((4 + rnd() * 6) * factor),
    at,
    sample: 1,
  };
}

const atTime = (date: DayKey, h: number, m = 0) => {
  const [y, mo, d] = date.split('-').map(Number);
  return new Date(y!, mo! - 1, d!, h, m).getTime();
};

/**
 * Erzeugt sechs Wochen Daten bis einschließlich `today`.
 * Heute ist ein halber Tag: Mittag und ein Snack sind schon gegessen.
 */
export function generateSampleData(today: DayKey, seed = 7): SampleData {
  const rnd = seededRandom(seed);
  const start = addDays(today, -41);
  const data: SampleData = { weights: [], water: [], foodEntries: [], workouts: [], skiDays: [], skiPlan: [] };

  // Gewicht: langsamer Aufbau, ca. +0,18 kg pro Woche, mit Tagesschwankung
  for (let i = 0; i <= 41; i++) {
    const date = addDays(start, i);
    if (rnd() < 0.2 && date !== today) continue;
    const kg = 64.4 + (0.18 / 7) * i + (rnd() - 0.5) * 0.8;
    data.weights.push({ date, kg: Math.round(kg * 10) / 10, at: atTime(date, 7, 15), sample: 1 });
  }

  // Training: vier Einheiten pro Woche, reihum, mit echter Progression
  // (die App-Logik selbst schlägt die Gewichte vor – so sieht der Verlauf realistisch aus)
  const done: Workout[] = [];
  const ctx: WorkoutContext = {
    history: (id) => sessionsFor(done, id),
    equipment: (id) => getExercise(id).equipment,
  };
  let next = 0;
  const trainingWeekdays = new Set([0, 1, 3, 4]); // Mo, Di, Do, Fr
  for (let i = 0; i <= 41; i++) {
    const date = addDays(start, i);
    if (date === today) continue;
    if (!trainingWeekdays.has(weekdayIndex(date)) || rnd() < 0.1) continue;
    const day = PLAN[next % PLAN.length]!;
    next++;
    const startedAt = atTime(date, 17, 30);
    let w = createWorkout(day, ctx, startedAt, date);
    let t = startedAt + 8 * 60_000;
    w.exercises.forEach((ex, exIdx) => {
      ex.sets.forEach((set, setIdx) => {
        const kg = set.kg > 0 ? set.kg : (SAMPLE_START_KG[ex.exerciseId] ?? 20);
        // Meist geschafft, manchmal eine Wiederholung weniger
        const reps = Math.max(ex.target.repsMin - 1, set.reps - (rnd() < 0.25 ? 1 : 0));
        w = updateSet(w, exIdx, setIdx, { kg, reps });
        t += 45_000;
        w = completeSet(w, exIdx, setIdx, t, sessionsFor(done, ex.exerciseId)).workout;
        t += ex.target.restSec * 1000;
      });
    });
    const finished = { ...finish(w, t + 60_000), sample: 1 as const };
    done.push(finished);
  }
  data.workouts.push(...done);

  // Zwei Skitage am letzten Wochenende (Fellhorn, dann Nebelhorn)
  const lastSunday = addDays(today, -(fromDayKey(today).getDay() || 7));
  const skiDates = [addDays(lastSunday, -1), lastSunday].filter((d) => daysBetween(start, d) >= 0);
  skiDates.forEach((date, i) => {
    const areaId = i === 0 ? 'fellhorn-kanzelwand' : 'nebelhorn';
    data.skiDays.push(sampleSkiDay(date, areaId, i));
    data.skiPlan.push({ date, areaId, seed: 21 + i, start: atTime(date, 9, 10 + i * 15), end: atTime(date, 15, 15) });
  });

  // Essen und Wasser
  for (let i = 0; i <= 41; i++) {
    const date = addDays(start, i);
    const isToday = date === today;
    if (!isToday && rnd() < 0.06) continue; // ab und zu ein Tag ohne Einträge
    data.foodEntries.push(foodFor(date, 'Mittag', rnd, atTime(date, 12, 30)));
    data.foodEntries.push(foodFor(date, 'Snacks', rnd, atTime(date, 16, 0)));
    if (!isToday) {
      data.foodEntries.push(foodFor(date, 'Abend', rnd, atTime(date, 19, 0)));
      data.foodEntries.push(foodFor(date, 'Snacks', rnd, atTime(date, 21, 30)));
    }
    const glasses = isToday ? 5 : 7 + Math.floor(rnd() * 5);
    for (let g = 0; g < glasses; g++) {
      data.water.push({ date, ml: 250, at: atTime(date, 8 + g, 0), sample: 1 });
    }
  }
  return data;
}
