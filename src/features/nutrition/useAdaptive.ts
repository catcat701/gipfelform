import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, todayKey } from '../../core/dates';
import { db } from '../../core/db';
import { bodyOf, loadDay, settingsOf, targetsForDay } from '../../core/store';
import { estimateTdee, type AdaptiveDay, type AdaptiveResult } from './adaptive';
import { goalAdjustmentKcal } from './targets';

/** Adaptiver Bedarf aus den letzten vier Wochen (aktualisiert sich bei neuen Einträgen). */
export function useAdaptiveEstimate(): AdaptiveResult | null | undefined {
  return useLiveQuery(async () => {
    const profile = await db.profile.get('me');
    if (!profile) return null;
    const today = todayKey();
    const [food, weights] = await Promise.all([
      db.foodEntries.where('date').between(addDays(today, -30), today, true, true).toArray(),
      db.weights.where('date').between(addDays(today, -70), today, true, true).toArray(),
    ]);
    const byDay = new Map<string, number>();
    for (const f of food) byDay.set(f.date, (byDay.get(f.date) ?? 0) + f.kcal);
    const settings = settingsOf(profile);
    const goalAdj = goalAdjustmentKcal(settings.goal, settings.ratePctPerWeek, bodyOf(profile).weightKg);
    const neutral = { ...profile, tdeeOffsetKcal: 0 };
    const days: AdaptiveDay[] = [];
    for (const [date, kcal] of byDay) {
      const day = await loadDay(date);
      days.push({ date, kcal, expected: targetsForDay(neutral, day).kcal - goalAdj });
    }
    return estimateTdee({ days, weights: weights.map((w) => ({ date: w.date, kg: w.kg })), today });
  }, []);
}

export async function applyTdeeOffset(offset: number | undefined): Promise<void> {
  await db.profile.update('me', { tdeeOffsetKcal: offset, updatedAt: Date.now() });
}
