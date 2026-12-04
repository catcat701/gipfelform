/**
 * Auswertung einer GPS-Spur zu einem Skitag:
 *  1. Aufräumen (sortieren, ungenaue Punkte und Sprünge entfernen)
 *  2. Glätten (Kalman + RTS) → ruhige Position und Geschwindigkeit
 *  3. Höhe aus dem Höhenmodell an der geglätteten Position
 *  4. Liftfahrten: Abgleich mit den Liftlinien aus OSM (Fortschritt bergauf,
 *     plausibles Tempo), sonst Erkennung über gleichmäßigen Anstieg
 *  5. Rest: Abfahrt, Gehen, Pause; Stillstand an der Talstation = Anstehen
 *  6. Abfahrten mit Piste, Tempo, Steilheit; Tageswerte
 */
import type { TrackPoint } from '../types';
import type { Activity, LiftRide, RunSummary, SkiDaySummary } from '../types';
import { median, pointInPolygon, Projector, projectOnLine, SegmentGrid, type XY } from './geo';
import { smoothAxis } from './kalman';
import type { LiftGeom, PisteGeom, SkiData } from './skiData';

export type PointActivity = Activity | 'gap';

export interface ProcessedTrack {
  t: Float64Array;
  lon: Float64Array;
  lat: Float64Array;
  /** Beste Höhe (Höhenmodell, sonst geglättete GPS-Höhe) in m. */
  ele: Float64Array;
  /** Geglättetes Tempo entlang des Hangs in m/s. */
  speed: Float64Array;
  act: PointActivity[];
}

export interface TrackAnalysis {
  track: ProcessedTrack;
  summary: SkiDaySummary;
  areaId?: string;
}

/** Stellschrauben (in Tests nachvollziehbar). */
export const TUNING = {
  maxAccuracyM: 65,
  maxSpeedMs: 45,
  gapSec: 60,
  q: 1.5,
  liftSearchM: 70,
  liftMaxMeanDistM: 38,
  stationaryRadiusM: 12,
  breakSplitSec: 180,
  queueMaxSec: 20 * 60,
  minRunDropM: 30,
  minRunDistM: 200,
  /** Darüber ist ein Tempo-Wert ein Messfehler (Rekordniveau für Freizeitfahrer). */
  maxPlausibleMs: 36,
};

interface Clean {
  t: number[];
  x: number[];
  y: number[];
  r: number[];
  alt: (number | undefined)[];
  /** Vom Gerät gemessenes Tempo (Doppler), falls vorhanden. */
  spd: (number | undefined)[];
}

/** 1. Aufräumen: sortieren, doppelte und ungenaue Punkte und GPS-Sprünge entfernen. */
function clean(points: readonly TrackPoint[], proj: Projector): Clean {
  const sorted = [...points].filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Number.isFinite(p.t)).sort((a, b) => a.t - b.t);
  const out: Clean = { t: [], x: [], y: [], r: [], alt: [], spd: [] };
  type Cand = { t: number; x: number; y: number; r: number; alt?: number; spd?: number };
  let pending: Cand[] = [];
  const push = (p: Cand) => {
    out.t.push(p.t);
    out.x.push(p.x);
    out.y.push(p.y);
    out.r.push(p.r);
    out.alt.push(p.alt);
    out.spd.push(p.spd);
  };
  for (const p of sorted) {
    if (p.acc !== undefined && p.acc > TUNING.maxAccuracyM) continue;
    const t = p.t / 1000;
    const [x, y] = proj.toXY(p.lon, p.lat);
    const acc = Math.max(3, p.acc ?? 6);
    const cand: Cand = {
      t,
      x,
      y,
      r: acc * acc,
      ...(p.alt !== undefined && Number.isFinite(p.alt) ? { alt: p.alt } : {}),
      ...(p.speed !== undefined && p.speed >= 0 && Number.isFinite(p.speed) ? { spd: p.speed } : {}),
    };
    const n = out.t.length;
    if (n && t <= out.t[n - 1]!) continue;
    if (!n) {
      push(cand);
      continue;
    }
    const dt = t - out.t[n - 1]!;
    const v = Math.hypot(x - out.x[n - 1]!, y - out.y[n - 1]!) / dt;
    // Erlaubt schnelle Fahrt, aber keine Sprünge (Ungenauigkeit großzügig abziehen)
    const slack = (Math.sqrt(out.r[n - 1]!) + acc) / dt;
    if (v - slack <= TUNING.maxSpeedMs) {
      push(cand);
      pending = [];
      continue;
    }
    pending.push(cand);
    // Drei stimmige Punkte hintereinander: dann lag der letzte gute Punkt daneben
    if (pending.length >= 3) {
      const ok = pending.every((q, i) => i === 0 || Math.hypot(q.x - pending[i - 1]!.x, q.y - pending[i - 1]!.y) / Math.max(0.5, q.t - pending[i - 1]!.t) <= TUNING.maxSpeedMs);
      if (ok) {
        pending.forEach(push);
        pending = [];
      } else pending.shift();
    }
  }
  return out;
}

