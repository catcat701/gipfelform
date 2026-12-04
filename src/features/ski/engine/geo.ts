/** Geometrie-Helfer: Abstände auf der Erde und eine lokale Projektion in Metern. */

export type XY = [number, number];

const R = 6_371_008.8;
const RAD = Math.PI / 180;

/** Großkreisabstand in Metern. */
export function distM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Gleichabstandsprojektion um einen Bezugspunkt. Für ein Skigebiet (wenige km)
 * ist der Fehler kleiner als ein Zentimeter pro 100 m – genauer als jedes GPS.
 */
export class Projector {
  private readonly kx: number;
  private readonly ky = R * RAD;

  constructor(
    readonly lat0: number,
    readonly lon0: number,
  ) {
    this.kx = R * RAD * Math.cos(lat0 * RAD);
  }

  toXY(lon: number, lat: number): XY {
    return [(lon - this.lon0) * this.kx, (lat - this.lat0) * this.ky];
  }

  toLonLat(x: number, y: number): [number, number] {
    return [this.lon0 + x / this.kx, this.lat0 + y / this.ky];
  }
}

export interface Projection {
  /** Senkrechter Abstand zur Linie in Metern. */
  dist: number;
  /** Position entlang der Linie in Metern ab dem ersten Punkt. */
  along: number;
  /** Index des Abschnitts. */
  seg: number;
}

/** Projiziert einen Punkt auf eine Linie (in Metern). */
export function projectOnLine(p: XY, xy: readonly XY[], cum: readonly number[]): Projection {
  let best: Projection = { dist: Infinity, along: 0, seg: 0 };
  for (let i = 1; i < xy.length; i++) {
    const a = xy[i - 1]!;
    const b = xy[i]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
    const d = Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
    if (d < best.dist) best = { dist: d, along: cum[i - 1]! + t * Math.sqrt(len2), seg: i - 1 };
  }
  return best;
}

/** Punkt in Polygon (Strahlverfahren), Koordinaten beliebig. */
export function pointInPolygon(x: number, y: number, ring: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Raster-Index für Linienabschnitte: findet in konstanter Zeit alle Abschnitte
 * in der Nähe eines Punkts (statt alle Lifte und Pisten durchzugehen).
 */
export class SegmentGrid<T> {
  private readonly cells = new Map<string, { item: T; seg: number }[]>();

  constructor(private readonly cell = 100) {}

  private key(cx: number, cy: number) {
    return `${cx}:${cy}`;
  }

  add(item: T, xy: readonly XY[]) {
    for (let i = 1; i < xy.length; i++) {
      const a = xy[i - 1]!;
      const b = xy[i]!;
      const x0 = Math.floor(Math.min(a[0], b[0]) / this.cell);
      const x1 = Math.floor(Math.max(a[0], b[0]) / this.cell);
      const y0 = Math.floor(Math.min(a[1], b[1]) / this.cell);
      const y1 = Math.floor(Math.max(a[1], b[1]) / this.cell);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const k = this.key(cx, cy);
          const list = this.cells.get(k) ?? [];
          list.push({ item, seg: i - 1 });
          this.cells.set(k, list);
        }
      }
    }
  }

  /** Alle Einträge mit mindestens einem Abschnitt im Umkreis (grob, über Rasterzellen). */
  near(p: XY, radius: number): Set<T> {
    const out = new Set<T>();
    const x0 = Math.floor((p[0] - radius) / this.cell);
    const x1 = Math.floor((p[0] + radius) / this.cell);
    const y0 = Math.floor((p[1] - radius) / this.cell);
    const y1 = Math.floor((p[1] + radius) / this.cell);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        for (const e of this.cells.get(this.key(cx, cy)) ?? []) out.add(e.item);
      }
    }
    return out;
  }
}

/** Median einer Zahlenliste (leere Liste → NaN). */
export function median(values: readonly number[]): number {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
