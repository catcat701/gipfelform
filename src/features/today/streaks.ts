/**
 * Serien („Streaks") und Tagestyp. Reine Funktionen ohne Datenbank,
 * damit sie sich einfach testen lassen.
 */
import { addDays, startOfWeek, type DayKey } from '../../core/dates';
import type { DayType } from '../nutrition/targets';

/**
 * Tage in Folge mit mindestens einem Eintrag. Ist heute noch nichts
 * eingetragen, zählt die Serie ab gestern – sie reißt erst, wenn der Tag vorbei ist.
 */
export function dayStreak(days: ReadonlySet<DayKey>, today: DayKey): number {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/**
 * Wochen in Folge (Mo–So) mit mindestens `minPerWeek` Trainings.
 * Die laufende Woche zählt mit, sobald sie das Ziel erreicht hat; sonst
 * reißt die Serie nicht, solange die Woche noch läuft.
 */
export function weekStreak(workoutDates: readonly DayKey[], today: DayKey, minPerWeek = 3): number {
  const perWeek = new Map<DayKey, number>();
  for (const d of workoutDates) {
    const w = startOfWeek(d);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }
  const thisWeek = startOfWeek(today);
  let n = 0;
  let cursor = thisWeek;
  if ((perWeek.get(thisWeek) ?? 0) < minPerWeek) cursor = addDays(thisWeek, -7);
  while ((perWeek.get(cursor) ?? 0) >= minPerWeek) {
    n++;
    cursor = addDays(cursor, -7);
  }
  return n;
}

/** An wie vielen der letzten `days` Tage (inkl. heute) wurde das Proteinziel erreicht? */
export function targetHits(
  valuesByDay: ReadonlyMap<DayKey, number>,
  targetByDay: (day: DayKey) => number,
  today: DayKey,
  days = 7,
  tolerance = 0.95,
): number {
  let hits = 0;
  for (let i = 0; i < days; i++) {
    const day = addDays(today, -i);
    const v = valuesByDay.get(day) ?? 0;
    if (v >= targetByDay(day) * tolerance) hits++;
  }
  return hits;
}

/**
 * Welcher Tagestyp gilt? Eine manuelle Wahl gewinnt immer. Sonst macht eine
 * Skiaufzeichnung den Tag zum Skitag und ein Training zum Trainingstag.
 */
export function resolveDayType(input: { override?: DayType; hasSki: boolean; hasWorkout: boolean }): DayType {
  if (input.override) return input.override;
  if (input.hasSki) return 'ski';
  if (input.hasWorkout) return 'training';
  return 'rest';
}
