/** Typen für Lebensmittel, Portionen und Rezepte. Nährwerte immer pro 100 g (bzw. 100 ml). */

export interface Nutrients {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sugarG?: number;
  saltG?: number;
}

export interface Portion {
  /** z. B. „1 Stück", „1 Scheibe", „1 EL". */
  label: string;
  grams: number;
}

export type FoodSource = 'bls' | 'off' | 'custom' | 'recipe';

export interface FoodItem {
  /** Eindeutiger Schlüssel: "bls:M111100", "off:4001234567890", "custom:7", "recipe:3". */
  key: string;
  name: string;
  /** Vollständige Bezeichnung aus der Datenbank, wenn `name` ein Alltagsname ist. */
  detail?: string;
  /** Englische Bezeichnung (für die Foto-Erkennung). */
  en?: string;
  brand?: string;
  source: FoodSource;
  per100: Nutrients;
  portions?: Portion[];
  /** Getränk (Angabe in ml). */
  liquid?: boolean;
  category?: string;
}

export interface RecipeIngredient {
  foodKey: string;
  name: string;
  grams: number;
  per100: Nutrients;
}

export interface Recipe {
  name: string;
  /** Anzahl Portionen, in die das Gericht aufgeteilt wird. */
  servings: number;
  ingredients: RecipeIngredient[];
  /** Gewicht des fertigen Gerichts (nach dem Kochen), falls gewogen. */
  cookedGrams?: number;
  at: number;
}

/** Nährwerte für eine Menge in Gramm. */
export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  const r = (v: number | undefined) => (v === undefined ? undefined : v * f);
  const out: Nutrients = {
    kcal: per100.kcal * f,
    proteinG: per100.proteinG * f,
    carbsG: per100.carbsG * f,
    fatG: per100.fatG * f,
  };
  const fiber = r(per100.fiberG);
  const sugar = r(per100.sugarG);
  const salt = r(per100.saltG);
  if (fiber !== undefined) out.fiberG = fiber;
  if (sugar !== undefined) out.sugarG = sugar;
  if (salt !== undefined) out.saltG = salt;
  return out;
}

/** Nährwerte pro 100 g eines Rezepts (aus der Summe der Zutaten). */
export function recipePer100(recipe: Pick<Recipe, 'ingredients' | 'cookedGrams'>): Nutrients {
  const rawGrams = recipe.ingredients.reduce((s, i) => s + i.grams, 0);
  const total = recipe.ingredients.reduce(
    (t, i) => {
      const n = scaleNutrients(i.per100, i.grams);
      return {
        kcal: t.kcal + n.kcal,
        proteinG: t.proteinG + n.proteinG,
        carbsG: t.carbsG + n.carbsG,
        fatG: t.fatG + n.fatG,
        fiberG: (t.fiberG ?? 0) + (n.fiberG ?? 0),
        sugarG: (t.sugarG ?? 0) + (n.sugarG ?? 0),
        saltG: (t.saltG ?? 0) + (n.saltG ?? 0),
      };
    },
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, saltG: 0 } as Nutrients,
  );
  const grams = recipe.cookedGrams && recipe.cookedGrams > 0 ? recipe.cookedGrams : rawGrams;
  if (grams <= 0) return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  return scaleNutrients(total, (100 / grams) * 100);
}
