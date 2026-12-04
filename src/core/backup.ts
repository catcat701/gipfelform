/**
 * Backup und Export. Alles bleibt auf deinem iPhone – eine Datei entsteht nur,
 * wenn du sie selbst teilst oder in der Dateien-App sicherst.
 *
 *  • JSON-Backup: alle Tabellen, optional mit Fortschrittsfotos; lässt sich
 *    vollständig wieder einspielen (ersetzt dann alle Daten).
 *  • CSV: Ernährung, Gewicht, Training und Skitage für Numbers/Excel
 *    (Semikolon und Dezimalkomma, wie deutsche Tabellen es erwarten).
 */
import { getExercise } from '../features/training/library';
import { areaName } from '../features/ski/areas';
import { db } from './db';

export const BACKUP_FORMAT = 1;

export const BACKUP_TABLES = [
  'profile',
  'weights',
  'water',
  'foodEntries',
  'workouts',
  'skiDays',
  'skiTracks',
  'skiPoints',
  'dayTypes',
  'settings',
  'measurements',
  'photos',
  'customFoods',
  'recipes',
  'productCache',
  'foodStats',
  'photoMemory',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

export interface BackupFile {
  app: 'gipfelform';
  format: number;
  version: string;
  exportedAt: string;
  tables: Partial<Record<BackupTable, unknown[]>>;
}

// ---------------------------------------------------------------- Kodierung (Blobs, Zahlenfelder)

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function encode(v: unknown): Promise<unknown> {
  if (v instanceof Blob) return { __blob: toBase64(new Uint8Array(await v.arrayBuffer())), type: v.type };
  if (ArrayBuffer.isView(v) && !(v instanceof DataView)) return { __typed: v.constructor.name, data: Array.from(v as unknown as ArrayLike<number>) };
  if (Array.isArray(v)) return Promise.all(v.map(encode));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = await encode(x);
    return out;
  }
  return v;
}

const TYPED: Record<string, new (data: number[]) => unknown> = {
  Float32Array,
  Float64Array,
  Uint8Array,
  Uint16Array,
  Int32Array,
};

function decode(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decode);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.__blob === 'string') return new Blob([fromBase64(o.__blob) as BlobPart], { type: typeof o.type === 'string' ? o.type : '' });
    if (typeof o.__typed === 'string' && Array.isArray(o.data) && TYPED[o.__typed]) return new TYPED[o.__typed]!(o.data as number[]);
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) out[k] = decode(x);
    return out;
  }
  return v;
}

// ---------------------------------------------------------------- JSON-Backup

export async function exportBackup(opts: { photos?: boolean } = {}): Promise<{ json: string; rows: number }> {
  const tables: BackupFile['tables'] = {};
  let rows = 0;
  for (const name of BACKUP_TABLES) {
    if (name === 'photos' && !opts.photos) continue;
    const list = await db.table(name).toArray();
    tables[name] = (await encode(list)) as unknown[];
    rows += list.length;
  }
  const file: BackupFile = { app: 'gipfelform', format: BACKUP_FORMAT, version: __APP_VERSION__, exportedAt: new Date().toISOString(), tables };
  return { json: JSON.stringify(file), rows };
}

export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges Backup (kein JSON).');
  }
  const f = data as Partial<BackupFile>;
  if (f?.app !== 'gipfelform' || typeof f.tables !== 'object' || f.tables === null) throw new Error('Das ist kein Gipfelform-Backup.');
  if (typeof f.format !== 'number' || f.format > BACKUP_FORMAT) throw new Error('Dieses Backup stammt aus einer neueren App-Version. Bitte erst die App aktualisieren.');
  for (const [k, v] of Object.entries(f.tables)) {
    if (!(BACKUP_TABLES as readonly string[]).includes(k)) throw new Error(`Unbekannter Bereich im Backup: ${k}`);
    if (!Array.isArray(v)) throw new Error(`Bereich ${k} ist beschädigt.`);
  }
  return f as BackupFile;
}