/** Laufender Median über ±k Punkte (für GPS-Höhen). */
function medianFilter(values: number[], k: number): number[] {
  return values.map((_, i) => median(values.slice(Math.max(0, i - k), i + k + 1)));
}

interface Piece {
  from: number;
  to: number; // inklusive
}

/** Zwischenstand der Auswertung. */
interface Work {
  n: number;
  t: Float64Array;
  x: Float64Array;
  y: Float64Array;
  lon: Float64Array;
  lat: Float64Array;
  ele: Float64Array;
  /** Geglättete GPS-Höhe (NaN wenn unbekannt) */
  gpsEle: Float64Array;
  h: Float64Array;
  w: Float64Array;
  v: Float64Array;
  /** Gerätetempo (NaN wenn unbekannt). */
  dev: Float64Array;
  pieces: Piece[];
  pieceOf: Int32Array;
  act: PointActivity[];
}

function prepare(points: readonly TrackPoint[], data: SkiData | undefined): Work | null {
  const first = points.find((p) => Number.isFinite(p.lat));
  if (!first) return null;
  const proj = data?.proj ?? new Projector(first.lat, first.lon);
  const c = clean(points, proj);
  const n = c.t.length;
  if (n < 2) return null;

  // Lücken: lange ohne Punkt und dabei weit bewegt – oder ein Sprung, den das
  // GPS nach Neuempfang macht (sonst würde die Glättung daraus ein Höchsttempo machen)
  const pieces: Piece[] = [];
  let start = 0;
  for (let i = 1; i < n; i++) {
    const dt = c.t[i]! - c.t[i - 1]!;
    const d = Math.hypot(c.x[i]! - c.x[i - 1]!, c.y[i]! - c.y[i - 1]!);
    const jump = d - Math.sqrt(c.r[i]!) - Math.sqrt(c.r[i - 1]!) > TUNING.maxSpeedMs * Math.max(dt, 1);
    if ((dt > TUNING.gapSec && d > 60) || jump) {
      pieces.push({ from: start, to: i - 1 });
      start = i;
    }
  }
  pieces.push({ from: start, to: n - 1 });

  const W: Work = {
    n,
    t: Float64Array.from(c.t),
    x: new Float64Array(n),
    y: new Float64Array(n),
    lon: new Float64Array(n),
    lat: new Float64Array(n),
    ele: new Float64Array(n),
    gpsEle: new Float64Array(n).fill(NaN),
    h: new Float64Array(n),
    w: new Float64Array(n),
    v: new Float64Array(n),
    dev: Float64Array.from(c.spd, (v) => v ?? NaN),
    pieces,
    pieceOf: new Int32Array(n),
    act: new Array<PointActivity>(n).fill('break'),
  };

  pieces.forEach((pc, k) => {
    const sl = (a: number[]) => a.slice(pc.from, pc.to + 1);
    const t = sl(c.t);
    const r = sl(c.r);
    const sx = smoothAxis(t, sl(c.x), r, TUNING.q);
    const sy = smoothAxis(t, sl(c.y), r, TUNING.q);
    // GPS-Höhe: erst Ausreißer per Median, dann sanft glätten
    const alts = c.alt.slice(pc.from, pc.to + 1);
    const known = alts.filter((a): a is number => a !== undefined);
    let altSmooth: number[] | undefined;
    if (known.length > alts.length * 0.8) {
      const filled = alts.map((a, i) => a ?? alts.slice(0, i).reverse().find((b) => b !== undefined) ?? known[0]!);
      const med = medianFilter(filled, 3);
      const vz = smoothAxis(t, med, med.map(() => 64), 0.05);
      altSmooth = Array.from(vz.pos);
    }
    for (let j = 0; j < t.length; j++) {
      const i = pc.from + j;
      W.pieceOf[i] = k;
      W.x[i] = sx.pos[j]!;
      W.y[i] = sy.pos[j]!;
      W.h[i] = Math.hypot(sx.vel[j]!, sy.vel[j]!);
      const [lon, lat] = proj.toLonLat(W.x[i]!, W.y[i]!);
      W.lon[i] = lon;
      W.lat[i] = lat;
      if (altSmooth) W.gpsEle[i] = altSmooth[j]!;
    }
  });

  // Höhe: Höhenmodell, sonst GPS, sonst letzte bekannte Höhe
  let last = NaN;
  for (let i = 0; i < n; i++) {
    const dem = data?.dem.at(W.lon[i]!, W.lat[i]!);
    const e = dem ?? (Number.isFinite(W.gpsEle[i]!) ? W.gpsEle[i]! : last);
    W.ele[i] = Number.isFinite(e) ? e : 0;
    last = W.ele[i]!;
  }
  // Vertikalgeschwindigkeit über ±4 s, Tempo entlang des Hangs
  for (const pc of pieces) {
    let a = pc.from;
    let b = pc.from;
    for (let i = pc.from; i <= pc.to; i++) {
      while (W.t[a]! < W.t[i]! - 4 && a < i) a++;
      while (b < pc.to && W.t[b + 1]! <= W.t[i]! + 4) b++;
      const dt = W.t[b]! - W.t[a]!;
      W.w[i] = dt > 0 ? (W.ele[b]! - W.ele[a]!) / dt : 0;
      W.v[i] = Math.hypot(W.h[i]!, W.w[i]!);
    }
  }
  return W;
}

