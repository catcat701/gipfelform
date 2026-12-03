import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonSegment, IonSegmentButton, IonSelect, IonSelectOption, useIonToast } from '@ionic/react';
import { barbell, checkmarkCircle, personCircleOutline, restaurant, scaleOutline, snow, trendingUp } from 'ionicons/icons';

import { useApp } from '../../app/AppContext';
import { isWinter, skiSeasonOf, todayKey, type DayKey } from '../../core/dates';
import { formatDuration, formatKg, formatKm, formatKmh, formatLiters, formatLongDate, formatMeters, formatNumber, formatShortDate, plural } from '../../core/format';
import type { Profile } from '../../core/db';
import {
  addWater,
  deleteWater,
  setDayType,
  targetsForDay,
  useDay,
  useHistory,
  useProfile,
  useWeights,
  type DayData,
  type HistoryData,
  type WeightInfo,
} from '../../core/store';
import { DAY_TYPE_LABELS, type DayType, type Targets } from '../nutrition/targets';
import { NutritionSummary } from '../nutrition/NutritionSummary';
import { estimatedMinutes, nextTrainingDay, setsOfDay } from '../training/plan';
import { useActiveWorkout, usePlan } from '../training/trainingStore';
import { elapsedMs, summarize } from '../training/workout';
import { clock, useNow } from '../../core/hooks';
import { areaName, seasonSummary } from '../ski/areas';
import { useWeightPrompt } from '../body/useWeightPrompt';
import { dayStreak, targetHits, weekStreak } from './streaks';
import { Card } from '../../ui/Card';
import { Page } from '../../ui/Page';
import { Sparkline } from '../../ui/Sparkline';
import { StatTile } from '../../ui/StatTile';
import './today.css';

export function TodayPage() {
  const today = todayKey();
  const { openSettings } = useApp();
  const profile = useProfile();
  const day = useDay(today);
  const weights = useWeights(today);
  const history = useHistory(today);

  return (
    <Page
      title="Heute"
      subtitle={formatLongDate(today)}
      actions={
        <IonButton onClick={openSettings} aria-label="Profil und Einstellungen">
          <IonIcon slot="icon-only" icon={personCircleOutline} />
        </IonButton>
      }
    >
      {profile === null && <WelcomeCard />}
      {profile && day && weights && history && (
        <TodayContent today={today} profile={profile} day={day} weights={weights} history={history} />
      )}
    </Page>
  );
}

function WelcomeCard() {
  const { openOnboarding } = useApp();
  return (
    <section className="gf-card mod-neutral gf-welcome">
      <h2>Willkommen bei Gipfelform</h2>
      <p className="gf-secondary">
        Training, Ernährung und Ski an einem Ort. Richte zuerst deine Ziele ein – das dauert eine Minute.
      </p>
      <button className="gf-button mod-nutrition" onClick={openOnboarding}>
        Ziele einrichten
      </button>
    </section>
  );
}

interface ContentProps {
  today: DayKey;
  profile: Profile;
  day: DayData;
  weights: WeightInfo;
  history: HistoryData;
}

function TodayContent({ today, profile, day, weights, history }: ContentProps) {
  const targets = targetsForDay(profile, day, weights.latestTrendKg);
  const winter = isWinter(today);
  const season = skiSeasonOf(today);
  const seasonDays = history.skiDays.filter((d) => skiSeasonOf(d.date) === season);
  const skiFirst = winter && day.dayType === 'ski';

  const ski = <SkiCard key="ski" season={season} days={seasonDays} />;
  return (
    <>
      <DayTypeControl today={today} day={day} />
      {skiFirst && ski}
      <Card
        mod="mod-nutrition"
        icon={restaurant}
        title="Ernährung"
        meta={`Ziel ${formatNumber(targets.kcal)} kcal`}
      >
        <NutritionSummary day={day} targets={targets} />
        <WaterRow day={day} targets={targets} />
      </Card>
      <TrainingCard day={day} history={history} />
      {!skiFirst && (winter || seasonDays.length > 0) && ski}
      <WeightCard profile={profile} weights={weights} />
      <StreakCard today={today} history={history} proteinTarget={targets.proteinG} />
    </>
  );
}

