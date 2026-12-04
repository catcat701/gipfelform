import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALIASES } from './aliases';
import { buildIndex, fold, getFood, searchFoods, withExtra, type BlsFile } from './foodDb';
import { recipePer100, scaleNutrients } from './foodTypes';
import { gramsFor, parseFoodText, parsePart, splitParts } from './parse';
import { isConsistent, parseNutritionLabel } from './labelParse';

const bls = JSON.parse(readFileSync(new URL('../../../public/data/bls-foods.json', import.meta.url), 'utf8')) as BlsFile;
const index = buildIndex(bls);

describe('BLS-Daten und Alltagsnamen', () => {
  it('enthält über 7.000 Lebensmittel mit Quelle und Lizenz', () => {
    expect(bls.foods.length).toBeGreaterThan(7000);
    expect(bls.license).toBe('CC BY 4.0');
  });
  it('jeder Alltagsname zeigt auf einen vorhandenen BLS-Eintrag', () => {
    const codes = new Set(bls.foods.map((f) => f[0]));
    const missing = ALIASES.filter((a) => !codes.has(a.code)).map((a) => `${a.names[0]} (${a.code})`);
    expect(missing).toEqual([]);
  });
  it('Umlaute werden vereinheitlicht', () => {
    expect(fold('Hähnchen')).toBe(fold('Haehnchen'));
    expect(fold('Hähnchen')).toBe('hahnchen');
    expect(fold('Grieß')).toBe('griess');
  });
});

describe('Suche', () => {
  const top = (q: string) => searchFoods(index, q)[0];
  it('findet Alltagsnamen zuerst', () => {
    expect(top('Haferflocken')?.key).toBe('bls:C133000');
    expect(top('Apfel')?.key).toBe('bls:F110100');
    expect(top('Banane')?.name).toBe('Banane');
    expect(top('Nudeln')?.key).toBe('bls:E401032');
    expect(top('Brokkoli')?.key).toBe('bls:G312100');
    expect(top('Magerquark')?.key).toBe('bls:M713100');
    expect(top('hähnchenbrust')?.key).toBe('bls:V416100');
  });
  it('ist tolerant bei Schreibweisen', () => {
    expect(top('haehnchenbrust')?.key).toBe('bls:V416100');
    expect(top('hahnchenbrust')?.key).toBe('bls:V416100');
  });
  it('findet auch BLS-Einträge ohne Alltagsnamen', () => {
    const r = searchFoods(index, 'Limburger');
    expect(r[0]?.detail ?? r[0]?.name).toMatch(/Limburger/);
  });
  it('bevorzugt häufig Gegessenes und Favoriten', () => {
    const usage = new Map([['bls:M141300', { count: 20, favorite: true }]]);
    expect(searchFoods(index, 'Joghurt', usage)[0]?.key).toBe('bls:M141300');
  });
  it('eigene Lebensmittel und Produkte erscheinen in der Suche', () => {
    const own = withExtra(index, [
      { key: 'custom:1', name: 'Proteinriegel Choco', source: 'custom', per100: { kcal: 380, proteinG: 33, carbsG: 35, fatG: 12 } },
    ]);
    expect(searchFoods(own, 'Proteinriegel')[0]?.key).toBe('custom:1');
    expect(getFood(own, 'custom:1')?.name).toBe('Proteinriegel Choco');
  });
  it('liefert Portionen und 100 g', () => {
    const apfel = getFood(index, 'bls:F110100')!;
    expect(apfel.portions?.[0]).toEqual({ label: '1 Stück (mittel)', grams: 150 });
    expect(apfel.portions?.some((p) => p.label === '100 g')).toBe(true);
  });
});