// ---------------------------------------------------------------- Lifte

interface LiftCandidate {
  geom: LiftGeom;
  from: number;
  to: number;
  score: number;
  inferred?: boolean;
}

function liftCandidates(W: Work, data: SkiData): LiftCandidate[] {
  const grid = new SegmentGrid<LiftGeom>(150);
  for (const g of data.liftGeoms) grid.add(g, g.xy);
  // Für jeden Lift: Punkte in der Nähe mit Position entlang der Linie
  const hits = new Map<LiftGeom, { i: number; d: number; s: number }[]>();
  for (let i = 0; i < W.n; i++) {
    const p: XY = [W.x[i]!, W.y[i]!];
    for (const g of grid.near(p, TUNING.liftSearchM)) {
      const pr = projectOnLine(p, g.xy, g.cum);
      if (pr.dist > TUNING.liftSearchM) continue;
      const list = hits.get(g) ?? [];
      list.push({ i, d: pr.dist, s: pr.along });
      hits.set(g, list);
    }
  }

  const out: LiftCandidate[] = [];
  for (const [g, list] of hits) {
    const L = g.cum.at(-1)!;
    const vNom = g.lift.speed;
    // Zusammenhängende Abschnitte (Lücken bis 4 min erlaubt, z. B. kein Empfang in der Kabine)
    const chunks: (typeof list)[] = [];
    let cur: typeof list = [];
    for (const h of list) {
      const prev = cur.at(-1);
      if (prev && (W.t[h.i]! - W.t[prev.i]! > 240 || W.pieceOf[h.i] !== W.pieceOf[prev.i])) {
        chunks.push(cur);
        cur = [];
      }
      cur.push(h);
    }
    if (cur.length) chunks.push(cur);

    for (const chunk of chunks) {
      // Entlang-Position leicht glätten
      const s = medianFilter(chunk.map((h) => h.s), 1);
      let pos = 0;
      while (pos < chunk.length) {
        // Fahrt beginnt, wenn es vom tiefsten Punkt aus deutlich bergauf geht
        let minS = Infinity;
        let k1 = -1;
        for (let k = pos; k < chunk.length; k++) {
          minS = Math.min(minS, s[k]!);
          if (s[k]! - minS >= 0.5 * L) {
            k1 = k;
            break;
          }
        }
        if (k1 < 0) break;
        // Abfahrt an der Talstation: letzter Punkt nahe am Minimum vor dem Anstieg
        let kStart = k1;
        let runMin = Infinity;
        for (let k = pos; k <= k1; k++) runMin = Math.min(runMin, s[k]!);
        for (let k = k1; k >= pos; k--) {
          if (s[k]! <= runMin + 10) {
            kStart = k;
            break;
          }
        }
        // Ende: weiter, solange es nicht deutlich zurückgeht
        let maxS = s[k1]!;
        let kMax = k1;
        let k = k1;
        for (; k < chunk.length; k++) {
          if (s[k]! > maxS) {
            maxS = s[k]!;
            kMax = k;
          }
          if (s[k]! < maxS - 30) break;
        }
        let kEnd = kMax;
        for (let j = k1; j <= kMax; j++) {
          if (s[j]! >= maxS - 15) {
            kEnd = j;
            break;
          }
        }
        const a = chunk[kStart]!;
        const b = chunk[kEnd]!;
        const ds = s[kEnd]! - s[kStart]!;
        const T = W.t[b.i]! - W.t[a.i]!;
        const speed = T > 0 ? ds / T : 0;
        let mono = 0;
        let sumD = 0;
        for (let j = kStart; j <= kEnd; j++) {
          sumD += chunk[j]!.d;
          if (j > kStart && s[j]! >= s[j - 1]! - 3) mono++;
        }
        const meanD = sumD / (kEnd - kStart + 1);
        const monoFrac = kEnd > kStart ? mono / (kEnd - kStart) : 0;
        const rise = W.ele[b.i]! - W.ele[a.i]!;
        const expectRise = g.lift.topEle - g.lift.bottomEle;
        const cabin = g.lift.type === 'cable_car' || g.lift.type === 'gondola';
        const ok =
          ds >= 0.5 * L &&
          T > 0 &&
          speed >= 0.3 * vNom &&
          speed <= 2.2 * vNom &&
          monoFrac >= 0.8 &&
          meanD <= TUNING.liftMaxMeanDistM + (cabin ? 10 : 0) &&
          rise >= 0.25 * expectRise * (ds / L);
        if (ok) out.push({ geom: g, from: a.i, to: b.i, score: meanD + 15 * Math.abs(Math.log(speed / vNom)) });
        pos = Math.max(kEnd + 1, pos + 1);
      }
    }
  }

  // Liftfahrten über Aufzeichnungslücken: vorher unten am Lift, danach oben
  for (let k = 1; k < W.pieces.length; k++) {
    const i0 = W.pieces[k - 1]!.to;
    const i1 = W.pieces[k]!.from;
    const p0: XY = [W.x[i0]!, W.y[i0]!];
    const p1: XY = [W.x[i1]!, W.y[i1]!];
    for (const g of data.liftGeoms) {
      const L = g.cum.at(-1)!;
      const a = projectOnLine(p0, g.xy, g.cum);
      const b = projectOnLine(p1, g.xy, g.cum);
      const T = W.t[i1]! - W.t[i0]!;
      if (a.dist < 80 && b.dist < 80 && a.along < 0.3 * L && b.along > 0.7 * L && (b.along - a.along) / T <= 2.2 * g.lift.speed) {
        out.push({ geom: g, from: i0, to: i1, score: (a.dist + b.dist) / 2 + 20, inferred: true });
      }
    }
  }

  // Überschneidungen: die passendste Fahrt gewinnt
  out.sort((p, q) => p.score - q.score);
  const chosen: LiftCandidate[] = [];
  for (const c of out) {
    const len = W.t[c.to]! - W.t[c.from]!;
    const clash = chosen.some((o) => {
      const ov = Math.min(W.t[o.to]!, W.t[c.to]!) - Math.max(W.t[o.from]!, W.t[c.from]!);
      return ov > 0.3 * Math.min(len, W.t[o.to]! - W.t[o.from]!);
    });
    if (!clash) chosen.push(c);
  }
  return chosen.sort((p, q) => p.from - q.from);
}

