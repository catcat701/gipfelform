/**
 * Ernährung: Einträge anlegen/ändern, Mahlzeiten kopieren, Favoriten,
 * eigene Lebensmittel, Rezepte – und der Suchindex inklusive allem davon.
 */
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type CustomFood, type FoodEntry, type FoodStat, type StoredRecipe } from '../../core/db';
import type { DayKey } from '../../core/dates';
import { buildIndex, loadBls, withExtra, type FoodIndex, type UsageInfo } from './foodDb';
import { recipePer100, scaleNutrients, type FoodItem, type Recipe } from './foodTypes';

// ---------- Suchindex ----------

let baseIndex: FoodIndex | null = null;
let basePromise: Promise<FoodIndex> | null = null;

function loadBaseIndex(): Promise<FoodIndex> {
  basePromise ??= loadBls().then((file) => (baseIndex = buildIndex(file)));
  return basePromise;
}

export function customToItem(c: CustomFood): FoodItem {
  return { ...c, key: `custom:${c.id}`, source: 'custom' };
}

export function recipeToItem(r: StoredRecipe): FoodItem {
  const total = r.cookedGrams && r.cookedGrams > 0 ? r.cookedGrams : r.ingredients.reduce((s, i) => s + i.grams, 0);
  const portion = r.servings > 0 ? Math.round(total / r.servings) : total;
  return {
    key: `recipe:${r.id}`,
    name: r.name,
    detail: `Rezept · ${r.ingredients.length} Zutaten`,
    source: 'recipe',
    per100: recipePer100(r),
    portions: [
      { label: '1 Portion', grams: portion },
      { label: '100 g', grams: 100 },
    ],
  };
}

/** Suchindex: BLS + eigene Lebensmittel + Rezepte + gescannte Produkte. */
export function useFoodIndex(): FoodIndex | null {
  const [base, setBase] = useState<FoodIndex | null>(baseIndex);
  useEffect(() => {
    if (base) return;
    let alive = true;
    void loadBaseIndex().then((i) => alive && setBase(i));
    return () => {
      alive = false;
    };
  }, [base]);
  const extra = useLiveQuery(async () => {
    const [custom, recipes, products] = await Promise.all([db.customFoods.toArray(), db.recipes.toArray(), db.productCache.toArray()]);
    return [
      ...custom.map(customToItem),
      ...recipes.map(recipeToItem),
      ...products.flatMap((p) => (p.item ? [p.item] : [])),
    ];
  }, []);
  return useMemo(() => (base && extra ? withExtra(base, extra) : base), [base, extra]);
}

export function useUsage(): Map<string, UsageInfo> {
  const stats = useLiveQuery(() => db.foodStats.toArray(), []);
  return useMemo(() => new Map((stats ?? []).map((s) => [s.foodKey, { count: s.count, ...(s.favorite ? { favorite: true } : {}) }])), [stats]);
}

export function useRecentStats(limit = 15): FoodStat[] {
  return useLiveQuery(() => db.foodStats.orderBy('lastUsed').reverse().limit(limit).toArray(), [limit]) ?? [];
}

export function useFavoriteStats(): FoodStat[] {
  return useLiveQuery(async () => (await db.foodStats.toArray()).filter((s) => s.favorite).sort((a, b) => a.name.localeCompare(b.name, 'de')), []) ?? [];
}

// ---------- Einträge ----------

export function entryFor(date: DayKey, meal: string, item: FoodItem, grams: number, at = Date.now()): FoodEntry {
  const n = scaleNutrients(item.per100, grams);
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    date,
    meal,
    name: item.brand ? `${item.name} (${item.brand})` : item.name,
    foodKey: item.key,
    grams: Math.round(grams),
    kcal: Math.round(n.kcal),
    proteinG: r1(n.proteinG),
    carbsG: r1(n.carbsG),
    fatG: r1(n.fatG),
    ...(n.fiberG !== undefined ? { fiberG: r1(n.fiberG) } : {}),
    ...(n.sugarG !== undefined ? { sugarG: r1(n.sugarG) } : {}),
    ...(n.saltG !== undefined ? { saltG: Math.round(n.saltG * 100) / 100 } : {}),
    at,
  };
}

async function bumpStat(item: FoodItem, grams: number): Promise<void> {
  const existing = await db.foodStats.get(item.key);
  await db.foodStats.put({
    foodKey: item.key,
    name: item.name,
    count: (existing?.count ?? 0) + 1,
    lastUsed: Date.now(),
    lastGrams: Math.round(grams),
    ...(existing?.favorite ? { favorite: 1 as const } : {}),
  });
}

