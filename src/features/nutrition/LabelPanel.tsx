import { useState } from 'react';
import { IonSpinner } from '@ionic/react';

import { formatNumber } from '../../core/format';
import type { FoodItem } from './foodTypes';
import { isConsistent, parseNutritionLabel } from './labelParse';
import { recognizeText } from './scanners';
import { saveCustomFood } from './foodStore';
import { NutrientForm, draftFrom, itemFromDraft, type NutrientDraft } from './NutrientForm';
import './food.css';

/**
 * Nährwerttabelle fotografieren → Texterkennung auf dem Gerät → Werte prüfen →
 * als eigenes Lebensmittel speichern. Beim allerersten Mal lädt die App die
 * deutsche Texterkennung (ca. 5 MB) und hält sie danach offline bereit.
 */
export function LabelPanel({ onSaved }: { onSaved: (item: FoodItem) => void }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<NutrientDraft | null>(null);
  const [found, setFound] = useState(0);
  const [showErrors, setShowErrors] = useState(false);

  const onFile = async (file: File) => {
    setError(null);
    setBusy(0);
    try {
      const text = await recognizeText(file, (p) => setBusy(p));
      const values = parseNutritionLabel(text);
      setFound(Object.keys(values).length);
      setDraft(draftFrom(values));
      if (Object.keys(values).length === 0) setError('Ich konnte keine Nährwerte lesen. Foto gerade und scharf, Tabelle füllt das Bild – oder Werte unten eintippen.');
      else if (!isConsistent(values)) setError('Einige Werte sind unsicher erkannt. Bitte mit der Packung vergleichen.');
    } catch {
      setError('Die Texterkennung ließ sich nicht laden. Beim ersten Mal braucht sie Internet; danach geht sie offline.');
      setDraft(draftFrom());
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!draft) return;
    const r = itemFromDraft(draft);
    if (!r.item) {
      setShowErrors(true);
      return;
    }
    onSaved(await saveCustomFood(r.item));
    setDraft(null);
  };

  return (
    <div className="gf-label">
      <p className="gf-secondary">Fotografiere die Nährwerttabelle (pro 100 g). Die Erkennung läuft auf dem iPhone, das Foto wird nicht gespeichert.</p>
      <label className="gf-button block gf-file-button">
        Etikett fotografieren
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
            e.target.value = '';
          }}
        />
      </label>
      {busy !== null && (
        <p className="gf-status" role="status">
          <IonSpinner name="dots" /> Lese Etikett … {busy > 0 ? `${formatNumber(Math.round(busy * 100))} %` : ''}
        </p>
      )}
      {error && <p className="gf-form-warning">{error}</p>}
      {draft && (
        <>
          {found > 0 && <p className="gf-secondary">{found} Werte erkannt. Name ergänzen und prüfen:</p>}
          <NutrientForm draft={draft} onChange={setDraft} showErrors={showErrors} />
          <button className="gf-button block" onClick={() => void save()}>
            Speichern und Menge wählen
          </button>
        </>
      )}
      {!draft && (
        <button className="gf-link mod-nutrition" onClick={() => setDraft(draftFrom())}>
          Werte lieber selbst eintippen
        </button>
      )}
    </div>
  );
}
