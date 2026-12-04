import { useState } from 'react';
import {
  IonButton,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonNavLink,
  IonNote,
  useIonActionSheet,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { add, cameraOutline, chevronBack, chevronForward, ellipsisHorizontal, scaleOutline, statsChartOutline, water } from 'ionicons/icons';
import { useLiveQuery } from 'dexie-react-hooks';

import { useApp } from '../../app/AppContext';
import { addDays, todayKey } from '../../core/dates';
import { db, type FoodEntry, type Profile } from '../../core/db';
import { formatGrams, formatKcal, formatKg, formatLiters, formatLongDate, formatNumber, formatShortDate } from '../../core/format';
import { addWater, bodyOf, deleteWater, deleteWeight, settingsOf, targetsForDay, useDay, useProfile, useWeights, type DayData } from '../../core/store';
import { DAY_TYPE_LABELS, targetsByDayType, type DayType, type Targets } from './targets';
import { TargetsTable } from './TargetsTable';
import { copyEntries, deleteEntry, deleteMeal, moveEntry, restoreEntry, updateEntryGrams } from './foodStore';
import { parseDecimal, useWeightPrompt } from '../body/useWeightPrompt';
import { Card } from '../../ui/Card';
import { MeterList } from '../../ui/Meter';
import { Page } from '../../ui/Page';
import { StatsPage } from '../stats/StatsPage';
import { Ring } from '../../ui/Ring';
import './nutrition.css';
import './food.css';

export function NutritionPage() {
  const today = todayKey();
  const [date, setDate] = useState(today);
  const profile = useProfile();
  const day = useDay(date);
  const weights = useWeights(today);
  const { openOnboarding } = useApp();
  const isToday = date === today;

  return (
    <Page
      title="Ernährung"
      actions={
        <IonNavLink routerDirection="forward" component={() => <StatsPage />}>
          <IonButton aria-label="Statistik">
            <IonIcon slot="icon-only" icon={statsChartOutline} />
          </IonButton>
        </IonNavLink>
      }
      subtitle={
        <span className="gf-daynav">
          <IonButton fill="clear" size="small" onClick={() => setDate(addDays(date, -1))} aria-label="Vorheriger Tag">
            <IonIcon slot="icon-only" icon={chevronBack} />
          </IonButton>
          <span aria-live="polite">
            {isToday ? 'Heute' : formatLongDate(date)}
            {day ? ` · ${DAY_TYPE_LABELS[day.dayType]}` : ''}
          </span>
          <IonButton fill="clear" size="small" onClick={() => setDate(addDays(date, 1))} disabled={isToday} aria-label="Nächster Tag">
            <IonIcon slot="icon-only" icon={chevronForward} />
          </IonButton>
          {!isToday && (
            <button className="gf-link mod-nutrition gf-inline-link" onClick={() => setDate(today)}>
              Zu heute
            </button>
          )}
        </span>
      }
    >
      {profile === null && (
        <section className="gf-card mod-nutrition">
          <p>Für deine Tagesziele braucht Gipfelform ein paar Angaben zu dir.</p>
          <button className="gf-button" onClick={openOnboarding}>
            Ziele einrichten
          </button>
        </section>
      )}
      {profile && day && weights && (
        <DayView profile={profile} day={day} targets={targetsForDay(profile, day, weights.latestTrendKg)} trendKg={weights.latestTrendKg} isToday={isToday} />
      )}
    </Page>
  );
}

function DayView({ profile, day, targets, trendKg, isToday }: { profile: Profile; day: DayData; targets: Targets; trendKg?: number; isToday: boolean }) {
  const { openAddFood } = useApp();
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const yesterday = addDays(day.date, -1);
  const yesterdayCount = useLiveQuery(() => db.foodEntries.where('date').equals(yesterday).count(), [yesterday]) ?? 0;
  const slots = [...profile.mealSlots, ...new Set(day.food.map((f) => f.meal).filter((m) => !profile.mealSlots.includes(m)))];

  return (
    <>
      <MacroRings day={day} targets={targets} />
      <ExtrasRow day={day} targets={targets} />
      <div className="gf-button-row gf-quick-add mod-nutrition">
        <button className="gf-button" onClick={() => openAddFood(day.date, defaultMeal(slots), 'suche')}>
          <IonIcon icon={add} aria-hidden="true" /> Eintragen
        </button>
        <button className="gf-button secondary" onClick={() => openAddFood(day.date, defaultMeal(slots), 'foto')}>
          <IonIcon icon={cameraOutline} aria-hidden="true" /> Foto
        </button>
      </div>

      {slots.map((slot) => (
        <MealCard key={slot} date={day.date} slot={slot} slots={slots} entries={day.food.filter((f) => f.meal === slot)} />
      ))}

      {day.food.length === 0 && yesterdayCount > 0 && (
        <button
          className="gf-button secondary block mod-nutrition"
          onClick={() =>
            void presentAlert({
              header: 'Gestern übernehmen?',
              message: `${yesterdayCount} Einträge von ${formatShortDate(yesterday)} werden für ${isToday ? 'heute' : formatShortDate(day.date)} kopiert.`,
              buttons: [
                { text: 'Abbrechen', role: 'cancel' },
                {
                  text: 'Kopieren',
                  handler: async () => {
                    const n = await copyEntries(yesterday, day.date);
                    void presentToast({ message: `${n} Einträge kopiert`, duration: 2500, position: 'top' });
                  },
                },
              ],
            })
          }
        >
          Gestern kopieren
        </button>
      )}

      <WaterCard day={day} goalMl={targets.waterMl} />
      {isToday && <WeightCard />}
      <TargetsCard profile={profile} trendKg={trendKg} current={day.dayType} />
    </>
  );
}

/** Nächste Mahlzeit nach Uhrzeit (z. B. nachmittags „Snacks"). */
function defaultMeal(slots: string[]): string {
  const h = new Date().getHours();
  const find = (re: RegExp) => slots.find((s) => re.test(s));
  if (h < 10) return find(/früh/i) ?? slots[0]!;
  if (h < 14) return find(/mittag/i) ?? slots[0]!;
  if (h < 17) return find(/snack/i) ?? slots[0]!;
  return find(/abend/i) ?? slots[slots.length - 1]!;
}

function MacroRings({ day, targets }: { day: DayData; targets: Targets }) {
  const eaten = Math.round(day.totals.kcal);
  const left = targets.kcal - eaten;
  const macros = [
    { name: 'Protein', value: day.totals.proteinG, target: targets.proteinG },
    { name: 'Kohlenhydrate', short: 'KH', value: day.totals.carbsG, target: targets.carbsG },
    { name: 'Fett', value: day.totals.fatG, target: targets.fatG },
  ];
  return (
    <section className="gf-card mod-nutrition gf-rings-card" aria-label="Tagesübersicht">
      <Ring
        value={eaten}
        max={targets.kcal}
        color="var(--gf-nutrition)"
        size={168}
        stroke={16}
        label={`${formatNumber(eaten)} von ${formatNumber(targets.kcal)} Kilokalorien, ${left >= 0 ? `${formatNumber(left)} übrig` : `${formatNumber(-left)} über dem Ziel`}`}
      >
        <span className="gf-ring-value gf-num">{formatNumber(Math.abs(left))}</span>
        <span className="gf-ring-caption">{left >= 0 ? 'kcal übrig' : 'kcal drüber'}</span>
        <span className="gf-ring-sub gf-num">
          {formatNumber(eaten)} / {formatNumber(targets.kcal)}
        </span>
      </Ring>
      <div className="gf-macro-rings">
        {macros.map((m) => {
          const rest = Math.round(m.target - m.value);
          return (
            <div key={m.name} className="gf-macro-ring">
              <Ring
                value={m.value}
                max={m.target}
                color="var(--gf-nutrition)"
                size={84}
                stroke={9}
                label={`${m.name}: ${formatNumber(Math.round(m.value))} von ${formatNumber(m.target)} Gramm, ${rest >= 0 ? `${formatNumber(rest)} übrig` : `${formatNumber(-rest)} drüber`}`}
              >
                <span className="gf-macro-left gf-num">{formatNumber(Math.abs(rest))}</span>
                <span className="gf-macro-unit">{rest >= 0 ? 'g übrig' : 'g drüber'}</span>
              </Ring>
              <span className="gf-macro-name">{m.short ?? m.name}</span>
              <span className="gf-macro-of gf-num">
                {formatNumber(Math.round(m.value))} / {formatNumber(m.target)} g
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ExtrasRow({ day, targets }: { day: DayData; targets: Targets }) {
  const sugar = day.food.reduce((s, f) => s + (f.sugarG ?? 0), 0);
  const salt = day.food.reduce((s, f) => s + (f.saltG ?? 0), 0);
  return (
    <p className="gf-extras" aria-label="Weitere Nährwerte">
      <span>
        Ballaststoffe <strong className="gf-num">{formatNumber(Math.round(day.totals.fiberG))}</strong>/{targets.fiberG} g
      </span>
      <span>
        Zucker <strong className="gf-num">{formatNumber(Math.round(sugar))}</strong> g
      </span>
      <span>
        Salz <strong className="gf-num">{formatNumber(salt, { maxDecimals: 1 })}</strong> g
      </span>
    </p>
  );
}

function MealCard({ date, slot, slots, entries }: { date: string; slot: string; slots: string[]; entries: FoodEntry[] }) {
  const { openAddFood } = useApp();
  const [presentActions] = useIonActionSheet();
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const kcal = entries.reduce((s, f) => s + f.kcal, 0);
  const protein = entries.reduce((s, f) => s + f.proteinG, 0);

  const undoable = (message: string, restore: () => Promise<void>) =>
    void presentToast({ message, duration: 5000, position: 'top', buttons: [{ text: 'Widerrufen', handler: () => void restore() }] });

  const mealMenu = () =>
    void presentActions({
      header: slot,
      buttons: [
        { text: `${slot} von gestern übernehmen`, handler: () => void copyEntries(addDays(date, -1), date, { meal: slot }).then((n) => presentToast({ message: n ? `${n} Einträge übernommen` : 'Gestern war hier nichts eingetragen.', duration: 2500, position: 'top' })) },
        ...(entries.length
          ? [
              ...slots
                .filter((s) => s !== slot)
                .map((s) => ({ text: `Nach „${s}" kopieren`, handler: () => void copyEntries(date, date, { meal: slot, toMeal: s }) })),
              {
                text: 'Alles in dieser Mahlzeit löschen',
                role: 'destructive',
                handler: async () => {
                  const removed = await deleteMeal(date, slot);
                  undoable(`${removed.length} Einträge gelöscht`, async () => {
                    for (const e of removed) await restoreEntry(e);
                  });
                },
              },
            ]
          : []),
        { text: 'Abbrechen', role: 'cancel' },
      ],
    });

  const editEntry = (e: FoodEntry) =>
    void presentAlert({
      header: e.name,
      message: `${formatKcal(e.kcal)} · P ${formatNumber(e.proteinG, { maxDecimals: 1 })} g`,
      inputs: [{ name: 'g', type: 'text', value: formatNumber(e.grams), attributes: { inputmode: 'decimal', 'aria-label': 'Menge in Gramm' } }],
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        ...slots.filter((s) => s !== e.meal).length
          ? [{ text: 'Verschieben …', handler: () => void moveMenu(e) }]
          : [],
        {
          text: 'Sichern',
          handler: (v: { g: string }) => {
            const g = parseDecimal(v.g);
            if (!g || g <= 0) return false;
            void updateEntryGrams(e, g);
            return true;
          },
        },
      ],
    });

  const moveMenu = (e: FoodEntry) =>
    void presentActions({
      header: `${e.name} verschieben nach`,
      buttons: [...slots.filter((s) => s !== e.meal).map((s) => ({ text: s, handler: () => void moveEntry(e, s) })), { text: 'Abbrechen', role: 'cancel' }],
    });

  return (
    <section className="gf-card mod-nutrition gf-meal-card" aria-label={slot}>
      <header className="gf-card-header">
        <h2>{slot}</h2>
        {entries.length > 0 && (
          <span className="gf-card-meta gf-num">
            {formatKcal(kcal)} · P {formatNumber(Math.round(protein))} g
          </span>
        )}
        <IonButton fill="clear" className="gf-meal-more" onClick={mealMenu} aria-label={`Optionen für ${slot}`}>
          <IonIcon slot="icon-only" icon={ellipsisHorizontal} />
        </IonButton>
      </header>
      {entries.length > 0 && (
        <IonList inset className="gf-plain-list" aria-label={`Einträge ${slot}`}>
          {entries.map((e) => (
            <IonItemSliding key={e.id}>
              <IonItem button detail={false} lines="full" onClick={() => editEntry(e)}>
                <IonLabel className="ion-text-wrap">
                  <h3>{e.name}</h3>
                  <p>
                    {formatGrams(e.grams)} · P {formatNumber(e.proteinG, { maxDecimals: 1 })} · KH {formatNumber(e.carbsG, { maxDecimals: 1 })} · F{' '}
                    {formatNumber(e.fatG, { maxDecimals: 1 })}
                  </p>
                </IonLabel>
                <IonNote slot="end" className="gf-num">
                  {formatNumber(e.kcal)}
                </IonNote>
              </IonItem>
              <IonItemOptions side="end">
                <IonItemOption
                  color="danger"
                  onClick={async () => {
                    await deleteEntry(e.id!);
                    undoable(`${e.name} gelöscht`, () => restoreEntry(e));
                  }}
                >
                  Löschen
                </IonItemOption>
              </IonItemOptions>
            </IonItemSliding>
          ))}
        </IonList>
      )}
      <button className="gf-link mod-nutrition" onClick={() => openAddFood(date, slot, 'suche')}>
        <IonIcon icon={add} aria-hidden="true" /> {entries.length ? 'Mehr hinzufügen' : 'Hinzufügen'}
      </button>
    </section>
  );
}

function WaterCard({ day, goalMl }: { day: DayData; goalMl: number }) {
  const [presentToast] = useIonToast();
  const addMl = async (ml: number) => {
    const id = await addWater(ml, day.date);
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
        <button className="gf-button secondary" onClick={() => void addMl(250)}>
          + 250 ml
        </button>
        <button className="gf-button secondary" onClick={() => void addMl(500)}>
          + 500 ml
        </button>
      </div>
      {day.water.length > 0 && (
        <IonList inset className="gf-plain-list" aria-label="Getrunken">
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
        Der Skitag zeigt einen typischen Tag mit 2,5 h Abfahrt; mit Aufzeichnung rechnet die App deinen echten Verbrauch. Ab der dritten Woche schlägt
        sie Anpassungen aus deinem Gewichtstrend vor.
      </p>
      <button className="gf-button secondary block" onClick={openSettings}>
        Ziele anpassen
      </button>
    </Card>
  );
}
