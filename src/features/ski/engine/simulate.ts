/**
 * Simulierte Skitage auf den echten Lift- und Pistenlinien – für die
 * Vorschau mit Beispieldaten und als Prüfstand für die Erkennung.
 * Enthält bewusst GPS-typisches Rauschen (korreliert), Kurven, Stopps,
 * Anstehen, eine Mittagspause und auf Wunsch einzelne GPS-Sprünge.
 */
import { gaussian, seededRandom } from '../../../core/random';
import type { TrackPoint } from '../types';
import type { XY } from './geo';
import type { LiftData, RouteData, SkiData } from './skiData';

export interface SimOptions {
  areaId: string;
  /** Start (ms seit 1970), Ende der letzten Bergfahrt (ms). */
  start: number;
  end: number;
  seed: number;
  /** Abstand der Punkte in Sekunden. */
  intervalSec?: number;
  /** GPS-Rauschen (1 σ) in Metern. */
  noiseM?: number;
  /** Anzahl eingestreuter GPS-Sprünge (300–1500 m daneben). */
  spikes?: number;
  /** Fahrkönnen: Faktor auf das Tempo (1 = sportlich-normal). */
  pace?: number;
  /** Vom Gerät gemessenes Tempo (Doppler) mitliefern, wie bei Live-Aufzeichnung. */
  withSpeed?: boolean;
}

export interface SimTruth {
  /** Gefahrene Lift-Sektionen in Reihenfolge. */
  liftIds: string[];
  /** Liftfahrten (durchgefahrene Sektionen zählen einmal). */
  liftRides: number;
  runs: number;
  /** Höchstes tatsächlich gefahrenes Tempo (ohne Rauschen), m/s. */
  maxSpeedMs: number;
  /** Höhenmeter bergab (Summe der Routen). */
  verticalDownM: number;
  routes: RouteData[];
  lunchMin: number;
}

const valleyLift = (data: SkiData, areaId: string): LiftData => {
  const lifts = data.file.lifts.filter((l) => l.area === areaId && (l.type === 'gondola' || l.type === 'cable_car'));
  return lifts.reduce((a, b) => (b.bottomEle < a.bottomEle ? b : a));
};

