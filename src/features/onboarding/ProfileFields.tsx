import { useState } from 'react';
import {
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonRadio,
  IonRadioGroup,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
} from '@ionic/react';

import type { ProfileInput } from '../../core/store';
import { formatNumber } from '../../core/format';
import { ACTIVITY_LABELS, DEFAULT_RATE, GOAL_LABELS, type ActivityLevel, type Goal } from '../nutrition/targets';
import { parseDecimal } from '../body/useWeightPrompt';
import { rateOptions, validateBody } from './validate';
import './onboarding.css';

interface FieldsProps {
  value: ProfileInput;
  onChange: (next: ProfileInput) => void;
  /** Fehler erst nach dem ersten Weiter-Versuch zeigen. */
  showErrors?: boolean;
}

const ACTIVITY_HINTS: Record<ActivityLevel, string> = {
  sedentary: 'Büro oder Homeoffice, unter etwa 5.000 Schritte',
  light: 'Viel zu Fuß, etwa 7.000–10.000 Schritte',
  moderate: 'Viel stehen oder laufen im Job',
  very: 'Körperlich harte Arbeit',
};

const GOAL_HINTS: Record<Goal, string> = {
  gain: 'Kleiner Überschuss, möglichst wenig Fett dazu',
  maintain: 'Kalorien auf Erhaltung',
  lose_slow: 'Kleines Defizit, Kraft bleibt leichter erhalten',
  lose_moderate: 'Mit Krafttraining gut machbar',
};

/** Geschlecht, Alter, Größe und Gewicht. */
export function BodyFields({ value, onChange, showErrors = false }: FieldsProps) {
  // Texteingaben lokal halten, damit „65," beim Tippen nicht verschwindet.
  const [ageText, setAgeText] = useState(value.age ? String(value.age) : '');
  const [heightText, setHeightText] = useState(value.heightCm ? String(value.heightCm) : '');
  const [weightText, setWeightText] = useState(value.weightKg ? formatNumber(value.weightKg, { maxDecimals: 1 }) : '');
  const errors = showErrors ? validateBody(value) : {};

  return (
    <IonList inset className="gf-form">
      <IonItem lines="full">
        <IonLabel>Geschlecht</IonLabel>
        <IonSegment
          slot="end"
          className="gf-form-segment"
          value={value.sex}
          onIonChange={(e) => onChange({ ...value, sex: e.detail.value === 'female' ? 'female' : 'male' })}
        >
          <IonSegmentButton value="male">
            <IonLabel>Männlich</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="female">
            <IonLabel>Weiblich</IonLabel>
          </IonSegmentButton>
        </IonSegment>
      </IonItem>
      <IonItem lines="full">
        <IonInput
          label="Alter"
          labelPlacement="start"
          className="gf-input-end"
          type="text"
          inputmode="numeric"
          placeholder="Jahre"
          value={ageText}
          errorText={errors.age}
          onIonInput={(e) => {
            const t = String(e.detail.value ?? '');
            setAgeText(t);
            onChange({ ...value, age: Number.parseInt(t, 10), ageSetOn: value.ageSetOn });
          }}
        />
      </IonItem>
      <IonItem lines="full">
        <IonInput
          label="Größe"
          labelPlacement="start"
          className="gf-input-end"
          type="text"
          inputmode="numeric"
          placeholder="cm"
          value={heightText}
          errorText={errors.heightCm}
          onIonInput={(e) => {
            const t = String(e.detail.value ?? '');
            setHeightText(t);
            onChange({ ...value, heightCm: Number.parseInt(t, 10) });
          }}
        >
          <span slot="end" className="gf-unit">
            cm
          </span>
        </IonInput>
      </IonItem>
      <IonItem lines="none">
        <IonInput
          label="Gewicht"
          labelPlacement="start"
          className="gf-input-end"
          type="text"
          inputmode="decimal"
          placeholder="kg"
          value={weightText}
          errorText={errors.weightKg}
          onIonInput={(e) => {
            const t = String(e.detail.value ?? '');
            setWeightText(t);
            onChange({ ...value, weightKg: parseDecimal(t) ?? Number.NaN });
          }}
        >
          <span slot="end" className="gf-unit">
            kg
          </span>
        </IonInput>
      </IonItem>
      {showErrors && Object.keys(errors).length > 0 && (
        <p className="gf-form-error" role="alert">
          {Object.values(errors).join(' · ')}
        </p>
      )}
    </IonList>
  );
}

/** Alltag, Ziel, Tempo und Protein. */
export function GoalFields({ value, onChange }: FieldsProps) {
  const rates = rateOptions(value.goal);
  return (
    <>
      <h3 className="gf-form-heading">Alltag ohne Sport</h3>
      <IonList inset className="gf-form">
        <IonRadioGroup value={value.activity} onIonChange={(e) => onChange({ ...value, activity: e.detail.value as ActivityLevel })}>
          {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((a) => (
            <IonItem key={a} lines="full">
              <IonRadio value={a} justify="space-between">
                <span className="gf-radio-title">{ACTIVITY_LABELS[a]}</span>
                <span className="gf-radio-hint">{ACTIVITY_HINTS[a]}</span>
              </IonRadio>
            </IonItem>
          ))}
        </IonRadioGroup>
      </IonList>
      <p className="gf-form-note">Training und Skifahren rechnet die App an den jeweiligen Tagen dazu.</p>

      <h3 className="gf-form-heading">Ziel</h3>
      <IonList inset className="gf-form">
        <IonRadioGroup
          value={value.goal}
          onIonChange={(e) => {
            const goal = e.detail.value as Goal;
            onChange({ ...value, goal, ratePctPerWeek: DEFAULT_RATE[goal] });
          }}
        >
          {(['gain', 'maintain', 'lose_slow', 'lose_moderate'] as Goal[]).map((g) => (
            <IonItem key={g} lines="full">
              <IonRadio value={g} justify="space-between">
                <span className="gf-radio-title">{GOAL_LABELS[g]}</span>
                <span className="gf-radio-hint">{GOAL_HINTS[g]}</span>
              </IonRadio>
            </IonItem>
          ))}
        </IonRadioGroup>
      </IonList>

      {rates.length > 0 && (
        <>
          <h3 className="gf-form-heading">Tempo pro Woche</h3>
          <IonSegment
            className="gf-form-rate"
            value={String(value.ratePctPerWeek)}
            onIonChange={(e) => onChange({ ...value, ratePctPerWeek: Number(e.detail.value) })}
          >
            {rates.map((r) => (
              <IonSegmentButton key={r.value} value={String(r.value)}>
                <IonLabel>{r.label}</IonLabel>
              </IonSegmentButton>
            ))}
          </IonSegment>
        </>
      )}

      <h3 className="gf-form-heading">Protein</h3>
      <IonList inset className="gf-form">
        <IonItem lines="none">
          <IonSelect
            label="Protein pro kg"
            interface="action-sheet"
            cancelText="Abbrechen"
            value={String(value.proteinPerKg)}
            onIonChange={(e) => {
              const v = String(e.detail.value);
              onChange({ ...value, proteinPerKg: v === 'auto' ? 'auto' : Number(v) });
            }}
          >
            <IonSelectOption value="auto">Automatisch</IonSelectOption>
            {[1.6, 1.8, 2.0, 2.2].map((g) => (
              <IonSelectOption key={g} value={String(g)}>
                {formatNumber(g, { decimals: 1 })} g/kg
              </IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
      </IonList>
      <p className="gf-form-note">Automatisch: 2,0 g/kg beim Abnehmen, sonst 1,8 g/kg.</p>
    </>
  );
}
