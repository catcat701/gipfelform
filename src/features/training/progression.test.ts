import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INCREMENTS,
  bestsOf,
  epley1RM,
  platesFor,
  recordsFor,
  suggestNext,
  volumeOf,
  warmupSets,
  workingWeight,
} from './progression';

const target = { sets: 3, repsMin: 6, repsMax: 8 };

describe('Gewichtsvorschlag (Double Progression)', () => {
  it('ohne Vorgeschichte: Startgewicht selbst wählen', () => {
    const s = suggestNext(target, [], 'barbell');
    expect(s.kind).toBe('first');
    expect(s.kg).toBeUndefined();
    expect(s.reps).toEqual([6, 6, 6]);
  });

  it('alle Sätze am oberen Ende → +2,5 kg an der Langhantel', () => {
    const s = suggestNext(target, [{ date: '2026-12-01', sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 9 }] }], 'barbell');
    expect(s.kind).toBe('increase');
    expect(s.kg).toBe(62.5);
    expect(s.reps).toEqual([6, 6, 6]);
    expect(s.text).toContain('62,5 kg');
  });

  it('Kurzhantel springt um die eingestellte Stufe, Maschine um 5 kg', () => {
    const hist = [{ date: 'x', sets: [{ kg: 20, reps: 12 }, { kg: 20, reps: 12 }, { kg: 20, reps: 12 }] }];
    const t = { sets: 3, repsMin: 8, repsMax: 12 };
    expect(suggestNext(t, hist, 'dumbbell').kg).toBe(22);
    expect(suggestNext(t, hist, 'machine').kg).toBe(25);
    expect(suggestNext(t, hist, 'dumbbell', { ...DEFAULT_INCREMENTS, dumbbell: 2.5 }).kg).toBe(22.5);
  });

  it('nicht alle oben → gleiches Gewicht, je Satz +1 Wiederholung', () => {
    const s = suggestNext(target, [{ date: 'x', sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 7 }, { kg: 60, reps: 6 }] }], 'barbell');
    expect(s.kind).toBe('repeat');
    expect(s.kg).toBe(60);
    expect(s.reps).toEqual([8, 8, 7]);
  });

  it('Aufwärmsätze mit weniger Gewicht zählen nicht als Arbeitssätze', () => {
    const s = suggestNext(target, [{ date: 'x', sets: [{ kg: 40, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }] }], 'barbell');
    expect(s.kind).toBe('increase');
    expect(s.kg).toBe(62.5);
  });

  it('zweimal unter der Untergrenze → etwa 5 % weniger', () => {
    const bad = { sets: [{ kg: 80, reps: 5 }, { kg: 80, reps: 4 }, { kg: 80, reps: 4 }] };
    const s = suggestNext(target, [{ date: '2', ...bad }, { date: '1', ...bad }], 'barbell');
    expect(s.kind).toBe('decrease');
    expect(s.kg).toBe(75);
  });

  it('einmal unter der Untergrenze reicht noch nicht für weniger Gewicht', () => {
    const s = suggestNext(
      target,
      [
        { date: '2', sets: [{ kg: 80, reps: 5 }, { kg: 80, reps: 5 }, { kg: 80, reps: 5 }] },
        { date: '1', sets: [{ kg: 77.5, reps: 8 }, { kg: 77.5, reps: 8 }, { kg: 77.5, reps: 8 }] },
      ],
      'barbell',
    );
    expect(s.kind).toBe('repeat');
    expect(s.kg).toBe(80);
  });

  it('Klimmzüge: erst Wiederholungen, dann +2,5 kg Zusatzgewicht', () => {
    const t = { sets: 3, repsMin: 6, repsMax: 10 };
    expect(suggestNext(t, [{ date: 'x', sets: [{ kg: 0, reps: 10 }, { kg: 0, reps: 10 }, { kg: 0, reps: 10 }] }], 'bodyweight').kg).toBe(2.5);
    expect(suggestNext(t, [{ date: 'x', sets: [{ kg: 0, reps: 9 }, { kg: 0, reps: 8 }, { kg: 0, reps: 7 }] }], 'bodyweight').reps).toEqual([10, 9, 8]);
  });
});

describe('1RM und Rekorde', () => {
  it('Epley', () => {
    expect(epley1RM(100, 1)).toBe(100);
    expect(epley1RM(100, 10)).toBeCloseTo(133.333, 2);
    expect(epley1RM(0, 10)).toBe(0);
  });
  it('erkennt neue Bestwerte', () => {
    const prev = bestsOf([{ date: 'x', sets: [{ kg: 60, reps: 8 }] }]);
    expect(prev.maxKg).toBe(60);
    expect(recordsFor({ kg: 60, reps: 9 }, prev)).toEqual(['e1rm']);
    expect(recordsFor({ kg: 62.5, reps: 7 }, prev)).toEqual(['e1rm', 'weight']);
    // Schwerer, aber weniger Wiederholungen: nur Gewichtsrekord (62,5 × 6 ≈ 75 < 76)
    expect(recordsFor({ kg: 62.5, reps: 6 }, prev)).toEqual(['weight']);
    expect(recordsFor({ kg: 55, reps: 8 }, prev)).toEqual([]);
  });
  it('der allererste Satz ist kein Rekord', () => {
    expect(recordsFor({ kg: 60, reps: 8 }, bestsOf([]))).toEqual([]);
  });
  it('Volumen und Arbeitsgewicht', () => {
    expect(volumeOf([{ kg: 60, reps: 8 }, { kg: 60, reps: 7 }])).toBe(900);
    expect(workingWeight([{ kg: 40, reps: 5 }, { kg: 60, reps: 0 }, { kg: 55, reps: 8 }])).toBe(55);
    expect(workingWeight([])).toBeUndefined();
  });
});

describe('Scheibenrechner', () => {
  it('verteilt 100 kg auf 20er-Stange: je Seite 25 + 15', () => {
    expect(platesFor(100)).toEqual({ perSide: [25, 15], total: 100, rest: 0 });
  });
  it('62,5 kg: 20 + 1,25 pro Seite', () => {
    expect(platesFor(62.5).perSide).toEqual([20, 1.25]);
  });
  it('meldet, was nicht aufgeht', () => {
    const r = platesFor(61, 20, [20, 10, 5, 2.5]);
    expect(r.total).toBe(60);
    expect(r.rest).toBe(1);
  });
  it('leere Stange', () => {
    expect(platesFor(20).perSide).toEqual([]);
    expect(platesFor(15).total).toBe(20);
  });
});

describe('Aufwärmrechner', () => {
  it('Langhantel 100 kg: Stange, 40 %, 60 %, 80 %', () => {
    expect(warmupSets(100, 'total', 'barbell')).toEqual([
      { kg: 20, reps: 10 },
      { kg: 40, reps: 5 },
      { kg: 60, reps: 3 },
      { kg: 80, reps: 2 },
    ]);
  });
  it('leichte Langhantel: keine Sätze unter der Stange', () => {
    expect(warmupSets(40, 'total', 'barbell')).toEqual([{ kg: 20, reps: 10 }, { kg: 25, reps: 3 }, { kg: 32.5, reps: 2 }]);
  });
  it('Kurzhantel: 50 % und 75 %', () => {
    expect(warmupSets(24, 'perHand', 'dumbbell')).toEqual([{ kg: 12, reps: 8 }, { kg: 18, reps: 4 }]);
  });
});