/** Lifte ohne Kartendaten: gleichmäßiger, zügiger Anstieg auf gerader Linie. */
function genericLifts(W: Work, taken: Uint8Array): { from: number; to: number }[] {
  const useGps = W.gpsEle.some((e) => Number.isFinite(e));
  const z = (i: number) => (useGps && Number.isFinite(W.gpsEle[i]!) ? W.gpsEle[i]! : W.ele[i]!);
  const rising = new Uint8Array(W.n);
  for (const pc of W.pieces) {
    let b = pc.from;
    for (let a = pc.from; a <= pc.to; a++) {
      while (b < pc.to && W.t[b]! < W.t[a]! + 60) b++;
      const T = W.t[b]! - W.t[a]!;
      if (T < 45) continue;
      const dz = z(b) - z(a);
      let path = 0;
      for (let i = a + 1; i <= b; i++) path += Math.hypot(W.x[i]! - W.x[i - 1]!, W.y[i]! - W.y[i - 1]!);
      const net = Math.hypot(W.x[b]! - W.x[a]!, W.y[b]! - W.y[a]!);
      const hs = path / T;
      if (dz / T >= 0.25 && hs >= 0.8 && hs <= 12 && net / Math.max(1, path) >= 0.9) {
        for (let i = a; i <= b; i++) rising[i] = 1;
      }
    }
  }
  const out: { from: number; to: number }[] = [];
  const close = (a: number, b: number) => {
    if (z(b) - z(a) >= 40 && W.t[b]! - W.t[a]! >= 60) out.push({ from: a, to: b });
  };
  let s = -1;
  for (let i = 0; i < W.n; i++) {
    const on = rising[i] === 1 && taken[i] !== 1;
    if (on && (s < 0 || W.pieceOf[i] === W.pieceOf[s])) {
      if (s < 0) s = i;
      continue;
    }
    if (s >= 0) close(s, i - 1);
    s = on ? i : -1;
  }
  if (s >= 0) close(s, W.n - 1);
  return out;
}

// ---------------------------------------------------------------- Pisten

interface PisteMatcher {
  match(i: number): PisteGeom | undefined;
  coverage: Map<string, Uint8Array>;
}

