/**
 * Heatmap-Daten: Durchfahrten je 25-m-Zelle. Jede Fahrt durch eine Zelle zählt
 * einmal – lange Pausen oder dichte GPS-Punkte blähen nichts auf.
 */
import type { TrackPoint } from '../types';

export type HeatPoint = [lon: number, lat: number, visits: number];

export function heatCells(days: readonly (readonly TrackPoint[])[], cellM = 25): HeatPoint[] {
  const visits = new Map<string, { lon: number; lat: number; n: number }>();
  const ky = cellM / 111_320;
  for (const points of days) {
    let last = '';
    for (const p of points) {
      const kx = ky / Math.cos((p.lat * Math.PI) / 180);
      const cx = Math.round(p.lon / kx);
      const cy = Math.round(p.lat / ky);
      const key = `${cx}:${cy}`;
      if (key === last) continue;
      last = key;
      const v = visits.get(key);
      if (v) v.n++;
      else visits.set(key, { lon: cx * kx, lat: cy * ky, n: 1 });
    }
  }
  return [...visits.values()].map((v) => [Math.round(v.lon * 1e5) / 1e5, Math.round(v.lat * 1e5) / 1e5, v.n]);
}

/** Obergrenze für die Gewichtung (95. Perzentil), damit einzelne Hotspots nicht alles überstrahlen. */
export function heatCap(points: readonly HeatPoint[]): number {
  if (!points.length) return 1;
  const sorted = points.map((p) => p[2]).sort((a, b) => a - b);
  return Math.max(2, sorted[Math.floor(sorted.length * 0.95)]!);
}
