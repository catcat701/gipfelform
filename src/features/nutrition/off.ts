/**
 * Produkte über den Barcode bei Open Food Facts nachschlagen (kostenlos, ohne
 * Schlüssel; Daten unter ODbL). Jedes Ergebnis wird lokal gespeichert – beim
 * nächsten Scan klappt es auch ohne Netz.
 */
import { db, getSetting } from '../../core/db';
import type { FoodItem, Portion } from './foodTypes';

interface OffProduct {
  product_name?: string;
  product_name_de?: string;
  generic_name_de?: string;
  brands?: string;
  quantity?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

const n = (v: unknown): number | undefined => {
  const x = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : undefined;
  return x !== undefined && Number.isFinite(x) ? x : undefined;
};

/** Gültige EAN-8/EAN-13/UPC-A-Prüfziffer? */
export function isValidBarcode(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Open-Food-Facts-Antwort in ein Lebensmittel übersetzen (oder `null`, wenn Nährwerte fehlen). */
export function mapOffProduct(barcode: string, p: OffProduct): FoodItem | null {
  const nm = p.nutriments ?? {};
  let kcal = n(nm['energy-kcal_100g']);
  if (kcal === undefined) {
    const kj = n(nm['energy-kj_100g']) ?? n(nm['energy_100g']);
    if (kj !== undefined) kcal = kj / 4.184;
  }
  const proteinG = n(nm['proteins_100g']);
  const carbsG = n(nm['carbohydrates_100g']);
  const fatG = n(nm['fat_100g']);
  if (kcal === undefined || proteinG === undefined || carbsG === undefined || fatG === undefined) return null;
  const name = (p.product_name_de || p.product_name || p.generic_name_de || '').trim();
  const brand = p.brands?.split(',')[0]?.trim();
  const portions: Portion[] = [];
  const serving = n(p.serving_quantity);
  if (serving && serving > 0) portions.push({ label: `1 Portion${p.serving_size ? ` (${p.serving_size})` : ''}`, grams: serving });
  const pack = /(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i.exec(p.quantity ?? '');
  if (pack) portions.push({ label: `1 Packung (${pack[0]})`, grams: Number(pack[1]!.replace(',', '.')) });
  portions.push({ label: '100 g', grams: 100 });
  const fiber = n(nm['fiber_100g']);
  const sugar = n(nm['sugars_100g']);
  const salt = n(nm['salt_100g']);
  return {
    key: `off:${barcode}`,
    name: name || `Produkt ${barcode}`,
    ...(brand ? { brand } : {}),
    source: 'off',
    per100: {
      kcal: Math.round(kcal),
      proteinG,
      carbsG,
      fatG,
      ...(fiber !== undefined ? { fiberG: fiber } : {}),
      ...(sugar !== undefined ? { sugarG: sugar } : {}),
      ...(salt !== undefined ? { saltG: salt } : {}),
    },
    portions,
    ...(/ml\b/i.test(p.quantity ?? '') ? { liquid: true } : {}),
  };
}

export type LookupResult =
  | { status: 'found'; item: FoodItem; fromCache: boolean }
  | { status: 'unknown' }
  | { status: 'offline' };

/** Erst im lokalen Speicher, dann online nachschlagen. */
/** Einstellung: Barcodes online bei Open Food Facts nachschlagen (Standard: an). */
export const OFF_SETTING = 'nutrition.off.enabled';

export async function lookupBarcode(barcode: string): Promise<LookupResult> {
  const cached = await db.productCache.get(barcode);
  if (cached) return cached.item ? { status: 'found', item: cached.item, fromCache: true } : { status: 'unknown' };
  if (!(await getSetting(OFF_SETTING, true))) return { status: 'offline' };
  try {
    const fields = 'product_name,product_name_de,generic_name_de,brands,quantity,serving_size,serving_quantity,nutriments';
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`);
    if (res.status === 404) {
      await db.productCache.put({ barcode, item: null, fetchedAt: Date.now() });
      return { status: 'unknown' };
    }
    if (!res.ok) return { status: 'offline' };
    const json = (await res.json()) as { status?: number; product?: OffProduct };
    const item = json.status === 1 && json.product ? mapOffProduct(barcode, json.product) : null;
    await db.productCache.put({ barcode, item, fetchedAt: Date.now() });
    return item ? { status: 'found', item, fromCache: false } : { status: 'unknown' };
  } catch {
    return { status: 'offline' };
  }
}
