/**
 * Workout-Logik ohne Datenbank: anlegen, Sätze abhaken, Pausen, Supersätze,
 * Übung tauschen/überspringen, Pause/Fortsetzen, Abschluss. Alle Funktionen
 * geben ein neues Objekt zurück (nichts wird verändert).
 */
import type { DayKey } from '../../core/dates';
import type { Equipment } from './library';
import type { PlannedExercise, TrainingDay } from './plan';
import {
  DEFAULT_INCREMENTS,
  bestsOf,
  recordsFor,
  suggestNext,
  volumeOf,
  type Increments,
  type RecordKind,
  type SessionSets,
  type Suggestion,
} from './progression';

export interface WorkoutSet {
  kg: number;
  reps: number;
  done: boolean;
  doneAt?: number;
  /** Neue Bestwerte, die dieser Satz aufgestellt hat. */
  records?: RecordKind[];
}

export interface WorkoutExercise {
  exerciseId: string;
  /** Übung laut Plan (falls getauscht). */
  plannedId: string;
  target: { sets: number; repsMin: number; repsMax: number; restSec: number };
  superset?: string;
  sets: WorkoutSet[];
  skipped?: boolean;
  note?: string;
  suggestion?: Suggestion;
}

export interface Workout {
  id?: number;
  date: DayKey;
  dayId: string;
  dayName: string;
  status: 'active' | 'done';
  startedAt: number;
  endedAt?: number;
  durationMin?: number;
  /** Zeitpunkt, seit dem das Workout pausiert ist. */
  pausedAt?: number;
  /** Summe aller bisherigen Pausen in ms. */
  pausedMs: number;
  /** Ende des laufenden Pausentimers (ms seit 1970). */
  restEndsAt?: number;
  restTotalSec?: number;
  exercises: WorkoutExercise[];
  note?: string;
  sample?: 1;
}

export interface WorkoutContext {
  /** Frühere Einheiten je Übung, neueste zuerst. */
  history: (exerciseId: string) => SessionSets[];
  equipment: (exerciseId: string) => Equipment;
  increments?: Increments;
}

function plannedToExercise(p: PlannedExercise, ctx: WorkoutContext, exerciseId = p.exerciseId): WorkoutExercise {
  const target = { sets: p.sets, repsMin: p.repsMin, repsMax: p.repsMax, restSec: p.restSec };
  const history = ctx.history(exerciseId);
  const suggestion = suggestNext(target, history, ctx.equipment(exerciseId), ctx.increments ?? DEFAULT_INCREMENTS);
  const lastKg = history[0]?.sets.reduce((m, s) => Math.max(m, s.kg), 0);
  const kg = suggestion.kg ?? lastKg ?? 0;
  return {
    exerciseId,
    plannedId: p.exerciseId,
    target,
    ...(p.superset ? { superset: p.superset } : {}),
    suggestion,
    sets: suggestion.reps.map((reps) => ({ kg, reps, done: false })),
  };
}

export function createWorkout(day: TrainingDay, ctx: WorkoutContext, now: number, date: DayKey): Workout {
  return {
    date,
    dayId: day.id,
    dayName: day.name,
    status: 'active',
    startedAt: now,
    pausedMs: 0,
    exercises: day.exercises.map((p) => plannedToExercise(p, ctx)),
  };
}

const mapExercise = (w: Workout, i: number, fn: (e: WorkoutExercise) => WorkoutExercise): Workout => ({
  ...w,
  exercises: w.exercises.map((e, j) => (j === i ? fn(e) : e)),
});

export function updateSet(w: Workout, exIdx: number, setIdx: number, patch: Partial<Pick<WorkoutSet, 'kg' | 'reps'>>): Workout {
  return mapExercise(w, exIdx, (e) => ({
    ...e,
    sets: e.sets.map((s, k) => (k === setIdx ? { ...s, ...patch } : s)),
  }));
}

/**
 * Pause nach einem Satz? Bei Supersätzen erst, wenn der Partner seinen Satz
 * gleicher Nummer auch erledigt hat – dazwischen geht es direkt weiter.
 */