export function simulateDay(data: SkiData, opts: SimOptions): { points: TrackPoint[]; truth: SimTruth } {
  const rnd = seededRandom(opts.seed);
  const dt = opts.intervalSec ?? 1;
  const sigma = opts.noiseM ?? 3;
  const pace = opts.pace ?? 1;
  const proj = data.proj;
  const points: TrackPoint[] = [];
  const truth: SimTruth = { liftIds: [], liftRides: 0, runs: 0, maxSpeedMs: 0, verticalDownM: 0, routes: [], lunchMin: 0 };
  const xyOf = (c: [number, number]): XY => proj.toXY(c[0], c[1]);
  const eleAt = (p: XY) => {
    const [lon, lat] = proj.toLonLat(p[0], p[1]);
    return data.dem.at(lon, lat) ?? 1000;
  };

  let t = opts.start;
  // Korreliertes GPS-Rauschen (wie echte Empfänger: driftet statt zu springen)
  let nx = 0, ny = 0, nz = 0;
  let lastTrue: { p: XY; t: number; ele: number } | undefined;
  let prevSpeed = 0;
  const emit = (p: XY, ele: number, onLift = false) => {
    nx = 0.85 * nx + gaussian(rnd) * sigma * 0.53;
    ny = 0.85 * ny + gaussian(rnd) * sigma * 0.53;
    nz = 0.9 * nz + gaussian(rnd) * 6 * 0.44;
    if (lastTrue && !onLift) {
      // Tempo entlang des Hangs (3D), „gehalten“ über zwei Punkte wie in der Auswertung
      const v = Math.hypot(p[0] - lastTrue.p[0], p[1] - lastTrue.p[1], ele - lastTrue.ele) / ((t - lastTrue.t) / 1000);
      truth.maxSpeedMs = Math.max(truth.maxSpeedMs, Math.min(v, prevSpeed));
      prevSpeed = v;
    } else prevSpeed = 0;
    const ground = lastTrue ? Math.hypot(p[0] - lastTrue.p[0], p[1] - lastTrue.p[1]) / ((t - lastTrue.t) / 1000) : 0;
    lastTrue = { p, t, ele };
    const [lon, lat] = proj.toLonLat(p[0] + nx, p[1] + ny);
    points.push({
      t: Math.round(t),
      lat,
      lon,
      alt: Math.round((ele + 1.5 + nz) * 10) / 10,
      acc: Math.round((sigma + 1 + Math.abs(gaussian(rnd)) * 2) * 10) / 10,
      ...(opts.withSpeed ? { speed: Math.max(0, Math.round((ground + gaussian(rnd) * 0.25) * 100) / 100) } : {}),
    });
    t += dt * 1000;
  };
  const stand = (p: XY, sec: number) => {
    const e = eleAt(p);
    for (let s = 0; s < sec; s += dt) emit([p[0] + gaussian(rnd) * 0.3, p[1] + gaussian(rnd) * 0.3], e);
  };
  /** Mit konstantem Tempo entlang einer Linie. */
  const travel = (xy: XY[], speed: number, ele: (frac: number, p: XY) => number, onLift = false) => {
    const cum = [0];
    for (let i = 1; i < xy.length; i++) cum.push(cum[i - 1]! + Math.hypot(xy[i]![0] - xy[i - 1]![0], xy[i]![1] - xy[i - 1]![1]));
    const L = cum.at(-1)!;
    let seg = 1;
    for (let d = 0; d <= L; d += speed * dt) {
      while (seg < xy.length - 1 && cum[seg]! < d) seg++;
      const a = xy[seg - 1]!;
      const b = xy[seg]!;
      const f = (d - cum[seg - 1]!) / Math.max(1e-6, cum[seg]! - cum[seg - 1]!);
      const p: XY = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      emit(p, ele(d / L, p), onLift);
    }
    return xy.at(-1)!;
  };
  /** Zu Fuß oder gleitend (zum Lift rollt man meist noch ein Stück). */
  const walk = (from: XY, to: XY, speed = 1.1) => {
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 8) return to;
    return travel([from, to], speed, (_, p) => eleAt(p));
  };
  const rideLift = (l: LiftData) => {
    const xy = l.coords.map(xyOf);
    const v = l.speed * (0.95 + rnd() * 0.1);
    truth.liftIds.push(l.id);
    return travel(xy, v, (f) => l.bottomEle + (l.topEle - l.bottomEle) * f + 4, true);
  };
  /** Abfahrt: Tempo nach Gefälle, Kurven quer zur Fahrtrichtung, ab und zu ein Stopp. */
  const skiRoute = (r: RouteData) => {
    const coords = r.slices.flatMap(([id, a, b], k) => {
      const c = data.pisteById.get(id)!.coords.slice(a, b + 1);
      return k === 0 ? c : c.slice(1);
    });
    const xy = coords.map(xyOf);
    const cum = [0];
    for (let i = 1; i < xy.length; i++) cum.push(cum[i - 1]! + Math.hypot(xy[i]![0] - xy[i - 1]![0], xy[i]![1] - xy[i - 1]![1]));
    const L = cum.at(-1)!;
    const at = (d: number): XY => {
      let i = 1;
      while (i < xy.length - 1 && cum[i]! < d) i++;
      const a = xy[i - 1]!;
      const b = xy[i]!;
      const f = Math.max(0, Math.min(1, (d - cum[i - 1]!) / Math.max(1e-6, cum[i]! - cum[i - 1]!)));
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
    const amp = 5 + rnd() * 6;
    const wave = 55 + rnd() * 35;
    const stopAt = rnd() < 0.3 ? L * (0.3 + rnd() * 0.4) : -1;
    let d = 0;
    let v = 3;
    let stopped = false;
    while (d < L) {
      const p = at(d);
      const ahead = at(Math.min(L, d + 25));
      const run = Math.max(1, Math.hypot(ahead[0] - p[0], ahead[1] - p[1]));
      const slope = Math.max(0, (eleAt(p) - eleAt(ahead)) / run);
      const target = Math.max(4, Math.min(21, 5 + 32 * slope)) * pace;
      v += Math.max(-2, Math.min(1.2, target - v)) * dt * 0.6;
      // Kurven: seitlicher Versatz, an Anfang und Ende ausgeblendet
      const dir: XY = [(ahead[0] - p[0]) / run, (ahead[1] - p[1]) / run];
      const fade = Math.min(1, d / 40, (L - d) / 40);
      const k = (2 * Math.PI) / wave;
      // Wer schnell fährt, fährt gestreckter: weniger Seitenausschlag
      const straight = Math.max(0.25, Math.min(1, 1 - (v - 8) / 14));
      const off = amp * straight * fade * Math.sin(k * d);
      const q: XY = [p[0] - dir[1] * off, p[1] + dir[0] * off];
      emit(q, eleAt(q));
      // Tempo gilt entlang der Kurve: auf der Mittellinie kommt man langsamer voran
      const lateral = amp * straight * fade * k * Math.cos(k * d);
      d += (v * dt) / Math.sqrt(1 + lateral * lateral) / Math.sqrt(1 + slope * slope);
      if (!stopped && stopAt > 0 && d >= stopAt) {
        stopped = true;
        stand(q, 20 + rnd() * 40);
        v = 2;
      }
    }
    truth.runs++;
    truth.verticalDownM += r.dropM;
    truth.routes.push(r);
    return xy.at(-1)!;
  };

  const valley = valleyLift(data, opts.areaId);
  let lift = valley;
  let pos = walk(xyOf(lift.coords[0]!), xyOf(lift.coords[0]!));
  let hadLunch = false;
  stand(pos, 60 + rnd() * 120);
  for (let guard = 0; guard < 80; guard++) {
    // Anstehen und Bergfahrt (Sektionen derselben Bahn meist durchfahren)
    pos = walk(pos, xyOf(lift.coords[0]!), 2.5);
    stand(pos, 20 + rnd() * 200);
    pos = rideLift(lift);
    truth.liftRides++;
    for (;;) {
      const next = lift.group
        ? data.file.lifts.find((l) => l.group === lift.group && l.id !== lift.id && Math.hypot(...sub(xyOf(l.coords[0]!), pos)) < 80)
        : undefined;
      if (!next || rnd() > 0.85) break;
      stand(pos, 15 + rnd() * 15);
      lift = next;
      pos = rideLift(lift);
    }
    stand(pos, 15 + rnd() * 45);
    // Mittagspause in einer Hütte in der Nähe
    const hour = new Date(t).getHours() + new Date(t).getMinutes() / 60;
    if (!hadLunch && hour >= 11.75) {
      hadLunch = true;
      const hut = data.file.huts
        .map((h) => ({ h, d: Math.hypot(...sub(xyOf(h.pos), pos)) }))
        .filter((x) => x.d < 400)
        .sort((a, b) => a.d - b.d)[0];
      const min = 35 + rnd() * 20;
      truth.lunchMin = min;
      const back = pos;
      if (hut) pos = walk(pos, xyOf(hut.h.pos));
      stand(pos, min * 60);
      pos = walk(pos, back);
    }
    // Nächste Abfahrt: gegen Ende des Tages zurück ins Tal
    const late = t > opts.end;
    const options = data.file.routes.filter((r) => r.from === lift.id);
    if (!options.length) break;
    const homeward = options.filter((r) => r.to === valley.id || data.liftById.get(r.to)!.bottomEle < lift.bottomEle + 50);
    const onMountain = options.filter((r) => r.to !== valley.id);
    const pool = late ? (homeward.length ? homeward : options) : onMountain.length && rnd() < 0.85 ? onMountain : options;
    const route = pool[Math.floor(rnd() * pool.length)]!;
    pos = walk(pos, xyOf(data.pisteById.get(route.slices[0]![0])!.coords[route.slices[0]![1]]!));
    pos = skiRoute(route);
    lift = data.liftById.get(route.to)!;
    if (late && lift.id === valley.id) break;
    if (late && t > opts.end + 3 * 3600_000) break;
  }
  stand(pos, 60);

  // GPS-Sprünge einstreuen
  for (let k = 0; k < (opts.spikes ?? 0); k++) {
    const i = 50 + Math.floor(rnd() * (points.length - 100));
    const p = points[i]!;
    const ang = rnd() * 2 * Math.PI;
    const dist = 300 + rnd() * 1200;
    const [x, y] = proj.toXY(p.lon, p.lat);
    const [lon, lat] = proj.toLonLat(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist);
    points[i] = { ...p, lon, lat };
  }
  return { points, truth };
}

const sub = (a: XY, b: XY): [number, number] => [a[0] - b[0], a[1] - b[1]];
