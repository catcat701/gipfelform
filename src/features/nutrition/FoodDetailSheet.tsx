import { useState } from 'react';
import { IonButton, IonContent, IonIcon, IonModal, IonSegment, IonSegmentButton, useIonToast } from '@ionic/react';
import { heart, heartOutline } from 'ionicons/icons';
import { useLiveQuery } from 'dexie-react-hooks';

import { db } from '../../core/db';
import { formatNumber } from '../../core/format';
import { haptic } from '../../core/device';
import { parseDecimal } from '../body/useWeightPrompt';
import { scaleNutrients, type FoodItem } from './foodTypes';
import { logFood, toggleFavorite } from './foodStore';
import { SOURCE_LABEL } from './sources';
import './food.css';

interface Props {
  item: FoodItem;
  date: string;
  meals: string[];
  meal: string;
  onClose: () => void;
  /** Nach dem Eintragen (z. B. Suche schließen). */
  onLogged?: () => void;
  /** Statt direkt einzutragen: Auswahl zurückgeben (z. B. für Rezepte). */
  onPick?: (item: FoodItem, grams: number) => void;
  initialGrams?: number;
}

/** Menge wählen (Portionen, Gramm, Regler) und eintragen. */
export function FoodDetailSheet({ item, date, meals, meal: initialMeal, onClose, onLogged, onPick, initialGrams }: Props) {
  const stat = useLiveQuery(() => db.foodStats.get(item.key), [item.key]);
  const first = item.portions?.find((p) => p.label !== '100 g');
  const [grams, setGrams] = useState<number>(initialGrams ?? first?.grams ?? 100);
  const [text, setText] = useState<string | null>(null);
  const [meal, setMeal] = useState(initialMeal);
  const [presentToast] = useIonToast();
  const unit = item.liquid ? 'ml' : 'g';
  const n = scaleNutrients(item.per100, grams);
  const max = Math.max(500, Math.ceil((grams * 2) / 100) * 100);

  const add = async () => {
    if (grams <= 0) return;
    if (onPick) {
      onPick(item, grams);
      onClose();
      return;
    }
    await logFood(date, meal, item, grams);
    haptic('success');
    void presentToast({ message: `${item.name} eingetragen (${meal})`, duration: 2000, position: 'bottom' });
    onLogged?.();
    onClose();
  };

  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 0.85, 1]} initialBreakpoint={0.85}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-nutrition">
          <div className="gf-food-head">
            <div>
              <h2>{item.name}</h2>
              <p className="gf-secondary">
                {[item.brand, item.detail, SOURCE_LABEL[item.source]].filter(Boolean).join(' · ')}
              </p>
            </div>
            <IonButton
              fill="clear"
              onClick={() => void toggleFavorite(item)}
              aria-label={stat?.favorite ? 'Aus Favoriten entfernen' : 'Als Favorit merken'}
              aria-pressed={!!stat?.favorite}
            >
              <IonIcon slot="icon-only" icon={stat?.favorite ? heart : heartOutline} className="gf-fav-icon" />
            </IonButton>
          </div>

          <div className="gf-portions" role="group" aria-label="Portion wählen">
            {(item.portions ?? [{ label: '100 g', grams: 100 }]).map((p) => (
              <button key={p.label} className={`gf-chip${p.grams === grams ? ' selected' : ''}`} onClick={() => setGrams(p.grams)} aria-pressed={p.grams === grams}>
                {p.label}
                {p.label !== '100 g' && <span> · {formatNumber(p.grams)} {unit}</span>}
              </button>
            ))}
            {stat && stat.lastGrams > 0 && !item.portions?.some((p) => p.grams === stat.lastGrams) && (
              <button className={`gf-chip${stat.lastGrams === grams ? ' selected' : ''}`} onClick={() => setGrams(stat.lastGrams)}>
                Wie zuletzt · {formatNumber(stat.lastGrams)} {unit}
              </button>
            )}
          </div>

          <div className="gf-amount">
            <label className="gf-amount-field">
              <span className="gf-visually-hidden">Menge in {unit === 'ml' ? 'Millilitern' : 'Gramm'}</span>
              <input
                type="text"
                inputMode="decimal"
                value={text ?? formatNumber(grams, { maxDecimals: 1 })}
                onFocus={(e) => {
                  setText(formatNumber(grams, { maxDecimals: 1 }));
                  e.currentTarget.select();
                }}
                onChange={(e) => {
                  setText(e.target.value);
                  const v = parseDecimal(e.target.value);
                  if (v !== undefined) setGrams(v);
                }}
                onBlur={() => setText(null)}
              />
              <span>{unit}</span>
            </label>
            <input
              type="range"
              min={0}
              max={max}
              step={grams < 50 ? 1 : 5}
              value={grams}
              onChange={(e) => setGrams(Number(e.target.value))}
              aria-label="Menge"
              className="gf-range"
            />
          </div>

          <dl className="gf-nutrients" aria-label="Nährwerte für diese Menge">
            <div className="big">
              <dt>Kalorien</dt>
              <dd className="gf-num">{formatNumber(Math.round(n.kcal))} kcal</dd>
            </div>
            <div>
              <dt>Protein</dt>
              <dd className="gf-num">{formatNumber(n.proteinG, { maxDecimals: 1 })} g</dd>
            </div>
            <div>
              <dt>Kohlenhydrate</dt>
              <dd className="gf-num">{formatNumber(n.carbsG, { maxDecimals: 1 })} g</dd>
            </div>
            <div>
              <dt>Fett</dt>
              <dd className="gf-num">{formatNumber(n.fatG, { maxDecimals: 1 })} g</dd>
            </div>
            {n.fiberG !== undefined && (
              <div>
                <dt>Ballaststoffe</dt>
                <dd>{formatNumber(n.fiberG, { maxDecimals: 1 })} g</dd>
              </div>
            )}
            {n.sugarG !== undefined && (
              <div>
                <dt>Zucker</dt>
                <dd>{formatNumber(n.sugarG, { maxDecimals: 1 })} g</dd>
              </div>
            )}
            {n.saltG !== undefined && (
              <div>
                <dt>Salz</dt>
                <dd>{formatNumber(n.saltG, { maxDecimals: 2 })} g</dd>
              </div>
            )}
          </dl>
          <p className="gf-secondary gf-footnote">
            Pro 100 {unit}: {formatNumber(item.per100.kcal)} kcal · P {formatNumber(item.per100.proteinG, { maxDecimals: 1 })} · KH{' '}
            {formatNumber(item.per100.carbsG, { maxDecimals: 1 })} · F {formatNumber(item.per100.fatG, { maxDecimals: 1 })}
          </p>

          {!onPick && meals.length > 1 && (
            <IonSegment value={meal} onIonChange={(e) => setMeal(String(e.detail.value))} aria-label="Mahlzeit">
              {meals.map((m) => (
                <IonSegmentButton key={m} value={m}>
                  {m}
                </IonSegmentButton>
              ))}
            </IonSegment>
          )}
          <button className="gf-button block" onClick={() => void add()} disabled={grams <= 0}>
            {onPick ? 'Übernehmen' : `Zu „${meal}" hinzufügen`}
          </button>
        </div>
      </IonContent>
    </IonModal>
  );
}
