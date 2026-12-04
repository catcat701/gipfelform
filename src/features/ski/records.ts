/** Saisonrekorde, Pisten-Checkliste und meistgefahrene Pisten – aus den gespeicherten Skitagen. */
import type { SkiDay } from '../../core/db';
import type { DayKey } from '../../core/dates';
import { formatKm, formatKmh, formatMeters, formatNumber } from '../../core/format';

export type RecordKey = 'maxSpeed' | 'vertical' | 'runs' | 'longestRun' | 'distance';

export interface RecordDef {
  key: RecordKey;
  label: string;
  value: (d: SkiDay) => number;
  format: (v: number) => string;
}

export const RECORDS: RecordDef[] = [
  { key: 'maxSpeed', label: 'Höchsttempo', value: (d) => d.maxSpeedKmh, format: formatKmh },
  { key: 'vertical', label: 'Höhenmeter an einem Tag', value: (d) => d.verticalDownM, format: formatMeters },
  { key: 'runs', label: 'Abfahrten an einem Tag', value: (d) => d.runs, format: (v) => formatNumber(v) },
  { key: 'longestRun', label: 'Längste Abfahrt', value: (d) => d.longestRunM, format: (v) => formatKm(v / 1000) },
  { key: 'distance', label: 'Strecke an einem Tag', value: (d) => d.distanceKm, format: formatKm },
];

export interface SeasonRecord {
  def: RecordDef;
  value: number;
  date: DayKey;
}

/** Bestwerte der Saison (bei Gleichstand zählt der frühere Tag). */
export function seasonRecords(days: readonly SkiDay[]): SeasonRecord[] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  return RECORDS.flatMap((def) => {
    let best: SeasonRecord | undefined;
    for (const d of sorted) {
      const v = def.value(d);
      if (v > 0 && (!best || v > best.value)) best = { def, value: v, date: d.date };
    }
    return best ? [best] : [];
  });
}

/**
 * Rekorde, die dieser Tag neu aufgestellt hat – verglichen mit allen früheren
 * Tagen der Saison. Am ersten Skitag gibt es noch nichts zu schlagen.
 */
export function newRecordsOn(day: SkiDay, seasonDays: readonly SkiDay[]): SeasonRecord[] {
  const earlier = seasonDays.filter((d) => d.date < day.date);
  if (!earlier.length) return [];
  return RECORDS.flatMap((def) => {
    const v = def.value(day);
    const prev = Math.max(0, ...earlier.map(def.value));
    return v > prev ? [{ def, value: v, date: day.date }] : [];
  });
}

/** Pisten, die in der Saison zu mindestens der Hälfte befahren wurden (je Pisten-Gruppe). */
export function donePistes(days: readonly SkiDay[], threshold = 0.5): Set<string> {
  const best = new Map<string, number>();
  for (const d of days) {
    for (const [g, f] of Object.entries(d.pisteCoverage ?? {})) best.set(g, Math.max(best.get(g) ?? 0, f));
  }
  return new Set([...best].filter(([, f]) => f >= threshold).map(([g]) => g));
}

/** Wie oft jede Piste als Hauptpiste einer Abfahrt gefahren wurde. */
export function pisteCounts(days: readonly SkiDay[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const d of days) for (const r of d.runList ?? []) if (r.pisteId) counts.set(r.pisteId, (counts.get(r.pisteId) ?? 0) + 1);
  return counts;
}
