import { IonItem, IonLabel, IonList, IonSelect, IonSelectOption, IonToggle } from '@ionic/react';

import { formatNumber, NBSP } from '../../core/format';
import { EQUIPMENT_NAMES, type Equipment } from '../training/library';
import { savePrefs, useTrainingPrefs } from '../training/trainingStore';
import { Page } from '../../ui/Page';

const STEP_OPTIONS: Record<Equipment, number[]> = {
  barbell: [1, 1.25, 2.5, 5],
  'ez-bar': [1, 1.25, 2.5, 5],
  smith: [1.25, 2.5, 5],
  dumbbell: [1, 1.5, 2, 2.5],
  cable: [1.25, 2.5, 5],
  machine: [2.5, 5, 10],
  bodyweight: [1.25, 2.5, 5],
};
const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5];
const kg = (n: number) => `${formatNumber(n, { maxDecimals: 2 })}${NBSP}kg`;

/** Training: Gewichtssprünge je Gerät, Stange, Scheiben, Pausenton. */
export function TrainingSettingsPage() {
  const prefs = useTrainingPrefs();
  return (
    <Page title="Training" backText="Zurück">
      <IonList inset className="gf-form">
        <IonItem lines="full">
          <IonToggle checked={prefs.restSound} onIonChange={(e) => void savePrefs({ restSound: e.detail.checked })}>
            <IonLabel className="ion-text-wrap">
              Ton am Pausenende
              <p>Zusätzlich zur Vibration und Mitteilung.</p>
            </IonLabel>
          </IonToggle>
        </IonItem>
        <IonItem lines="none">
          <IonSelect
            label="Langhantelstange"
            interface="action-sheet"
            value={prefs.barKg}
            onIonChange={(e) => void savePrefs({ barKg: Number(e.detail.value) })}
          >
            {[20, 15, 10].map((v) => (
              <IonSelectOption key={v} value={v}>
                {kg(v)}
              </IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
      </IonList>

      <h3 className="gf-form-heading">Gewichtssprünge für Vorschläge</h3>
      <IonList inset className="gf-form">
        {(Object.keys(STEP_OPTIONS) as Equipment[]).map((eq, i, all) => (
          <IonItem key={eq} lines={i === all.length - 1 ? 'none' : 'full'}>
            <IonSelect
              label={EQUIPMENT_NAMES[eq]}
              interface="action-sheet"
              value={prefs.increments[eq]}
              onIonChange={(e) => void savePrefs({ increments: { ...prefs.increments, [eq]: Number(e.detail.value) } })}
            >
              {STEP_OPTIONS[eq].map((v) => (
                <IonSelectOption key={v} value={v}>
                  {kg(v)}
                </IonSelectOption>
              ))}
            </IonSelect>
          </IonItem>
        ))}
      </IonList>

      <h3 className="gf-form-heading">Scheiben in deinem Studio</h3>
      <div className="gf-settings-card">
        <div className="gf-portions" role="group" aria-label="Verfügbare Scheiben">
          {ALL_PLATES.map((p) => {
            const on = prefs.plates.includes(p);
            return (
              <button
                key={p}
                className={`gf-chip${on ? ' selected' : ''}`}
                aria-pressed={on}
                onClick={() => {
                  const next = on ? prefs.plates.filter((x) => x !== p) : [...prefs.plates, p].sort((a, b) => b - a);
                  if (next.length) void savePrefs({ plates: next });
                }}
              >
                {kg(p)}
              </button>
            );
          })}
        </div>
        <p className="gf-secondary gf-footnote">Für den Scheibenrechner im Training (Paare pro Seite).</p>
      </div>
    </Page>
  );
}