export async function logFood(date: DayKey, meal: string, item: FoodItem, grams: number): Promise<number> {
  const id = (await db.foodEntries.add(entryFor(date, meal, item, grams))) as number;
  await bumpStat(item, grams);
  return id;
}

export async function logMany(date: DayKey, meal: string, items: { item: FoodItem; grams: number }[]): Promise<number[]> {
  const ids: number[] = [];
  const now = Date.now();
  for (const [i, x] of items.entries()) {
    ids.push((await db.foodEntries.add(entryFor(date, meal, x.item, x.grams, now + i))) as number);
    await bumpStat(x.item, x.grams);
  }
  return ids;
}

/** Menge ändern: Nährwerte werden anteilig umgerechnet. */
export async function updateEntryGrams(entry: FoodEntry, grams: number): Promise<void> {
  if (!entry.id || entry.grams <= 0) return;
  const f = grams / entry.grams;
  const r1 = (v: number) => Math.round(v * f * 10) / 10;
  await db.foodEntries.update(entry.id, {
    grams: Math.round(grams),
    kcal: Math.round(entry.kcal * f),
    proteinG: r1(entry.proteinG),
    carbsG: r1(entry.carbsG),
    fatG: r1(entry.fatG),
    ...(entry.fiberG !== undefined ? { fiberG: r1(entry.fiberG) } : {}),
    ...(entry.sugarG !== undefined ? { sugarG: r1(entry.sugarG) } : {}),
    ...(entry.saltG !== undefined ? { saltG: Math.round(entry.saltG * f * 100) / 100 } : {}),
  });
}

export async function moveEntry(entry: FoodEntry, meal: string): Promise<void> {
  if (entry.id) await db.foodEntries.update(entry.id, { meal });
}

export async function deleteEntry(id: number): Promise<void> {
  await db.foodEntries.delete(id);
}

export async function restoreEntry(entry: FoodEntry): Promise<void> {
  await db.foodEntries.put(entry);
}

/** Einträge eines Tages (optional nur einer Mahlzeit) auf einen anderen Tag/eine andere Mahlzeit kopieren. */
export async function copyEntries(fromDate: DayKey, toDate: DayKey, opts: { meal?: string; toMeal?: string } = {}): Promise<number> {
  const src = (await db.foodEntries.where('date').equals(fromDate).sortBy('at')).filter((e) => !opts.meal || e.meal === opts.meal);
  const now = Date.now();
  await db.foodEntries.bulkAdd(
    src.map(({ id: _id, sample: _s, ...e }, i) => ({ ...e, date: toDate, meal: opts.toMeal ?? e.meal, at: now + i })),
  );
  return src.length;
}

export async function deleteMeal(date: DayKey, meal: string): Promise<FoodEntry[]> {
  const items = (await db.foodEntries.where('date').equals(date).toArray()).filter((e) => e.meal === meal);
  await db.foodEntries.bulkDelete(items.map((e) => e.id!));
  return items;
}

export async function toggleFavorite(item: FoodItem): Promise<boolean> {
  const s = await db.foodStats.get(item.key);
  const fav = !s?.favorite;
  await db.foodStats.put({
    foodKey: item.key,
    name: item.name,
    count: s?.count ?? 0,
    lastUsed: s?.lastUsed ?? 0,
    lastGrams: s?.lastGrams ?? 100,
    ...(fav ? { favorite: 1 as const } : {}),
  });
  return fav;
}

// ---------- Eigene Lebensmittel und Rezepte ----------

export async function saveCustomFood(item: Omit<FoodItem, 'key' | 'source'> & { id?: number }): Promise<FoodItem> {
  const { id, ...rest } = item;
  const row: CustomFood = { ...rest, key: '', source: 'custom', ...(id ? { id } : {}) };
  const newId = (await db.customFoods.put(row)) as number;
  const saved = { ...row, id: newId };
  await db.customFoods.update(newId, { key: `custom:${newId}` });
  return customToItem(saved);
}

export async function saveRecipe(recipe: Recipe & { id?: number }): Promise<FoodItem> {
  const id = (await db.recipes.put(recipe)) as number;
  return recipeToItem({ ...recipe, id });
}

export function useRecipes(): StoredRecipe[] {
  return useLiveQuery(() => db.recipes.orderBy('name').toArray(), []) ?? [];
}

export function useCustomFoods(): CustomFood[] {
  return useLiveQuery(() => db.customFoods.orderBy('name').toArray(), []) ?? [];
}
