import { useEffect, useMemo, useState } from 'react';
import { IonIcon, useIonActionSheet, useIonToast } from '@ionic/react';
import { cameraOutline, checkmarkCircle, closeCircle, imagesOutline, swapHorizontal } from 'ionicons/icons';

import { db } from '../../../core/db';
import { formatNumber } from '../../../core/format';
import { haptic } from '../../../core/device';
import { getFood, searchFoods, type FoodIndex } from '../foodDb';
import { scaleNutrients, type FoodItem } from '../foodTypes';
import { logMany, useUsage } from '../foodStore';
import { ResultList } from '../AddFoodModal';
import { alternatives, classify, cropsFor, embedImages, loadLabelBank, suggest, type LabelBank } from './recognize';
import '../food.css';

interface Row {
  item: FoodItem;
  grams: number;
  confidence: number;
  remembered?: boolean;
  checked: boolean;
}

type Phase =
  | { kind: 'start' }
  | { kind: 'working'; loaded: number; total: number }
  | { kind: 'done' }
  | { kind: 'failed'; message: string };

const MB = (b: number) => formatNumber(b / 1_048_576, { maxDecimals: 0 });

/**
 * Foto → Vorschläge → bestätigen. Das Foto bleibt auf dem iPhone und wird
 * nicht gespeichert; gemerkt werden nur Bild-Merkmale (Zahlen) zusammen mit
 * deiner Auswahl, damit ähnliche Fotos beim nächsten Mal besser klappen.
 */