function pisteMatcher(W: Work, data: SkiData): PisteMatcher {
  const grid = new SegmentGrid<PisteGeom>(100);
  for (const g of data.pisteGeoms) grid.add(g, g.xy);
  const coverage = new Map<string, Uint8Array>();
  return {
    coverage,
    match(i) {
      const p: XY = [W.x[i]!, W.y[i]!];
      let best: { g: PisteGeom; d: number; s: number } | undefined;
      for (const g of grid.near(p, 45)) {
        const pr = projectOnLine(p, g.xy, g.cum);
        if (pr.dist <= 45 && (!best || pr.dist < best.d)) best = { g, d: pr.dist, s: pr.along };
      }
      if (!best) return undefined;
      if (best.d <= 30) {
        const bins = coverage.get(best.g.piste.id) ?? new Uint8Array(Math.ceil(best.g.cum.at(-1)! / 20) + 1);
        bins[Math.floor(best.s / 20)] = 1;
        coverage.set(best.g.piste.id, bins);
      }
      return best.g;
    },
  };
}

// ---------------------------------------------------------------- Hauptfunktion

const emptySummary = (): SkiDaySummary => ({
  distanceKm: 0,
  pisteKm: 0,
  verticalDownM: 0,
  verticalUpM: 0,
  runs: 0,
  lifts: 0,
  maxSpeedKmh: 0,
  avgDownhillKmh: 0,
  activeMin: 0,
  timeMin: { downhill: 0, lift: 0, break: 0, queue: 0, walk: 0 },
  highestM: 0,
  longestRunM: 0,
  fastestRunKmh: 0,
  steepestPct: 0,
  extraKcal: 0,
  runList: [],
  liftList: [],
});

/** Kumulierter Höhenverlust mit Hysterese (Rauschen zählt nicht als Höhenmeter). */
function descent(ele: Float64Array, from: number, to: number, hyst = 3): number {
  let sum = 0;
  let ref = ele[from]!;
  for (let i = from + 1; i <= to; i++) {
    const e = ele[i]!;
    if (e < ref - hyst) {
      sum += ref - e;
      ref = e;
    } else if (e > ref + hyst) ref = e;
  }
  return sum;
}

