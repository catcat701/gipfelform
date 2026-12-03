/**
 * Deutsche Zahlen- und Datumsformate (Dezimalkomma, Tausenderpunkt).
 * Zwischen Zahl und Einheit steht ein geschütztes Leerzeichen, damit
 * „2.830 kcal" nie umbricht.
 */
import { fromDayKey, type DayKey } from './dates';

export const NBSP = '\u00a0';
export const MINUS = '−';

const cache = new Map<string, Intl.NumberFormat>();
function nf(min: number, max: number): Intl.NumberFormat {
  const k = `${min}-${max}`;
  let f = cache.get(k);
  if (!f) {
    f = new Intl.NumberFormat('de-DE', { minimumFractionDigits: min, maximumFractionDigits: max });
    cache.set(k, f);
  }
  return f;
}

export interface NumberOptions {
  /** Feste Nachkommastellen. */
  decimals?: number;
  /** Höchstens so viele Nachkommastellen (Nullen fallen weg). */
  maxDecimals?: number;
  /** Vorzeichen auch bei positiven Werten (+0,2). */
  signed?: boolean;
}

export function formatNumber(value: number, opts: NumberOptions = {}): string {
  const { decimals, maxDecimals, signed = false } = opts;
  const min = decimals ?? 0;
  const max = decimals ?? maxDecimals ?? 0;
  const abs = nf(min, max).format(Math.abs(value));
  // „−0" vermeiden: gerundet null bleibt ohne Vorzeichen
  const isZero = Number(abs.replace(/\./g, '').replace(',', '.')) === 0;
  if (value < 0 && !isZero) return `${MINUS}${abs}`;
  if (signed && value > 0 && !isZero) return `+${abs}`;
  return abs;
}

export const withUnit = (num: string, unit: string) => `${num}${NBSP}${unit}`;

export const formatKcal = (kcal: number) => withUnit(formatNumber(Math.round(kcal)), 'kcal');
export const formatGrams = (g: number) => withUnit(formatNumber(Math.round(g)), 'g');
export const formatKg = (kg: number, decimals = 1) => withUnit(formatNumber(kg, { decimals }), 'kg');
export const formatKm = (km: number) => withUnit(formatNumber(km, { maxDecimals: km < 10 ? 1 : 0 }), 'km');
export const formatMeters = (m: number) => withUnit(formatNumber(Math.round(m)), 'm');
export const formatKmh = (kmh: number) => withUnit(formatNumber(kmh, { maxDecimals: 0 }), 'km/h');

export function formatLiters(ml: number): string {
  return withUnit(formatNumber(ml / 1000, { maxDecimals: 2 }), 'l');
}

/** 55 min · 1 h 05 min */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return withUnit(String(m), 'min');
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? withUnit(String(h), 'h') : `${h}${NBSP}h ${String(rest).padStart(2, '0')}${NBSP}min`;
}

const longDate = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });
const weekdayShort = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });

/** „Donnerstag, 3. Dezember" */
export const formatLongDate = (key: DayKey) => longDate.format(fromDayKey(key));
/** „3. Dez." */
export const formatShortDate = (key: DayKey) => shortDate.format(fromDayKey(key));
/** „Do." → „Do" */
export const formatWeekdayShort = (key: DayKey) => weekdayShort.format(fromDayKey(key)).replace('.', '');

/** Deutscher Plural für einfache Zählwörter. */
export function plural(n: number, one: string, many: string): string {
  return `${formatNumber(n)}${NBSP}${n === 1 ? one : many}`;
}
