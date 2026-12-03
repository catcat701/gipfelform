import { describe, expect, it } from 'vitest';
import { PLAN, dayById, estimatedMinutes, nextTrainingDay, setsOfDay, weeklySetsByMuscle } from './plan';
import { findExercise } from './library';

describe('Freigegebener Plan', () => {
  it('hat die vier Tage in der vereinbarten Reihenfolge', () => {
    expect(PLAN.map((d) => d.name)).toEqual(['Push', 'Pull', 'Beine', 'Oberkörper']);
  });

  it('kennt jede Übung und hat gültige Bereiche', () => {
    for (const day of PLAN) {
      for (const e of day.exercises) {
        expect(findExercise(e.exerciseId), e.exerciseId).toBeDefined();
        expect(e.repsMin).toBeLessThanOrEqual(e.repsMax);
        expect(e.sets).toBeGreaterThan(0);
        expect(e.restSec).toBeGreaterThanOrEqual(60);
      }
    }
  });

  it('ergibt die vereinbarten harten Sätze pro Woche', () => {
    expect(weeklySetsByMuscle()).toEqual({
      Brust: 12,
      Rücken: 14,
      Schultern: 12,
      Bizeps: 8,
      Trizeps: 8,
      Beine: 10,
      Waden: 3,
      Bauch: 4,
    });
  });

  it('passt jede Einheit in etwa 55–60 Minuten', () => {
    for (const day of PLAN) {
      const min = estimatedMinutes(day);
      expect(min, day.name).toBeGreaterThanOrEqual(50);
      expect(min, day.name).toBeLessThanOrEqual(60);
    }
    expect(setsOfDay(dayById('push'))).toBe(17);
  });

  it('der Supersatz am Oberkörper-Tag spart eine Pausenrunde', () => {
    const upper = dayById('upper');
    const withoutSuperset = { ...upper, exercises: upper.exercises.map(({ superset: _s, ...e }) => e) };
    expect(estimatedMinutes(upper)).toBeLessThan(estimatedMinutes(withoutSuperset));
  });

  it('schlägt die nächste Einheit reihum vor', () => {
    expect(nextTrainingDay(undefined).id).toBe('push');
    expect(nextTrainingDay('push').id).toBe('pull');
    expect(nextTrainingDay('legs').id).toBe('upper');
    expect(nextTrainingDay('upper').id).toBe('push');
  });
});
