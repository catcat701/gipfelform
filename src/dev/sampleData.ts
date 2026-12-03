/**
 * Realistische Beispieldaten für die Vorschau und zum Ausprobieren.
 * Deterministisch (fester Zufalls-Seed), damit Tests und Screenshots
 * immer gleich aussehen. Alle Datensätze tragen `sample: 1`.
 */
import { addDays, daysBetween, fromDayKey, weekdayIndex, type DayKey } from '../core/dates';
import type { FoodEntry, SkiDay, WaterEntry, WeightEntry, Workout } from '../core/db';
import { PLAN, type TrainingDayId } from '../features/training/plan';

/** Kleiner, schneller Zufallsgenerator mit Seed (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SampleData {
  weights: WeightEntry[];
  water: WaterEntry[];
  foodEntries: FoodEntry[];
  workouts: Workout[];
  skiDays: SkiDay[];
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
  const data: SampleData = { weights: [], water: [], foodEntries: [], workouts: [], skiDays: [] };

  // Gewicht: langsamer Aufbau, ca. +0,18 kg pro Woche, mit Tagesschwankung
  for (let i = 0; i <= 41; i++) {
    const date = addDays(start, i);
    if (rnd() < 0.2 && date !== today) continue;
    const kg = 64.4 + (0.18 / 7) * i + (rnd() - 0.5) * 0.8;
    data.weights.push({ date, kg: Math.round(kg * 10) / 10, at: atTime(date, 7, 15), sample: 1 });
  }

  // Training: vier Einheiten pro Woche, reihum; Skitage am Wochenende im Dezember
  const rotation: TrainingDayId[] = PLAN.map((d) => d.id);
  let next = 0;
  const trainingWeekdays = new Set([0, 1, 3, 4]); // Mo, Di, Do, Fr
  for (let i = 0; i <= 41; i++) {
    const date = addDays(start, i);
    if (date === today) continue;
    const weekday = weekdayIndex(date);
    if (!trainingWeekdays.has(weekday) || rnd() < 0.1) continue;
    const dayId = rotation[next % rotation.length]!;
    next++;
    const day = PLAN.find((d) => d.id === dayId)!;
    const startedAt = atTime(date, 17, 30);
    const durationMin = 50 + Math.round(rnd() * 12);
    data.workouts.push({
      date,
      dayId,
      startedAt,
      endedAt: startedAt + durationMin * 60_000,
      durationMin,
      sets: day.exercises.flatMap((e) =>
        Array.from({ length: e.sets }, () => ({ exerciseId: e.exerciseId, kg: 0, reps: e.repsMax, done: true })),
      ),
      sample: 1,
    });
  }

  // Zwei Skitage am letzten Wochenende (Fellhorn, dann Nebelhorn)
  const lastSunday = addDays(today, -(fromDayKey(today).getDay() || 7));
  const skiDates = [addDays(lastSunday, -1), lastSunday].filter((d) => daysBetween(start, d) >= 0);
  skiDates.forEach((date, i) => {
    data.skiDays.push({
      date,
      areaId: i === 0 ? 'fellhorn-kanzelwand' : 'nebelhorn',
      distanceKm: i === 0 ? 38.6 : 29.4,
      verticalDownM: i === 0 ? 7420 : 6180,
      runs: i === 0 ? 14 : 9,
      maxSpeedKmh: i === 0 ? 71 : 76,
      activeMin: i === 0 ? 268 : 231,
      extraKcal: i === 0 ? 660 : 590,
      sample: 1,
    });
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
