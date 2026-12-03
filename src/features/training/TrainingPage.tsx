import { IonBadge, IonItem, IonLabel, IonList, IonNavLink, IonNote } from '@ionic/react';
import { barbell, timeOutline } from 'ionicons/icons';

import { todayKey } from '../../core/dates';
import { formatDuration, formatShortDate, formatWeekdayShort, plural } from '../../core/format';
import { useHistory } from '../../core/store';
import { db } from '../../core/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { PLAN, dayById, estimatedMinutes, nextTrainingDay, setsOfDay, weeklySetsByMuscle } from './plan';
import { TrainingDayPage } from './TrainingDayPage';
import { Card } from '../../ui/Card';
import { Page } from '../../ui/Page';
import { RankedBars } from '../../ui/RankedBars';
import './training.css';

export function TrainingPage() {
  const history = useHistory(todayKey());
  const recent = useLiveQuery(() => db.workouts.orderBy('startedAt').reverse().limit(5).toArray(), []);
  const next = nextTrainingDay(history?.lastWorkout?.dayId);
  const volume = Object.entries(weeklySetsByMuscle()).map(([name, value]) => ({ name, value }));

  return (
    <Page title="Training" subtitle="Push · Pull · Beine · Oberkörper, flexibel reihum">
      <Card mod="mod-training" icon={barbell} title="Als Nächstes" meta={`ca.\u00a0${formatDuration(estimatedMinutes(next))}`}>
        <div>
          <p className="gf-next-title">{next.name}</p>
          <p className="gf-secondary">{next.focus}</p>
        </div>
        <IonNavLink routerDirection="forward" component={() => <TrainingDayPage dayId={next.id} />}>
          <button className="gf-button block">Übungen ansehen</button>
        </IonNavLink>
        <p className="gf-secondary gf-footnote">
          Workout-Modus mit Pausentimer, Gewichtsvorschlägen und Rekorden kommt mit dem nächsten Trainings-Update.
        </p>
      </Card>

      <h2 className="gf-section-title">Dein Plan</h2>
      <IonList inset className="gf-list" aria-label="Trainingstage">
        {PLAN.map((d) => (
          <IonNavLink key={d.id} routerDirection="forward" component={() => <TrainingDayPage dayId={d.id} />}>
            <IonItem button detail lines="full">
              <IonLabel>
                <h3>
                  {d.name}
                  {d.id === next.id && <IonBadge className="gf-badge-next">Als Nächstes</IonBadge>}
                </h3>
                <p>{d.focus}</p>
                <p>
                  {plural(d.exercises.length, 'Übung', 'Übungen')} · {plural(setsOfDay(d), 'Satz', 'Sätze')} · ca.{'\u00a0'}
                  {formatDuration(estimatedMinutes(d))}
                </p>
              </IonLabel>
            </IonItem>
          </IonNavLink>
        ))}
      </IonList>

      <Card mod="mod-training" title="Harte Sätze pro Woche" meta="laut Plan">
        <RankedBars items={volume} color="var(--gf-training)" unit="Sätze" />
      </Card>

      <Card mod="mod-training" icon={timeOutline} title="Letzte Einheiten">
        {recent && recent.length > 0 ? (
          <IonList inset className="gf-plain-list" aria-label="Letzte Einheiten">
            {recent.map((w) => (
              <IonItem key={w.id} lines="full">
                <IonLabel>
                  <h3>{dayById(w.dayId).name}</h3>
                  <p>
                    {formatWeekdayShort(w.date)}, {formatShortDate(w.date)}
                  </p>
                </IonLabel>
                <IonNote slot="end">{w.durationMin ? formatDuration(w.durationMin) : '–'}</IonNote>
              </IonItem>
            ))}
          </IonList>
        ) : (
          <p className="gf-secondary">Noch keine Einheit. Deine erste startest du mit dem nächsten Update direkt hier.</p>
        )}
      </Card>
    </Page>
  );
}
