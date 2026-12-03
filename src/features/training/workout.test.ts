import { describe, expect, it } from 'vitest';
import { dayById } from './plan';
import { getExercise } from './library';
import {
  addSet,
  adjustRest,
  completeSet,
  createWorkout,
  elapsedMs,
  finish,
  lastTimeText,
  nextOpen,
  pause,
  removeSet,
  resume,
  sessionsFor,
  setSkipped,
  skipRest,
  summarize,
  swapExercise,
  updateSet,
  type WorkoutContext,
} from './workout';
import type { SessionSets } from './progression';

const T0 = 1_700_000_000_000;
const history: Record<string, SessionSets[]> = {
  'bench-press': [{ date: '2026-11-28', sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }] }],
};
const ctx: WorkoutContext = {
  history: (id) => history[id] ?? [],
  equipment: (id) => getExercise(id).equipment,
};

describe('Workout anlegen', () => {
  const w = createWorkout(dayById('push'), ctx, T0, '2026-12-03');
  it('übernimmt alle Übungen und füllt Vorschläge vor', () => {
    expect(w.status).toBe('active');
    expect(w.exercises).toHaveLength(6);
    const bench = w.exercises[0]!;
    expect(bench.suggestion?.kind).toBe('increase');
    expect(bench.sets).toEqual([
      { kg: 62.5, reps: 6, done: false },
      { kg: 62.5, reps: 6, done: false },
      { kg: 62.5, reps: 6, done: false },
    ]);
  });
  it('ohne Verlauf: Gewicht 0, Wiederholungen am unteren Ende', () => {
    const incline = w.exercises[1]!;
    expect(incline.suggestion?.kind).toBe('first');
    expect(incline.sets[0]).toEqual({ kg: 0, reps: 8, done: false });
  });
});

describe('Sätze und Pausen', () => {
  const start = createWorkout(dayById('push'), ctx, T0, '2026-12-03');

  it('Satz abhaken startet die Pause der Übung', () => {
    const r = completeSet(start, 0, 0, T0 + 60_000, ctx.history('bench-press'));
    expect(r.workout.exercises[0]!.sets[0]!.done).toBe(true);
    expect(r.restSec).toBe(150);
    expect(r.workout.restEndsAt).toBe(T0 + 60_000 + 150_000);
  });

  it('erkennt einen Rekord (mehr Gewicht als je zuvor)', () => {
    const r = completeSet(start, 0, 0, T0, ctx.history('bench-press'));
    expect(r.records).toContain('weight');
  });

  it('Pause anpassen und überspringen', () => {
    const r = completeSet(start, 0, 0, T0, []);
    const longer = adjustRest(r.workout, 15, T0);
    expect(longer.restEndsAt).toBe(T0 + 165_000);
    expect(skipRest(longer).restEndsAt).toBeUndefined();
  });

  it('Supersatz: Pause erst nach beiden Übungen', () => {
    const upper = createWorkout(dayById('upper'), ctx, T0, '2026-12-03');
    const curlIdx = upper.exercises.findIndex((e) => e.exerciseId === 'incline-db-curl');
    const first = completeSet(upper, curlIdx, 0, T0, []);
    expect(first.restSec).toBeUndefined();
    const second = completeSet(first.workout, curlIdx + 1, 0, T0 + 30_000, []);
    expect(second.restSec).toBe(60);
  });

  it('Sätze hinzufügen, ändern, entfernen', () => {
    let w = addSet(start, 0);
    expect(w.exercises[0]!.sets).toHaveLength(4);
    w = updateSet(w, 0, 3, { kg: 50, reps: 10 });
    expect(w.exercises[0]!.sets[3]).toEqual({ kg: 50, reps: 10, done: false });
    w = removeSet(w, 0, 3);
    expect(w.exercises[0]!.sets).toHaveLength(3);
  });

  it('nächster offener Satz überspringt übersprungene Übungen', () => {
    let w = setSkipped(start, 0, true);
    expect(nextOpen(w)).toEqual({ exIdx: 1, setIdx: 0 });
    w = setSkipped(w, 0, false);
    expect(nextOpen(w)).toEqual({ exIdx: 0, setIdx: 0 });
  });

  it('Übung tauschen behält erledigte Sätze', () => {
    const r = completeSet(start, 0, 0, T0, []);
    const swapped = swapExercise(r.workout, 0, 'db-bench-press', ctx);
    const ex = swapped.exercises[0]!;
    expect(ex.exerciseId).toBe('db-bench-press');
    expect(ex.plannedId).toBe('bench-press');
    expect(ex.sets[0]!.done).toBe(true);
    expect(ex.sets).toHaveLength(3);
  });
});

describe('Zeit und Abschluss', () => {
  const start = createWorkout(dayById('legs'), ctx, T0, '2026-12-03');

  it('Pausen zählen nicht zur Trainingszeit und verschieben den Timer', () => {
    let w = completeSet(start, 0, 0, T0 + 60_000, []).workout;
    w = pause(w, T0 + 120_000);
    expect(elapsedMs(w, T0 + 600_000)).toBe(120_000);
    const endsBefore = w.restEndsAt!;
    w = resume(w, T0 + 600_000);
    expect(w.pausedMs).toBe(480_000);
    expect(w.restEndsAt).toBe(endsBefore + 480_000);
    expect(elapsedMs(w, T0 + 660_000)).toBe(180_000);
  });

  it('Abschluss entfernt offene Sätze und rechnet die Dauer', () => {
    let w = completeSet(start, 0, 0, T0 + 60_000, []).workout;
    w = updateSet(w, 0, 1, { kg: 80, reps: 8 });
    w = completeSet(w, 0, 1, T0 + 300_000, []).workout;
    const done = finish(w, T0 + 55 * 60_000, 'Gute Einheit');
    expect(done.status).toBe('done');
    expect(done.durationMin).toBe(55);
    expect(done.exercises[0]!.sets).toHaveLength(2);
    expect(done.note).toBe('Gute Einheit');
    expect(done.restEndsAt).toBeUndefined();
    const sum = summarize(done);
    expect(sum.doneSets).toBe(2);
    expect(sum.volumeKg).toBe(80 * 8);
  });

  it('Verlauf je Übung, neueste zuerst', () => {
    let w1 = updateSet(start, 0, 0, { kg: 70, reps: 8 });
    w1 = finish(completeSet(w1, 0, 0, T0, []).workout, T0 + 3_600_000);
    let w2 = createWorkout(dayById('legs'), ctx, T0 + 86_400_000 * 4, '2026-12-07');
    w2 = updateSet(w2, 0, 0, { kg: 72.5, reps: 7 });
    w2 = finish(completeSet(w2, 0, 0, w2.startedAt, []).workout, w2.startedAt + 3_600_000);
    const s = sessionsFor([w1, w2], 'back-squat');
    expect(s.map((x) => x.sets[0]!.kg)).toEqual([72.5, 70]);
    expect(lastTimeText(s, (kg) => `${kg} kg`)).toBe('Letztes Mal: 72.5 kg × 7');
  });
});
