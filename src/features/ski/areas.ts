/**
 * Skigebiete. Pisten und Lifte kommen später per Skript aus OpenStreetMap
 * (© OpenStreetMap-Mitwirkende, ODbL) und liegen dann offline in der App.
 * Neue Gebiete werden hier ergänzt.
 */
import type { SkiDay } from '../../core/db';

export interface SkiArea {
  id: string;
  name: string;
  region: string;
}

export const SKI_AREAS: SkiArea[] = [
  { id: 'fellhorn-kanzelwand', name: 'Fellhorn/Kanzelwand', region: 'Oberstdorf · Kleinwalsertal' },
  { id: 'nebelhorn', name: 'Nebelhorn', region: 'Oberstdorf' },
];

export const areaName = (id: string) => SKI_AREAS.find((a) => a.id === id)?.name ?? 'Unbekanntes Gebiet';

export interface SeasonSummary {
  days: number;
  distanceKm: number;
  verticalDownM: number;
  runs: number;
  maxSpeedKmh: number;
  /** Tag mit den meisten Höhenmetern. */
  bestVerticalDay?: SkiDay;
}

export function seasonSummary(days: readonly SkiDay[]): SeasonSummary {
  let best: SkiDay | undefined;
  const s = days.reduce(
    (acc, d) => {
      if (!best || d.verticalDownM > best.verticalDownM) best = d;
      return {
        days: acc.days + 1,
        distanceKm: acc.distanceKm + d.distanceKm,
        verticalDownM: acc.verticalDownM + d.verticalDownM,
        runs: acc.runs + d.runs,
        maxSpeedKmh: Math.max(acc.maxSpeedKmh, d.maxSpeedKmh),
      };
    },
    { days: 0, distanceKm: 0, verticalDownM: 0, runs: 0, maxSpeedKmh: 0 },
  );
  return best ? { ...s, bestVerticalDay: best } : s;
}
