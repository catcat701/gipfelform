import { describe, expect, it } from 'vitest';
import { isValidBarcode, mapOffProduct } from './off';

describe('Open Food Facts', () => {
  it('prüft Barcodes über die Prüfziffer', () => {
    expect(isValidBarcode('4006381333931')).toBe(true);
    expect(isValidBarcode('4006381333932')).toBe(false);
    expect(isValidBarcode('96385074')).toBe(true);
    expect(isValidBarcode('12345')).toBe(false);
  });

  it('übernimmt Nährwerte pro 100 g, Marke und Portionen', () => {
    const item = mapOffProduct('4000000000000', {
      product_name_de: 'Proteinpudding Schoko',
      brands: 'Beispielmarke, Andere',
      quantity: '200 g',
      serving_size: '1 Becher',
      serving_quantity: 200,
      nutriments: { 'energy-kcal_100g': 76, proteins_100g: 10, carbohydrates_100g: 5.1, fat_100g: 1.5, sugars_100g: 4.8, salt_100g: 0.18 },
    });
    expect(item).toMatchObject({
      key: 'off:4000000000000',
      name: 'Proteinpudding Schoko',
      brand: 'Beispielmarke',
      source: 'off',
      per100: { kcal: 76, proteinG: 10, carbsG: 5.1, fatG: 1.5, sugarG: 4.8, saltG: 0.18 },
    });
    expect(item?.portions?.map((p) => p.grams)).toEqual([200, 200, 100]);
  });

  it('rechnet kJ um und lehnt Produkte ohne Makros ab', () => {
    expect(mapOffProduct('1', { product_name: 'X', nutriments: { 'energy-kj_100g': 418.4, proteins_100g: 1, carbohydrates_100g: 1, fat_100g: 1 } })?.per100.kcal).toBe(100);
    expect(mapOffProduct('1', { product_name: 'X', nutriments: { 'energy-kcal_100g': 100 } })).toBeNull();
  });
});
