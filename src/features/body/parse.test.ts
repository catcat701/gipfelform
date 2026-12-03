import { describe, expect, it } from 'vitest';
import { isPlausibleWeight, parseDecimal } from './useWeightPrompt';

describe('Dezimal-Eingabe', () => {
  it('versteht Komma und Punkt', () => {
    expect(parseDecimal('65,4')).toBe(65.4);
    expect(parseDecimal(' 65.4 ')).toBe(65.4);
    expect(parseDecimal('70')).toBe(70);
  });
  it('lehnt Unsinn ab', () => {
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('abc')).toBeUndefined();
    expect(parseDecimal('6,5,4')).toBeUndefined();
    expect(parseDecimal('-3')).toBeUndefined();
  });
  it('prüft plausible Gewichte', () => {
    expect(isPlausibleWeight(65)).toBe(true);
    expect(isPlausibleWeight(12)).toBe(false);
  });
});
