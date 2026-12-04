/**
 * Speicherung der Skitage: Spuren (Live, GPX, nativ), Live-Aufzeichnung in
 * Stücken und die Auswertung je Datum. Alles lokal in IndexedDB.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { todayKey, toDayKey, type DayKey } from '../../core/dates';
import { db, getSetting, setSetting, type SkiDay, type SkiTrack } from '../../core/db';
import { bodyOf, settingsOf } from '../../core/store';
import { skiExtraKcal, type SkiPhases } from '../nutrition/targets';
import type { SkiDaySummary, TrackPoint } from './types';
import { analyzeTrack, type TrackAnalysis } from './engine/analyze';
import { parseGpx, splitByDay, toGpx } from './engine/gpx';
import { loadSkiData, type SkiData } from './engine/skiData';

const LIVE_KEY = 'ski.live';

export interface LiveSession {
  trackId: number;
  startedAt: number;
}

/** Skidaten laden, ohne dass ein Fehler (z. B. offline beim ersten Start) die Auswertung verhindert. */
export async function skiDataOrUndefined(): Promise<SkiData | undefined> {
  try {
    return await loadSkiData();
  } catch {
    return undefined;
  }
}

export function phasesOf(summary: Pick<SkiDaySummary, 'timeMin'>): SkiPhases {
  const h = (m: number) => m / 60;
  return {
    downhillH: h(summary.timeMin.downhill),
    liftH: h(summary.timeMin.lift),
    queueH: h(summary.timeMin.queue),
    breakH: h(summary.timeMin.break),
    walkH: h(summary.timeMin.walk),
  };
}

/** Alle Punkte eines Tages (alle Spuren und laufende Aufzeichnung), zeitlich sortiert. */
export async function loadDayPoints(date: DayKey): Promise<TrackPoint[]> {
  const tracks = await db.skiTracks.where('date').equals(date).toArray();
  const all: TrackPoint[] = [];
  for (const t of tracks) {
    all.push(...t.points);
    if (t.status === 'recording' && t.id !== undefined) all.push(...(await loadLivePoints(t.id)));
  }
  return all.sort((a, b) => a.t - b.t);
}

/** Wertet einen Tag neu aus und speichert das Ergebnis (oder löscht den Tag, wenn keine Spur mehr da ist). */
export async function recomputeSkiDay(date: DayKey, data?: SkiData): Promise<SkiDay | undefined> {
  const points = await loadDayPoints(date);
  const existing = await db.skiDays.where('date').equals(date).first();
  if (points.length < 2) {
    if (existing?.id !== undefined) await db.skiDays.delete(existing.id);
    return undefined;
  }
  const analysis = analyzeTrack(points, data ?? (await skiDataOrUndefined()));
  const tracks = await db.skiTracks.where('date').equals(date).toArray();
  const day = await skiDayFromAnalysis(date, analysis, tracks);
  if (existing?.id !== undefined) day.id = existing.id;
  await db.skiDays.put(day);
  return day;
}

export async function skiDayFromAnalysis(date: DayKey, analysis: TrackAnalysis, tracks: SkiTrack[]): Promise<SkiDay> {
  const profile = await db.profile.get('me');
  const summary = analysis.summary;
  const extraKcal = profile ? Math.round(skiExtraKcal(bodyOf(profile), settingsOf(profile).activity, phasesOf(summary))) : 0;
  const sample = tracks.length > 0 && tracks.every((t) => t.sample === 1);
  const first = tracks[0]?.id;
  return {
    ...summary,
    extraKcal,
    date,
    areaId: analysis.areaId ?? 'unbekannt',
    ...(first !== undefined ? { trackId: first } : {}),
    ...(sample ? { sample: 1 as const } : {}),
  };
}

// ---------------------------------------------------------------- GPX-Import

export interface ImportResult {
  days: DayKey[];
  points: number;
  skipped: number;
}

/** Importiert GPX-Dateien: aufteilen nach Datum, speichern, Tage neu auswerten. */
export async function importGpxFiles(files: readonly { name: string; text: () => Promise<string> }[]): Promise<ImportResult> {
  const result: ImportResult = { days: [], points: 0, skipped: 0 };
  const data = await skiDataOrUndefined();
  const touched = new Set<DayKey>();
  for (const file of files) {
    const tracks = parseGpx(await file.text());
    const points = tracks.flatMap((t) => t.points);
    for (const [date, pts] of splitByDay(points)) {
      if (pts.length < 10) continue;
      // Dieselbe Datei zweimal importiert? Dann nicht doppelt speichern.
      const existing = await db.skiTracks.where('date').equals(date).toArray();
      const dup = existing.some((e) => e.points.length === pts.length && e.points[0]?.t === pts[0]?.t && e.points.at(-1)?.t === pts.at(-1)?.t);
      if (dup) {
        result.skipped++;
        continue;
      }
      await db.skiTracks.add({ date, source: 'gpx', status: 'done', name: file.name, points: pts });
      result.points += pts.length;
      touched.add(date);
    }
  }
  for (const date of [...touched].sort()) {
    await recomputeSkiDay(date, data);
    result.days.push(date);
  }
  return result;
}

