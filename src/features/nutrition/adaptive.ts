/**
 * Adaptiver Bedarf: Was du wirklich verbrauchst, abgeleitet aus dem, was du
 * gegessen hast, und wie sich dein Gewichtstrend dabei bewegt hat.
 *
 *   tatsächlicher Bedarf = Ø gegessen − Gewichtsänderung × 7.700 kcal/kg
 *
 * Verglichen mit dem Formelwert (Grundumsatz × Alltag + Training/Ski) ergibt
 * sich eine Korrektur. Sie wird nur vorgeschlagen – übernehmen entscheidest du.
 */
import { addDays, daysBetween, type DayKey } from '../../core/dates';
import { weightTrend } from '../body/trend';
import { KCAL_PER_KG, roundTo } from './targets';

export interface AdaptiveDay {
  date: DayKey;
  /** Gegessen (kcal). */
  kcal: number;
  /** Formel-Bedarf dieses Tages ohne Ziel-Zuschlag und ohne bisherige Korrektur. */
  expected: number;
}

export interface AdaptiveInput {
  days: AdaptiveDay[];
  weights: { date: DayKey; kg: number }[];
  today: DayKey;
  windowDays?: number;
}

export type AdaptiveReason = 'zu-wenige-tage' | 'zu-wenig-gewogen';

export interface AdaptiveResult {
  ok: boolean;
  reason?: AdaptiveReason;
  windowDays: number;
  loggedDays: number;
  weighIns: number;
  avgIntake: number;
  /** Trend-Änderung in kg pro Woche. */
  weeklyKg: number;
  observed: number;
  expected: number;
  /** Vorschlag für die Korrektur (kcal/Tag), auf 10 gerundet, höchstens ±600. */
  suggestedOffset: number;
}

export const MIN_LOGGED_DAYS = 14;
export const MIN_WEIGH_INS = 6;
const MAX_OFFSET = 600;

export function estimateTdee({ days, weights, today, windowDays = 28 }: AdaptiveInput): AdaptiveResult {
  // Fenster endet gestern – heute ist noch nicht fertig gegessen
  const to = addDays(today, -1);
  const from = addDays(to, -(windowDays - 1));
  const inWindow = (d: DayKey) => d >= from && d <= to;
  // Tage, an denen offensichtlich etwas fehlt (unter halbem Bedarf), zählen nicht
  const logged = days.filter((d) => inWindow(d.date) && d.kcal >= d.expected * 0.5);
  const weighIns = weights.filter((w) => inWindow(w.date));
  const avgIntake = logged.length ? logged.reduce((s, d) => s + d.kcal, 0) / logged.length : 0;
  const expected = logged.length ? logged.reduce((s, d) => s + d.expected, 0) / logged.length : 0;

  // Gewichtstrend über das Fenster (gleitend geglättet, dann lineare Steigung)
  const trend = weightTrend(weights.filter((w) => w.date <= to), to).filter((p) => inWindow(p.date));
  let weeklyKg = 0;
  if (trend.length >= 7) {
    const x0 = trend[0]!.date;
    const xs = trend.map((p) => daysBetween(x0, p.date));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = trend.reduce((s, p) => s + p.trend, 0) / trend.length;
    let num = 0;
    let den = 0;
    trend.forEach((p, i) => {
      num += (xs[i]! - mx) * (p.trend - my);
      den += (xs[i]! - mx) ** 2;
    });
    weeklyKg = den ? (num / den) * 7 : 0;
  }
  const observed = avgIntake - (weeklyKg * KCAL_PER_KG) / 7;
  const spanDays = weighIns.length ? daysBetween(weighIns.map((w) => w.date).sort()[0]!, to) : 0;
  const base = { windowDays, loggedDays: logged.length, weighIns: weighIns.length, avgIntake: Math.round(avgIntake), weeklyKg, observed: Math.round(observed), expected: Math.round(expected) };

  if (logged.length < MIN_LOGGED_DAYS) return { ...base, ok: false, reason: 'zu-wenige-tage', suggestedOffset: 0 };
  if (weighIns.length < MIN_WEIGH_INS || spanDays < 14) return { ...base, ok: false, reason: 'zu-wenig-gewogen', suggestedOffset: 0 };
  const suggestedOffset = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, roundTo(observed - expected, 10)));
  return { ...base, ok: true, suggestedOffset };
}
