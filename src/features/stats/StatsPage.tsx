import { useState } from 'react';
import { IonSegment, IonSegmentButton } from '@ionic/react';
import { barbellOutline, flameOutline, fishOutline, scaleOutline } from 'ionicons/icons';
import { useLiveQuery } from 'dexie-react-hooks';

import { addDays, dayRange, fromDayKey, todayKey } from '../../core/dates';
import { db } from '../../core/db';
import { formatKcal, formatKg, formatNumber, MINUS, NBSP } from '../../core/format';
import { loadDay, targetsForDay, useProfile } from '../../core/store';
import { latestTrend, weeklyChange, weightTrend } from '../body/trend';
import { AdaptiveCard } from '../nutrition/AdaptiveCard';
import { Card } from '../../ui/Card';
import { LineChart } from '../../ui/LineChart';
import { Page } from '../../ui/Page';
import { StatTile } from '../../ui/StatTile';

type Range = 7 | 30 | 90;
const shortDate = (x: number) => new Date(x).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });

interface DayStat {
  date: string;
  x: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  targetKcal: number;
  targetProtein: number;
}

/** Verlauf: Kalorien, Eiweiß, Gewichtstrend und Aktivität über 7, 30 oder 90 Tage. */
export function StatsPage() {
  const [range, setRange] = useState<Range>(30);
  const profile = useProfile();
  const data = useLiveQuery(async () => {
    if (!profile) return null;
    const today = todayKey();
    const from = addDays(today, -(range - 1));
    const [food, weights, workouts, skiDays] = await Promise.all([
      db.foodEntries.where('date').between(from, today, true, true).toArray(),
      db.weights.where('date').between(addDays(from, -30), today, true, true).toArray(),
      db.workouts.where('date').between(from, today, true, true).toArray(),
      db.skiDays.where('date').between(from, today, true, true).toArray(),
    ]);
    const days: DayStat[] = [];
    for (const date of dayRange(from, today)) {
      const entries = food.filter((f) => f.date === date);
      if (!entries.length) continue;
      const t = targetsForDay(profile, await loadDay(date));
      days.push({
        date,
        x: fromDayKey(date).getTime(),
        kcal: Math.round(entries.reduce((s, f) => s + f.kcal, 0)),
        protein: Math.round(entries.reduce((s, f) => s + f.proteinG, 0)),
        carbs: Math.round(entries.reduce((s, f) => s + f.carbsG, 0)),
        fat: Math.round(entries.reduce((s, f) => s + f.fatG, 0)),
        targetKcal: t.kcal,
        targetProtein: t.proteinG,
      });
    }
    const trend = weightTrend(weights.map((w) => ({ date: w.date, kg: w.kg })), today).filter((p) => p.date >= from);
    return {
      today,
      days,
      trend,
      trainings: workouts.filter((w) => w.status === 'done'),
      skiDays,
    };
  }, [range, profile?.updatedAt]);

  const complete = (data?.days ?? []).filter((d) => d.date !== data?.today);
  const avg = (f: (d: DayStat) => number) => (complete.length ? complete.reduce((s, d) => s + f(d), 0) / complete.length : 0);
  const inRange = complete.filter((d) => Math.abs(d.kcal - d.targetKcal) <= d.targetKcal * 0.1).length;
  const proteinHit = complete.filter((d) => d.protein >= d.targetProtein * 0.95).length;
  const change = data ? weeklyChange(data.trend, Math.min(28, data.trend.length)) : undefined;
  const current = data ? latestTrend(data.trend) : undefined;

  return (
    <Page title="Statistik" subtitle="Ernährung, Gewicht und Bewegung" backText="Ernährung">
      <IonSegment value={String(range)} onIonChange={(e) => setRange(Number(e.detail.value) as Range)} aria-label="Zeitraum" className="gf-stats-range">
        <IonSegmentButton value="7">7 Tage</IonSegmentButton>
        <IonSegmentButton value="30">30 Tage</IonSegmentButton>
        <IonSegmentButton value="90">90 Tage</IonSegmentButton>
      </IonSegment>

      {data && (
        <>
          <Card mod="mod-nutrition" icon={flameOutline} title="Kalorien" meta={`Ø ${formatKcal(avg((d) => d.kcal))}`}>
            {data.days.length > 1 ? (
              <LineChart
                points={data.days.map((d) => ({ x: d.x, y: d.kcal }))}
                bars
                label="Kalorien pro Tag"
                formatY={(y) => `${formatNumber(y)}${NBSP}kcal`}
                formatX={shortDate}
                color="var(--gf-nutrition)"
                goal={{ y: Math.round(avg((d) => d.targetKcal)), label: 'Ø Ziel' }}
              />
            ) : (
              <p className="gf-secondary">Noch zu wenige Tage mit Einträgen.</p>
            )}
            <div className="gf-kpi-row">
              <StatTile label="Tage eingetragen" value={`${formatNumber(data.days.length)}/${range}`} />
              <StatTile label="Im Zielbereich" value={`${formatNumber(inRange)}`} detail="±10 % der Kalorien" />
              <StatTile label="Ø Kohlenhydrate" value={`${formatNumber(Math.round(avg((d) => d.carbs)))}${NBSP}g`} detail={`Fett ${formatNumber(Math.round(avg((d) => d.fat)))}${NBSP}g`} />
            </div>
          </Card>

          <Card mod="mod-nutrition" icon={fishOutline} title="Eiweiß" meta={`Ø ${formatNumber(Math.round(avg((d) => d.protein)))}${NBSP}g`}>
            {data.days.length > 1 && (
              <LineChart
                points={data.days.map((d) => ({ x: d.x, y: d.protein }))}
                bars
                label="Eiweiß pro Tag"
                formatY={(y) => `${formatNumber(y)}${NBSP}g`}
                formatX={shortDate}
                color="var(--gf-nutrition)"
                goal={{ y: Math.round(avg((d) => d.targetProtein)), label: 'Ziel' }}
              />
            )}
            <p className="gf-secondary gf-footnote">
              Eiweißziel an {formatNumber(proteinHit)} von {formatNumber(complete.length)} abgeschlossenen Tagen erreicht – wichtig für den
              Muskelaufbau.
            </p>
          </Card>

          <Card
            mod="mod-neutral"
            icon={scaleOutline}
            title="Gewichtstrend"
            meta={change !== undefined ? `${change >= 0 ? '+' : MINUS}${formatNumber(Math.abs(change), { maxDecimals: 2 })}${NBSP}kg/Woche` : undefined}
          >
            {data.trend.length > 2 ? (
              <LineChart
                points={data.trend.map((p) => ({ x: fromDayKey(p.date).getTime(), y: Math.round(p.trend * 10) / 10 }))}
                label="Gewichtstrend"
                formatY={(y) => formatKg(y)}
                formatX={shortDate}
                color="var(--gf-label-2)"
              />
            ) : (
              <p className="gf-secondary">Wieg dich ein paar Mal, dann erscheint hier dein geglätteter Trend.</p>
            )}
            {current !== undefined && <p className="gf-secondary gf-footnote">Aktueller Trend: {formatKg(current)} (geglättet, Tagesschwankungen herausgerechnet).</p>}
          </Card>

          <Card mod="mod-training" icon={barbellOutline} title="Bewegung">
            <div className="gf-kpi-row">
              <StatTile label="Trainings" value={formatNumber(data.trainings.length)} detail={`${formatNumber(Math.round(data.trainings.length / (range / 7)))} pro Woche`} />
              <StatTile label="Trainingszeit" value={`${formatNumber(Math.round(data.trainings.reduce((s, w) => s + (w.durationMin ?? 0), 0) / 60))}${NBSP}h`} />
              <StatTile label="Skitage" value={formatNumber(data.skiDays.length)} detail={`${formatNumber(data.skiDays.reduce((s, d) => s + d.verticalDownM, 0))}${NBSP}m bergab`} />
            </div>
          </Card>

          <AdaptiveCard />
        </>
      )}
    </Page>
  );
}