describe('Freitext', () => {
  it('teilt Aufzählungen', () => {
    expect(splitParts('200 g Hähnchen, 150 g Reis und ein Apfel')).toEqual(['200 g Hähnchen', '150 g Reis', 'ein Apfel']);
    expect(splitParts('Skyr mit Honig')).toEqual(['Skyr', 'Honig']);
  });
  it('liest Mengen, Einheiten und Zahlwörter', () => {
    expect(parsePart('200g Hähnchen')).toMatchObject({ qty: 200, unit: 'g', query: 'Hähnchen' });
    expect(parsePart('1,5 l Wasser')).toMatchObject({ qty: 1.5, unit: 'l', query: 'Wasser' });
    expect(parsePart('zwei Scheiben Vollkornbrot')).toMatchObject({ qty: 2, unit: 'scheibe', query: 'Vollkornbrot' });
    expect(parsePart('½ Avocado')).toMatchObject({ qty: 0.5, query: 'Avocado' });
    expect(parsePart('Banane')).toMatchObject({ qty: 1, query: 'Banane' });
    expect(parsePart('3 EL Haferflocken')).toMatchObject({ qty: 3, unit: 'el', query: 'Haferflocken' });
  });
  it('rechnet Portionen in Gramm um', () => {
    const brot = getFood(index, 'bls:B101000');
    expect(gramsFor({ qty: 2, unit: 'scheibe' }, brot)).toEqual({ grams: 100, portionLabel: '2 × 1 Scheibe' });
    expect(gramsFor({ qty: 1.5, unit: 'l' }, undefined).grams).toBe(1500);
  });
  it('wertet den Beispielsatz komplett aus', () => {
    const r = parseFoodText('200 g Hähnchen, 150 g Reis und ein Apfel', index);
    expect(r.map((x) => [x.food?.name, x.grams])).toEqual([
      ['Hähnchenbrust', 200],
      ['Reis', 150],
      ['Apfel', 150],
    ]);
  });
  it('versteht Diktat mit Zahlwörtern', () => {
    const r = parseFoodText('zwei Eier und eine Scheibe Toast mit Butter', index);
    expect(r.map((x) => x.food?.name)).toEqual(['Ei', 'Toastbrot', 'Butter']);
    expect(r[0]!.grams).toBe(116);
    expect(r[1]!.grams).toBe(25);
  });
});

describe('Nährwerttabelle (Texterkennung)', () => {
  const label = `Nährwerte pro 100 g
Brennwert 1590 kJ / 380 kcal
Fett 6,5 g
davon gesättigte Fettsäuren 1,2 g
Kohlenhydrate 58 g
davon Zucker 1,1 g
Ballaststoffe 10 g
EiweiB 13 g
Salz 0,02 g`;
  it('liest alle Werte pro 100 g', () => {
    expect(parseNutritionLabel(label)).toEqual({ kcal: 380, fatG: 6.5, carbsG: 58, sugarG: 1.1, fiberG: 10, proteinG: 13, saltG: 0.02 });
  });
  it('rechnet kJ um, wenn keine kcal erkannt wurden', () => {
    expect(parseNutritionLabel('Energie 1000 kJ\nFett 1 g').kcal).toBe(239);
  });
  it('prüft, ob die Werte zueinander passen', () => {
    expect(isConsistent(parseNutritionLabel(label))).toBe(true);
    expect(isConsistent({ kcal: 900, proteinG: 1, carbsG: 1, fatG: 1 })).toBe(false);
  });
  it('verwirft Unsinn statt zu raten', () => {
    expect(parseNutritionLabel('Fett 650 g').fatG).toBeUndefined();
  });
});

describe('Nährwerte rechnen', () => {
  it('skaliert pro Menge', () => {
    expect(scaleNutrients({ kcal: 350, proteinG: 13, carbsG: 58, fatG: 7 }, 50)).toEqual({ kcal: 175, proteinG: 6.5, carbsG: 29, fatG: 3.5 });
  });
  it('Rezept: pro 100 g aus den Zutaten, optional nach Garen gewogen', () => {
    const ingredients = [
      { foodKey: 'a', name: 'Reis', grams: 100, per100: { kcal: 350, proteinG: 7, carbsG: 77, fatG: 1 } },
      { foodKey: 'b', name: 'Hähnchen', grams: 200, per100: { kcal: 110, proteinG: 23, carbsG: 0, fatG: 2 } },
    ];
    expect(recipePer100({ ingredients }).kcal).toBeCloseTo((350 + 220) / 3, 5);
    // Gekocht wiegt das Gericht 500 g (Wasser aufgenommen) → weniger kcal pro 100 g
    expect(recipePer100({ ingredients, cookedGrams: 500 }).kcal).toBeCloseTo(570 / 5, 5);
  });
});
