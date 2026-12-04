/**
 * Lebensmittel-Datenbank im Speicher: BLS 4.0 (offline mitgeliefert), Alltagsnamen,
 * eigene Lebensmittel, Rezepte und gescannte Produkte. Die Suche ist tolerant
 * gegenüber Umlauten („Hahnchen", „Haehnchen", „Hähnchen" finden dasselbe).
 */
import { ALIASES, GROUP_PORTIONS, LIQUID_GROUPS, type Alias } from './aliases';
import type { FoodItem, Portion } from './foodTypes';

/** Eine Zeile aus bls-foods.json: [Code, Name, englisch, kcal, P, KH, F, Ballaststoffe, Zucker, Salz]. */
export type BlsRow = [string, string, string, number, number, number, number, number, number, number];

export interface BlsFile {
  source: string;
  license: string;
  foods: BlsRow[];
}

/** Kleinbuchstaben, Umlaute vereinheitlicht (ä/ae → a …), Akzente weg. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ä|ae/g, 'a')
    .replace(/ö|oe/g, 'o')
    .replace(/ü|ue/g, 'u')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function tokenize(s: string): string[] {
  return fold(s)
    .split(/[^a-z0-9%]+/)
    .filter((t) => t.length > 0);
}

interface Entry {
  item: FoodItem;
  tokens: string[];
  aliasFolded: string[];
  /** Fertiggerichte und Rezepturen (BLS-Gruppen X/Y). */
  dish: boolean;
  /** Rohe Zutat (Name enthält „roh"). */
  raw: boolean;
}

export interface FoodIndex {
  entries: Entry[];
  byKey: Map<string, Entry>;
}

const p100 = (): Portion => ({ label: '100 g', grams: 100 });

function portionsFor(code: string, alias?: Alias): Portion[] {
  const seen = new Set<string>();
  const out: Portion[] = [];
  for (const pt of [...(alias?.portions ?? []), ...(GROUP_PORTIONS[code[0] ?? ''] ?? []), p100()]) {
    if (seen.has(pt.label)) continue;
    seen.add(pt.label);
    out.push(pt);
  }
  return out;
}

export function itemFromBls(row: BlsRow, alias?: Alias): FoodItem {
  const [code, name, en, kcal, proteinG, carbsG, fatG, fiberG, sugarG, saltG] = row;
  const liquid = alias?.liquid ?? LIQUID_GROUPS.has(code[0] ?? '');
  return {
    key: `bls:${code}`,
    name: alias?.names[0] ?? name,
    ...(alias ? { detail: name } : {}),
    en,
    source: 'bls',
    per100: { kcal, proteinG, carbsG, fatG, fiberG, sugarG, saltG },
    portions: portionsFor(code, alias),
    ...(liquid ? { liquid: true } : {}),
    category: code[0],
  };
}

function entryFor(item: FoodItem, aliasNames: string[] = []): Entry {
  const text = [item.name, item.detail ?? '', item.brand ?? '', ...aliasNames].join(' ');
  const code = item.key.startsWith('bls:') ? item.key.slice(4) : '';
  return {
    item,
    tokens: [...new Set(tokenize(text))],
    aliasFolded: aliasNames.map(fold),
    dish: code.startsWith('X') || code.startsWith('Y'),
    raw: /\broh\b/.test(fold(item.detail ?? item.name)),
  };
}

export function buildIndex(file: BlsFile, extra: readonly FoodItem[] = []): FoodIndex {
  const aliasByCode = new Map<string, Alias>();
  for (const a of ALIASES) if (!aliasByCode.has(a.code)) aliasByCode.set(a.code, a);
  const allAliases = new Map<string, string[]>();
  for (const a of ALIASES) allAliases.set(a.code, [...(allAliases.get(a.code) ?? []), ...a.names]);
  const entries: Entry[] = [];
  for (const row of file.foods) {
    const alias = aliasByCode.get(row[0]);
    entries.push(entryFor(itemFromBls(row, alias), allAliases.get(row[0]) ?? []));
  }
  for (const item of extra) entries.push(entryFor(item));
  return { entries, byKey: new Map(entries.map((e) => [e.item.key, e])) };
}

/** Eigene Lebensmittel, Rezepte und Scans nachträglich ergänzen bzw. ersetzen. */
export function withExtra(index: FoodIndex, extra: readonly FoodItem[]): FoodIndex {
  const base = index.entries.filter((e) => e.item.source === 'bls');
  const entries = [...base, ...extra.map((x) => entryFor(x))];
  return { entries, byKey: new Map(entries.map((e) => [e.item.key, e])) };
}

export interface UsageInfo {
  count: number;
  favorite?: boolean;
}

const STATE_WORDS = ['roh', 'gekocht', 'gebraten', 'gegrillt', 'gedunstet', 'gebacken', 'getrocknet', 'frittiert'];

/**
 * Suche: alle Suchwörter müssen vorkommen (Wortanfang zählt mehr). Alltagsnamen,
 * eigene Lebensmittel und häufig Gegessenes stehen oben; Fertiggerichte nur,
 * wenn man nach mehreren Wörtern sucht.
 */
export function searchFoods(index: FoodIndex, query: string, usage?: ReadonlyMap<string, UsageInfo>, limit = 30): FoodItem[] {
  const q = tokenize(query);
  if (q.length === 0) return [];
  const qFolded = fold(query.trim());
  const wantsState = q.some((t) => STATE_WORDS.some((s) => s.startsWith(t) && t.length >= 3));
  const scored: { e: Entry; s: number }[] = [];
  for (const e of index.entries) {
    let s = 0;
    let ok = true;
    for (const t of q) {
      let best = 0;
      for (const tok of e.tokens) {
        if (tok === t) best = Math.max(best, 3);
        else if (tok.startsWith(t)) best = Math.max(best, 2);
        else if (t.length >= 4 && tok.includes(t)) best = Math.max(best, 1);
      }
      if (best === 0) {
        ok = false;
        break;
      }
      s += best;
    }
    if (!ok) continue;
    if (e.aliasFolded.includes(qFolded)) s += 12;
    else if (e.aliasFolded.some((a) => a.startsWith(qFolded))) s += 6;
    if (e.tokens[0]?.startsWith(q[0]!)) s += 2;
    if (e.item.source !== 'bls') s += 4;
    if (e.dish && q.length < 2) s -= 3;
    if (e.raw && !wantsState && /^[FG]/.test(e.item.category ?? '')) s += 1;
    s -= (e.item.detail ?? e.item.name).length * 0.02;
    const u = usage?.get(e.item.key);
    if (u) s += Math.log2(u.count + 1) * 1.5 + (u.favorite ? 4 : 0);
    scored.push({ e, s });
  }
  scored.sort((a, b) => b.s - a.s);
  return scored.slice(0, limit).map((x) => x.e.item);
}

export function getFood(index: FoodIndex, key: string): FoodItem | undefined {
  return index.byKey.get(key)?.item;
}

// ---------- Laden im Browser ----------

let loading: Promise<BlsFile> | null = null;

/** Lädt die mitgelieferte BLS-Datei (offline aus dem Cache der App). */
export function loadBls(): Promise<BlsFile> {
  loading ??= fetch(`${import.meta.env.BASE_URL}data/bls-foods.json`).then((r) => {
    if (!r.ok) throw new Error(`Nährwertdaten nicht ladbar (${r.status})`);
    return r.json() as Promise<BlsFile>;
  });
  return loading;
}
