/**
 * Der freigegebene Trainingsplan: Push / Pull / Beine / Oberkörper,
 * flexibel in dieser Reihenfolge, je ca. 55–60 Minuten.
 *
 * Hier stehen nur Übungen, Sätze, Wiederholungsbereiche und Pausen –
 * keine persönlichen Gewichte. Die trägst du beim ersten Training ein.
 */

export type TrainingDayId = 'push' | 'pull' | 'legs' | 'upper';

export type Muscle =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs';

export type Equipment = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight' | 'ez-bar';

export interface Exercise {
  id: string;
  name: string;
  equipment: Equipment;
  /** Muskelgruppe, für die die Sätze in der Wochenbilanz zählen. */
  primary: Muscle;
}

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

export const EXERCISES: Record<string, Exercise> = {
  'bench-press': { id: 'bench-press', name: 'Bankdrücken (Langhantel)', equipment: 'barbell', primary: 'chest' },
  'incline-db-press': { id: 'incline-db-press', name: 'Schrägbankdrücken Kurzhantel (30°)', equipment: 'dumbbell', primary: 'chest' },
  'seated-db-press': { id: 'seated-db-press', name: 'Schulterdrücken Kurzhantel, sitzend', equipment: 'dumbbell', primary: 'shoulders' },
  'cable-lateral-raise': { id: 'cable-lateral-raise', name: 'Seitheben am Kabel', equipment: 'cable', primary: 'shoulders' },
  'rope-pushdown': { id: 'rope-pushdown', name: 'Trizepsdrücken am Kabel (Seil)', equipment: 'cable', primary: 'triceps' },
  'overhead-cable-extension': { id: 'overhead-cable-extension', name: 'Überkopf-Trizepsstrecken am Kabel', equipment: 'cable', primary: 'triceps' },
  'pull-up': { id: 'pull-up', name: 'Klimmzüge', equipment: 'bodyweight', primary: 'back' },
  'chest-supported-row': { id: 'chest-supported-row', name: 'Brustgestütztes Rudern (T-Bar/Maschine)', equipment: 'machine', primary: 'back' },
  'close-grip-pulldown': { id: 'close-grip-pulldown', name: 'Enger Latzug, neutraler Griff', equipment: 'cable', primary: 'back' },
  'face-pull': { id: 'face-pull', name: 'Face Pulls', equipment: 'cable', primary: 'shoulders' },
  'ez-curl': { id: 'ez-curl', name: 'SZ-Curls', equipment: 'ez-bar', primary: 'biceps' },
  'hammer-curl': { id: 'hammer-curl', name: 'Hammercurls', equipment: 'dumbbell', primary: 'biceps' },
  'cable-crunch': { id: 'cable-crunch', name: 'Kabel-Crunches', equipment: 'cable', primary: 'abs' },
  'back-squat': { id: 'back-squat', name: 'Kniebeuge (Langhantel)', equipment: 'barbell', primary: 'quads' },
  'romanian-deadlift': { id: 'romanian-deadlift', name: 'Rumänisches Kreuzheben', equipment: 'barbell', primary: 'hamstrings' },
  'leg-press': { id: 'leg-press', name: 'Beinpresse', equipment: 'machine', primary: 'quads' },
  'seated-leg-curl': { id: 'seated-leg-curl', name: 'Beinbeuger sitzend', equipment: 'machine', primary: 'hamstrings' },
  'standing-calf-raise': { id: 'standing-calf-raise', name: 'Wadenheben stehend', equipment: 'machine', primary: 'calves' },
  'hanging-leg-raise': { id: 'hanging-leg-raise', name: 'Hängendes Beinheben', equipment: 'bodyweight', primary: 'abs' },
  'incline-bench-press': { id: 'incline-bench-press', name: 'Schrägbankdrücken (Langhantel)', equipment: 'barbell', primary: 'chest' },
  'wide-pulldown': { id: 'wide-pulldown', name: 'Latzug breit', equipment: 'cable', primary: 'back' },
  'seated-cable-row': { id: 'seated-cable-row', name: 'Kabelrudern sitzend', equipment: 'cable', primary: 'back' },
  'cable-fly': { id: 'cable-fly', name: 'Kabel-Flys', equipment: 'cable', primary: 'chest' },
  'db-lateral-raise': { id: 'db-lateral-raise', name: 'Seitheben Kurzhantel', equipment: 'dumbbell', primary: 'shoulders' },
  'incline-db-curl': { id: 'incline-db-curl', name: 'Schrägbank-Curls (Kurzhantel)', equipment: 'dumbbell', primary: 'biceps' },
  'bar-pushdown': { id: 'bar-pushdown', name: 'Trizepsdrücken (Stange)', equipment: 'cable', primary: 'triceps' },
};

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

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Brust',
  back: 'Rücken',
  shoulders: 'Schultern',
  biceps: 'Bizeps',
  triceps: 'Trizeps',
  quads: 'Beine',
  hamstrings: 'Beine',
  glutes: 'Beine',
  calves: 'Waden',
  abs: 'Bauch',
};

export function exerciseOf(planned: PlannedExercise): Exercise {
  const ex = EXERCISES[planned.exerciseId];
  if (!ex) throw new Error(`Unbekannte Übung: ${planned.exerciseId}`);
  return ex;
}

export function dayById(id: TrainingDayId, plan: TrainingDay[] = PLAN): TrainingDay {
  const day = plan.find((d) => d.id === id);
  if (!day) throw new Error(`Unbekannter Trainingstag: ${id}`);
  return day;
}

/** Harte Sätze pro Woche je Muskelgruppe (Beine zusammengefasst). */
export function weeklySetsByMuscle(plan: TrainingDay[] = PLAN): Record<string, number> {
  const out: Record<string, number> = {};
  for (const day of plan) {
    for (const p of day.exercises) {
      const label = MUSCLE_LABELS[exerciseOf(p).primary];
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
export function nextTrainingDay(lastDayId: TrainingDayId | undefined, plan: TrainingDay[] = PLAN): TrainingDay {
  const first = plan[0];
  if (!first) throw new Error('Leerer Plan');
  if (!lastDayId) return first;
  const idx = plan.findIndex((d) => d.id === lastDayId);
  return plan[(idx + 1) % plan.length] ?? first;
}
