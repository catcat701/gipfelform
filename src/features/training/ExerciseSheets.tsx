import { useState } from 'react';
import { IonContent, IonModal } from '@ionic/react';

import { formatNumber, formatKg } from '../../core/format';
import { parseDecimal } from '../body/useWeightPrompt';
import { EQUIPMENT_NAMES, MUSCLE_NAMES, getExercise, type Exercise } from './library';
import { platesFor, warmupSets } from './progression';
import type { TrainingPrefs } from './trainingStore';
import './workout.css';

const kg = (v: number) => formatKg(v, v % 1 ? 2 : 0);

/** Technik-Hinweise und Ersatzübungen („Gerät besetzt"). */
export function ExerciseInfoSheet({
  exercise,
  custom,
  onClose,
  onSwap,
}: {
  exercise: Exercise;
  custom: Exercise[];
  onClose: () => void;
  onSwap?: (exerciseId: string) => void;
}) {
  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 0.6, 1]} initialBreakpoint={0.6}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-training">
          <h2>{exercise.name}</h2>
          <p className="gf-secondary">
            {MUSCLE_NAMES[exercise.primary]} · {EQUIPMENT_NAMES[exercise.equipment]}
            {exercise.load === 'perHand' ? ' · Gewicht pro Hand' : exercise.load === 'added' ? ' · Gewicht = Zusatzgewicht' : ''}
          </p>
          {exercise.cues.length > 0 && (
            <>
              <h3>Technik</h3>
              <ul className="gf-cues">
                {exercise.cues.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          )}
          {exercise.alternatives.length > 0 && (
            <>
              <h3>Gerät besetzt? Stattdessen:</h3>
              <ul className="gf-alts">
                {exercise.alternatives.map((a) => {
                  const alt = getExercise(a.id, custom);
                  return (
                    <li key={a.id}>
                      <div>
                        <strong>{alt.name}</strong>
                        <span>{a.tip}</span>
                      </div>
                      {onSwap && (
                        <button className="gf-button secondary" onClick={() => onSwap(a.id)}>
                          Tauschen
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </IonContent>
    </IonModal>
  );
}

/** Aufwärmsätze vor dem ersten schweren Satz, mit Scheiben pro Seite. */
export function WarmupSheet({ exercise, workKg, prefs, onClose }: { exercise: Exercise; workKg: number; prefs: TrainingPrefs; onClose: () => void }) {
  const sets = warmupSets(workKg, exercise.load, exercise.equipment, prefs.barKg, prefs.increments);
  const barbell = exercise.equipment === 'barbell' || exercise.equipment === 'smith';
  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 0.5, 0.9]} initialBreakpoint={0.5}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-training">
          <h2>Aufwärmen</h2>
          <p className="gf-secondary">
            {exercise.name} · Arbeitsgewicht {kg(workKg)}
          </p>
          {sets.length === 0 ? (
            <p>Trag zuerst das Arbeitsgewicht im ersten Satz ein.</p>
          ) : (
            <table className="gf-warmup">
              <thead>
                <tr>
                  <th scope="col">Gewicht</th>
                  <th scope="col">Wdh.</th>
                  {barbell && <th scope="col">Scheiben pro Seite</th>}
                </tr>
              </thead>
              <tbody>
                {sets.map((s) => (
                  <tr key={s.kg}>
                    <td className="gf-num">{kg(s.kg)}</td>
                    <td className="gf-num">{s.reps}</td>
                    {barbell && <td>{plateText(s.kg, prefs)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="gf-secondary gf-footnote">Locker und ohne Ermüdung – die Aufwärmsätze zählen nicht als Arbeitssätze.</p>
        </div>
      </IonContent>
    </IonModal>
  );
}

function plateText(total: number, prefs: TrainingPrefs): string {
  const r = platesFor(total, prefs.barKg, prefs.plates);
  if (r.perSide.length === 0) return 'leere Stange';
  return r.perSide.map((p) => formatNumber(p, { maxDecimals: 2 })).join(' + ');
}

const PLATE_COLORS: Record<string, string> = {
  '25': 'var(--gf-critical)',
  '20': 'var(--gf-ski)',
  '15': 'var(--gf-warning)',
  '10': 'var(--gf-good)',
  '5': 'var(--gf-label-2)',
};

/** Scheibenrechner: welche Scheiben pro Seite für ein Zielgewicht? */
export function PlateSheet({ startKg, prefs, onClose }: { startKg: number; prefs: TrainingPrefs; onClose: () => void }) {
  const [text, setText] = useState(startKg > 0 ? formatNumber(startKg, { maxDecimals: 2 }) : '');
  const target = parseDecimal(text) ?? 0;
  const r = platesFor(target, prefs.barKg, prefs.plates);
  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 0.6, 0.9]} initialBreakpoint={0.6}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-training">
          <h2>Scheibenrechner</h2>
          <label className="gf-plate-input">
            <span>Gesamtgewicht</span>
            <input type="text" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} aria-label="Gesamtgewicht in kg" />
            <span>kg</span>
          </label>
          <p className="gf-secondary">Stange {kg(prefs.barKg)} · pro Seite:</p>
          {target > 0 && (
            <>
              <div className="gf-plates" aria-hidden="true">
                <span className="gf-plate-bar" />
                {r.perSide.map((p, i) => (
                  <span
                    key={i}
                    className="gf-plate"
                    style={{ height: `${28 + Math.min(p, 25) * 2.6}px`, background: PLATE_COLORS[String(p)] ?? 'var(--gf-label-3)' }}
                  />
                ))}
              </div>
              <p className="gf-plate-text">{r.perSide.length ? r.perSide.map((p) => formatNumber(p, { maxDecimals: 2 })).join(' + ') + ' kg' : 'Nur die Stange'}</p>
              {r.rest !== 0 && (
                <p className="gf-secondary">
                  Genau {kg(target)} geht mit diesen Scheiben nicht – möglich sind {kg(r.total)}.
                </p>
              )}
            </>
          )}
        </div>
      </IonContent>
    </IonModal>
  );
}