/** GPX eines Tages zum Teilen oder Sichern. */
export async function dayGpx(date: DayKey, name: string): Promise<string> {
  return toGpx(await loadDayPoints(date), name);
}

export async function deleteSkiDay(date: DayKey): Promise<void> {
  await db.transaction('rw', [db.skiDays, db.skiTracks, db.skiPoints], async () => {
    const tracks = await db.skiTracks.where('date').equals(date).toArray();
    for (const t of tracks) if (t.id !== undefined) await db.skiPoints.where('trackId').equals(t.id).delete();
    await db.skiTracks.where('date').equals(date).delete();
    await db.skiDays.where('date').equals(date).delete();
  });
}

// ---------------------------------------------------------------- Live

export async function getLiveSession(): Promise<LiveSession | undefined> {
  const s = await getSetting<LiveSession | undefined>(LIVE_KEY, undefined);
  if (!s) return undefined;
  const track = await db.skiTracks.get(s.trackId);
  return track?.status === 'recording' ? s : undefined;
}

export function useLiveSession(): LiveSession | null | undefined {
  return useLiveQuery(async () => (await getLiveSession()) ?? null, []);
}

export async function startLiveTrack(now = Date.now()): Promise<LiveSession> {
  const running = await getLiveSession();
  if (running) return running;
  const trackId = (await db.skiTracks.add({ date: toDayKey(new Date(now)), source: 'live', status: 'recording', startedAt: now, points: [] })) as number;
  const session = { trackId, startedAt: now };
  await setSetting(LIVE_KEY, session);
  return session;
}

export async function appendLivePoints(trackId: number, points: readonly TrackPoint[]): Promise<void> {
  if (points.length) await db.skiPoints.add({ trackId, points: [...points] });
}

export async function loadLivePoints(trackId: number): Promise<TrackPoint[]> {
  const chunks = await db.skiPoints.where('trackId').equals(trackId).sortBy('id');
  return chunks.flatMap((c) => c.points);
}

/**
 * Beendet die Aufzeichnung: Stücke zur Spur zusammenfügen und auswerten.
 * Über Mitternacht? Dann gehört jeder Punkt zu seinem Datum.
 */
export async function finishLiveTrack(trackId: number): Promise<DayKey[]> {
  const track = await db.skiTracks.get(trackId);
  if (!track) return [];
  const points = [...track.points, ...(await loadLivePoints(trackId))].sort((a, b) => a.t - b.t);
  const byDay = splitByDay(points);
  await db.transaction('rw', [db.skiTracks, db.skiPoints, db.settings], async () => {
    await db.skiPoints.where('trackId').equals(trackId).delete();
    if (byDay.size <= 1) {
      await db.skiTracks.update(trackId, { status: 'done', points });
    } else {
      await db.skiTracks.delete(trackId);
      for (const [date, pts] of byDay) await db.skiTracks.add({ date, source: 'live', status: 'done', points: pts });
    }
    await db.settings.delete(LIVE_KEY);
  });
  const days = byDay.size ? [...byDay.keys()] : [track.date];
  const data = await skiDataOrUndefined();
  for (const d of days) await recomputeSkiDay(d, data);
  return days;
}

/** Aufzeichnung verwerfen (z. B. aus Versehen gestartet). */
export async function discardLiveTrack(trackId: number): Promise<void> {
  const track = await db.skiTracks.get(trackId);
  await db.transaction('rw', [db.skiTracks, db.skiPoints, db.settings], async () => {
    await db.skiPoints.where('trackId').equals(trackId).delete();
    await db.skiTracks.delete(trackId);
    await db.settings.delete(LIVE_KEY);
  });
  if (track) await recomputeSkiDay(track.date);
}

// ---------------------------------------------------------------- Abfragen

export function useSkiDays(): SkiDay[] | undefined {
  return useLiveQuery(() => db.skiDays.orderBy('date').reverse().toArray(), []);
}

export function useSkiDay(date: DayKey): SkiDay | null | undefined {
  return useLiveQuery(async () => (await db.skiDays.where('date').equals(date).first()) ?? null, [date]);
}

export function useDayTracks(date: DayKey): SkiTrack[] | undefined {
  return useLiveQuery(() => db.skiTracks.where('date').equals(date).toArray(), [date]);
}

export const isTodayKey = (date: DayKey) => date === todayKey();
