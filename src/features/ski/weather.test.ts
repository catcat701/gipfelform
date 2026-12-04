import { describe, expect, it } from 'vitest';
import { parseForecast, weatherText } from './weather';

describe('Wettervorhersage (Open-Meteo)', () => {
  it('liest die Tageswerte', () => {
    const f = parseForecast(
      'nebelhorn',
      {
        elevation: 1930,
        daily: {
          time: ['2027-01-10', '2027-01-11'],
          weathercode: [71, 0],
          temperature_2m_max: [-3.4, -1.2],
          temperature_2m_min: [-9.6, -8],
          snowfall_sum: [12.34, 0],
          windspeed_10m_max: [31.2, 12],
        },
      },
      1000,
    );
    expect(f).toMatchObject({ areaId: 'nebelhorn', fetchedAt: 1000, elevation: 1930 });
    expect(f.days[0]).toEqual({ date: '2027-01-10', code: 71, tMax: -3, tMin: -10, snowCm: 12.3, windMax: 31 });
  });
  it('lehnt leere Antworten ab', () => {
    expect(() => parseForecast('nebelhorn', {}, 0)).toThrow();
  });
  it('übersetzt Wettercodes', () => {
    expect(weatherText(0)).toBe('Sonnig');
    expect(weatherText(73)).toBe('Schneefall');
    expect(weatherText(45)).toBe('Nebel');
  });
});
