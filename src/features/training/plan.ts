/**
 * Der freigegebene Trainingsplan: Push / Pull / Beine / Oberkörper,
 * flexibel in dieser Reihenfolge, je ca. 55–60 Minuten.
 *
 * Hier stehen nur Übungen, Sätze, Wiederholungsbereiche und Pausen –
 * keine persönlichen Gewichte. Die trägst du beim ersten Training ein.
 * Änderungen aus dem Plan-Editor liegen in der Datenbank; dies ist die Vorlage.
 */
import { MUSCLE_NAMES, getExercise, type Exercise } from './library';

export type TrainingDayId = string;

export interface PlannedExercise {
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
  /** Übungen mit derselben Supersatz-Gruppe werden abwechselnd gemacht. */
  superset?: string;
  note?: string;
}

export interface TrainingDay {
  id: TrainingDayId;
  name: string;
  focus: string;
  exercises: PlannedExercise[];
}

export const PLAN: TrainingDay[] = [
  {
    id: 'push',
    name: 'Push',
    focus: 'Brust · Schultern · Trizeps',
    exercises: [
      { exerciseId: 'bench-press', sets: 3, repsMin: 6, repsMax: 8, restSec: 150 },
      { exerciseId: 'incline-db-press', sets: 3, repsMin: 8, repsMax: 12, restSec: 120 },
      { exerciseId: 'seated-db-press', sets: 3, repsMin: 8, repsMax: 12, restSec: 120 },
      { exerciseId: 'cable-lateral-raise', sets: 3, repsMin: 12, repsMax: 20, restSec: 60 },
      { exerciseId: 'rope-pushdown', sets: 3, repsMin: 10, repsMax: 15, restSec: 75 },
      { exerciseId: 'overhead-cable-extension', sets: 2, repsMin: 10, repsMax: 15, restSec: 75 },
    ],
  },
  {
    id: 'pull',
    name: 'Pull',
    focus: 'Rücken · hintere Schulter · Bizeps',
    exercises: [
      { exerciseId: 'pull-up', sets: 3, repsMin: 6, repsMax: 10, restSec: 150, note: 'Unter 6 Wiederholungen: Latzug statt Klimmzügen.' },
      { exerciseId: 'chest-supported-row', sets: 3, repsMin: 8, repsMax: 12, restSec: 120 },
      { exerciseId: 'close-grip-pulldown', sets: 2, repsMin: 10, repsMax: 12, restSec: 90 },
      { exerciseId: 'face-pull', sets: 3, repsMin: 12, repsMax: 20, restSec: 60 },
      { exerciseId: 'ez-curl', sets: 3, repsMin: 8, repsMax: 12, restSec: 90 },
      { exerciseId: 'hammer-curl', sets: 2, repsMin: 10, repsMax: 15, restSec: 60 },
      { exerciseId: 'cable-crunch', sets: 2, repsMin: 10, repsMax: 15, restSec: 60 },
    ],
  },
  {
    id: 'legs',
    name: 'Beine',
    focus: 'Kniebeuge · Hüfte · Waden · Bauch',
    exercises: [
      { exerciseId: 'back-squat', sets: 3, repsMin: 6, repsMax: 8, restSec: 180 },
      { exerciseId: 'romanian-deadlift', sets: 3, repsMin: 8, repsMax: 10, restSec: 150 },
      { exerciseId: 'leg-press', sets: 2, repsMin: 10, repsMax: 15, restSec: 120 },
      { exerciseId: 'seated-leg-curl', sets: 2, repsMin: 10, repsMax: 15, restSec: 90 },
      { exerciseId: 'standing-calf-raise', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 },
      { exerciseId: 'hanging-leg-raise', sets: 2, repsMin: 8, repsMax: 15, restSec: 60 },
    ],
  },
  {
    id: 'upper',
    name: 'Oberkörper',
    focus: 'Alles oben, zweiter Reiz',
    exercises: [
      { exerciseId: 'incline-bench-press', sets: 3, repsMin: 6, repsMax: 10, restSec: 150 },
      { exerciseId: 'wide-pulldown', sets: 3, repsMin: 8, repsMax: 12, restSec: 120 },
      { exerciseId: 'seated-cable-row', sets: 3, repsMin: 10, repsMax: 12, restSec: 90 },
      { exerciseId: 'cable-fly', sets: 3, repsMin: 12, repsMax: 15, restSec: 60 },
      { exerciseId: 'db-lateral-raise', sets: 3, repsMin: 12, repsMax: 20, restSec: 60 },
      { exerciseId: 'incline-db-curl', sets: 3, repsMin: 10, repsMax: 15, restSec: 60, superset: 'arme' },
      { exerciseId: 'bar-pushdown', sets: 3, repsMin: 10, repsMax: 15, restSec: 60, superset: 'arme' },
    ],
  },
];

export function exerciseOf(planned: PlannedExercise, custom: readonly Exercise[] = []): Exercise {
  return getExercise(planned.exerciseId, custom);
}

export function dayById(id: TrainingDayId, plan: readonly TrainingDay[] = PLAN): TrainingDay {
  const day = plan.find((d) => d.id === id) ?? PLAN.find((d) => d.id === id);
  if (!day) throw new Error(`Unbekannter Trainingstag: ${id}`);
  return day;
}

/** Harte Sätze pro Woche je Muskelgruppe (Beine zusammengefasst). */
export function weeklySetsByMuscle(plan: readonly TrainingDay[] = PLAN, custom: readonly Exercise[] = []): Record<string, number> {
  const out: Record<string, number> = {};
  for (const day of plan) {
    for (const p of day.exercises) {
      const label = MUSCLE_NAMES[exerciseOf(p, custom).primary];
      out[label] = (out[label] ?? 0) + p.sets;
    }
  }
  return out;
}

export const setsOfDay = (day: TrainingDay) => day.exercises.reduce((n, e) => n + e.sets, 0);

/**
 * Geschätzte Dauer: pro Satz 45 s Arbeit + Pause, bei Supersätzen läuft die
 * Pause nur einmal pro Runde. Dazu 8 min Aufwärmen und 1 min je Übungswechsel.
 */
export function estimatedMinutes(day: TrainingDay): number {
  let sec = 8 * 60 + day.exercises.length * 60;
  const seenSuperset = new Set<string>();
  for (const e of day.exercises) {
    const work = e.sets * 45;
    if (e.superset) {
      sec += work;
      if (!seenSuperset.has(e.superset)) {
        seenSuperset.add(e.superset);
        sec += e.sets * e.restSec;
      }
    } else {
      sec += work + e.sets * e.restSec;
    }
  }
  return Math.round(sec / 60);
}

/** Die nächste Einheit in der Reihenfolge nach der zuletzt trainierten. */
export function nextTrainingDay(lastDayId: TrainingDayId | undefined, plan: readonly TrainingDay[] = PLAN): TrainingDay {
  const first = plan[0];
  if (!first) throw new Error('Leerer Plan');
  if (!lastDayId) return first;
  const idx = plan.findIndex((d) => d.id === lastDayId);
  if (idx < 0) return first;
  return plan[(idx + 1) % plan.length] ?? first;
}
