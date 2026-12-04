import { describe, expect, it } from 'vitest';
import { addDays } from '../../core/dates';
import { estimateTdee, type AdaptiveDay } from './adaptive';

const today = '2027-02-01';
const window = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, -n + i));

function scenario(intake: number, expected: number, kgPerWeek: number, opts: { logEvery?: number; weighEvery?: number } = {}) {
  const dates = window(28);
  const days: AdaptiveDay[] = dates.filter((_, i) => i % (opts.logEvery ?? 1) === 0).map((date) => ({ date, kcal: intake, expected }));
  const weights = dates
    .filter((_, i) => i % (opts.weighEvery ?? 2) === 0)
    .map((date, i, arr) => ({ date, kg: 70 + (kgPerWeek / 7) * dates.indexOf(date) + (i % 2 ? 0.3 : -0.3) * (arr.length > 1 ? 1 : 0) }));
  return estimateTdee({ days, weights, today });
}

describe('Adaptiver Bedarf', () => {
  it('stabiles Gewicht: Bedarf = Gegessenes', () => {
    const r = scenario(2600, 2500, 0);
    expect(r.ok).toBe(true);
    // ±0,3 kg Tagesschwankung verschiebt die Schätzung nur wenig
    expect(Math.abs(r.observed - 2600)).toBeLessThan(100);
    expect(Math.abs(r.suggestedOffset - 100)).toBeLessThanOrEqual(100);
  });
  it('Zunahme 0,25 kg/Woche bei 2.900 kcal: Bedarf ≈ 2.625 kcal', () => {
    const r = scenario(2900, 2700, 0.25);
    expect(r.ok).toBe(true);
    expect(r.weeklyKg).toBeGreaterThan(0.15);
    expect(r.weeklyKg).toBeLessThan(0.35);
    expect(Math.abs(r.observed - 2625)).toBeLessThan(120);
  });
  it('begrenzt den Vorschlag auf ±600 kcal', () => {
    expect(scenario(4500, 2500, 0).suggestedOffset).toBe(600);
    expect(scenario(1600, 2700, 0).suggestedOffset).toBe(-600);
  });
  it('braucht genug protokollierte Tage', () => {
    const r = scenario(2600, 2500, 0, { logEvery: 3 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('zu-wenige-tage');
  });
  it('braucht genug Wiegungen über mindestens zwei Wochen', () => {
    const r = scenario(2600, 2500, 0, { weighEvery: 7 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('zu-wenig-gewogen');
  });
  it('ignoriert offensichtlich unvollständige Tage', () => {
    const dates = window(28);
    const days: AdaptiveDay[] = dates.map((date, i) => ({ date, kcal: i % 4 === 0 ? 900 : 2600, expected: 2500 }));
    const weights = dates.filter((_, i) => i % 2 === 0).map((date) => ({ date, kg: 70 }));
    const r = estimateTdee({ days, weights, today });
    expect(r.loggedDays).toBe(21);
    expect(r.avgIntake).toBe(2600);
  });
});
