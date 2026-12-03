import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  bmrMifflin,
  goalAdjustmentKcal,
  macrosFor,
  maintenanceKcal,
  proteinPerKgFor,
  skiExtraKcal,
  targetsByDayType,
  targetsFor,
  trainingKcal,
  type BodyData,
  type TargetSettings,
} from './targets';

// Neutrale Beispielpersonen – bewusst NICHT die echten Daten des Nutzers.
const anton: BodyData = { sex: 'male', age: 30, heightCm: 180, weightKg: 80 };
const berta: BodyData = { sex: 'female', age: 25, heightCm: 165, weightKg: 60 };
const gain: TargetSettings = { ...DEFAULT_SETTINGS, activity: 'moderate', goal: 'gain', ratePctPerWeek: 0.25 };

describe('Grundumsatz (Mifflin-St-Jeor)', () => {
  it('rechnet für Männer mit +5', () => {
    expect(bmrMifflin(anton)).toBeCloseTo(1780, 6);
  });
  it('rechnet für Frauen mit −161', () => {
    expect(bmrMifflin(berta)).toBeCloseTo(1345.25, 6);
  });
});

describe('Erhaltung und Ziel', () => {
  it('multipliziert mit dem Alltagsfaktor ohne Sport', () => {
    expect(maintenanceKcal(anton, 'moderate')).toBeCloseTo(2848, 6);
    expect(maintenanceKcal(anton, 'sedentary')).toBeCloseTo(2314, 6);
  });
  it('setzt +0,25 % pro Woche in kcal pro Tag um (7.700 kcal/kg)', () => {
    expect(goalAdjustmentKcal('gain', 0.25, 80)).toBeCloseTo(220, 6);
    expect(goalAdjustmentKcal('lose_moderate', 0.5, 80)).toBeCloseTo(-440, 6);
    expect(goalAdjustmentKcal('maintain', 0.5, 80)).toBe(0);
  });
});

describe('Zusatzverbrauch', () => {
  it('Krafttraining: (MET − 1) × kg × h', () => {
    expect(trainingKcal(80, 60)).toBeCloseTo(320, 6);
    expect(trainingKcal(80, 45)).toBeCloseTo(240, 6);
    expect(trainingKcal(80, 0)).toBe(0);
  });
  it('Skitag: Brutto minus ohnehin anfallende Alltagsbewegung', () => {
    // Brutto 1.220 kcal, Alltag (1,6 − 1,1) × 1.780 / 16 × 7 h = 389,4 kcal
    expect(skiExtraKcal(anton, 'moderate')).toBeCloseTo(830.625, 3);
  });
  it('ein ruhigerer Skitag ergibt weniger', () => {
    const short = skiExtraKcal(anton, 'moderate', { downhillH: 1, liftH: 1, queueH: 0.25, breakH: 1, walkH: 0.25 });
    expect(short).toBeLessThan(skiExtraKcal(anton, 'moderate'));
    expect(short).toBeGreaterThan(0);
  });
});

describe('Makros', () => {
  it('Protein fest pro kg, Fett 25 %, Rest Kohlenhydrate', () => {
    expect(macrosFor(3070, 80, 1.8, 0.25)).toEqual({ proteinG: 144, fatG: 85, carbsG: 432 });
  });
  it('Kalorien aus Makros treffen das Ziel auf wenige kcal genau', () => {
    const m = macrosFor(2830, 70, 1.8, 0.25);
    const kcal = m.proteinG * 4 + m.fatG * 9 + m.carbsG * 4;
    expect(Math.abs(kcal - 2830)).toBeLessThanOrEqual(6);
  });
  it('Protein automatisch: 2,0 g/kg beim Abnehmen, sonst 1,8 g/kg', () => {
    expect(proteinPerKgFor({ proteinPerKg: 'auto', goal: 'lose_moderate' })).toBe(2.0);
    expect(proteinPerKgFor({ proteinPerKg: 'auto', goal: 'gain' })).toBe(1.8);
    expect(proteinPerKgFor({ proteinPerKg: 2.2, goal: 'gain' })).toBe(2.2);
  });
});

describe('Tagesziele je Tagestyp', () => {
  it('Ruhetag = Erhaltung + Aufbau-Zuschlag, auf 10 kcal gerundet', () => {
    const t = targetsFor(anton, gain, 'rest');
    expect(t.kcal).toBe(3070);
    expect(t.proteinG).toBe(144);
    expect(t.waterMl).toBe(2500);
  });
  it('Trainingstag legt das Training obendrauf', () => {
    expect(targetsFor(anton, gain, 'training').kcal).toBe(3390);
    expect(targetsFor(anton, gain, 'training', { trainingMin: 45 }).kcal).toBe(3310);
  });
  it('Skitag nutzt gemessenen Mehrverbrauch, sonst den typischen Tag', () => {
    expect(targetsFor(anton, gain, 'ski').kcal).toBe(3900);
    expect(targetsFor(anton, gain, 'ski', { skiExtraKcal: 500 }).kcal).toBe(3570);
    expect(targetsFor(anton, gain, 'ski').waterMl).toBe(3000);
  });
  it('Protein bleibt an allen Tagen gleich, Mehrbedarf geht in Kohlenhydrate und Fett', () => {
    const all = targetsByDayType(anton, gain);
    expect(all.rest.proteinG).toBe(all.ski.proteinG);
    expect(all.ski.carbsG).toBeGreaterThan(all.training.carbsG);
    expect(all.training.carbsG).toBeGreaterThan(all.rest.carbsG);
  });
  it('Abnehmen senkt das Ziel unter die Erhaltung', () => {
    const lose: TargetSettings = { ...gain, goal: 'lose_moderate', ratePctPerWeek: 0.5 };
    expect(targetsFor(berta, lose, 'rest').kcal).toBeLessThan(maintenanceKcal(berta, 'moderate'));
  });
});
