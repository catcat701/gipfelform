import { describe, expect, it } from 'vitest';
import { generateSampleData, seededRandom } from './sampleData';

describe('Beispieldaten', () => {
  it('sind deterministisch', () => {
    expect(generateSampleData('2026-12-03')).toEqual(generateSampleData('2026-12-03'));
    const r1 = seededRandom(1);
    const r2 = seededRandom(1);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);
  });

  it('decken sechs Wochen bis heute ab und sind alle markiert', () => {
    const d = generateSampleData('2026-12-03');
    const all = [...d.weights, ...d.water, ...d.foodEntries, ...d.workouts, ...d.skiDays];
    expect(all.every((e) => e.sample === 1)).toBe(true);
    expect(d.weights.some((w) => w.date === '2026-12-03')).toBe(true);
    expect(d.workouts.length).toBeGreaterThanOrEqual(18);
    expect(d.workouts.every((w) => w.date < '2026-12-03')).toBe(true);
  });

  it('heute ist ein halber Tag: Mittag und Snack, noch kein Abendessen', () => {
    const today = generateSampleData('2026-12-03').foodEntries.filter((f) => f.date === '2026-12-03');
    expect(today.map((f) => f.meal).sort()).toEqual(['Mittag', 'Snacks']);
  });

  it('legt die Skitage auf das letzte Wochenende', () => {
    const ski = generateSampleData('2026-12-03').skiDays;
    expect(ski.map((s) => s.date)).toEqual(['2026-11-28', '2026-11-29']);
  });
});
