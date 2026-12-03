/** Auswertungen fürs Training: Verlauf je Übung, Wochenvolumen, Kalender. */
import { addDays, dayRange, startOfWeek, type DayKey } from '../../core/dates';
import { MUSCLE_NAMES, getExercise, type Exercise } from './library';
import { epley1RM, volumeOf } from './progression';
import type { Workout } from './workout';

export interface ExerciseSessionPoint {
  date: DayKey;
  at: number;
  /** Schwerster Satz (bei Gleichstand der mit mehr Wiederholungen). */
  topKg: number;
  topReps: number;
  e1rm: number;
  volume: number;
  sets: number;
}

/** Verlauf einer Übung, älteste zuerst (für Diagramme). */
export function exerciseProgress(workouts: readonly Workout[], exerciseId: string): ExerciseSessionPoint[] {
  const out: ExerciseSessionPoint[] = [];
  for (const w of workouts) {
    if (w.status !== 'done') continue;
    for (const e of w.exercises) {
      if (e.exerciseId !== exerciseId || e.skipped) continue;
      const sets = e.sets.filter((s) => s.done && s.reps > 0);
      if (sets.length === 0) continue;
      const top = sets.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a));
      out.push({
        date: w.date,
        at: w.startedAt,
        topKg: top.kg,
        topReps: top.reps,
        e1rm: Math.max(...sets.map((s) => epley1RM(s.kg, s.reps))),
        volume: volumeOf(sets),
        sets: sets.length,
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export interface ExerciseOverview {
  exerciseId: string;
  name: string;
  sessions: number;
  bestE1rm: number;
  /** Meiste Wiederholungen in einem Satz (für Übungen mit dem eigenen Körpergewicht). */
  bestReps: number;
  lastDate: DayKey;
  /** e1RM der letzten Einheiten für die Mini-Grafik. */
  recentE1rm: number[];
}

/** Alle trainierten Übungen mit Bestwert, zuletzt trainierte zuerst. */
export function exerciseOverview(workouts: readonly Workout[], custom: readonly Exercise[] = []): ExerciseOverview[] {
  const ids = new Set<string>();
  for (const w of workouts) if (w.status === 'done') for (const e of w.exercises) if (!e.skipped) ids.add(e.exerciseId);
  const out: ExerciseOverview[] = [];
  for (const id of ids) {
    const p = exerciseProgress(workouts, id);
    if (p.length === 0) continue;
    out.push({
      exerciseId: id,
      name: getExercise(id, custom).name,
      sessions: p.length,
      bestE1rm: Math.max(...p.map((x) => x.e1rm)),
      bestReps: Math.max(...p.map((x) => x.topReps)),
      lastDate: p[p.length - 1]!.date,
      recentE1rm: p.slice(-12).map((x) => (x.e1rm > 0 ? x.e1rm : x.topReps)),
    });
  }
  return out.sort((a, b) => (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : a.name.localeCompare(b.name, 'de')));
}

/** Erledigte Arbeitssätze je Muskelgruppe in der Woche ab `weekStart` (Montag). */
export function weeklyActualSets(workouts: readonly Workout[], weekStart: DayKey, custom: readonly Exercise[] = []): Record<string, number> {
  const end = addDays(weekStart, 6);
  const out: Record<string, number> = {};
  for (const w of workouts) {
    if (w.date < weekStart || w.date > end) continue;
    for (const e of w.exercises) {
      if (e.skipped) continue;
      const n = e.sets.filter((s) => s.done).length;
      if (n === 0) continue;
      const label = MUSCLE_NAMES[getExercise(e.exerciseId, custom).primary];
      out[label] = (out[label] ?? 0) + n;
    }
  }
  return out;
}

export interface CalendarDay {
  date: DayKey;
  sets: number;
  workouts: number;
}

/** Trainingskalender der letzten `weeks` Wochen (Montag bis heute). */
export function trainingCalendar(workouts: readonly Workout[], today: DayKey, weeks = 12): CalendarDay[] {
  const from = addDays(startOfWeek(today), -(weeks - 1) * 7);
  const byDay = new Map<DayKey, CalendarDay>();
  for (const d of dayRange(from, today)) byDay.set(d, { date: d, sets: 0, workouts: 0 });
  for (const w of workouts) {
    if (w.status !== 'done') continue;
    const c = byDay.get(w.date);
    if (!c) continue;
    c.workouts += 1;
    c.sets += w.exercises.reduce((n, e) => n + (e.skipped ? 0 : e.sets.filter((s) => s.done).length), 0);
  }
  return [...byDay.values()];
}
