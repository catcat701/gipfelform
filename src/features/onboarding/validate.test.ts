import { describe, expect, it } from 'vitest';
import { isValidBody, rateOptions, validateBody } from './validate';

describe('Körperdaten prüfen', () => {
  it('akzeptiert normale Werte', () => {
    expect(isValidBody({ age: 30, heightCm: 180, weightKg: 80 })).toBe(true);
  });
  it('meldet unplausible Werte einzeln', () => {
    expect(validateBody({ age: 9, heightCm: 180, weightKg: 80 })).toEqual({ age: 'Alter zwischen 14 und 99 Jahren' });
    expect(Object.keys(validateBody({ age: NaN, heightCm: 50, weightKg: 400 }))).toEqual(['age', 'heightCm', 'weightKg']);
  });
});

describe('Tempo-Optionen', () => {
  it('passen zum Ziel', () => {
    expect(rateOptions('gain').map((o) => o.value)).toEqual([0.25, 0.5]);
    expect(rateOptions('lose_moderate')).toHaveLength(3);
    expect(rateOptions('maintain')).toEqual([]);
  });
});
