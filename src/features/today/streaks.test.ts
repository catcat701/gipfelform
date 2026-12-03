import { describe, expect, it } from 'vitest';
import { dayStreak, resolveDayType, targetHits, weekStreak } from './streaks';

describe('Tages-Serie', () => {
  const days = new Set(['2026-12-01', '2026-12-02', '2026-12-03']);
  it('zählt bis heute', () => {
    expect(dayStreak(days, '2026-12-03')).toBe(3);
  });
  it('reißt nicht, solange heute noch läuft', () => {
    expect(dayStreak(days, '2026-12-04')).toBe(3);
  });
  it('reißt nach einem ganzen Tag ohne Eintrag', () => {
    expect(dayStreak(days, '2026-12-05')).toBe(0);
  });
});

describe('Wochen-Serie Training', () => {
  // Mo 2026-11-16 … So 2026-11-22, Mo 2026-11-23 …, Mo 2026-11-30 …
  const dates = [
    '2026-11-16', '2026-11-18', '2026-11-20',
    '2026-11-23', '2026-11-25', '2026-11-27', '2026-11-28',
    '2026-11-30', '2026-12-02',
  ];
  it('zählt volle Wochen; die laufende Woche bricht die Serie nicht', () => {
    expect(weekStreak(dates, '2026-12-03')).toBe(2);
  });
  it('zählt die laufende Woche mit, sobald sie das Ziel erreicht', () => {
    expect(weekStreak([...dates, '2026-12-03'], '2026-12-03')).toBe(3);
  });
  it('eine schwache Woche beendet die Serie', () => {
    expect(weekStreak(['2026-11-16', '2026-11-30', '2026-12-01', '2026-12-02'], '2026-12-03')).toBe(1);
  });
});

describe('Zieltreffer', () => {
  it('zählt Tage mit mindestens 95 % des Ziels', () => {
    const protein = new Map([
      ['2026-12-03', 120],
      ['2026-12-02', 112],
      ['2026-12-01', 90],
    ]);
    expect(targetHits(protein, () => 117, '2026-12-03', 3)).toBe(2);
  });
});

describe('Tagestyp', () => {
  it('Skiaufzeichnung schlägt Training, manuelle Wahl schlägt alles', () => {
    expect(resolveDayType({ hasSki: false, hasWorkout: false })).toBe('rest');
    expect(resolveDayType({ hasSki: false, hasWorkout: true })).toBe('training');
    expect(resolveDayType({ hasSki: true, hasWorkout: true })).toBe('ski');
    expect(resolveDayType({ override: 'rest', hasSki: true, hasWorkout: true })).toBe('rest');
  });
});