function DayTypeControl({ today, day }: { today: DayKey; day: DayData }) {
  return (
    <div className="gf-daytype">
      <IonSegment
        value={day.dayType}
        onIonChange={(e) => void setDayType(today, e.detail.value as DayType)}
        aria-label="Tagestyp"
      >
        {(['rest', 'training', 'ski'] as const).map((t) => (
          <IonSegmentButton key={t} value={t}>
            <IonLabel>{DAY_TYPE_LABELS[t]}</IonLabel>
          </IonSegmentButton>
        ))}
      </IonSegment>
      {/* Bei sehr großer Schrift passt das Segment nicht – dann eine Auswahlliste */}
      <IonList inset className="gf-daytype-select">
        <IonItem lines="none">
          <IonSelect
            label="Tagestyp"
            interface="action-sheet"
            cancelText="Abbrechen"
            value={day.dayType}
            onIonChange={(e) => void setDayType(today, e.detail.value as DayType)}
          >
            {(['rest', 'training', 'ski'] as const).map((t) => (
              <IonSelectOption key={t} value={t}>
                {DAY_TYPE_LABELS[t]}
              </IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
      </IonList>
      <p className="gf-daytype-hint">
        {day.override ? (
          <>
            Von dir festgelegt.{' '}
            <button className="gf-link mod-neutral gf-inline" onClick={() => void setDayType(today, undefined)}>
              Automatisch
            </button>
          </>
        ) : (
          'Wird automatisch zum Trainings- oder Skitag, sobald du trainierst oder fährst.'
        )}
      </p>
    </div>
  );
}

function WaterRow({ day, targets }: { day: DayData; targets: Targets }) {
  const [presentToast] = useIonToast();
  const add = async () => {
    const id = await addWater(250);
    await presentToast({
      message: '250 ml Wasser eingetragen',
      duration: 4000,
      position: 'top',
      buttons: [{ text: 'Widerrufen', handler: () => void deleteWater(id) }],
    });
  };
  return (
    <div className="gf-water-row">
      <div className="gf-water-text">
        <strong className="gf-num">{formatLiters(day.waterMl)}</strong>
        <span>von {formatLiters(targets.waterMl)} Wasser</span>
      </div>
      <button className="gf-button secondary" onClick={() => void add()} aria-label="250 Milliliter Wasser eintragen">
        + 250 ml
      </button>
    </div>
  );
}

function TrainingCard({ day, history }: { day: DayData; history: HistoryData }) {
  const { selectTab, startWorkout, openWorkout } = useApp();
  const plan = usePlan();
  const active = useActiveWorkout();
  const now = useNow(1000, !!active);
  if (active) {
    const s = summarize(active);
    return (
      <Card mod="mod-training" icon={barbell} title="Training läuft" meta={active.pausedAt ? 'pausiert' : clock(elapsedMs(active, now))}>
        <div>
          <p className="gf-next-title">{active.dayName}</p>
          <p className="gf-secondary">
            {s.doneSets} von {s.plannedSets} Sätzen erledigt
          </p>
        </div>
        <button className="gf-button block" onClick={openWorkout}>
          Fortsetzen
        </button>
      </Card>
    );
  }
  const done = day.workouts.filter((w) => w.status === 'done').at(-1);
  if (done) {
    const s = summarize(done);
    return (
      <Card mod="mod-training" icon={barbell} title="Training" meta="Heute erledigt">
        <p className="gf-done">
          <IonIcon icon={checkmarkCircle} aria-hidden="true" />
          <span>
            <strong>{done.dayName}</strong> · {formatDuration(done.durationMin ?? 0)} · {plural(s.doneSets, 'Satz', 'Sätze')}
            {s.records.length > 0 && ` · ${plural(s.records.length, 'Rekord', 'Rekorde')}`}
          </span>
        </p>
      </Card>
    );
  }
  const next = nextTrainingDay(history.lastWorkout?.dayId, plan);
  return (
    <Card mod="mod-training" icon={barbell} title="Training" meta="Als Nächstes">
      <div>
        <p className="gf-next-title">{next.name}</p>
        <p className="gf-secondary">{next.focus}</p>
        <p className="gf-secondary">
          {plural(next.exercises.length, 'Übung', 'Übungen')} · {plural(setsOfDay(next), 'Satz', 'Sätze')} · ca.{'\u00a0'}
          {formatDuration(estimatedMinutes(next))}
        </p>
      </div>
      <div className="gf-button-row">
        <button className="gf-button" onClick={() => void startWorkout(next.id)}>
          Starten
        </button>
        <button className="gf-button secondary" onClick={() => selectTab('training')}>
          Plan
        </button>
      </div>
    </Card>
  );
}

function SkiCard({ season, days }: { season: string; days: HistoryData['skiDays'] }) {
  const { selectTab } = useApp();
  const s = seasonSummary(days);
  const last = days[days.length - 1];
  return (
    <Card mod="mod-ski" icon={snow} title="Ski" meta={`Saison ${season}`}>
      {s.days === 0 ? (
        <p className="gf-secondary">Noch kein Skitag in dieser Saison.</p>
      ) : (
        <>
          <div className="gf-kpi-row">
            <StatTile label="Skitage" value={formatNumber(s.days)} />
            <StatTile label="Strecke" value={formatKm(s.distanceKm)} />
            <StatTile label="Höhenmeter" value={formatMeters(s.verticalDownM)} detail="bergab" />
          </div>
          {last && (
            <p className="gf-secondary gf-footnote">
              Zuletzt {areaName(last.areaId)}, {formatShortDate(last.date)} · {plural(last.runs, 'Abfahrt', 'Abfahrten')} · max.{'\u00a0'}
              {formatKmh(last.maxSpeedKmh)}
            </p>
          )}
        </>
      )}
      <button className="gf-button secondary block" onClick={() => selectTab('ski')}>
        Zum Skibereich
      </button>
    </Card>
  );
}

function WeightCard({ profile, weights }: { profile: Profile; weights: WeightInfo }) {
  const promptWeight = useWeightPrompt();
  const goalPerWeek = ((profile.goal === 'gain' ? 1 : profile.goal === 'maintain' ? 0 : -1) * profile.weightKg * profile.ratePctPerWeek) / 100;
  const last30 = weights.trend.slice(-30).map((p) => p.trend);
  const change = weights.weeklyChangeKg;
  return (
    <Card mod="mod-nutrition" icon={scaleOutline} title="Gewicht" meta="Trend">
      {weights.latestTrendKg === undefined ? (
        <p className="gf-secondary">Trag dein Gewicht ein – nach einer Woche zeigt die App deinen Trend.</p>
      ) : (
        <StatTile
          label="Geglätteter Trend"
          value={formatKg(weights.latestTrendKg)}
          mod="mod-nutrition"
          detail={
            change === undefined ? (
              'Für die Wochenrichtung fehlen noch ein paar Tage.'
            ) : (
              <>
                <IonIcon icon={trendingUp} aria-hidden="true" className={change < 0 ? 'gf-flip' : ''} />{' '}
                {formatNumber(change, { decimals: 2, signed: true })} kg pro Woche · Ziel{' '}
                {formatNumber(goalPerWeek, { decimals: 2, signed: true })}
              </>
            )
          }
        >
          <Sparkline
            values={last30}
            label={`Gewichtstrend der letzten ${last30.length} Tage, aktuell ${formatKg(weights.latestTrendKg)}`}
          />
        </StatTile>
      )}
      <button className="gf-button secondary block" onClick={() => void promptWeight()}>
        Gewicht eintragen
      </button>
    </Card>
  );
}

function StreakCard({ today, history, proteinTarget }: { today: DayKey; history: HistoryData; proteinTarget: number }) {
  const food = dayStreak(history.foodDays, today);
  const weeks = weekStreak(history.workoutDates, today, 3);
  const protein = targetHits(history.proteinByDay, () => proteinTarget, today, 7);
  return (
    <Card mod="mod-neutral" title="Dranbleiben">
      <div className="gf-kpi-row">
        <StatTile label="Ernährung" value={plural(food, 'Tag', 'Tage')} detail="in Folge eingetragen" />
        <StatTile label="Training" value={plural(weeks, 'Woche', 'Wochen')} detail="mit 3+ Einheiten" />
        <StatTile label="Protein" value={`${protein} von 7`} detail="Tagen im Ziel" />
      </div>
    </Card>
  );
}
