import { describe, expect, it } from 'vitest';
import type { SkiDay } from '../../core/db';
import { donePistes, newRecordsOn, pisteCounts, seasonRecords } from './records';

const day = (date: string, p: Partial<SkiDay> = {}): SkiDay => ({
  date,
  areaId: 'nebelhorn',
  distanceKm: 40,
  pisteKm: 35,
  verticalDownM: 6000,
  verticalUpM: 6000,
  runs: 12,
  lifts: 12,
  maxSpeedKmh: 60,
  avgDownhillKmh: 30,
  activeMin: 200,
  timeMin: { downhill: 90, lift: 110, break: 40, queue: 10, walk: 5 },
  highestM: 2200,
  longestRunM: 3000,
  fastestRunKmh: 40,
  steepestPct: 50,
  extraKcal: 500,
  ...p,
});

describe('Saisonrekorde', () => {
  const days = [day('2027-01-10'), day('2027-01-11', { maxSpeedKmh: 72, runs: 9 }), day('2027-01-12', { verticalDownM: 8000, maxSpeedKmh: 72 })];
  it('findet je Kennzahl den besten Tag (bei Gleichstand den früheren)', () => {
    const r = Object.fromEntries(seasonRecords(days).map((x) => [x.def.key, x]));
    expect(r.maxSpeed).toMatchObject({ value: 72, date: '2027-01-11' });
    expect(r.vertical).toMatchObject({ value: 8000, date: '2027-01-12' });
    expect(r.runs).toMatchObject({ value: 12, date: '2027-01-10' });
  });
  it('meldet neue Rekorde nur gegenüber früheren Tagen', () => {
    expect(newRecordsOn(days[0]!, days)).toEqual([]);
    expect(newRecordsOn(days[1]!, days).map((r) => r.def.key)).toEqual(['maxSpeed']);
    // Gleichstand ist kein neuer Rekord
    expect(newRecordsOn(days[2]!, days).map((r) => r.def.key)).toEqual(['vertical']);
  });
});

describe('Pisten-Checkliste und Häufigkeit', () => {
  it('zählt eine Piste ab halber Abdeckung als gefahren', () => {
    const d = [day('2027-01-10', { pisteCoverage: { a: 0.4, b: 0.9 } }), day('2027-01-11', { pisteCoverage: { a: 0.55 } })];
    expect([...donePistes(d)].sort()).toEqual(['a', 'b']);
    expect([...donePistes([d[0]!])]).toEqual(['b']);
  });
  it('zählt Abfahrten je Piste über alle Tage', () => {
    const run = (pisteId?: string) => ({ startT: 0, endT: 1, startIdx: 0, endIdx: 1, distanceM: 1, verticalM: 1, avgKmh: 1, maxKmh: 1, steepestPct: 1, ...(pisteId ? { pisteId } : {}) });
    const c = pisteCounts([day('2027-01-10', { runList: [run('x'), run('x'), run()] }), day('2027-01-11', { runList: [run('x'), run('y')] })]);
    expect(c.get('x')).toBe(3);
    expect(c.get('y')).toBe(1);
  });
});
