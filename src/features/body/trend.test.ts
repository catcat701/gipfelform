import { describe, expect, it } from 'vitest';
import { addDays } from '../../core/dates';
import { latestTrend, weeklyChange, weightTrend } from './trend';

describe('Gewichtstrend', () => {
  it('startet beim ersten Messwert und glättet Ausreißer', () => {
    const t = weightTrend([
      { date: '2026-11-01', kg: 70 },
      { date: '2026-11-02', kg: 71 },
    ]);
    expect(t).toHaveLength(2);
    expect(t[0]!.trend).toBe(70);
    expect(t[1]!.trend).toBeCloseTo(70.1, 10);
  });

  it('überbrückt Tage ohne Wiegen mit dem letzten Trendwert', () => {
    const t = weightTrend([
      { date: '2026-11-01', kg: 70 },
      { date: '2026-11-04', kg: 70 },
    ]);
    expect(t.map((p) => p.date)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04']);
    expect(t[1]!.kg).toBeUndefined();
    expect(t[2]!.trend).toBe(70);
  });

  it('mittelt mehrere Messungen an einem Tag', () => {
    const t = weightTrend([
      { date: '2026-11-01', kg: 70 },
      { date: '2026-11-01', kg: 71 },
    ]);
    expect(t[0]!.kg).toBe(70.5);
  });

  it('kann bis heute fortgeschrieben werden', () => {
    const t = weightTrend([{ date: '2026-11-01', kg: 70 }], '2026-11-05');
    expect(t).toHaveLength(5);
    expect(latestTrend(t)).toBe(70);
  });

  it('erkennt eine Zunahme von etwa 0,2 kg pro Woche trotz Rauschen', () => {
    const start = '2026-09-01';
    const noise = [0.4, -0.3, 0.1, -0.5, 0.3, 0, -0.2];
    const points = Array.from({ length: 70 }, (_, i) => ({
      date: addDays(start, i),
      kg: 70 + (0.2 / 7) * i + noise[i % noise.length]!,
    }));
    const change = weeklyChange(weightTrend(points), 28);
    expect(change).toBeDefined();
    expect(change!).toBeGreaterThan(0.12);
    expect(change!).toBeLessThan(0.28);
  });

  it('braucht mindestens eine Woche Daten für eine Aussage', () => {
    const t = weightTrend([{ date: '2026-11-01', kg: 70 }], '2026-11-04');
    expect(weeklyChange(t)).toBeUndefined();
    expect(weightTrend([])).toEqual([]);
  });
});
