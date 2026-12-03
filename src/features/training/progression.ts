/**
 * Progression: Gewichtsvorschläge (Double Progression), geschätztes 1RM,
 * Rekorde, Scheiben- und Aufwärmrechner. Reine Funktionen, vollständig getestet.
 */
import type { Equipment, LoadKind } from './library';
import { formatNumber } from '../../core/format';

export interface Increments {
  barbell: number;
  dumbbell: number;
  cable: number;
  machine: number;
  smith: number;
  'ez-bar': number;
  bodyweight: number;
}

/** Kleinste übliche Steigerung je Equipment (in kg, Kurzhantel pro Hand). */
export const DEFAULT_INCREMENTS: Increments = {
  barbell: 2.5,
  'ez-bar': 2.5,
  smith: 2.5,
  dumbbell: 2,
  cable: 2.5,
  machine: 5,
  bodyweight: 2.5,
};

export interface DoneSet {
  kg: number;
  reps: number;
}

export interface SessionSets {
  date: string;
  sets: DoneSet[];
}

export interface Target {
  sets: number;
  repsMin: number;
  repsMax: number;
}

export type SuggestionKind = 'first' | 'increase' | 'repeat' | 'decrease';

export interface Suggestion {
  kind: SuggestionKind;
  /** Vorgeschlagenes Gewicht; bei 'first' unbekannt. */
  kg?: number;
  /** Ziel-Wiederholungen pro Satz. */
  reps: number[];
  /** Kurzer Satz für die Anzeige. */
  text: string;
}

export const roundToStep = (kg: number, step: number) => (step > 0 ? Math.round(kg / step) * step : kg);

/** Arbeitsgewicht einer Einheit: das schwerste Gewicht, mit dem Sätze gemacht wurden. */
export function workingWeight(sets: readonly DoneSet[]): number | undefined {
  const done = sets.filter((s) => s.reps > 0);
  if (done.length === 0) return undefined;
  return Math.max(...done.map((s) => s.kg));
}

const fmt = (kg: number) => formatNumber(kg, { maxDecimals: 2 });
const clean = (kg: number) => Math.round(kg * 100) / 100;

/**
 * Double Progression:
 * - Alle Sätze mit dem Arbeitsgewicht am oberen Ende → nächstes Mal mehr Gewicht.
 * - Zweimal in Folge unter der Untergrenze (gleiches Gewicht) → 5 % runter.
 * - Sonst gleiches Gewicht, je Satz eine Wiederholung mehr (bis zum oberen Ende).
 * `history` ist nach Datum absteigend sortiert (neueste zuerst).
 */
export function suggestNext(target: Target, history: readonly SessionSets[], equipment: Equipment, increments: Increments = DEFAULT_INCREMENTS): Suggestion {
  const last = history.find((h) => workingWeight(h.sets) !== undefined);
  if (!last) {
    return {
      kind: 'first',
      reps: Array.from({ length: target.sets }, () => target.repsMin),
      text: `Erstes Mal: Gewicht für ${target.repsMin} Wiederholungen mit etwa 2 in Reserve wählen.`,
    };
  }
  const w = workingWeight(last.sets)!;
  const step = increments[equipment];
  const atWeight = last.sets.filter((s) => s.kg === w && s.reps > 0);
  const allTop = atWeight.length >= target.sets && atWeight.slice(0, target.sets).every((s) => s.reps >= target.repsMax);
  if (allTop) {
    const kg = clean(w + step);
    return {
      kind: 'increase',
      kg,
      reps: Array.from({ length: target.sets }, () => target.repsMin),
      text: `Oberes Ende geschafft: ${fmt(kg)} kg (+${fmt(clean(kg - w))}).`,
    };
  }

  const below = (h: SessionSets) => {
    const ww = workingWeight(h.sets);
    return ww === w && h.sets.some((s) => s.kg === w && s.reps > 0 && s.reps < target.repsMin);
  };
  const recent = history.filter((h) => workingWeight(h.sets) !== undefined).slice(0, 2);
  if (recent.length === 2 && recent.every(below)) {
    const kg = Math.max(0, clean(roundToStep(w * 0.95, step || 0.5)));
    const lowered = kg < w ? kg : Math.max(0, clean(w - step));
    return {
      kind: 'decrease',
      kg: lowered,
      reps: Array.from({ length: target.sets }, () => target.repsMin),
      text: `Zweimal unter ${target.repsMin} Wiederholungen: ${fmt(lowered)} kg und sauber wieder aufbauen.`,
    };
  }

  const reps = Array.from({ length: target.sets }, (_, i) => {
    const prev = atWeight[i]?.reps ?? atWeight[atWeight.length - 1]?.reps ?? target.repsMin;
    return Math.min(target.repsMax, Math.max(target.repsMin, prev + 1));
  });
  return { kind: 'repeat', kg: w, reps, text: `Gleiches Gewicht, je Satz eine Wiederholung mehr (bis ${target.repsMax}).` };
}

