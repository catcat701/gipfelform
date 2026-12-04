import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../core/db';
import { copyEntries, deleteMeal, entryFor, logFood, saveCustomFood, saveRecipe, toggleFavorite, updateEntryGrams } from './foodStore';
import type { FoodItem } from './foodTypes';

const apfel: FoodItem = { key: 'bls:F110100', name: 'Apfel', source: 'bls', per100: { kcal: 58, proteinG: 0.3, carbsG: 12.4, fatG: 0.2, fiberG: 2.3 } };

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('Ernährungs-Einträge', () => {
  it('rechnet Nährwerte für die Menge', () => {
    expect(entryFor('2026-12-03', 'Snacks', apfel, 150)).toMatchObject({ grams: 150, kcal: 87, carbsG: 18.6, fiberG: 3.5 });
  });

  it('merkt sich Häufigkeit und letzte Menge, Favoriten lassen sich umschalten', async () => {
    await logFood('2026-12-03', 'Snacks', apfel, 150);
    await logFood('2026-12-03', 'Abend', apfel, 120);
    const s = await db.foodStats.get('bls:F110100');
    expect(s).toMatchObject({ count: 2, lastGrams: 120 });
    expect(await toggleFavorite(apfel)).toBe(true);
    expect((await db.foodStats.get('bls:F110100'))?.favorite).toBe(1);
    expect(await toggleFavorite(apfel)).toBe(false);
    expect((await db.foodStats.get('bls:F110100'))?.count).toBe(2);
  });

  it('Menge ändern rechnet anteilig um', async () => {
    const id = await logFood('2026-12-03', 'Snacks', apfel, 100);
    await updateEntryGrams((await db.foodEntries.get(id))!, 200);
    expect(await db.foodEntries.get(id)).toMatchObject({ grams: 200, kcal: 116, carbsG: 24.8 });
  });

  it('kopiert gestern und einzelne Mahlzeiten', async () => {
    await logFood('2026-12-02', 'Mittag', apfel, 100);
    await logFood('2026-12-02', 'Abend', apfel, 200);
    expect(await copyEntries('2026-12-02', '2026-12-03')).toBe(2);
    expect(await copyEntries('2026-12-02', '2026-12-03', { meal: 'Abend', toMeal: 'Snacks' })).toBe(1);
    const today = await db.foodEntries.where('date').equals('2026-12-03').toArray();
    expect(today.map((e) => e.meal).sort()).toEqual(['Abend', 'Mittag', 'Snacks']);
    const removed = await deleteMeal('2026-12-03', 'Snacks');
    expect(removed).toHaveLength(1);
  });

  it('eigene Lebensmittel und Rezepte bekommen Schlüssel und Portionen', async () => {
    const own = await saveCustomFood({ name: 'Whey Vanille', per100: { kcal: 380, proteinG: 75, carbsG: 8, fatG: 6 }, portions: [{ label: '1 Messlöffel', grams: 30 }] });
    expect(own.key).toMatch(/^custom:\d+$/);
    const recipe = await saveRecipe({
      name: 'Overnight Oats',
      servings: 2,
      ingredients: [
        { foodKey: 'bls:C133000', name: 'Haferflocken', grams: 100, per100: { kcal: 348, proteinG: 13.2, carbsG: 53.3, fatG: 6.7 } },
        { foodKey: 'bls:M111200', name: 'Milch', grams: 300, per100: { kcal: 44, proteinG: 3.4, carbsG: 4.8, fatG: 1.5 } },
      ],
      at: 0,
    });
    expect(recipe.key).toMatch(/^recipe:\d+$/);
    expect(recipe.portions?.[0]).toEqual({ label: '1 Portion', grams: 200 });
    expect(recipe.per100.kcal).toBeCloseTo((348 + 132) / 4, 5);
  });
});
