import { useMemo, useState } from 'react';
import { IonContent, IonIcon, IonInput, IonItem, IonList, IonModal, IonSearchbar } from '@ionic/react';
import { closeCircle } from 'ionicons/icons';

import { formatNumber } from '../../core/format';
import { parseDecimal } from '../body/useWeightPrompt';
import { searchFoods, type FoodIndex } from './foodDb';
import { recipePer100, type FoodItem, type RecipeIngredient } from './foodTypes';
import { saveCustomFood, saveRecipe, useUsage } from './foodStore';
import { FoodDetailSheet } from './FoodDetailSheet';
import { ResultList } from './AddFoodModal';
import { NutrientForm, draftFrom, itemFromDraft } from './NutrientForm';
import './food.css';

/** Eigenes Lebensmittel mit Nährwerten pro 100 g anlegen. */
export function CustomFoodSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (item: FoodItem) => void }) {
  const [draft, setDraft] = useState(draftFrom());
  const [showErrors, setShowErrors] = useState(false);
  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 1]} initialBreakpoint={1}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-nutrition">
          <h2>Eigenes Lebensmittel</h2>
          <NutrientForm draft={draft} onChange={setDraft} showErrors={showErrors} />
          <label className="gf-check">
            <input type="checkbox" checked={draft.liquid} onChange={(e) => setDraft({ ...draft, liquid: e.target.checked })} /> Getränk (Angaben in ml)
          </label>
          <button
            className="gf-button block"
            onClick={async () => {
              const r = itemFromDraft(draft);
              if (!r.item) return setShowErrors(true);
              const saved = await saveCustomFood(r.item);
              onClose();
              onSaved(saved);
            }}
          >
            Speichern
          </button>
        </div>
      </IonContent>
    </IonModal>
  );
}

/** Rezept aus Zutaten zusammenstellen; Nährwerte pro Portion rechnet die App. */
export function RecipeEditor({ index, onClose, onSaved }: { index: FoodIndex; onClose: () => void; onSaved: (item: FoodItem) => void }) {
  const usage = useUsage();
  const [name, setName] = useState('');
  const [servings, setServings] = useState('2');
  const [cooked, setCooked] = useState('');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [query, setQuery] = useState('');
  const [picking, setPicking] = useState<FoodItem | null>(null);
  const results = useMemo(() => (query.trim() ? searchFoods(index, query, usage, 12) : []), [index, query, usage]);
  const per100 = recipePer100({ ingredients, ...(parseDecimal(cooked) ? { cookedGrams: parseDecimal(cooked)! } : {}) });
  const totalGrams = parseDecimal(cooked) ?? ingredients.reduce((s, i) => s + i.grams, 0);
  const n = Math.max(1, Math.round(parseDecimal(servings) ?? 1));
  const perServingKcal = (per100.kcal * totalGrams) / 100 / n;
  const canSave = name.trim().length >= 2 && ingredients.length > 0;

  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 1]} initialBreakpoint={1}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-nutrition">
          <h2>Rezept</h2>
          <IonList inset className="gf-form">
            <IonItem lines="full">
              <IonInput label="Name" labelPlacement="stacked" value={name} placeholder="z. B. Overnight Oats" onIonInput={(e) => setName(String(e.detail.value ?? ''))} />
            </IonItem>
            <IonItem lines="full">
              <IonInput label="Portionen" labelPlacement="start" className="gf-input-end" inputmode="numeric" value={servings} onIonInput={(e) => setServings(String(e.detail.value ?? ''))} />
            </IonItem>
            <IonItem lines="none">
              <IonInput
                label="Gewicht fertig (optional)"
                labelPlacement="start"
                className="gf-input-end"
                inputmode="decimal"
                value={cooked}
                placeholder="g"
                onIonInput={(e) => setCooked(String(e.detail.value ?? ''))}
              />
            </IonItem>
          </IonList>
          <p className="gf-form-note">Gewicht fertig: Wenn du das gekochte Gericht wiegst, stimmen die Werte pro 100 g genauer.</p>

          <h3 className="gf-form-heading">Zutaten</h3>
          {ingredients.length > 0 && (
            <ul className="gf-parsed">
              {ingredients.map((ing, i) => (
                <li key={i}>
                  <div className="gf-parsed-main">
                    <span>{ing.name}</span>
                  </div>
                  <span className="gf-num">{formatNumber(ing.grams)} g</span>
                  <button className="gf-icon-button" onClick={() => setIngredients((l) => l.filter((_, k) => k !== i))} aria-label={`${ing.name} entfernen`}>
                    <IonIcon icon={closeCircle} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <IonSearchbar value={query} onIonInput={(e) => setQuery(String(e.detail.value ?? ''))} placeholder="Zutat suchen" />
          <ResultList items={results} onPick={(item) => setPicking(item)} />

          {ingredients.length > 0 && (
            <p className="gf-secondary">
              Pro Portion ca. {formatNumber(Math.round(perServingKcal))} kcal · pro 100 g {formatNumber(Math.round(per100.kcal))} kcal, P{' '}
              {formatNumber(per100.proteinG, { maxDecimals: 1 })} g
            </p>
          )}
          <button
            className="gf-button block"
            disabled={!canSave}
            onClick={async () => {
              const item = await saveRecipe({
                name: name.trim(),
                servings: n,
                ingredients,
                ...(parseDecimal(cooked) ? { cookedGrams: parseDecimal(cooked)! } : {}),
                at: Date.now(),
              });
              onClose();
              onSaved(item);
            }}
          >
            Rezept speichern
          </button>
        </div>
      </IonContent>
      {picking && (
        <FoodDetailSheet
          item={picking}
          date=""
          meal=""
          meals={[]}
          onClose={() => setPicking(null)}
          onPick={(item, grams) => {
            setIngredients((l) => [...l, { foodKey: item.key, name: item.name, grams, per100: item.per100 }]);
            setQuery('');
          }}
        />
      )}
    </IonModal>
  );
}
