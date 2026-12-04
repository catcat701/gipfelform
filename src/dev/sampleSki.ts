/**
 * Beispiel-Skitage: simulierte Aufzeichnung (2-s-Takt) auf den echten Lift- und
 * Pistenlinien, ausgewertet mit derselben Engine wie echte Tage.
 */
import { db, type SkiTrack } from '../core/db';
import type { DayKey } from '../core/dates';
import { analyzeTrack } from '../features/ski/engine/analyze';
import { simulateDay } from '../features/ski/engine/simulate';
import { skiDataOrUndefined, skiDayFromAnalysis } from '../features/ski/skiStore';

export async function addSampleSkiDays(plan: { date: DayKey; areaId: string; seed: number; start: number; end: number }[]): Promise<boolean> {
  const data = await skiDataOrUndefined();
  if (!data) return false;
  for (const p of plan) {
    const { points } = simulateDay(data, { areaId: p.areaId, start: p.start, end: p.end, seed: p.seed, intervalSec: 2, withSpeed: true });
    const track: SkiTrack = { date: p.date, source: 'live', status: 'done', startedAt: p.start, points, sample: 1 };
    const id = (await db.skiTracks.add(track)) as number;
    const day = await skiDayFromAnalysis(p.date, analyzeTrack(points, data), [{ ...track, id }]);
    await db.transaction('rw', db.skiDays, async () => {
      await db.skiDays.where('date').equals(p.date).delete();
      await db.skiDays.add(day);
    });
  }
  return true;
}
