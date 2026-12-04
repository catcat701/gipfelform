import { describe, expect, it } from 'vitest';
import { seededRandom, gaussian } from '../../../core/random';
import type { TrackPoint } from '../types';
import { analyzeTrack } from './analyze';
import { distM, Projector, projectOnLine } from './geo';
import { parseGpx, splitByDay, toGpx } from './gpx';
import { smoothAxis } from './kalman';
import { simulateDay } from './simulate';
import { loadSkiDataSync } from './testData';

const data = loadSkiDataSync();
const day = (h: number, m = 0) => new Date(2026, 0, 15, h, m).getTime();
const near = (value: number, expected: number, rel: number) => expect(Math.abs(value - expected)).toBeLessThanOrEqual(Math.abs(expected) * rel);

describe('Skidaten (OSM + Höhenmodell)', () => {
  it('enthält beide Gebiete mit Liften und Pisten', () => {
    expect(data.file.areas.map((a) => a.id)).toEqual(['fellhorn-kanzelwand', 'nebelhorn']);
    for (const area of ['fellhorn-kanzelwand', 'nebelhorn']) {
      expect(data.file.lifts.filter((l) => l.area === area).length).toBeGreaterThanOrEqual(7);
      expect(data.file.pisteGroups.filter((p) => p.area === area && (p.name || p.ref)).length).toBeGreaterThanOrEqual(10);
    }
  });
  it('Lifte laufen von der Tal- zur Bergstation', () => {
    for (const l of data.file.lifts) expect(l.topEle, l.name).toBeGreaterThan(l.bottomEle);
  });
  it('Höhenmodell trifft bekannte Höhen', () => {
    // Bergstation Nebelhorn-Gipfelbahn (~2.200 m) und Talstation Nebelhornbahn (~830 m)
    const gipfel = data.liftById.get('w25204653')!;
    near(gipfel.topEle, 2200, 0.02);
    const tal = data.liftById.get('w60453481')!;
    near(tal.bottomEle, 830, 0.03);
    expect(data.dem.at(10.3426, 47.4218)).toBeGreaterThan(2150);
    expect(data.dem.at(0, 0)).toBeUndefined();
  });
  it('Lizenzhinweise sind in den Daten enthalten', () => {
    expect(data.file.attribution).toContain('OpenStreetMap');
    expect(data.file.attribution).toContain('Copernicus');
  });
});

describe('Geometrie', () => {
  it('Projektion ist auf Skigebiets-Distanzen genauer als 0,5 %', () => {
    const p = new Projector(47.38, 10.25);
    const [x1, y1] = p.toXY(10.2, 47.35);
    const [x2, y2] = p.toXY(10.3, 47.42);
    near(Math.hypot(x2 - x1, y2 - y1), distM(47.35, 10.2, 47.42, 10.3), 0.005);
    const [lon, lat] = p.toLonLat(x1, y1);
    expect(lon).toBeCloseTo(10.2, 9);
    expect(lat).toBeCloseTo(47.35, 9);
  });
  it('Projektion auf eine Linie liefert Abstand und Position', () => {
    const r = projectOnLine([50, 10], [[0, 0], [100, 0], [100, 100]], [0, 100, 200]);
    expect(r.dist).toBeCloseTo(10);
    expect(r.along).toBeCloseTo(50);
  });
});

describe('Kalman-Glättung', () => {
  it('schätzt konstantes Tempo trotz 5 m Rauschen genau', () => {
    const rnd = seededRandom(7);
    const t = Array.from({ length: 120 }, (_, i) => i);
    const z = t.map((s) => 12 * s + gaussian(rnd) * 5);
    const { vel } = smoothAxis(t, z, t.map(() => 25), 1.5);
    const errs = Array.from(vel.slice(20, 100), (v) => Math.abs(v - 12));
    expect(errs.reduce((a, b) => a + b, 0) / errs.length).toBeLessThan(0.6);
    expect(Math.max(...errs)).toBeLessThan(2);
  });
  it('macht aus Stillstand kein Tempo', () => {
    const rnd = seededRandom(3);
    const t = Array.from({ length: 300 }, (_, i) => i);
    const z = t.map(() => gaussian(rnd) * 5);
    const { vel } = smoothAxis(t, z, t.map(() => 25), 1.5);
    const mean = vel.reduce((s, v) => s + Math.abs(v), 0) / vel.length;
    expect(mean).toBeLessThan(0.6);
  });
});

