/**
 * Kalorien- und Makroziele.
 *
 * Grundlage: Mifflin-St-Jeor (Grundumsatz) × Alltagsfaktor OHNE Sport.
 * Training und Skifahren werden je Tag separat obendrauf gerechnet, damit
 * nichts doppelt zählt. Alle Werte sind Startschätzungen; ab Woche 3 schlägt
 * der adaptive Bedarf (aus Gewichtstrend + Essen) Korrekturen vor.
 */

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very';
export type Goal = 'lose_moderate' | 'lose_slow' | 'maintain' | 'gain';
export type DayType = 'rest' | 'training' | 'ski';

export interface BodyData {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
}

export interface TargetSettings {
  activity: ActivityLevel;
  goal: Goal;
  /** Gewünschte Änderung in % des Körpergewichts pro Woche (Betrag). */
  ratePctPerWeek: number;
  /** 'auto' = 2,0 g/kg beim Abnehmen, sonst 1,8 g/kg. */
  proteinPerKg: 'auto' | number;
  /** Fettanteil an den Tageskalorien. */
  fatShare: number;
  fiberG: number;
  waterMl: number;
  /** Zusätzliches Trinkziel an Skitagen. */
  waterSkiBonusMl: number;
  /** Korrektur aus dem adaptiven Bedarf (kcal/Tag), vom Nutzer übernommen. */
  kcalOffset?: number;
}

export interface Targets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
  waterMl: number;
}

/** Energiegehalt von 1 kg Körpermasse (Mischgewebe), gängiger Näherungswert. */
export const KCAL_PER_KG = 7700;

/** Alltagsfaktoren ohne Sport (PAL-Anteil aus Beruf und Alltag). */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.3,
  light: 1.45,
  moderate: 1.6,
  very: 1.8,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Überwiegend sitzend',
  light: 'Leicht aktiv',
  moderate: 'Mäßig aktiv',
  very: 'Sehr aktiv',
};

export const GOAL_LABELS: Record<Goal, string> = {
  lose_moderate: 'Abnehmen, moderat',
  lose_slow: 'Abnehmen, langsam',
  maintain: 'Halten',
  gain: 'Muskelaufbau',
};

/** Standard-Tempo je Ziel in % Körpergewicht pro Woche. */
export const DEFAULT_RATE: Record<Goal, number> = {
  lose_moderate: 0.5,
  lose_slow: 0.25,
  maintain: 0,
  gain: 0.25,
};

export const DEFAULT_SETTINGS: TargetSettings = {
  activity: 'moderate',
  goal: 'gain',
  ratePctPerWeek: DEFAULT_RATE.gain,
  proteinPerKg: 'auto',
  fatShare: 0.25,
  fiberG: 30,
  waterMl: 2500,
  waterSkiBonusMl: 500,
};

/** Grundumsatz nach Mifflin-St-Jeor in kcal/Tag. */
export function bmrMifflin({ sex, age, heightCm, weightKg }: BodyData): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

/** Erhaltungsbedarf ohne Sport. */
export function maintenanceKcal(body: BodyData, activity: ActivityLevel): number {
  return bmrMifflin(body) * ACTIVITY_FACTORS[activity];
}

const goalSign = (goal: Goal) => (goal === 'gain' ? 1 : goal === 'maintain' ? 0 : -1);

/** Tägliche Zu- oder Abschläge für das gewünschte Tempo (kcal/Tag, mit Vorzeichen). */
export function goalAdjustmentKcal(goal: Goal, ratePctPerWeek: number, weightKg: number): number {
  const kgPerWeek = (weightKg * Math.abs(ratePctPerWeek)) / 100;
  return (goalSign(goal) * kgPerWeek * KCAL_PER_KG) / 7;
}

/**
 * Netto-Verbrauch eines Krafttrainings: (MET − 1) × kg × Stunden.
 * MET 5 entspricht Hypertrophie-Training mit kurzen Pausen.
 */
export function trainingKcal(weightKg: number, durationMin: number, met = 5): number {
  return Math.max(0, (met - 1) * weightKg * (durationMin / 60));
}

/** Phasen eines Skitags in Stunden. */
export interface SkiPhases {
  downhillH: number;
  liftH: number;
  queueH: number;
  breakH: number;
  walkH: number;
}

/** Typischer Tag: 7 h am Berg, davon 2,5 h reine Abfahrt. */
export const TYPICAL_SKI_DAY: SkiPhases = { downhillH: 2.5, liftH: 2, queueH: 0.5, breakH: 1.5, walkH: 0.5 };