/** Geschätztes Maximalgewicht für 1 Wiederholung (Epley). */
export function epley1RM(kg: number, reps: number): number {
  if (kg <= 0 || reps <= 0) return 0;
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}

/** Bestwerte einer Übung aus früheren Einheiten. */
export interface Bests {
  e1rm: number;
  maxKg: number;
}

export function bestsOf(sessions: readonly SessionSets[]): Bests {
  let e1rm = 0;
  let maxKg = 0;
  for (const s of sessions) {
    for (const set of s.sets) {
      if (set.reps <= 0) continue;
      e1rm = Math.max(e1rm, epley1RM(set.kg, set.reps));
      maxKg = Math.max(maxKg, set.kg);
    }
  }
  return { e1rm, maxKg };
}

export type RecordKind = 'e1rm' | 'weight';

/** Ist dieser Satz ein neuer Rekord gegenüber den bisherigen Bestwerten? */
export function recordsFor(set: DoneSet, previous: Bests): RecordKind[] {
  if (set.reps <= 0 || set.kg <= 0) return [];
  // Ohne Vorgeschichte gibt es keinen „Rekord" – der erste Satz setzt die Basis.
  if (previous.e1rm === 0 && previous.maxKg === 0) return [];
  const out: RecordKind[] = [];
  if (epley1RM(set.kg, set.reps) > previous.e1rm + 1e-9) out.push('e1rm');
  if (set.kg > previous.maxKg) out.push('weight');
  return out;
}

/** Volumen = Σ kg × Wiederholungen (bei Kurzhanteln pro Hand). */
export const volumeOf = (sets: readonly DoneSet[]) => sets.reduce((v, s) => v + s.kg * s.reps, 0);

// ---------- Scheibenrechner ----------

export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

export interface PlateResult {
  perSide: number[];
  /** Tatsächlich erreichbares Gesamtgewicht. */
  total: number;
  /** Was nicht aufgeht (Ziel − erreichbar). */
  rest: number;
}

/** Welche Scheiben pro Seite? Gierig von schwer nach leicht (bei Standardscheiben optimal). */
export function platesFor(targetKg: number, barKg = 20, plates: readonly number[] = DEFAULT_PLATES): PlateResult {
  let perSideKg = Math.max(0, (targetKg - barKg) / 2);
  const perSide: number[] = [];
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (perSideKg + 1e-9 >= p) {
      perSide.push(p);
      perSideKg -= p;
    }
  }
  const total = barKg + 2 * perSide.reduce((s, p) => s + p, 0);
  return { perSide, total, rest: Math.round((targetKg - total) * 100) / 100 };
}

// ---------- Aufwärmrechner ----------

export interface WarmupSet {
  kg: number;
  reps: number;
}

/**
 * Aufwärmsätze vor dem ersten schweren Satz.
 * Langhantel: leere Stange × 10, dann 40 % × 5, 60 % × 3, 80 % × 2.
 * Kurzhantel, Kabel, Maschine: 50 % × 8, 75 % × 4.
 */
export function warmupSets(workKg: number, load: LoadKind, equipment: Equipment, barKg = 20, increments: Increments = DEFAULT_INCREMENTS): WarmupSet[] {
  if (workKg <= 0) return [];
  const step = increments[equipment] || 2.5;
  const out: WarmupSet[] = [];
  const add = (kg: number, reps: number) => {
    const r = roundToStep(kg, step);
    if (r > 0 && r < workKg && !out.some((s) => s.kg === r)) out.push({ kg: r, reps });
  };
  if ((equipment === 'barbell' || equipment === 'smith') && load === 'total') {
    if (workKg > barKg) out.push({ kg: barKg, reps: 10 });
    for (const [pct, reps] of [[0.4, 5], [0.6, 3], [0.8, 2]] as const) {
      const kg = workKg * pct;
      if (kg > barKg) add(kg, reps);
    }
    return out;
  }
  add(workKg * 0.5, 8);
  add(workKg * 0.75, 4);
  return out;
}
