import { IonItem, IonItemOption, IonItemOptions, IonItemSliding, IonLabel, IonList, IonNote, useIonToast } from '@ionic/react';
import { restaurant, scaleOutline, water } from 'ionicons/icons';

import { useApp } from '../../app/AppContext';
import { todayKey } from '../../core/dates';
import { formatGrams, formatKcal, formatKg, formatLiters, formatLongDate, formatNumber, formatShortDate } from '../../core/format';
import type { Profile } from '../../core/db';
import {
  addWater,
  bodyOf,
  deleteWater,
  deleteWeight,
  settingsOf,
  targetsForDay,
  useDay,
  useProfile,
  useWeights,
  type DayData,
} from '../../core/store';
import { DAY_TYPE_LABELS, targetsByDayType, type DayType } from './targets';
import { TargetsTable } from './TargetsTable';
import { NutritionSummary } from './NutritionSummary';
import { useWeightPrompt } from '../body/useWeightPrompt';
import { Card } from '../../ui/Card';
import { MeterList } from '../../ui/Meter';
import { Page } from '../../ui/Page';
import { db } from '../../core/db';
import { useLiveQuery } from 'dexie-react-hooks';
import './nutrition.css';

export function NutritionPage() {
  const today = todayKey();
  const profile = useProfile();
  const day = useDay(today);
  const weights = useWeights(today);
  const { openOnboarding } = useApp();

  return (
    <Page title="Ernährung" subtitle={day ? `${formatLongDate(today)} · ${DAY_TYPE_LABELS[day.dayType]}` : formatLongDate(today)}>
      {profile === null && (
        <section className="gf-card mod-nutrition">
          <p>Für deine Tagesziele braucht Gipfelform ein paar Angaben zu dir.</p>
          <button className="gf-button" onClick={openOnboarding}>
            Ziele einrichten
          </button>
        </section>
      )}
      {profile && day && weights && (
        <>
          <Card mod="mod-nutrition" icon={restaurant} title="Heute" meta={formatKcal(targetsForDay(profile, day, weights.latestTrendKg).kcal)}>
            <NutritionSummary day={day} targets={targetsForDay(profile, day, weights.latestTrendKg)} />
          </Card>
          <MealsCard profile={profile} day={day} />
          <WaterCard day={day} goalMl={targetsForDay(profile, day, weights.latestTrendKg).waterMl} />
          <WeightCard />
          <TargetsCard profile={profile} trendKg={weights.latestTrendKg} current={day.dayType} />
        </>
      )}
    </Page>
  );
}

