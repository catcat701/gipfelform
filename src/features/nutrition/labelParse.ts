/**
 * Nährwerttabelle aus erkanntem Text (OCR) lesen. Erwartet die übliche
 * EU-Tabelle „pro 100 g": Energie, Fett, davon gesättigte Fettsäuren,
 * Kohlenhydrate, davon Zucker, Ballaststoffe, Eiweiß, Salz.
 * Gibt nur Werte zurück, die sicher erkannt wurden – der Rest bleibt leer
 * und wird im Formular ergänzt.
 */
import type { Nutrients } from './foodTypes';

export type LabelValues = Partial<Nutrients>;

const NUM = String.raw`(\d{1,4}(?:[.,]\d{1,3})?)`;

/** OCR-typische Verwechslungen glätten. */
export function cleanOcr(text: string): string {
  return text
    .replace(/[|]/g, ' ')
    .replace(/(\d)\s*[oO](?=\s*g\b)/g, '$10') // „1o g" → „10 g"
    .replace(/(\d)[lI](?=[.,]?\d)/g, '$11')
    .replace(/EiweiB|Eiweiss|Eiwei[ßB]/gi, 'Eiweiß')
    .replace(/[ \t]+/g, ' ');
}

const toNum = (s: string) => Number(s.replace(',', '.'));

/** Erste Zahl nach einem Stichwort in derselben Zeile (oder der nächsten). */
function valueAfter(lines: string[], keyword: RegExp, exclude?: RegExp): number | undefined {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!keyword.test(line) || exclude?.test(line)) continue;
    const after = line.slice(line.search(keyword));
    const m = new RegExp(NUM + String.raw`\s*(?:g|mg)?`).exec(after.replace(keyword, ''));
    if (m) {
      const v = toNum(m[1]!);
      return /mg/.test(m[0]) ? v / 1000 : v;
    }
    const next = lines[i + 1];
    const m2 = next ? new RegExp(NUM).exec(next) : null;
    if (m2) return toNum(m2[1]!);
  }
  return undefined;
}

export function parseNutritionLabel(raw: string): LabelValues {
  const text = cleanOcr(raw);
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: LabelValues = {};

  // Energie: kcal bevorzugt, sonst kJ umrechnen
  const kcal = new RegExp(NUM + String.raw`\s*kcal`, 'i').exec(text);
  if (kcal) out.kcal = Math.round(toNum(kcal[1]!));
  else {
    const kj = new RegExp(NUM + String.raw`\s*kJ`, 'i').exec(text);
    if (kj) out.kcal = Math.round(toNum(kj[1]!) / 4.184);
  }

  const fat = valueAfter(lines, /\bFett\b(?!s)/i, /gesättigt|davon|Fettsäuren/i);
  if (fat !== undefined) out.fatG = fat;
  const carbs = valueAfter(lines, /Kohlen\s*hydrat/i, /davon/i);
  if (carbs !== undefined) out.carbsG = carbs;
  const sugar = valueAfter(lines, /Zucker/i);
  if (sugar !== undefined) out.sugarG = sugar;
  const fiber = valueAfter(lines, /Ballaststoff/i);
  if (fiber !== undefined) out.fiberG = fiber;
  const protein = valueAfter(lines, /Eiweiß|Protein/i);
  if (protein !== undefined) out.proteinG = protein;
  const salt = valueAfter(lines, /\bSalz\b/i);
  if (salt !== undefined) out.saltG = salt;

  // Plausibilität: Makros pro 100 g können nicht über 100 g liegen
  for (const k of ['fatG', 'carbsG', 'sugarG', 'fiberG', 'proteinG', 'saltG'] as const) {
    const v = out[k];
    if (v !== undefined && (v < 0 || v > 100)) delete out[k];
  }
  if (out.kcal !== undefined && (out.kcal < 0 || out.kcal > 950)) delete out.kcal;
  return out;
}

/** Passen die erkannten Werte zueinander? (kcal ≈ 4·P + 4·KH + 9·F, ±25 %) */
export function isConsistent(v: LabelValues): boolean {
  if (v.kcal === undefined || v.proteinG === undefined || v.carbsG === undefined || v.fatG === undefined) return false;
  const calc = 4 * v.proteinG + 4 * v.carbsG + 9 * v.fatG + 2 * (v.fiberG ?? 0);
  if (v.kcal < 5) return calc < 10;
  return Math.abs(calc - v.kcal) / v.kcal <= 0.25;
}
