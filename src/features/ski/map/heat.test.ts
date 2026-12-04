import { describe, expect, it } from 'vitest';
import { heatCap, heatCells } from './heat';

describe('Heatmap-Zellen', () => {
  const at = (lat: number, lon: number, t: number) => ({ t, lat, lon });
  it('zählt Stillstand in einer Zelle nur einmal', () => {
    const standing = Array.from({ length: 600 }, (_, i) => at(47.4, 10.3, i * 1000));
    expect(heatCells([standing])).toEqual([[expect.any(Number), expect.any(Number), 1]]);
  });
  it('zählt jede Durchfahrt und jeden Tag', () => {
    const pass = [at(47.4, 10.3, 0), at(47.401, 10.3, 1000)];
    const back = [...pass, at(47.4, 10.3, 2000)];
    const cells = heatCells([back, pass]);
    const start = cells.find((c) => Math.abs(c[1] - 47.4) < 1e-4)!;
    expect(start[2]).toBe(3);
  });
  it('kappt Ausreißer für die Farbskala', () => {
    const pts = Array.from({ length: 100 }, (_, i) => [0, 0, i < 99 ? 3 : 500] as [number, number, number]);
    expect(heatCap(pts)).toBe(3);
  });
});
