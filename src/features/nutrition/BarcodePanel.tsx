import { useEffect, useRef, useState } from 'react';
import { IonSpinner } from '@ionic/react';

import { db } from '../../core/db';
import { haptic } from '../../core/device';
import type { FoodItem } from './foodTypes';
import { isValidBarcode, lookupBarcode } from './off';
import { scanBarcode } from './scanners';
import { saveCustomFood } from './foodStore';
import { NutrientForm, draftFrom, itemFromDraft, type NutrientDraft } from './NutrientForm';
import './food.css';

type State =
  | { kind: 'idle' }
  | { kind: 'camera' }
  | { kind: 'looking'; code: string }
  | { kind: 'unknown'; code: string }
  | { kind: 'offline'; code: string }
  | { kind: 'error'; message: string };

/**
 * Barcode scannen (Kamera) oder eintippen → Open Food Facts. Gefundene
 * Produkte bleiben offline gespeichert. Unbekannte Produkte legst du einmal
 * selbst an – beim nächsten Scan sind sie dann da.
 */
export function BarcodePanel({ onFound }: { onFound: (item: FoodItem) => void }) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [manual, setManual] = useState('');
  const [draft, setDraft] = useState<NutrientDraft>(draftFrom());
  const [showErrors, setShowErrors] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => stopCamera, []);

  const lookup = async (code: string) => {
    stopCamera();
    setState({ kind: 'looking', code });
    const r = await lookupBarcode(code);
    if (r.status === 'found') {
      haptic('success');
      setState({ kind: 'idle' });
      onFound(r.item);
    } else if (r.status === 'unknown') setState({ kind: 'unknown', code });
    else setState({ kind: 'offline', code });
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setState({ kind: 'camera' });
      requestAnimationFrame(() => void runLoop(stream));
    } catch {
      setState({
        kind: 'error',
        message: 'Kein Zugriff auf die Kamera. Erlaube ihn in den iPhone-Einstellungen oder tippe den Code unten ein.',
      });
    }
  };

  const runLoop = async (stream: MediaStream) => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    await video.play().catch(() => undefined);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    while (streamRef.current === stream && ctx) {
      if (video.videoWidth > 0) {
        // Mittlerer Streifen reicht und ist schneller
        const w = video.videoWidth;
        const h = Math.round(video.videoHeight * 0.5);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, (video.videoHeight - h) / 2, w, h, 0, 0, w, h);
        const code = await scanBarcode(ctx.getImageData(0, 0, w, h)).catch(() => undefined);
        if (code && isValidBarcode(code)) {
          haptic('light');
          await lookup(code);
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  };

  const saveUnknown = async (code: string) => {
    const r = itemFromDraft(draft);
    if (!r.item) {
      setShowErrors(true);
      return;
    }
    const saved = await saveCustomFood(r.item);
    // Unter dem Barcode merken, damit der nächste Scan es findet
    await db.productCache.put({ barcode: code, item: { ...saved }, fetchedAt: Date.now() });
    onFound(saved);
    setState({ kind: 'idle' });
  };

  return (
    <div className="gf-barcode">
      {state.kind === 'camera' ? (
        <div className="gf-camera">
          <video ref={videoRef} playsInline muted aria-label="Kamerabild" />
          <div className="gf-camera-guide" aria-hidden="true" />
          <p className="gf-camera-hint">Barcode in den Rahmen halten</p>
          <button className="gf-button secondary" onClick={() => (stopCamera(), setState({ kind: 'idle' }))}>
            Abbrechen
          </button>
        </div>
      ) : (
        <button className="gf-button block" onClick={() => void startCamera()}>
          Kamera öffnen und scannen
        </button>
      )}

      {state.kind === 'looking' && (
        <p className="gf-status" role="status">
          <IonSpinner name="dots" /> Suche {state.code} …
        </p>
      )}
      {state.kind === 'error' && <p className="gf-form-error">{state.message}</p>}
      {state.kind === 'offline' && (
        <p className="gf-form-warning" role="status">
          Den Code {state.code} kann ich gerade nicht online nachschlagen (kein Internet oder in den Einstellungen ausgeschaltet). Später erneut scannen oder unten selbst anlegen.
        </p>
      )}

      <form
        className="gf-manual-code"
        onSubmit={(e) => {
          e.preventDefault();
          const code = manual.replace(/\D/g, '');
          if (isValidBarcode(code)) void lookup(code);
          else setState({ kind: 'error', message: 'Das ist kein gültiger Barcode (8 oder 13 Ziffern, Prüfziffer stimmt nicht).' });
        }}
      >
        <label>
          <span>Code eintippen</span>
          <input type="text" inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="z. B. 4006381333931" />
        </label>
        <button className="gf-button secondary" type="submit" disabled={manual.replace(/\D/g, '').length < 8}>
          Suchen
        </button>
      </form>

      {(state.kind === 'unknown' || state.kind === 'offline') && (
        <section className="gf-unknown">
          <h3>{state.kind === 'unknown' ? 'Produkt unbekannt' : 'Selbst anlegen'}</h3>
          <p className="gf-secondary">Trag die Werte von der Packung ein (pro 100 g). Beim nächsten Scan erkennt die App das Produkt.</p>
          <NutrientForm draft={draft} onChange={setDraft} showErrors={showErrors} />
          <button className="gf-button block" onClick={() => void saveUnknown(state.code)}>
            Speichern
          </button>
        </section>
      )}
      <p className="gf-secondary gf-footnote">Produktdaten: Open Food Facts (ODbL). Gescannte Produkte bleiben offline gespeichert.</p>
    </div>
  );
}
