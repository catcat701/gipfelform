import { useState } from 'react';
import { IonInput, IonItem, IonList } from '@ionic/react';

import { formatNumber } from '../../core/format';
import { parseDecimal } from '../body/useWeightPrompt';
import { isConsistent } from './labelParse';
import type { FoodItem, Nutrients } from './foodTypes';
import './food.css';

export interface NutrientDraft {
  name: string;
  brand: string;
  values: Partial<Record<keyof Nutrients, string>>;
  portionLabel: string;
  portionGrams: string;
  liquid: boolean;
}

export function draftFrom(values: Partial<Nutrients> = {}, name = ''): NutrientDraft {
  const v: NutrientDraft['values'] = {};
  for (const [k, x] of Object.entries(values)) if (x !== undefined) v[k as keyof Nutrients] = formatNumber(x, { maxDecimals: 2 });
  return { name, brand: '', values: v, portionLabel: '', portionGrams: '', liquid: false };
}

const FIELDS: { key: keyof Nutrients; label: string; unit: string; required?: boolean }[] = [
  { key: 'kcal', label: 'Energie', unit: 'kcal', required: true },
  { key: 'proteinG', label: 'Eiweiß', unit: 'g', required: true },
  { key: 'carbsG', label: 'Kohlenhydrate', unit: 'g', required: true },
  { key: 'fatG', label: 'Fett', unit: 'g', required: true },
  { key: 'fiberG', label: 'Ballaststoffe', unit: 'g' },
  { key: 'sugarG', label: 'davon Zucker', unit: 'g' },
  { key: 'saltG', label: 'Salz', unit: 'g' },
];

/** Aus dem Formular ein Lebensmittel machen – oder eine Liste fehlender Angaben. */
export function itemFromDraft(d: NutrientDraft): { item?: Omit<FoodItem, 'key' | 'source'>; missing: string[] } {
  const missing: string[] = [];
  if (d.name.trim().length < 2) missing.push('Name');
  const per100: Partial<Nutrients> = {};
  for (const f of FIELDS) {
    const raw = d.values[f.key];
    const v = raw ? parseDecimal(raw) : undefined;
    if (v === undefined) {
      if (f.required) missing.push(f.label);
      continue;
    }
    per100[f.key] = v;
  }
  if (missing.length) return { missing };
  const pg = parseDecimal(d.portionGrams);
  const portions = [
    ...(pg && pg > 0 ? [{ label: d.portionLabel.trim() || '1 Portion', grams: pg }] : []),
    { label: '100 g', grams: 100 },
  ];
  return {
    item: {
      name: d.name.trim(),
      ...(d.brand.trim() ? { brand: d.brand.trim() } : {}),
      per100: per100 as Nutrients,
      portions,
      ...(d.liquid ? { liquid: true } : {}),
    },
    missing: [],
  };
}

/** Formular für Nährwerte pro 100 g (eigenes Lebensmittel, Etikett, unbekanntes Produkt). */
export function NutrientForm({ draft, onChange, showErrors }: { draft: NutrientDraft; onChange: (d: NutrientDraft) => void; showErrors?: boolean }) {
  const [touched] = useState(showErrors ?? false);
  const result = itemFromDraft(draft);
  const consistent = result.item ? isConsistent(result.item.per100) : true;
  return (
    <>
      <IonList inset className="gf-form">
        <IonItem lines="full">
          <IonInput label="Name" labelPlacement="stacked" value={draft.name} placeholder="z. B. Proteinriegel Schoko" onIonInput={(e) => onChange({ ...draft, name: String(e.detail.value ?? '') })} />
        </IonItem>
        <IonItem lines="none">
          <IonInput label="Marke (optional)" labelPlacement="stacked" value={draft.brand} onIonInput={(e) => onChange({ ...draft, brand: String(e.detail.value ?? '') })} />
        </IonItem>
      </IonList>
      <h3 className="gf-form-heading">Nährwerte pro 100 {draft.liquid ? 'ml' : 'g'}</h3>
      <IonList inset className="gf-form">
        {FIELDS.map((f, i) => (
          <IonItem key={f.key} lines={i === FIELDS.length - 1 ? 'none' : 'full'}>
            <IonInput
              label={`${f.label}${f.required ? '' : ' (optional)'}`}
              labelPlacement="start"
              className="gf-input-end"
              inputmode="decimal"
              value={draft.values[f.key] ?? ''}
              placeholder={f.unit}
              onIonInput={(e) => onChange({ ...draft, values: { ...draft.values, [f.key]: String(e.detail.value ?? '') } })}
            >
              <span slot="end" className="gf-unit">
                {f.unit}
              </span>
            </IonInput>
          </IonItem>
        ))}
      </IonList>
      <h3 className="gf-form-heading">Übliche Portion (optional)</h3>
      <IonList inset className="gf-form">
        <IonItem lines="full">
          <IonInput label="Bezeichnung" labelPlacement="start" className="gf-input-end" value={draft.portionLabel} placeholder="1 Riegel" onIonInput={(e) => onChange({ ...draft, portionLabel: String(e.detail.value ?? '') })} />
        </IonItem>
        <IonItem lines="none">
          <IonInput label="Menge" labelPlacement="start" className="gf-input-end" inputmode="decimal" value={draft.portionGrams} placeholder="g" onIonInput={(e) => onChange({ ...draft, portionGrams: String(e.detail.value ?? '') })}>
            <span slot="end" className="gf-unit">
              {draft.liquid ? 'ml' : 'g'}
            </span>
          </IonInput>
        </IonItem>
      </IonList>
      {(touched || showErrors) && result.missing.length > 0 && (
        <p className="gf-form-error" role="alert">
          Fehlt noch: {result.missing.join(', ')}
        </p>
      )}
      {result.item && !consistent && (
        <p className="gf-form-warning" role="status">
          Die Kalorien passen nicht ganz zu den Makros. Bitte mit der Packung vergleichen – Texterkennung verwechselt manchmal Ziffern.
        </p>
      )}
    </>
  );
}
