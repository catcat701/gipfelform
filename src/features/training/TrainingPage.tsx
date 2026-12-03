import { IonBadge, IonButton, IonIcon, IonItem, IonLabel, IonList, IonNavLink } from '@ionic/react';
import { barbell, bodyOutline, createOutline, timeOutline, trendingUp } from 'ionicons/icons';

import { useApp } from '../../app/AppContext';
import { clock, useNow } from '../../core/hooks';
import { startOfWeek, todayKey } from '../../core/dates';
import { formatDuration, formatKg, formatShortDate, formatWeekdayShort, plural } from '../../core/format';
import { estimatedMinutes, nextTrainingDay, setsOfDay, weeklySetsByMuscle } from './plan';
import { exerciseOverview, weeklyActualSets } from './stats';
import { elapsedMs, summarize } from './workout';
import { useActiveWorkout, useCustomExercises, useDoneWorkouts, usePlan } from './trainingStore';
import { TrainingDayPage } from './TrainingDayPage';
import { ExerciseProgressPage } from './ExerciseProgressPage';
import { PlanEditorPage } from './PlanEditorPage';
import { BodyPage } from './BodyPage';
import { TrainingCalendar } from './TrainingCalendar';
import { Card } from '../../ui/Card';
import { MeterList } from '../../ui/Meter';
import { Page } from '../../ui/Page';
import { Sparkline } from '../../ui/Sparkline';
import './training.css';

export function TrainingPage() {
  const { startWorkout, openWorkout } = useApp();
  const plan = usePlan();
  const custom = useCustomExercises();
  const done = useDoneWorkouts() ?? [];
  const active = useActiveWorkout();
  const now = useNow(1000, !!active);
  const today = todayKey();
  const last = done[0];
  const next = nextTrainingDay(last?.dayId, plan);
  const planned = weeklySetsByMuscle(plan, custom);
  const actual = weeklyActualSets(done, startOfWeek(today), custom);
  const overview = exerciseOverview(done, custom);

  return (
    <Page
      title="Training"
      subtitle="Push · Pull · Beine · Oberkörper, flexibel reihum"
      actions={
        <IonNavLink routerDirection="forward" component={() => <PlanEditorPage />}>
          <IonButton aria-label="Plan bearbeiten">
            <IonIcon slot="icon-only" icon={createOutline} />
          </IonButton>
        </IonNavLink>
      }
    >
      {active ? (
        <Card mod="mod-training" icon={barbell} title="Training läuft" meta={active.pausedAt ? 'pausiert' : clock(elapsedMs(active, now))}>
          <div>
            <p className="gf-next-title">{active.dayName}</p>
            <p className="gf-secondary">
              {summarize(active).doneSets} von {summarize(active).plannedSets} Sätzen erledigt
            </p>
          </div>
          <button className="gf-button block" onClick={openWorkout}>
            Fortsetzen
          </button>
        </Card>
      ) : (
        <Card mod="mod-training" icon={barbell} title="Als Nächstes" meta={`ca.\u00a0${formatDuration(estimatedMinutes(next))}`}>
          <div>
            <p className="gf-next-title">{next.name}</p>
            <p className="gf-secondary">{next.focus}</p>
            {last && (
              <p className="gf-secondary gf-footnote">
                Zuletzt: {last.dayName}, {formatWeekdayShort(last.date)} {formatShortDate(last.date)}
              </p>
            )}
          </div>
          <button className="gf-button block" onClick={() => void startWorkout(next.id)}>
            {next.name} starten
          </button>
        </Card>
      )}

      <h2 className="gf-section-title">Dein Plan</h2>
      <IonList inset className="gf-list" aria-label="Trainingstage">
        {plan.map((d) => (
          <IonNavLink key={d.id} routerDirection="forward" component={() => <TrainingDayPage dayId={d.id} />}>
            <IonItem button detail lines="full">
              <IonLabel>
                <h3>
                  {d.name}
                  {!active && d.id === next.id && <IonBadge className="gf-badge-next">Als Nächstes</IonBadge>}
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

      <Card mod="mod-training" title="Diese Woche" meta="Sätze je Muskelgruppe">
        <MeterList
          color="var(--gf-training)"
          items={Object.entries(planned)
            .sort((a, b) => b[1] - a[1])
            .map(([name, target]) => ({ name, value: actual[name] ?? 0, target, unit: 'Sätze' }))}
        />
      </Card>

      <Card mod="mod-training" icon={timeOutline} title="Kalender" meta="12 Wochen">
        <TrainingCalendar workouts={done} today={today} />
      </Card>

      <Card mod="mod-training" icon={trendingUp} title="Fortschritt" meta="geschätztes 1RM">
        {overview.length === 0 ? (
          <p className="gf-secondary">Nach dem ersten Training siehst du hier für jede Übung deinen Verlauf.</p>
        ) : (
          <IonList inset className="gf-plain-list" aria-label="Übungen mit Verlauf">
            {overview.map((o) => (
              <IonNavLink key={o.exerciseId} routerDirection="forward" component={() => <ExerciseProgressPage exerciseId={o.exerciseId} />}>
                <IonItem button detail lines="full">
                  <IonLabel>
                    <h3>{o.name}</h3>
                    <p>
                      {plural(o.sessions, 'Einheit', 'Einheiten')} · zuletzt {formatShortDate(o.lastDate)}
                    </p>
                  </IonLabel>
                  <div slot="end" className="gf-progress-end mod-training">
                    <span className="gf-num">{o.bestE1rm > 0 ? formatKg(o.bestE1rm, 0) : `${o.bestReps} Wdh.`}</span>
                    <Sparkline values={o.recentE1rm} label={`Verlauf ${o.name}`} width={64} height={22} />
                  </div>
                </IonItem>
              </IonNavLink>
            ))}
          </IonList>
        )}
      </Card>

      <IonNavLink routerDirection="forward" component={() => <BodyPage />}>
        <IonList inset className="gf-list" aria-label="Körper">
          <IonItem button detail lines="none">
            <IonIcon slot="start" icon={bodyOutline} className="gf-body-icon" aria-hidden="true" />
            <IonLabel>
              <h3>Körpermaße und Fotos</h3>
              <p>Umfänge, Körperfett und Fortschrittsfotos – nur auf diesem iPhone</p>
            </IonLabel>
          </IonItem>
        </IonList>
      </IonNavLink>
    </Page>
  );
}