describe('Skitag-Erkennung auf echten Lift- und Pistenlinien', () => {
  const cases = [
    { areaId: 'fellhorn-kanzelwand', seed: 1 },
    { areaId: 'nebelhorn', seed: 2 },
    { areaId: 'fellhorn-kanzelwand', seed: 3, withSpeed: true },
    { areaId: 'nebelhorn', seed: 4, withSpeed: true, pace: 0.8 },
  ];
  for (const c of cases) {
    it(`${c.areaId} (Seed ${c.seed}): Lifte, Abfahrten, Tempo, Höhenmeter, Mittagspause`, () => {
      const { points, truth } = simulateDay(data, { ...c, start: day(9), end: day(15, 30) });
      const { summary: s, areaId } = analyzeTrack(points, data);
      expect(areaId).toBe(c.areaId);
      expect(s.lifts).toBe(truth.liftRides);
      expect(s.runs).toBe(truth.runs);
      near(s.maxSpeedKmh, truth.maxSpeedMs * 3.6, 0.12);
      near(s.verticalDownM, truth.verticalDownM, 0.15);
      // Rundtour: runter = rauf (unabhängig gerechnet: Lifte aus OSM, Abfahrten aus dem Höhenmodell)
      near(s.verticalDownM, s.verticalUpM, 0.05);
      expect(s.timeMin.break).toBeGreaterThanOrEqual(truth.lunchMin - 5);
      // Jede Liftfahrt hat einen Namen, jede Abfahrt (fast immer) eine Piste
      expect(s.liftList!.every((l) => l.liftName)).toBe(true);
      expect(s.runList!.filter((r) => r.pisteName).length).toBeGreaterThanOrEqual(s.runs - 1);
      expect(s.gapMin).toBeUndefined();
    });
  }

  it('fasst Sektionen derselben Bahn zu einer Fahrt zusammen', () => {
    const { points, truth } = simulateDay(data, { areaId: 'nebelhorn', seed: 2, start: day(9), end: day(15, 30) });
    const { summary } = analyzeTrack(points, data);
    expect(truth.liftIds.length).toBeGreaterThan(truth.liftRides);
    expect(summary.liftList!.some((l) => l.liftName === 'Nebelhornbahn' && l.liftIds?.length === 2)).toBe(true);
  });

  it('GPS-Sprünge verfälschen weder Tempo noch Zählung', () => {
    const opts = { areaId: 'fellhorn-kanzelwand', seed: 5, start: day(9), end: day(15) };
    const clean = analyzeTrack(simulateDay(data, opts).points, data).summary;
    const { points, truth } = simulateDay(data, { ...opts, spikes: 12 });
    const s = analyzeTrack(points, data).summary;
    expect(s.lifts).toBe(truth.liftRides);
    expect(s.runs).toBe(truth.runs);
    near(s.maxSpeedKmh, clean.maxSpeedKmh, 0.05);
    near(s.distanceKm, clean.distanceKm, 0.03);
  });

  it('GPS-Sprung nach Neuempfang wird kein Höchsttempo', () => {
    const opts = { areaId: 'nebelhorn', seed: 13, start: day(9), end: day(12) };
    const { points } = simulateDay(data, opts);
    const clean = analyzeTrack(points, data).summary;
    // ab einem Punkt mitten am Tag liegt alles 400 m daneben (Mehrwegeempfang am Fels)
    const k = Math.floor(points.length / 2);
    const shifted = points.map((p, i) => {
      if (i < k || i > k + 40) return p;
      const [x, y] = data.proj.toXY(p.lon, p.lat);
      const [lon, lat] = data.proj.toLonLat(x + 400, y);
      return { ...p, lon, lat };
    });
    const s = analyzeTrack(shifted, data).summary;
    expect(s.maxSpeedKmh).toBeLessThanOrEqual(clean.maxSpeedKmh * 1.08 + 2);
  });

  it('Aufzeichnungslücke während einer Bergfahrt: Fahrt wird erschlossen', () => {
    const { points, truth } = simulateDay(data, { areaId: 'fellhorn-kanzelwand', seed: 6, start: day(9), end: day(13) });
    const full = analyzeTrack(points, data).summary;
    // zweite Liftfahrt: Mitte herausschneiden (iPhone gesperrt)
    const ride = full.liftList![1]!;
    const cutFrom = ride.startT + 30_000;
    const cutTo = ride.endT - 30_000;
    const gapped = points.filter((p) => p.t < cutFrom || p.t > cutTo);
    const s = analyzeTrack(gapped, data).summary;
    expect(s.lifts).toBe(truth.liftRides);
    expect(s.liftList![1]!.liftName).toBe(ride.liftName);
    expect(s.gapMin).toBeGreaterThan(0);
  });

  it('langes Stehen mit wanderndem GPS bleibt Pause ohne Strecke', () => {
    const rnd = seededRandom(11);
    const lift = data.liftById.get('w23347385')!; // Kanzelwandbahn, Bergstation
    const [lon0, lat0] = lift.coords.at(-1)!;
    const pts: TrackPoint[] = [];
    let nx = 0;
    let ny = 0;
    for (let i = 0; i < 2400; i++) {
      nx = 0.9 * nx + gaussian(rnd) * 2;
      ny = 0.9 * ny + gaussian(rnd) * 2;
      const [lon, lat] = data.proj.toLonLat(...(([x, y]) => [x + nx, y + ny] as [number, number])(data.proj.toXY(lon0, lat0)));
      pts.push({ t: day(12) + i * 1000, lat, lon, acc: 8 });
    }
    const s = analyzeTrack(pts, data).summary;
    expect(s.runs).toBe(0);
    expect(s.lifts).toBe(0);
    expect(s.distanceKm).toBeLessThan(0.15);
    expect(s.timeMin.break).toBeGreaterThanOrEqual(35);
  });

  it('erkennt Lifte auch ohne Kartendaten (über den Anstieg der GPS-Höhe)', () => {
    const { points, truth } = simulateDay(data, { areaId: 'nebelhorn', seed: 8, start: day(9), end: day(12) });
    const s = analyzeTrack(points).summary;
    expect(Math.abs(s.lifts - truth.liftRides)).toBeLessThanOrEqual(2);
    expect(Math.abs(s.runs - truth.runs)).toBeLessThanOrEqual(2);
  });

  it('leere oder winzige Spuren ergeben einen leeren Tag', () => {
    expect(analyzeTrack([], data).summary.runs).toBe(0);
    expect(analyzeTrack([{ t: 0, lat: 47.4, lon: 10.3 }], data).summary.distanceKm).toBe(0);
  });

  it('wertet einen ganzen Tag (1 Punkt/s) zügig aus', () => {
    const { points } = simulateDay(data, { areaId: 'fellhorn-kanzelwand', seed: 9, start: day(9), end: day(16) });
    const t0 = performance.now();
    analyzeTrack(points, data);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});

describe('GPX', () => {
  it('liest Spuren mit Höhe, Zeit, Tempo und Genauigkeit', () => {
    const xml = `<?xml version="1.0"?><gpx version="1.1" creator="Open GPX Tracker">
      <trk><name>Ski &amp; Sonne</name><trkseg>
        <trkpt lat="47.4048" lon="10.2858"><ele>830.5</ele><time>2026-01-15T08:00:00Z</time><hdop>1.2</hdop></trkpt>
        <trkpt lon='10.2860' lat='47.4050'><ele>832</ele><time>2026-01-15T08:00:01Z</time><extensions><gpxtpx:speed>2.5</gpxtpx:speed></extensions></trkpt>
        <trkpt lat="47.4052" lon="10.2862"><time>kaputt</time></trkpt>
      </trkseg><trkseg><trkpt lat="47.4054" lon="10.2864"><time>2026-01-15T08:00:03Z</time></trkpt></trkseg></trk></gpx>`;
    const [trk] = parseGpx(xml);
    expect(trk!.name).toBe('Ski & Sonne');
    expect(trk!.points).toHaveLength(3);
    expect(trk!.points[0]).toMatchObject({ lat: 47.4048, lon: 10.2858, alt: 830.5, acc: 6 });
    expect(trk!.points[1]!.speed).toBe(2.5);
  });
  it('lehnt Nicht-GPX und Dateien ohne Zeitstempel ab', () => {
    expect(() => parseGpx('<kml></kml>')).toThrow();
    expect(() => parseGpx('<gpx><trk><trkseg><trkpt lat="1" lon="2"></trkpt></trkseg></trk></gpx>')).toThrow();
  });
  it('Export und Import ergeben dieselbe Spur', () => {
    const { points } = simulateDay(data, { areaId: 'nebelhorn', seed: 12, start: day(9), end: day(10) });
    const back = parseGpx(toGpx(points, 'Nebelhorn <Test>'))[0]!;
    expect(back.name).toBe('Nebelhorn <Test>');
    expect(back.points).toHaveLength(points.length);
    expect(back.points[100]!.lat).toBeCloseTo(points[100]!.lat, 6);
    expect(back.points[100]!.t).toBe(Math.floor(points[100]!.t / 1000) * 1000 + (points[100]!.t % 1000));
  });
  it('teilt mehrtägige Dateien nach Datum', () => {
    const pts: TrackPoint[] = [
      { t: new Date(2026, 0, 15, 15).getTime(), lat: 47.4, lon: 10.3 },
      { t: new Date(2026, 0, 16, 9).getTime(), lat: 47.4, lon: 10.3 },
    ];
    expect([...splitByDay(pts).keys()]).toEqual(['2026-01-15', '2026-01-16']);
  });
});
