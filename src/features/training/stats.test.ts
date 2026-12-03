import { describe, expect, it } from 'vitest';
import { generateSampleData } from '../../dev/sampleData';
import { exerciseOverview, exerciseProgress, trainingCalendar, weeklyActualSets } from './stats';

const data = generateSampleData('2026-12-03');

describe('Trainings-Auswertung', () => {
  it('Verlauf je Übung ist zeitlich sortiert und steigt mit der Progression', () => {
    const p = exerciseProgress(data.workouts, 'bench-press');
    expect(p.length).toBeGreaterThanOrEqual(4);
    expect(p.map((x) => x.at)).toEqual([...p.map((x) => x.at)].sort((a, b) => a - b));
    expect(p[p.length - 1]!.e1rm).toBeGreaterThanOrEqual(p[0]!.e1rm);
    expect(p[0]!.topKg).toBe(50);
  });

  it('Übersicht listet trainierte Übungen mit Bestwert', () => {
    const o = exerciseOverview(data.workouts);
    expect(o.length).toBeGreaterThan(15);
    const bench = o.find((x) => x.exerciseId === 'bench-press')!;
    expect(bench.name).toBe('Bankdrücken (Langhantel)');
    expect(bench.bestE1rm).toBeGreaterThan(60);
  });

  it('Wochenvolumen zählt erledigte Sätze je Muskelgruppe', () => {
    const week = weeklyActualSets(data.workouts, '2026-11-23');
    expect(Object.values(week).reduce((a, b) => a + b, 0)).toBeGreaterThan(30);
    expect(week['Brust']).toBeGreaterThan(0);
  });

  it('Kalender: 12 Wochen bis heute, Trainingstage haben Sätze', () => {
    const cal = trainingCalendar(data.workouts, '2026-12-03');
    expect(cal[0]!.date).toBe('2026-09-14');
    expect(cal[cal.length - 1]!.date).toBe('2026-12-03');
    expect(cal.filter((d) => d.workouts > 0).length).toBe(data.workouts.filter((w) => w.date >= '2026-09-14').length);
  });
});