export function analyzeTrack(points: readonly TrackPoint[], data?: SkiData): TrackAnalysis {
  const W = prepare(points, data);
  if (!W) {
    const empty = { t: new Float64Array(), lon: new Float64Array(), lat: new Float64Array(), ele: new Float64Array(), speed: new Float64Array(), act: [] };
    return { track: empty, summary: emptySummary() };
  }
  const { n } = W;
  const act = W.act;
  const taken = new Uint8Array(n);
  const rides: { from: number; to: number; geom?: LiftGeom; inferred?: boolean }[] = [];

  // 4. Lifte
  if (data) {
    for (const c of liftCandidates(W, data)) {
      rides.push({ from: c.from, to: c.to, geom: c.geom, ...(c.inferred ? { inferred: true } : {}) });
      for (let i = c.from; i <= c.to; i++) taken[i] = 1;
    }
  }
  for (const g of genericLifts(W, taken)) {
    rides.push({ from: g.from, to: g.to });
    for (let i = g.from; i <= g.to; i++) taken[i] = 1;
  }
  rides.sort((a, b) => a.from - b.from);
  for (const r of rides) for (let i = r.from; i <= r.to; i++) act[i] = 'lift';

  // 5. Rest: Pause / Abfahrt / Gehen. Stillstand = alle Punkte der letzten und
  // nächsten 30 s liegen in einem kleinen Kreis (GPS „wandert“ auch im Stehen).
  for (const pc of W.pieces) {
    let a = pc.from;
    let b = pc.from;
    for (let i = pc.from; i <= pc.to; i++) {
      while (W.t[a]! < W.t[i]! - 30) a++;
      while (b < pc.to && W.t[b + 1]! <= W.t[i]! + 30) b++;
      if (taken[i]) continue;
      let mx = 0;
      let my = 0;
      for (let k = a; k <= b; k++) {
        mx += W.x[k]!;
        my += W.y[k]!;
      }
      mx /= b - a + 1;
      my /= b - a + 1;
      let r = 0;
      for (let k = a; k <= b && r < TUNING.stationaryRadiusM; k++) r = Math.max(r, Math.hypot(W.x[k]! - mx, W.y[k]! - my));
      if (r < TUNING.stationaryRadiusM) act[i] = 'break';
      else if (W.w[i]! < -0.15 || (W.h[i]! >= 2.5 && W.w[i]! <= 0.1)) act[i] = 'downhill';
      else act[i] = 'walk';
    }
  }
  // Kurze Wechsel (< 15 s) glätten
  for (const pc of W.pieces) {
    let s = pc.from;
    for (let i = pc.from + 1; i <= pc.to + 1; i++) {
      if (i <= pc.to && act[i] === act[s]) continue;
      const len = W.t[i - 1]! - W.t[s]!;
      if (len < 15 && act[s] !== 'lift' && s > pc.from && act[s - 1] !== 'lift') {
        for (let k = s; k < i; k++) act[k] = act[s - 1]!;
      }
      s = i;
    }
  }
  // Lücken markieren (erster Punkt nach der Lücke)
  for (let k = 1; k < W.pieces.length; k++) {
    const i = W.pieces[k]!.from;
    if (act[i] !== 'lift') act[i] = 'gap';
  }

  // Anstehen: Stillstand direkt vor einer Liftfahrt nahe der Talstation
  const liftList: LiftRide[] = [];
  for (const r of rides) {
    let queueSec = 0;
    if (r.geom) {
      const bottom = r.geom.xy[0]!;
      let k = r.from - 1;
      while (k >= 0 && (act[k] === 'break' || act[k] === 'walk') && W.pieceOf[k] === W.pieceOf[r.from] && Math.hypot(W.x[k]! - bottom[0], W.y[k]! - bottom[1]) < 120) k--;
      const dur = W.t[r.from]! - W.t[k + 1]!;
      if (k + 1 < r.from && dur <= TUNING.queueMaxSec) {
        for (let j = k + 1; j < r.from; j++) act[j] = 'queue';
        queueSec = Math.round(dur);
      }
    }
    const lift = r.geom?.lift;
    const vertical = lift && !r.inferred ? lift.topEle - lift.bottomEle : Math.max(0, W.ele[r.to]! - W.ele[r.from]!);
    liftList.push({
      startT: W.t[r.from]! * 1000,
      endT: W.t[r.to]! * 1000,
      startIdx: r.from,
      endIdx: r.to,
      ...(lift ? { liftId: lift.id, liftName: lift.name } : {}),
      verticalM: Math.round(vertical),
      queueSec,
      ...(r.inferred ? { inferred: true } : {}),
    });
  }
  // Sektionen derselben Bahn ohne Abfahrt dazwischen zu einer Fahrt zusammenfassen
  const merged: LiftRide[] = [];
  for (const l of liftList) {
    const prev = merged.at(-1);
    const pl = prev?.liftId ? data?.liftById.get(prev.liftId) : undefined;
    const cl = l.liftId ? data?.liftById.get(l.liftId) : undefined;
    if (prev && pl?.group && pl.group === cl?.group && l.startT - prev.endT < 180_000) {
      prev.endT = l.endT;
      prev.endIdx = l.endIdx;
      prev.verticalM += l.verticalM;
      prev.liftIds = [...(prev.liftIds ?? [prev.liftId!]), l.liftId!];
      prev.liftName = pl.group;
      for (let j = prev.startIdx ?? 0; j <= (l.startIdx ?? 0); j++) if (act[j] !== 'gap') act[j] = 'lift';
    } else merged.push({ ...l });
  }

  // 6. Abfahrten
  const matcher = data ? pisteMatcher(W, data) : undefined;
  const runList: RunSummary[] = [];
  let maxSpeed = 0;
  let maxSpeedIdx: number | undefined;
  let pisteM = 0;
  let runMoveSec = 0;
  let runDist = 0;
  const finishRun = (from: number, to: number) => {
    // Pausen am Anfang/Ende gehören nicht zur Abfahrt
    while (from < to && act[from] !== 'downhill') from++;
    while (to > from && act[to] !== 'downhill') to--;
    if (to <= from) return;
    let dist = 0;
    let moving = 0;
    let vmax = 0;
    let vmaxIdx = from;
    const byGroup = new Map<string, number>();
    for (let i = from + 1; i <= to; i++) {
      const dt = W.t[i]! - W.t[i - 1]!;
      const step = Math.hypot(W.x[i]! - W.x[i - 1]!, W.y[i]! - W.y[i - 1]!, W.ele[i]! - W.ele[i - 1]!);
      if (act[i] === 'downhill' || act[i] === 'walk') {
        dist += step;
        moving += dt;
        if (act[i] === 'downhill' && i < to && act[i + 1] === 'downhill') {
          let sustained = Math.min(W.v[i]!, W.v[i + 1]!);
          // Doppler-Tempo des Geräts ist in Kurven genauer als die geglättete Spur –
          // aber nur, wenn es zur Spur passt (keine Ausreißer)
          const d0 = W.dev[i]!;
          const d1 = W.dev[i + 1]!;
          if (Number.isFinite(d0) && Number.isFinite(d1)) {
            const dev3 = Math.hypot(Math.min(d0, d1), W.w[i]!);
            if (dev3 <= sustained * 1.3 + 1.5) sustained = Math.max(sustained, dev3);
            // Spur deutlich schneller als das Gerät misst: Positionsfehler, dem Gerät glauben
            else if (sustained > dev3 * 1.5 + 3) sustained = dev3;
          }
          if (sustained > vmax && sustained <= TUNING.maxPlausibleMs) {
            vmax = sustained;
            vmaxIdx = W.v[i]! >= W.v[i + 1]! ? i : i + 1;
          }
        }
        const g = matcher?.match(i);
        if (g) byGroup.set(g.piste.group, (byGroup.get(g.piste.group) ?? 0) + step);
      }
    }
    const vert = descent(W.ele, from, to);
    if (vert < TUNING.minRunDropM && dist < TUNING.minRunDistM) return;
    // Steilste Passage: Gefälle über mindestens 50 m Weg
    let steep = 0;
    let j = from;
    for (let i = from; i <= to; i++) {
      while (j < to && Math.hypot(W.x[j]! - W.x[i]!, W.y[j]! - W.y[i]!) < 50) j++;
      const hd = Math.hypot(W.x[j]! - W.x[i]!, W.y[j]! - W.y[i]!);
      if (hd >= 50) steep = Math.max(steep, (W.ele[i]! - W.ele[j]!) / hd);
    }
    const groups = [...byGroup.entries()].sort((a, b) => b[1] - a[1]);
    const main = groups[0] && groups[0][1] >= 0.35 * dist ? data?.groupById.get(groups[0][0]) : undefined;
    const matchedM = groups.reduce((s, [, m]) => s + m, 0);
    pisteM += matchedM;
    runMoveSec += moving;
    runDist += dist;
    if (vmax > maxSpeed) {
      maxSpeed = vmax;
      maxSpeedIdx = vmaxIdx;
    }
    runList.push({
      startT: W.t[from]! * 1000,
      endT: W.t[to]! * 1000,
      startIdx: from,
      endIdx: to,
      ...(main
        ? { pisteId: main.id, pisteName: main.name ?? (main.ref ? `Piste ${main.ref}` : undefined), difficulty: main.difficulty }
        : {}),
      ...(groups.length ? { pistes: groups.filter(([, m]) => m >= 50).map(([g]) => g) } : {}),
      distanceM: Math.round(dist),
      verticalM: Math.round(vert),
      avgKmh: moving > 0 ? Math.round((dist / moving) * 3.6 * 10) / 10 : 0,
      maxKmh: Math.round(vmax * 3.6 * 10) / 10,
      steepestPct: Math.round(Math.min(1.2, steep) * 100),
    });
  };
  // Abfahrten liegen zwischen Liftfahrten, Lücken, Anstehen und langen Pausen
  let block = -1;
  for (let i = 0; i < n; ) {
    const a = act[i];
    if (a === 'lift' || a === 'queue' || a === 'gap') {
      if (block >= 0) finishRun(block, i - 1);
      block = -1;
      i++;
      continue;
    }
    if (a === 'break') {
      let j = i;
      while (j + 1 < n && act[j + 1] === 'break') j++;
      if (block >= 0 && W.t[j]! - W.t[i]! >= TUNING.breakSplitSec) {
        finishRun(block, i - 1);
        block = -1;
      }
      i = j + 1;
      continue;
    }
    if (block < 0) block = i;
    i++;
  }
  if (block >= 0) finishRun(block, n - 1);

  // Tageswerte
  const timeSec: Record<Activity, number> = { downhill: 0, lift: 0, break: 0, queue: 0, walk: 0 };
  let distAll = 0;
  let gapSec = 0;
  let highest = 0;
  for (let i = 0; i < n; i++) highest = Math.max(highest, W.ele[i]!);
  for (let i = 1; i < n; i++) {
    const dt = W.t[i]! - W.t[i - 1]!;
    const a = act[i]!;
    if (a === 'gap') continue;
    timeSec[a] += Math.min(dt, 600);
    if (a === 'downhill' || a === 'walk') distAll += Math.hypot(W.x[i]! - W.x[i - 1]!, W.y[i]! - W.y[i - 1]!, W.ele[i]! - W.ele[i - 1]!);
  }
  // Lücken (z. B. iPhone gesperrt) und Höhenmeter, die dabei offensichtlich bergab gingen
  let gapDescent = 0;
  for (let k = 1; k < W.pieces.length; k++) {
    const i0 = W.pieces[k - 1]!.to;
    const i1 = W.pieces[k]!.from;
    gapSec += W.t[i1]! - W.t[i0]!;
    if (act[i1] === 'lift') continue;
    const drop = W.ele[i0]! - W.ele[i1]!;
    if (drop > 30) gapDescent += drop;
  }

  // Pisten-Abdeckung je logischer Piste (für die Checkliste)
  const pisteCoverage: Record<string, number> = {};
  if (matcher && data) {
    const byGroup = new Map<string, number>();
    for (const [wayId, bins] of matcher.coverage) {
      const way = data.pisteById.get(wayId);
      if (!way) continue;
      const m = bins.reduce((s, b) => s + b, 0) * 20;
      byGroup.set(way.group, (byGroup.get(way.group) ?? 0) + Math.min(m, way.lengthM));
    }
    for (const [g, m] of byGroup) {
      const group = data.groupById.get(g);
      if (group) pisteCoverage[g] = Math.round(Math.min(1, m / Math.max(1, group.lengthM)) * 100) / 100;
    }
  }

  const toMin = (s: number) => Math.round(s / 60);
  const summary: SkiDaySummary = {
    distanceKm: Math.round(distAll / 100) / 10,
    pisteKm: Math.round(pisteM / 100) / 10,
    verticalDownM: Math.round(runList.reduce((s, r) => s + r.verticalM, 0) + gapDescent),
    verticalUpM: Math.round(merged.reduce((s, l) => s + l.verticalM, 0)),
    runs: runList.length,
    lifts: merged.length,
    maxSpeedKmh: Math.round(maxSpeed * 3.6 * 10) / 10,
    avgDownhillKmh: runMoveSec > 0 ? Math.round((runDist / runMoveSec) * 3.6 * 10) / 10 : 0,
    activeMin: toMin(timeSec.downhill + timeSec.lift),
    timeMin: {
      downhill: toMin(timeSec.downhill),
      lift: toMin(timeSec.lift),
      break: toMin(timeSec.break),
      queue: toMin(timeSec.queue),
      walk: toMin(timeSec.walk),
    },
    highestM: Math.round(highest),
    longestRunM: Math.round(Math.max(0, ...runList.map((r) => r.distanceM))),
    fastestRunKmh: Math.max(0, ...runList.map((r) => r.avgKmh)),
    steepestPct: Math.max(0, ...runList.map((r) => r.steepestPct)),
    extraKcal: 0,
    runList,
    liftList: merged,
    ...(maxSpeedIdx !== undefined ? { maxSpeedIdx } : {}),
    pisteCoverage,
    ...(gapSec >= 60 ? { gapMin: toMin(gapSec) } : {}),
  };

  // Gebiet: wo die meisten Punkte liegen
  let areaId: string | undefined;
  if (data) {
    const counts = new Map<string, number>();
    for (let i = 0; i < n; i += 5) {
      for (const a of data.file.areas) {
        const [w, s, e, nn] = a.bbox;
        const lon = W.lon[i]!;
        const lat = W.lat[i]!;
        if (lon < w - 0.01 || lon > e + 0.01 || lat < s - 0.007 || lat > nn + 0.007) continue;
        if (pointInPolygon(lon, lat, a.polygon)) counts.set(a.id, (counts.get(a.id) ?? 0) + 1);
      }
    }
    areaId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  }

  return {
    track: { t: W.t.map((x) => x * 1000), lon: W.lon, lat: W.lat, ele: W.ele, speed: W.v, act },
    summary,
    ...(areaId ? { areaId } : {}),
  };
}