function MealsCard({ profile, day }: { profile: Profile; day: DayData }) {
  const slots = [...profile.mealSlots, ...new Set(day.food.map((f) => f.meal).filter((m) => !profile.mealSlots.includes(m)))];
  return (
    <Card mod="mod-nutrition" title="Mahlzeiten">
      <div>
        {slots.map((slot) => {
          const items = day.food.filter((f) => f.meal === slot);
          const kcal = items.reduce((s, f) => s + f.kcal, 0);
          return (
            <div key={slot} className="gf-meal">
              <div className="gf-meal-head">
                <span>{slot}</span>
                <span className="gf-num">{items.length > 1 ? formatKcal(kcal) : ''}</span>
              </div>
              {items.length === 0 ? (
                <span className="gf-meal-item">Noch nichts eingetragen</span>
              ) : (
                items.map((f) => (
                  <div key={f.id} className="gf-meal-item">
                    <span>
                      {f.name} · {formatGrams(f.grams)}
                    </span>
                    <span>{formatKcal(f.kcal)}</span>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>
      <p className="gf-secondary gf-footnote">
        Lebensmittel suchen, Barcodes scannen und Etiketten fotografieren kommt mit dem nächsten Ernährungs-Update.
      </p>
    </Card>
  );
}

function WaterCard({ day, goalMl }: { day: DayData; goalMl: number }) {
  const [presentToast] = useIonToast();
  const add = async (ml: number) => {
    const id = await addWater(ml);
    await presentToast({
      message: `${formatNumber(ml)} ml Wasser eingetragen`,
      duration: 4000,
      position: 'top',
      buttons: [{ text: 'Widerrufen', handler: () => void deleteWater(id) }],
    });
  };
  return (
    <Card mod="mod-nutrition" icon={water} title="Wasser" meta={`Ziel ${formatLiters(goalMl)}`}>
      <MeterList color="var(--gf-nutrition)" items={[{ name: 'Getrunken', value: day.waterMl / 1000, target: goalMl / 1000, unit: 'l', decimals: 2 }]} />
      <div className="gf-button-row">
        <button className="gf-button secondary" onClick={() => void add(250)}>
          + 250 ml
        </button>
        <button className="gf-button secondary" onClick={() => void add(500)}>
          + 500 ml
        </button>
      </div>
      {day.water.length > 0 && (
        <IonList inset className="gf-plain-list" aria-label="Heute getrunken">
          {[...day.water].reverse().slice(0, 6).map((w) => (
            <IonItemSliding key={w.id}>
              <IonItem lines="full">
                <IonLabel>{formatNumber(w.ml)} ml</IonLabel>
                <IonNote slot="end">{new Date(w.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr</IonNote>
              </IonItem>
              <IonItemOptions side="end">
                <IonItemOption color="danger" onClick={() => void deleteWater(w.id!)}>
                  Löschen
                </IonItemOption>
              </IonItemOptions>
            </IonItemSliding>
          ))}
        </IonList>
      )}
    </Card>
  );
}

function WeightCard() {
  const promptWeight = useWeightPrompt();
  const recent = useLiveQuery(() => db.weights.orderBy('date').reverse().limit(5).toArray(), []);
  return (
    <Card mod="mod-nutrition" icon={scaleOutline} title="Gewicht">
      {recent && recent.length > 0 ? (
        <IonList inset className="gf-plain-list" aria-label="Letzte Messungen">
          {recent.map((w) => (
            <IonItemSliding key={w.id}>
              <IonItem lines="full">
                <IonLabel className="gf-num">{formatKg(w.kg)}</IonLabel>
                <IonNote slot="end">{formatShortDate(w.date)}</IonNote>
              </IonItem>
              <IonItemOptions side="end">
                <IonItemOption color="danger" onClick={() => void deleteWeight(w.id!)}>
                  Löschen
                </IonItemOption>
              </IonItemOptions>
            </IonItemSliding>
          ))}
        </IonList>
      ) : (
        <p className="gf-secondary">Noch keine Messung. Am besten morgens nach dem Aufstehen wiegen.</p>
      )}
      <button className="gf-button block" onClick={() => void promptWeight()}>
        Gewicht eintragen
      </button>
    </Card>
  );
}

function TargetsCard({ profile, trendKg, current }: { profile: Profile; trendKg?: number; current: DayType }) {
  const { openSettings } = useApp();
  const computed = targetsByDayType(bodyOf(profile, trendKg), settingsOf(profile));
  const all = {
    rest: { ...computed.rest, ...profile.manualTargets?.rest },
    training: { ...computed.training, ...profile.manualTargets?.training },
    ski: { ...computed.ski, ...profile.manualTargets?.ski },
  };
  return (
    <Card mod="mod-nutrition" title="Deine Ziele" meta="pro Tag">
      <TargetsTable targets={all} current={current} />
      <p className="gf-secondary gf-footnote">
        Der Skitag zeigt einen typischen Tag mit 2,5 h Abfahrt; mit Aufzeichnung rechnet die App deinen echten Verbrauch.
        Ab der dritten Woche schlägt sie Anpassungen aus deinem Gewichtstrend vor.
      </p>
      <button className="gf-button secondary block" onClick={openSettings}>
        Ziele anpassen
      </button>
    </Card>
  );
}
