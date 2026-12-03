import { useState } from 'react';
import { IonItem, IonLabel, IonList, IonNote, IonSegment, IonSegmentButton } from '@ionic/react';

import { formatKg, formatNumber, formatShortDate, formatWeekdayShort } from '../../core/format';
import { fromDayKey } from '../../core/dates';
import { getExercise } from './library';
import { exerciseProgress } from './stats';
import { useCustomExercises, useDoneWorkouts } from './trainingStore';
import { Card } from '../../ui/Card';
import { LineChart } from '../../ui/LineChart';
import { Page } from '../../ui/Page';
import { StatTile } from '../../ui/StatTile';
import './training.css';

type Metric = 'e1rm' | 'top' | 'volume';

const shortDate = (x: number) => formatShortDate(dateKeyOf(x));
const dateKeyOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function ExerciseProgressPage({ exerciseId }: { exerciseId: string }) {
  const custom = useCustomExercises();
  const done = useDoneWorkouts() ?? [];
  const [metric, setMetric] = useState<Metric>('e1rm');
  const ex = getExercise(exerciseId, custom);
  const points = exerciseProgress(done, exerciseId);
  const best = points.reduce((m, p) => Math.max(m, p.e1rm), 0);
  const heaviest = points.reduce((m, p) => Math.max(m, p.topKg), 0);
  const series = points.map((p) => ({
    x: fromDayKey(p.date).getTime(),
    y: metric === 'e1rm' ? p.e1rm : metric === 'top' ? p.topKg : p.volume,
  }));
  return (
    <Page title={ex.name} backText="Training">
      <Card mod="mod-training" title="Bestwerte">
        <div className="gf-kpi-row">
          <StatTile label="1RM (geschätzt)" value={formatKg(best, 0)} />
          <StatTile label="Schwerster Satz" value={formatKg(heaviest, heaviest % 1 ? 2 : 0)} />
          <StatTile label="Einheiten" value={formatNumber(points.length)} />
        </div>
      </Card>
      <Card mod="mod-training" title="Verlauf">
        <IonSegment value={metric} onIonChange={(e) => setMetric(e.detail.value as Metric)} aria-label="Kennzahl">
          <IonSegmentButton value="e1rm">1RM</IonSegmentButton>
          <IonSegmentButton value="top">Top-Satz</IonSegmentButton>
          <IonSegmentButton value="volume">Volumen</IonSegmentButton>
        </IonSegment>
        <LineChart
          points={series}
          label={`${ex.name}: ${metric === 'e1rm' ? 'geschätztes 1RM' : metric === 'top' ? 'schwerster Satz' : 'Volumen'} je Einheit`}
          formatY={(y) => (metric === 'volume' ? `${formatNumber(Math.round(y))} kg` : formatKg(y, y % 1 ? 1 : 0))}
          formatX={shortDate}
          color="var(--gf-training)"
        />
        <p className="gf-secondary gf-footnote">1RM nach Epley: Gewicht × (1 + Wiederholungen ÷ 30).</p>
      </Card>
      <Card mod="mod-training" title="Einheiten">
        <IonList inset className="gf-plain-list">
          {[...points].reverse().map((p) => (
            <IonItem key={p.at} lines="full">
              <IonLabel>
                <h3>
                  {formatWeekdayShort(p.date)}, {formatShortDate(p.date)}
                </h3>
                <p>
                  Top-Satz {formatKg(p.topKg, p.topKg % 1 ? 2 : 0)} × {p.topReps} · {p.sets} Sätze
                </p>
              </IonLabel>
              <IonNote slot="end" className="gf-num">
                {formatKg(p.e1rm, 0)}
              </IonNote>
            </IonItem>
          ))}
        </IonList>
      </Card>
    </Page>
  );
}