function restAfter(w: Workout, exIdx: number, setIdx: number): number | undefined {
  const ex = w.exercises[exIdx]!;
  if (!ex.superset) return ex.target.restSec;
  const group = w.exercises.filter((e) => e.superset === ex.superset && !e.skipped);
  const roundDone = group.every((e) => e.sets[setIdx]?.done ?? true);
  return roundDone ? Math.max(...group.map((e) => e.target.restSec)) : undefined;
}

export interface CompleteResult {
  workout: Workout;
  records: RecordKind[];
  restSec?: number;
}

/** Satz abhaken: Rekorde prüfen, Pausentimer starten. */
export function completeSet(w: Workout, exIdx: number, setIdx: number, now: number, previous: SessionSets[]): CompleteResult {
  const ex = w.exercises[exIdx];
  const set = ex?.sets[setIdx];
  if (!ex || !set) return { workout: w, records: [] };
  // Bestwerte aus früheren Einheiten plus bereits erledigten Sätzen dieses Workouts
  const earlierToday = ex.sets.filter((s, k) => k !== setIdx && s.done).map((s) => ({ kg: s.kg, reps: s.reps }));
  const bests = bestsOf([...previous, { date: w.date, sets: earlierToday }]);
  const records = recordsFor({ kg: set.kg, reps: set.reps }, bests);
  let next = mapExercise(w, exIdx, (e) => ({
    ...e,
    sets: e.sets.map((s, k) => (k === setIdx ? { ...s, done: true, doneAt: now, ...(records.length ? { records } : {}) } : s)),
  }));
  const restSec = restAfter(next, exIdx, setIdx);
  if (restSec !== undefined) next = { ...next, restEndsAt: now + restSec * 1000, restTotalSec: restSec };
  return { workout: next, records, ...(restSec !== undefined ? { restSec } : {}) };
}

export function uncompleteSet(w: Workout, exIdx: number, setIdx: number): Workout {
  return mapExercise(w, exIdx, (e) => ({
    ...e,
    sets: e.sets.map((s, k) => (k === setIdx ? { kg: s.kg, reps: s.reps, done: false } : s)),
  }));
}

export function addSet(w: Workout, exIdx: number): Workout {
  return mapExercise(w, exIdx, (e) => {
    const last = e.sets[e.sets.length - 1];
    return { ...e, sets: [...e.sets, { kg: last?.kg ?? 0, reps: last?.reps ?? e.target.repsMin, done: false }] };
  });
}

export function removeSet(w: Workout, exIdx: number, setIdx: number): Workout {
  return mapExercise(w, exIdx, (e) => ({ ...e, sets: e.sets.filter((_, k) => k !== setIdx) }));
}

export function setSkipped(w: Workout, exIdx: number, skipped: boolean): Workout {
  return mapExercise(w, exIdx, (e) => ({ ...e, skipped }));
}

export function setExerciseNote(w: Workout, exIdx: number, note: string): Workout {
  return mapExercise(w, exIdx, (e) => ({ ...e, note }));
}

/** Übung tauschen („Gerät besetzt"): neue Vorschläge aus deren Verlauf. */
export function swapExercise(w: Workout, exIdx: number, newExerciseId: string, ctx: WorkoutContext): Workout {
  return mapExercise(w, exIdx, (e) => {
    const planned: PlannedExercise = { exerciseId: e.plannedId, ...e.target, ...(e.superset ? { superset: e.superset } : {}) };
    const fresh = plannedToExercise(planned, ctx, newExerciseId);
    // Bereits erledigte Sätze bleiben erhalten
    const done = e.sets.filter((s) => s.done);
    return { ...fresh, sets: [...done, ...fresh.sets.slice(done.length)], ...(e.note ? { note: e.note } : {}) };
  });
}

export function skipRest(w: Workout): Workout {
  const { restEndsAt: _r, restTotalSec: _t, ...rest } = w;
  return rest;
}

export function adjustRest(w: Workout, deltaSec: number, now: number): Workout {
  if (!w.restEndsAt) return w;
  const ends = Math.max(now, w.restEndsAt + deltaSec * 1000);
  return { ...w, restEndsAt: ends, restTotalSec: Math.max(0, (w.restTotalSec ?? 0) + deltaSec) };
}