/** Spielt ein Backup ein und ersetzt dabei alle enthaltenen Bereiche. Gibt die Anzahl Einträge zurück. */
export async function importBackup(file: BackupFile): Promise<number> {
  const names = BACKUP_TABLES.filter((n) => file.tables[n]);
  let rows = 0;
  await db.transaction('rw', names.map((n) => db.table(n)), async () => {
    for (const n of names) {
      const list = decode(file.tables[n]) as unknown[];
      await db.table(n).clear();
      await db.table(n).bulkAdd(list);
      rows += list.length;
    }
  });
  return rows;
}

/** Löscht alle Daten dieses Geräts (nach Bestätigung im Dialog). */
export async function deleteAllData(): Promise<void> {
  await db.transaction('rw', BACKUP_TABLES.map((n) => db.table(n)), async () => {
    for (const n of BACKUP_TABLES) await db.table(n).clear();
  });
}

// ---------------------------------------------------------------- CSV

type Cell = string | number | null | undefined;

const num = (n: number | undefined, digits = 1) =>
  n === undefined || !Number.isFinite(n) ? '' : n.toLocaleString('de-DE', { maximumFractionDigits: digits, useGrouping: false });

/** CSV für Numbers/Excel (Semikolon, Dezimalkomma, UTF-8 mit BOM). */
export function toCsv(header: string[], rows: Cell[][]): string {
  const cell = (c: Cell) => {
    const s = c === null || c === undefined ? '' : String(c);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

const clock = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export async function foodCsv(): Promise<string> {
  const rows = await db.foodEntries.orderBy('date').toArray();
  return toCsv(
    ['Datum', 'Uhrzeit', 'Mahlzeit', 'Lebensmittel', 'Menge (g)', 'kcal', 'Eiweiß (g)', 'Kohlenhydrate (g)', 'Fett (g)', 'Ballaststoffe (g)', 'Zucker (g)', 'Salz (g)'],
    rows
      .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)
      .map((e) => [e.date, clock(e.at), e.meal, e.name, num(e.grams, 0), num(e.kcal, 0), num(e.proteinG), num(e.carbsG), num(e.fatG), num(e.fiberG), num(e.sugarG), num(e.saltG, 2)]),
  );
}

export async function weightCsv(): Promise<string> {
  const rows = await db.weights.orderBy('date').toArray();
  return toCsv(
    ['Datum', 'Uhrzeit', 'Gewicht (kg)'],
    rows.map((w) => [w.date, clock(w.at), num(w.kg, 2)]),
  );
}

export async function trainingCsv(): Promise<string> {
  const workouts = (await db.workouts.orderBy('startedAt').toArray()).filter((w) => w.status === 'done');
  const rows: Cell[][] = [];
  for (const w of workouts) {
    for (const ex of w.exercises) {
      let name = ex.exerciseId;
      try {
        name = getExercise(ex.exerciseId).name;
      } catch {
        /* eigene Übung */
      }
      ex.sets.forEach((s, i) => {
        if (s.done) rows.push([w.date, w.dayName, name, i + 1, num(s.kg, 2), s.reps, s.records?.length ? 'Bestwert' : '']);
      });
    }
  }
  return toCsv(['Datum', 'Trainingstag', 'Übung', 'Satz', 'Gewicht (kg)', 'Wiederholungen', 'Hinweis'], rows);
}

export async function skiCsv(): Promise<string> {
  const days = await db.skiDays.orderBy('date').toArray();
  return toCsv(
    ['Datum', 'Gebiet', 'Abfahrten', 'Liftfahrten', 'Höhenmeter bergab', 'Strecke (km)', 'Pistenkilometer', 'Max-Tempo (km/h)', 'Ø Abfahrt (km/h)', 'Abfahrt (min)', 'Lift (min)', 'Pause (min)', 'Mehrverbrauch (kcal)'],
    days.map((d) => [
      d.date,
      areaName(d.areaId),
      d.runs,
      d.lifts,
      Math.round(d.verticalDownM),
      num(d.distanceKm),
      num(d.pisteKm),
      num(d.maxSpeedKmh, 0),
      num(d.avgDownhillKmh, 0),
      d.timeMin.downhill,
      d.timeMin.lift,
      d.timeMin.break,
      Math.round(d.extraKcal),
    ]),
  );
}