/** MET-Werte je Phase (Compendium of Physical Activities, abgerundet). */
export const SKI_MET = { downhill: 5.3, lift: 2.0, queue: 2.0, break: 1.5, walk: 3.5 } as const;

/**
 * Zusatzverbrauch eines Skitags gegenüber einem normalen Tag.
 * Brutto: Σ (MET − 1) × kg × h. Davon wird die Alltagsbewegung abgezogen,
 * die in diesen Stunden ohnehin angefallen wäre (Anteil über 1,1 × Grundumsatz,
 * verteilt auf 16 Wachstunden – die 0,1 decken die Verdauungswärme).
 */
export function skiExtraKcal(body: BodyData, activity: ActivityLevel, phases: SkiPhases = TYPICAL_SKI_DAY): number {
  const kg = body.weightKg;
  const gross =
    (SKI_MET.downhill - 1) * kg * phases.downhillH +
    (SKI_MET.lift - 1) * kg * phases.liftH +
    (SKI_MET.queue - 1) * kg * phases.queueH +
    (SKI_MET.break - 1) * kg * phases.breakH +
    (SKI_MET.walk - 1) * kg * phases.walkH;
  const hours = phases.downhillH + phases.liftH + phases.queueH + phases.breakH + phases.walkH;
  const neatPerHour = (Math.max(0, ACTIVITY_FACTORS[activity] - 1.1) * bmrMifflin(body)) / 16;
  return Math.max(0, gross - neatPerHour * hours);
}

export function proteinPerKgFor(settings: Pick<TargetSettings, 'proteinPerKg' | 'goal'>): number {
  if (settings.proteinPerKg !== 'auto') return settings.proteinPerKg;
  return settings.goal === 'lose_moderate' || settings.goal === 'lose_slow' ? 2.0 : 1.8;
}

export const roundTo = (value: number, step: number) => Math.round(value / step) * step;

/** Makros aus Kalorien: Protein fest pro kg, Fett als Anteil, Rest Kohlenhydrate. */
export function macrosFor(kcal: number, weightKg: number, proteinPerKg: number, fatShare: number) {
  const proteinG = Math.round(proteinPerKg * weightKg);
  const fatG = Math.round((kcal * fatShare) / 9);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { proteinG, fatG, carbsG };
}

export interface DayContext {
  /** Tatsächliche oder geplante Trainingsdauer in Minuten (Trainingstag). */
  trainingMin?: number;
  /** Aus der Aufzeichnung gemessene Phasen (Skitag); sonst typischer Tag. */
  skiPhases?: SkiPhases;
  /** Direkt gemessener Ski-Mehrverbrauch, falls schon berechnet. */
  skiExtraKcal?: number;
}

/** Die Zielwerte für einen Tag des gegebenen Typs. */
export function targetsFor(body: BodyData, settings: TargetSettings, dayType: DayType, ctx: DayContext = {}): Targets {
  let kcal = maintenanceKcal(body, settings.activity) + goalAdjustmentKcal(settings.goal, settings.ratePctPerWeek, body.weightKg);
  if (dayType === 'training') kcal += trainingKcal(body.weightKg, ctx.trainingMin ?? 60);
  if (dayType === 'ski') kcal += ctx.skiExtraKcal ?? skiExtraKcal(body, settings.activity, ctx.skiPhases);
  kcal += settings.kcalOffset ?? 0;
  kcal = roundTo(kcal, 10);
  const macros = macrosFor(kcal, body.weightKg, proteinPerKgFor(settings), settings.fatShare);
  return {
    kcal,
    ...macros,
    fiberG: settings.fiberG,
    waterMl: settings.waterMl + (dayType === 'ski' ? settings.waterSkiBonusMl : 0),
  };
}

/** Alle drei Tagestypen auf einmal, z. B. für die Übersicht in der Einrichtung. */
export function targetsByDayType(body: BodyData, settings: TargetSettings): Record<DayType, Targets> {
  return {
    rest: targetsFor(body, settings, 'rest'),
    training: targetsFor(body, settings, 'training'),
    ski: targetsFor(body, settings, 'ski'),
  };
}

export const DAY_TYPE_LABELS: Record<DayType, string> = {
  rest: 'Ruhetag',
  training: 'Trainingstag',
  ski: 'Skitag',
};
