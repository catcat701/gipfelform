import { useState } from 'react';
import { IonIcon, useIonActionSheet, useIonToast } from '@ionic/react';
import { closeCircle, swapHorizontal } from 'ionicons/icons';

import { formatKcal, formatNumber } from '../../core/format';
import { haptic } from '../../core/device';
import { parseDecimal } from '../body/useWeightPrompt';
import type { FoodIndex, UsageInfo } from './foodDb';
import { scaleNutrients } from './foodTypes';
import { gramsFor, parseFoodText, type ParsedItem } from './parse';
import { logMany } from './foodStore';
import './food.css';

/**
 * Freitext und Diktat (Mikrofon der Tastatur): „200 g Hähnchen, 150 g Reis
 * und ein Apfel". Die Zuordnung siehst du vor dem Eintragen und kannst sie ändern.
 */
export function FreeTextPanel({ index, usage, date, meal, onDone }: { index: FoodIndex; usage: ReadonlyMap<string, UsageInfo>; date: string; meal: string; onDone: () => void }) {
  const [text, setText] = useState('');
  const [items, setItems] = useState<ParsedItem[] | null>(null);
  const [presentActions] = useIonActionSheet();
  const [presentToast] = useIonToast();

  const parse = () => setItems(parseFoodText(text, index, usage));
  const update = (i: number, patch: Partial<ParsedItem>) => setItems((list) => list?.map((x, k) => (k === i ? { ...x, ...patch } : x)) ?? null);
  const valid = (items ?? []).filter((x) => x.food && x.grams > 0);
  const total = valid.reduce((s, x) => s + scaleNutrients(x.food!.per100, x.grams).kcal, 0);

  const swap = (i: number) => {
    const it = items?.[i];
    if (!it) return;
    void presentActions({
      header: `„${it.query}" ist …`,
      buttons: [
        ...it.alternatives.map((alt) => ({
          text: alt.name + (alt.detail && alt.detail !== alt.name ? ` – ${alt.detail}` : ''),
          handler: () => {
            const { grams, portionLabel } = gramsFor(it, alt);
            update(i, { food: alt, grams, ...(portionLabel ? { portionLabel } : {}), alternatives: [it.food!, ...it.alternatives.filter((a) => a.key !== alt.key)] });
          },
        })),
        { text: 'Abbrechen', role: 'cancel' },
      ],
    });
  };

  return (
    <div className="gf-freetext">
      <label className="gf-textarea">
        <span>Was hast du gegessen?</span>
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="z. B. 200 g Hähnchen, 150 g Reis und ein Apfel"
          autoCapitalize="sentences"
        />
      </label>
      <p className="gf-secondary gf-footnote">Tipp: Mit dem Mikrofon auf der Tastatur kannst du auch diktieren.</p>
      <button className="gf-button block" onClick={parse} disabled={text.trim().length < 2}>
        Erkennen
      </button>

      {items && (
        <ul className="gf-parsed" aria-label="Erkannte Lebensmittel">
          {items.map((it, i) => (
            <li key={i} className={it.food ? '' : 'missing'}>
              <div className="gf-parsed-main">
                <span className="gf-parsed-query">„{it.text}"</span>
                {it.food ? (
                  <button className="gf-parsed-food" onClick={() => swap(i)} disabled={it.alternatives.length === 0} aria-label={`${it.food.name}, antippen zum Ändern`}>
                    {it.food.name}
                    {it.alternatives.length > 0 && <IonIcon icon={swapHorizontal} aria-hidden="true" />}
                  </button>
                ) : (
                  <span className="gf-form-error">Nicht gefunden – bitte über die Suche eintragen.</span>
                )}
                {it.food && (
                  <span className="gf-secondary gf-footnote gf-num">
                    {it.portionLabel ? `${it.portionLabel} · ` : ''}
                    {formatKcal(it.food.per100.kcal * (it.grams / 100))}
                  </span>
                )}
              </div>
              {it.food && (
                <label className="gf-parsed-grams">
                  <input
                    type="text"
                    inputMode="decimal"
                    defaultValue={formatNumber(it.grams)}
                    aria-label={`Menge ${it.food.name}`}
                    onChange={(e) => {
                      const v = parseDecimal(e.target.value);
                      if (v !== undefined) update(i, { grams: v });
                    }}
                  />
                  <span>{it.food.liquid ? 'ml' : 'g'}</span>
                </label>
              )}
              <button className="gf-icon-button" onClick={() => setItems((l) => l?.filter((_, k) => k !== i) ?? null)} aria-label="Entfernen">
                <IonIcon icon={closeCircle} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {valid.length > 0 && (
        <button
          className="gf-button block"
          onClick={async () => {
            await logMany(date, meal, valid.map((x) => ({ item: x.food!, grams: x.grams })));
            haptic('success');
            void presentToast({ message: `${valid.length} Einträge zu „${meal}" hinzugefügt`, duration: 2500, position: 'top' });
            onDone();
          }}
        >
          {valid.length === 1 ? '1 Eintrag' : `${valid.length} Einträge`} hinzufügen · {formatNumber(Math.round(total))} kcal
        </button>
      )}
    </div>
  );
}