/**
 * Für die Live-Anzeige: Sitzt man gerade in einem Lift? Prüft die letzten
 * ~45 s auf gleichmäßigen Fortschritt entlang einer Liftlinie – schon bevor
 * die Fahrt zur Hälfte geschafft ist (die Tagesauswertung wartet darauf).
 */
export function currentLift(points: readonly TrackPoint[], data: SkiData): LiftGeom | undefined {
  const last = points.at(-1);
  if (!last) return undefined;
  const recent = points.filter((p) => p.t >= last.t - 45_000);
  if (recent.length < 8 || (last.t - recent[0]!.t) / 1000 < 25) return undefined;
  const xy = recent.map((p) => data.proj.toXY(p.lon, p.lat));
  let best: { g: LiftGeom; d: number } | undefined;
  for (const g of data.liftGeoms) {
    const pr = xy.map((p) => projectOnLine(p, g.xy, g.cum));
    const meanD = pr.reduce((s, p) => s + p.dist, 0) / pr.length;
    if (meanD > 40) continue;
    const ds = median(pr.slice(-3).map((p) => p.along)) - median(pr.slice(0, 3).map((p) => p.along));
    const T = (last.t - recent[0]!.t) / 1000;
    const v = ds / T;
    if (ds < 25 || v < 0.3 * g.lift.speed || v > 2.2 * g.lift.speed) continue;
    if (!best || meanD < best.d) best = { g, d: meanD };
  }
  return best?.g;
}
