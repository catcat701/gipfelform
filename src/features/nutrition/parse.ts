/**
 * Freitext und Diktat: „200 g Hähnchen, 150 g Reis und ein Apfel" wird zu
 * einzelnen Einträgen mit Menge und passendem Lebensmittel. Läuft ohne KI,
 * komplett auf dem Gerät; mehrdeutige Treffer zeigt die App zum Bestätigen an.
 */
import { fold, searchFoods, type FoodIndex, type UsageInfo } from './foodDb';
import type { FoodItem, Portion } from './foodTypes';

export interface ParsedPart {
  text: string;
  qty: number;
  unit?: string;
  /** Suchbegriff ohne Menge und Einheit. */
  query: string;
}

export interface ParsedItem extends ParsedPart {
  food?: FoodItem;
  grams: number;
  /** Wie die Menge zustande kam, zum Anzeigen („1 Stück (mittel)"). */
  portionLabel?: string;
  /** Weitere Treffer zum Austauschen. */
  alternatives: FoodItem[];
}

const NUMBER_WORDS: Record<string, number> = {
  ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1,
  zwei: 2, drei: 3, vier: 4, fünf: 5, funf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12, zwolf: 12,
  halb: 0.5, halbe: 0.5, halben: 0.5, halber: 0.5, anderthalb: 1.5, eineinhalb: 1.5,
  paar: 2,
};

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

/** Einheiten: Gewicht/Volumen direkt, sonst Portionswort (wird im Lebensmittel gesucht). */
const MASS_UNITS: Record<string, number> = {
  g: 1, gr: 1, gramm: 1, kg: 1000, kilo: 1000, ml: 1, l: 1000, liter: 1000, cl: 10, dl: 100,
};

const PORTION_UNITS: Record<string, string[]> = {
  stuck: ['stück', 'stk'],
  scheibe: ['scheibe', 'scheiben'],
  el: ['el', 'esslöffel', 'essloffel'],
  tl: ['tl', 'teelöffel', 'teeloffel'],
  portion: ['portion', 'portionen'],
  glas: ['glas', 'gläser', 'glaser'],
  tasse: ['tasse', 'tassen'],
  becher: ['becher'],
  handvoll: ['handvoll', 'hand'],
  dose: ['dose', 'dosen'],
  packung: ['packung', 'packungen', 'pck'],
  kugel: ['kugel', 'kugeln'],
  teller: ['teller'],
  schussel: ['schüssel', 'schussel'],
  faust: ['faust'],
  flasche: ['flasche', 'flaschen'],
  riegel: ['riegel'],
  tafel: ['tafel'],
  paar: ['paar'],
};

const UNIT_LOOKUP = new Map<string, string>();
for (const [canon, words] of Object.entries(PORTION_UNITS)) for (const w of words) UNIT_LOOKUP.set(fold(w), canon);

/** Text in Teile zerlegen (Komma, Semikolon, Zeilen, „und", „plus", „sowie", „mit"). */
export function splitParts(text: string): string[] {
  return text
    .replace(/\s+(und|plus|sowie|dazu|mit)\s+/gi, ',')
    .split(/[,;\n+]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function parseNumber(token: string): number | undefined {
  if (FRACTIONS[token] !== undefined) return FRACTIONS[token];
  const frac = /^(\d+)\/(\d+)$/.exec(token);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = /^\d+([.,]\d+)?$/.test(token) ? Number(token.replace(',', '.')) : undefined;
  if (n !== undefined) return n;
  return NUMBER_WORDS[fold(token)] ?? NUMBER_WORDS[token.toLowerCase()];
}

/** Menge, Einheit und Suchbegriff aus einem Teil lesen. */
export function parsePart(text: string): ParsedPart {
  // „200g" → „200 g", „1,5l" → „1,5 l"
  const spaced = text.replace(/(\d)([a-zA-Zäöüß]+)/g, '$1 $2').replace(/\s+/g, ' ').trim();
  const tokens = spaced.split(' ');
  let qty = 1;
  let i = 0;
  const first = tokens[0];
  const n = first !== undefined ? parseNumber(first) : undefined;
  if (n !== undefined) {
    qty = n;
    i = 1;
    // „1 1/2" oder „ein halbes"
    const second = tokens[1];
    const n2 = second !== undefined ? parseNumber(second) : undefined;
    if (n2 !== undefined && n2 < 1) {
      qty += n2;
      i = 2;
    }
  }
  let unit: string | undefined;
  const u = tokens[i] !== undefined ? fold(tokens[i]!) : undefined;
  if (u !== undefined && MASS_UNITS[u] !== undefined) {
    unit = u;
    i += 1;
  } else if (u !== undefined && UNIT_LOOKUP.has(u)) {
    unit = UNIT_LOOKUP.get(u);
    i += 1;
  }
  // Füllwörter nach der Einheit („200 g von dem Reis")
  while (tokens[i] && /^(von|vom|der|die|das|dem|den)$/i.test(tokens[i]!)) i += 1;
  const query = tokens.slice(i).join(' ').trim();
  return { text, qty, ...(unit ? { unit } : {}), query: query || text };
}

function portionByUnit(portions: readonly Portion[], unit: string): Portion | undefined {
  const u = fold(unit);
  return portions.find((pt) => {
    const l = fold(pt.label);
    if (u === 'stuck') return l.includes('stuck') || l.includes('stk');
    return l.includes(u);
  });
}

/** Gramm für eine erkannte Menge berechnen. */
export function gramsFor(part: Pick<ParsedPart, 'qty' | 'unit'>, food: FoodItem | undefined): { grams: number; portionLabel?: string } {
  const { qty, unit } = part;
  if (unit && MASS_UNITS[unit] !== undefined) return { grams: Math.round(qty * MASS_UNITS[unit]) };
  const portions = food?.portions ?? [];
  if (unit) {
    const pt = portionByUnit(portions, unit);
    if (pt) return { grams: Math.round(qty * pt.grams), portionLabel: `${fmtQty(qty)} × ${pt.label}` };
  }
  // Keine Einheit: erste Portion, die nicht „100 g" ist (z. B. „1 Stück")
  const first = portions.find((pt) => pt.label !== '100 g');
  if (first) return { grams: Math.round(qty * first.grams), portionLabel: `${fmtQty(qty)} × ${first.label}` };
  return { grams: Math.round(qty * 100), portionLabel: `${fmtQty(qty)} × 100 g` };
}

const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : String(q).replace('.', ','));

/** Ganzen Text auswerten und jedem Teil das beste Lebensmittel zuordnen. */
export function parseFoodText(text: string, index: FoodIndex, usage?: ReadonlyMap<string, UsageInfo>): ParsedItem[] {
  return splitParts(text).map((t) => {
    const part = parsePart(t);
    const hits = searchFoods(index, part.query, usage, 6);
    const food = hits[0];
    const { grams, portionLabel } = gramsFor(part, food);
    return { ...part, ...(food ? { food } : {}), grams, ...(portionLabel ? { portionLabel } : {}), alternatives: hits.slice(1) };
  });
}
