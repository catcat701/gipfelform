/**
 * Geglätteter Gewichtstrend (exponentiell gleitender Mittelwert).
 * Tagesschwankungen durch Wasser und Essen verschwinden, die Richtung bleibt.
 * Lücken ohne Wiegen werden mit dem letzten Trendwert überbrückt.
 */
import { addDays, daysBetween, type DayKey } from '../../core/dates';

export interface WeightPoint {
  date: DayKey;
  kg: number;
}

export interface TrendPoint {
  date: DayKey;
  /** Gemessenes Gewicht an diesem Tag (falls gewogen). */
  kg?: number;
  trend: number;
}

/** Glättung pro Tag: 0,1 ≈ etwa 10 Tage Gedächtnis. */
export const TREND_ALPHA = 0.1;

/**
 * Berechnet den Trend für jeden Tag vom ersten Wiegen bis `until`.
 * Mehrere Messungen an einem Tag werden gemittelt.
 */
export function weightTrend(points: WeightPoint[], until?: DayKey, alpha = TREND_ALPHA): TrendPoint[] {
  if (points.length === 0) return [];
  const byDay = new Map<DayKey, number[]>();
  for (const p of points) {
    const list = byDay.get(p.date) ?? [];
    list.push(p.kg);
    byDay.set(p.date, list);
  }
  const days = [...byDay.keys()].sort();
  const first = days[0]!;
  const last = until && until > days[days.length - 1]! ? until : days[days.length - 1]!;
  const out: TrendPoint[] = [];
  let trend: number | undefined;
  const n = daysBetween(first, last);
  for (let i = 0; i <= n; i++) {
    const date = addDays(first, i);
    const measured = byDay.get(date);
    const kg = measured ? measured.reduce((a, b) => a + b, 0) / measured.length : undefined;
    if (trend === undefined) trend = kg!;
    else if (kg !== undefined) trend = trend + alpha * (kg - trend);
    out.push(kg === undefined ? { date, trend } : { date, kg, trend });
  }
  return out;
}

/**
 * Trend-Änderung in kg pro Woche über die letzten `days` Tage
 * (lineare Regression über die Trendwerte, robust gegen Einzeltage).
 */
export function weeklyChange(trend: TrendPoint[], days = 14): number | undefined {
  const tail = trend.slice(-days);
  if (tail.length < 7) return undefined;
  const n = tail.length;
  const meanX = (n - 1) / 2;
  const meanY = tail.reduce((s, p) => s + p.trend, 0) / n;
  let num = 0;
  let den = 0;
  tail.forEach((p, i) => {
    num += (i - meanX) * (p.trend - meanY);
    den += (i - meanX) ** 2;
  });
  return (num / den) * 7;
}

/** Aktueller Trendwert, falls es mindestens eine Messung gibt. */
export const latestTrend = (trend: TrendPoint[]) => trend[trend.length - 1]?.trend;