export function pause(w: Workout, now: number): Workout {
  if (w.pausedAt) return w;
  return { ...w, pausedAt: now };
}

export function resume(w: Workout, now: number): Workout {
  if (!w.pausedAt) return w;
  const { pausedAt, ...rest } = w;
  const shift = now - pausedAt;
  return { ...rest, pausedMs: w.pausedMs + shift, ...(w.restEndsAt ? { restEndsAt: w.restEndsAt + shift } : {}) };
}

/** Reine Trainingszeit ohne Pausen. */
export function elapsedMs(w: Workout, now: number): number {
  const end = w.endedAt ?? now;
  const pausedNow = w.pausedAt ? end - w.pausedAt : 0;
  return Math.max(0, end - w.startedAt - w.pausedMs - pausedNow);
}

/** Abschluss: offene Sätze fallen weg, Dauer wird festgehalten. */
export function finish(w: Workout, now: number, note?: string): Workout {
  const resumed = resume(w, now);
  const { restEndsAt: _r, restTotalSec: _t, ...rest } = resumed;
  return {
    ...rest,
    status: 'done',
    endedAt: now,
    durationMin: Math.max(1, Math.round(elapsedMs({ ...resumed, endedAt: now }, now) / 60000)),
    exercises: resumed.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })),
    ...(note ? { note } : {}),
  };
}

export interface WorkoutSummary {
  doneSets: number;
  plannedSets: number;
  volumeKg: number;
  records: { exerciseId: string; kinds: RecordKind[]; kg: number; reps: number }[];
}

export function summarize(w: Workout): WorkoutSummary {
  let doneSets = 0;
  let plannedSets = 0;
  let volumeKg = 0;
  const records: WorkoutSummary['records'] = [];
  for (const e of w.exercises) {
    if (e.skipped) continue;
    plannedSets += e.target.sets;
    const done = e.sets.filter((s) => s.done);
    doneSets += done.length;
    volumeKg += volumeOf(done);
    for (const s of done) if (s.records?.length) records.push({ exerciseId: e.exerciseId, kinds: s.records, kg: s.kg, reps: s.reps });
  }
  return { doneSets, plannedSets, volumeKg, records };
}

/** Erledigte Sätze einer Übung aus abgeschlossenen Workouts, neueste zuerst. */
export function sessionsFor(workouts: readonly Workout[], exerciseId: string): SessionSets[] {
  return workouts
    .filter((w) => w.status === 'done')
    .sort((a, b) => b.startedAt - a.startedAt)
    .flatMap((w) =>
      w.exercises
        .filter((e) => e.exerciseId === exerciseId && !e.skipped)
        .map((e) => ({ date: w.date, sets: e.sets.filter((s) => s.done).map((s) => ({ kg: s.kg, reps: s.reps })) })),
    )
    .filter((s) => s.sets.length > 0);
}

/** Index des ersten Satzes, der noch offen ist (für „Als Nächstes"). */
export function nextOpen(w: Workout): { exIdx: number; setIdx: number } | undefined {
  for (let i = 0; i < w.exercises.length; i++) {
    const e = w.exercises[i]!;
    if (e.skipped) continue;
    const k = e.sets.findIndex((s) => !s.done);
    if (k >= 0) return { exIdx: i, setIdx: k };
  }
  return undefined;
}

/** „Letztes Mal: 80 kg × 8, 8, 7" */
export function lastTimeText(history: readonly SessionSets[], fmtKg: (kg: number) => string): string | undefined {
  const last = history[0];
  if (!last || last.sets.length === 0) return undefined;
  const weights = [...new Set(last.sets.map((s) => s.kg))];
  if (weights.length === 1) return `Letztes Mal: ${fmtKg(weights[0]!)} × ${last.sets.map((s) => s.reps).join(', ')}`;
  return `Letztes Mal: ${last.sets.map((s) => `${fmtKg(s.kg)} × ${s.reps}`).join(', ')}`;
}
