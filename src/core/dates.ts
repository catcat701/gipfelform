/**
 * Datums-Helfer. Ein Tag wird überall als lokaler Schlüssel "YYYY-MM-DD"
 * gespeichert (Ortszeit des iPhones), nie als UTC – sonst würde ein Eintrag
 * um 0:30 Uhr dem Vortag zugeordnet.
 */

export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDayKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) throw new Error(`Ungültiger Tagesschlüssel: ${key}`);
  return new Date(y, m - 1, d);
}

export function todayKey(now: Date = new Date()): DayKey {
  return toDayKey(now);
}

export function addDays(key: DayKey, days: number): DayKey {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + days);
  return toDayKey(d);
}

/** Ganze Tage von a nach b (b − a). Sommerzeit-sicher, weil über Mittag gerechnet. */
export function daysBetween(a: DayKey, b: DayKey): number {
  const da = fromDayKey(a);
  const db = fromDayKey(b);
  da.setHours(12);
  db.setHours(12);
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

/** Wochentag mit Montag = 0 … Sonntag = 6. */
export function weekdayIndex(key: DayKey): number {
  return (fromDayKey(key).getDay() + 6) % 7;
}

/** Montag der Woche, in der `key` liegt. */
export function startOfWeek(key: DayKey): DayKey {
  return addDays(key, -weekdayIndex(key));
}

/** Liste aller Tage von `from` bis einschließlich `to`. */
export function dayRange(from: DayKey, to: DayKey): DayKey[] {
  const out: DayKey[] = [];
  const n = daysBetween(from, to);
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}

/**
 * Skisaison eines Datums, z. B. "2026/27". Die Saison beginnt im August
 * (Saisonvorbereitung zählt schon dazu) und endet im Juli.
 */
export function skiSeasonOf(key: DayKey): string {
  const d = fromDayKey(key);
  const y = d.getFullYear();
  const start = d.getMonth() >= 7 ? y : y - 1;
  return `${start}/${pad((start + 1) % 100)}`;
}

/** Liegt der Tag im Kern-Winter (Dezember bis April)? Steuert, wann Ski nach vorn rückt. */
export function isWinter(key: DayKey): boolean {
  const m = fromDayKey(key).getMonth();
  return m === 11 || m <= 3;
}