export function PhotoPanel({ index, date, meal, onDone }: { index: FoodIndex; date: string; meal: string; onDone: () => void }) {
  const usage = useUsage();
  const [phase, setPhase] = useState<Phase>({ kind: 'start' });
  const [preview, setPreview] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [probs, setProbs] = useState<number[] | null>(null);
  const [embedding, setEmbedding] = useState<Float32Array | null>(null);
  const [predicted, setPredicted] = useState<string[]>([]);
  const [bank, setBank] = useState<LabelBank | null>(null);
  const [query, setQuery] = useState('');
  const [presentActions] = useIonActionSheet();
  const [presentToast] = useIonToast();

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const toRow = (foodKey: string, confidence: number, grams?: number, remembered?: boolean): Row | null => {
    const item = getFood(index, foodKey);
    if (!item) return null;
    const label = bank?.labels.find((l) => `bls:${l.code}` === foodKey);
    return { item, grams: grams ?? label?.grams ?? item.portions?.[0]?.grams ?? 100, confidence, ...(remembered ? { remembered } : {}), checked: confidence >= 0.2 || !!remembered };
  };

  const analyze = async (file: File) => {
    setPreview(URL.createObjectURL(file));
    setRows([]);
    setPhase({ kind: 'working', loaded: 0, total: 0 });
    try {
      const [b, crops, memories] = await Promise.all([bank ?? loadLabelBank(), cropsFor(file), db.photoMemory.toArray()]);
      setBank(b);
      const embeds = await embedImages(crops, (loaded, total) => setPhase({ kind: 'working', loaded, total }));
      const full = classify(embeds[0]!, b);
      const cropProbs = embeds.slice(1).map((e) => classify(e, b));
      const sugg = suggest(full, cropProbs, b, embeds[0]!, memories);
      const lastGrams = await Promise.all(sugg.map((s) => db.foodStats.get(s.foodKey)));
      const next = sugg.flatMap((s, i) => {
        const r = toRow(s.foodKey, s.confidence, s.remembered ? lastGrams[i]?.lastGrams : undefined, s.remembered);
        return r ? [r] : [];
      });
      // Der beste Vorschlag ist immer vorausgewählt
      if (next[0]) next[0].checked = true;
      setRows(next);
      setProbs(full);
      setEmbedding(embeds[0]!);
      setPredicted(sugg.map((s) => s.foodKey));
      setPhase({ kind: 'done' });
    } catch (e) {
      setPhase({
        kind: 'failed',
        message:
          e instanceof Error && /fetch|network|Failed/i.test(e.message)
            ? 'Das Erkennungsmodell muss beim ersten Mal aus dem Internet geladen werden (ca. 90 MB, am besten im WLAN). Danach funktioniert es offline.'
            : 'Die Erkennung hat auf diesem Gerät nicht geklappt. Such das Lebensmittel bitte unten über die Suche.',
      });
    }
  };

  const swap = (i: number) => {
    if (!bank || !probs) return;
    const taken = new Set(rows.map((r) => r.item.key));
    const alts = alternatives(probs, bank, taken, 7);
    void presentActions({
      header: 'Stattdessen …',
      buttons: [
        ...alts.map((l) => ({
          text: l.name,
          handler: () => {
            const r = toRow(`bls:${l.code}`, 0);
            if (r) setRows((list) => list.map((x, k) => (k === i ? { ...r, checked: true } : x)));
          },
        })),
        { text: 'Abbrechen', role: 'cancel' },
      ],
    });
  };

  const results = useMemo(() => (query.trim() ? searchFoods(index, query, usage, 8) : []), [index, query, usage]);
  const chosen = rows.filter((r) => r.checked && r.grams > 0);
  const kcal = chosen.reduce((s, r) => s + scaleNutrients(r.item.per100, r.grams).kcal, 0);

  const save = async () => {
    await logMany(date, meal, chosen.map((r) => ({ item: r.item, grams: r.grams })));
    if (embedding) {
      // Lernen: Bild-Merkmale + deine Auswahl (kein Foto) für ähnliche Fotos merken
      await db.photoMemory.bulkAdd(chosen.map((r) => ({ foodKey: r.item.key, name: r.item.name, embedding: Array.from(embedding), predicted, at: Date.now() })));
      const count = await db.photoMemory.count();
      if (count > 300) {
        const old = await db.photoMemory.orderBy('id').limit(count - 300).primaryKeys();
        await db.photoMemory.bulkDelete(old);
      }
    }
    haptic('success');
    void presentToast({ message: `${chosen.length} ${chosen.length === 1 ? 'Eintrag' : 'Einträge'} aus dem Foto übernommen`, duration: 2500, position: 'top' });
    onDone();
  };

  return (
    <div className="gf-photo-panel">
      {phase.kind === 'start' && (
        <p className="gf-secondary">
          Foto vom Teller machen – die App schlägt vor, was drauf ist. Du bestätigst und passt die Mengen an. Die Erkennung läuft auf dem iPhone, das Foto
          verlässt es nicht.
        </p>
      )}
      <div className="gf-button-row">
        <label className="gf-button gf-file-button">
          <IonIcon icon={cameraOutline} aria-hidden="true" /> Kamera
          <input type="file" accept="image/*" capture="environment" onChange={(e) => (e.target.files?.[0] && void analyze(e.target.files[0]), (e.target.value = ''))} />
        </label>
        <label className="gf-button secondary gf-file-button">
          <IonIcon icon={imagesOutline} aria-hidden="true" /> Aus Fotos
          <input type="file" accept="image/*" onChange={(e) => (e.target.files?.[0] && void analyze(e.target.files[0]), (e.target.value = ''))} />
        </label>
      </div>

      {preview && <img className="gf-photo-preview" src={preview} alt="Dein Foto" />}

      {phase.kind === 'working' && (
        <div className="gf-status" role="status">
          {phase.total > 0 && phase.loaded < phase.total ? (
            <>
              <span>
                Erkennungsmodell wird geladen (einmalig): {MB(phase.loaded)} von {MB(phase.total)} MB
              </span>
              <progress value={phase.loaded} max={phase.total} />
            </>
          ) : (
            <span>Erkenne Lebensmittel …</span>
          )}
        </div>
      )}
      {phase.kind === 'failed' && <p className="gf-form-warning">{phase.message}</p>}

      {rows.length > 0 && (
        <>
          <h3 className="gf-form-heading">Auf dem Foto</h3>
          <ul className="gf-photo-rows">
            {rows.map((r, i) => (
              <li key={`${r.item.key}-${i}`} className={r.checked ? 'checked' : ''}>
                <button
                  className="gf-photo-check"
                  onClick={() => setRows((l) => l.map((x, k) => (k === i ? { ...x, checked: !x.checked } : x)))}
                  aria-pressed={r.checked}
                  aria-label={`${r.item.name} ${r.checked ? 'abwählen' : 'auswählen'}`}
                >
                  <IonIcon icon={r.checked ? checkmarkCircle : closeCircle} aria-hidden="true" />
                </button>
                <div className="gf-photo-main">
                  <div className="gf-photo-name">
                    <strong>{r.item.name}</strong>
                    <span className="gf-secondary gf-footnote">
                      {r.remembered ? 'wie bei einem ähnlichen Foto' : r.confidence >= 0.5 ? 'sicher erkannt' : r.confidence >= 0.2 ? 'wahrscheinlich' : 'vielleicht'}
                    </span>
                  </div>
                  <div className="gf-photo-amount">
                    {[0.5, 1, 1.5].map((f) => {
                      const base = r.item.portions?.find((p) => p.label !== '100 g')?.grams ?? r.grams;
                      const g = Math.round(base * f);
                      return (
                        <button key={f} className={`gf-chip small${g === r.grams ? ' selected' : ''}`} onClick={() => setRows((l) => l.map((x, k) => (k === i ? { ...x, grams: g } : x)))}>
                          {f === 0.5 ? '½' : f === 1 ? '1' : '1½'} × {formatNumber(g)} g
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="range"
                    className="gf-range"
                    min={0}
                    max={Math.max(600, r.grams * 2)}
                    step={5}
                    value={r.grams}
                    aria-label={`Menge ${r.item.name}: ${r.grams} Gramm`}
                    onChange={(e) => setRows((l) => l.map((x, k) => (k === i ? { ...x, grams: Number(e.target.value) } : x)))}
                  />
                  <span className="gf-secondary gf-footnote">
                    {formatNumber(r.grams)} g · {formatNumber(Math.round(scaleNutrients(r.item.per100, r.grams).kcal))} kcal
                  </span>
                </div>
                <button className="gf-icon-button" onClick={() => swap(i)} aria-label={`${r.item.name} austauschen`}>
                  <IonIcon icon={swapHorizontal} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {(phase.kind === 'done' || phase.kind === 'failed') && (
        <>
          <h3 className="gf-form-heading">{phase.kind === 'failed' ? 'Lebensmittel suchen' : 'Fehlt etwas?'}</h3>
          <input className="gf-search-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Weiteres Lebensmittel suchen" aria-label="Weiteres Lebensmittel suchen" />
          <ResultList
            items={results}
            onPick={(item) => {
              setRows((l) => [...l, { item, grams: item.portions?.[0]?.grams ?? 100, confidence: 1, checked: true }]);
              setQuery('');
            }}
          />
        </>
      )}

      {chosen.length > 0 && (
        <button className="gf-button block" onClick={() => void save()}>
          {chosen.length} {chosen.length === 1 ? 'Eintrag' : 'Einträge'} übernehmen · {formatNumber(Math.round(kcal))} kcal
        </button>
      )}
      <p className="gf-secondary gf-footnote">
        Mengen sind Schätzungen – lieber kurz prüfen. Bildmodell: CLIP (OpenAI, MIT-Lizenz), lokal ausgeführt mit Transformers.js.
      </p>
    </div>
  );
}
