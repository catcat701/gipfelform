import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import {
  addWater,
  clearSampleData,
  currentAge,
  defaultProfileInput,
  loadDay,
  loadSampleData,
  saveProfile,
  setDayType,
  targetsForDay,
} from './store';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('Tagesdaten', () => {
  it('summiert Wasser und erkennt den Tagestyp', async () => {
    await addWater(250, '2026-12-03');
    await addWater(500, '2026-12-03');
    let day = await loadDay('2026-12-03');
    expect(day.waterMl).toBe(750);
    expect(day.dayType).toBe('rest');

    await db.workouts.add({ date: '2026-12-03', dayId: 'push', dayName: 'Push', status: 'done', startedAt: 1, pausedMs: 0, durationMin: 45, exercises: [] });
    day = await loadDay('2026-12-03');
    expect(day.dayType).toBe('training');

    await setDayType('2026-12-03', 'ski');
    day = await loadDay('2026-12-03');
    expect(day.dayType).toBe('ski');
    await setDayType('2026-12-03', undefined);
    expect((await loadDay('2026-12-03')).dayType).toBe('training');
  });

  it('nutzt die echte Trainingsdauer und manuelle Ziele', async () => {
    await saveProfile({ ...defaultProfileInput(), sex: 'male', age: 30, heightCm: 180, weightKg: 80 });
    const profile = (await db.profile.get('me'))!;
    const training = targetsForDay(profile, {
      dayType: 'training',
      workouts: [{ date: 'x', dayId: 'push', dayName: 'Push', status: 'done', startedAt: 0, pausedMs: 0, durationMin: 45, exercises: [] }],
    });
    expect(training.kcal).toBe(3310);
    await saveProfile({ ...defaultProfileInput(), manualTargets: { rest: { kcal: 2500, proteinG: 150, fatG: 70, carbsG: 290 } } });
    const p2 = (await db.profile.get('me'))!;
    expect(targetsForDay(p2, { dayType: 'rest', workouts: [] }).kcal).toBe(2500);
  });
});

describe('Alter', () => {
  it('wird jährlich fortgeschrieben', () => {
    expect(currentAge({ age: 30, ageSetOn: '2026-12-03' }, '2027-12-03')).toBe(31);
    expect(currentAge({ age: 30, ageSetOn: '2026-12-03' }, '2027-06-01')).toBe(30);
  });
});

describe('Beispieldaten', () => {
  it('lassen sich laden und vollständig entfernen, echte Daten bleiben', async () => {
    await addWater(300, '2026-12-03');
    await loadSampleData('2026-12-03');
    expect(await db.workouts.count()).toBeGreaterThan(10);
    await clearSampleData();
    expect(await db.workouts.count()).toBe(0);
    expect(await db.water.count()).toBe(1);
  });
});
