/** Gemeinsame Typen der Ski-Auswertung. */

/** Ein GPS-Punkt. Zeit in ms seit 1970, Höhe in m, Genauigkeit in m, Tempo in m/s. */
export interface TrackPoint {
  t: number;
  lat: number;
  lon: number;
  alt?: number;
  /** Horizontale Genauigkeit (1 σ) in Metern. */
  acc?: number;
  /** Vom Gerät gemeldete Geschwindigkeit in m/s, falls vorhanden. */
  speed?: number;
}

export type Difficulty = 'novice' | 'easy' | 'intermediate' | 'advanced' | 'expert' | 'freeride';

export type Activity = 'downhill' | 'lift' | 'break' | 'queue' | 'walk';

export interface RunSummary {
  startT: number;
  endT: number;
  startIdx: number;
  endIdx: number;
  /** Hauptpiste (Gruppen-ID aus den Skidaten), falls erkannt. */
  pisteId?: string;
  pisteName?: string;
  difficulty?: Difficulty;
  /** Alle befahrenen Pisten dieser Abfahrt. */
  pistes?: string[];
  distanceM: number;
  verticalM: number;
  avgKmh: number;
  maxKmh: number;
  /** Steilste Passage auf ~50 m in Prozent. */
  steepestPct: number;
}

export interface LiftRide {
  startT: number;
  endT: number;
  startIdx?: number;
  endIdx?: number;
  liftId?: string;
  /** Alle Sektionen, falls über mehrere Sektionen durchgefahren. */
  liftIds?: string[];
  liftName?: string;
  verticalM: number;
  /** Wartezeit an der Talstation vor der Fahrt. */
  queueSec: number;
  /** Aus einer Aufzeichnungslücke erschlossen (Start unten, weiter oben). */
  inferred?: boolean;
}

export interface SkiDaySummary {
  distanceKm: number;
  pisteKm: number;
  verticalDownM: number;
  verticalUpM: number;
  /** Anzahl Abfahrten. */
  runs: number;
  lifts: number;
  maxSpeedKmh: number;
  avgDownhillKmh: number;
  /** Zeit in Bewegung (Abfahrt + Lift) in Minuten. */
  activeMin: number;
  timeMin: Record<Activity, number>;
  highestM: number;
  longestRunM: number;
  fastestRunKmh: number;
  steepestPct: number;
  /** Mehrverbrauch gegenüber einem normalen Tag. */
  extraKcal: number;
  runList?: RunSummary[];
  liftList?: LiftRide[];
  /** Index des Punkts mit der bestätigten Höchstgeschwindigkeit. */
  maxSpeedIdx?: number;
  /** Anteil befahrener Strecke je Piste (0–1), für die Pisten-Checkliste. */
  pisteCoverage?: Record<string, number>;
  /** Aufzeichnungslücken in Minuten (z. B. iPhone gesperrt). */
  gapMin?: number;
}

export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  novice: 'Übungsgelände',
  easy: 'Blau (leicht)',
  intermediate: 'Rot (mittel)',
  advanced: 'Schwarz (schwer)',
  expert: 'Schwarz (sehr schwer)',
  freeride: 'Skiroute',
};

export const ACTIVITY_NAMES: Record<Activity, string> = {
  downhill: 'Abfahrt',
  lift: 'Lift',
  break: 'Pause/Hütte',
  queue: 'Anstehen',
  walk: 'Gehen',
};
