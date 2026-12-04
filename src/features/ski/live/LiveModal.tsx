import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonSpinner, IonTitle, IonToolbar, useIonActionSheet, useIonAlert } from '@ionic/react';
import { arrowUpOutline, cafeOutline, chevronDown, moonOutline, peopleOutline, stopCircle, trendingDownOutline, walkOutline, warningOutline } from 'ionicons/icons';

import { clock, prefersReducedMotion, useNow } from '../../../core/hooks';
import { haptic } from '../../../core/device';
import { native } from '../../../core/native';
import { formatDuration, formatKm, formatKmh, formatMeters, formatNumber, NBSP, plural } from '../../../core/format';
import type { PointActivity } from '../engine/analyze';
import { liveTracker, useLiveTracker, type LiveSnapshot } from './liveTracker';
import '../ski.css';

const ACTIVITY: Record<PointActivity, { label: string; icon: string }> = {
  lift: { label: 'Lift', icon: arrowUpOutline },
  downhill: { label: 'Abfahrt', icon: trendingDownOutline },
  break: { label: 'Pause', icon: cafeOutline },
  queue: { label: 'Anstehen', icon: peopleOutline },
  walk: { label: 'Gehen', icon: walkOutline },
  gap: { label: 'Lücke', icon: warningOutline },
};

interface LiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Nach dem Beenden: ausgewerteten Tag zeigen. */
  onFinished: (dates: string[]) => void;
}

/** Vollbild-Ansicht während der Aufzeichnung: große Zahlen, auch mit Handschuhen bedienbar. */
export function LiveModal({ isOpen, onClose, onFinished }: LiveModalProps) {
  const live = useLiveTracker();
  const [pocket, setPocket] = useState(false);
  // Im Taschenmodus nichts im Sekundentakt neu zeichnen (Akku)
  const now = useNow(1000, isOpen && !pocket);
  useEffect(() => liveTracker.setLowPower(pocket || !isOpen), [pocket, isOpen]);
  const [presentSheet] = useIonActionSheet();
  const [presentAlert] = useIonAlert();
  const s = live.summary;
  const elapsed = live.session ? now - live.session.startedAt : 0;
  const act = live.activity ? ACTIVITY[live.activity] : undefined;

  const confirmStop = () =>
    presentSheet({
      header: 'Aufzeichnung beenden?',
      subHeader: 'Der Skitag wird ausgewertet und gespeichert.',
      buttons: [
        {
          text: 'Beenden und auswerten',
          handler: () => {
            void liveTracker.finish().then((dates) => {
              haptic('success');
              onFinished(dates);
            });
          },
        },
        {
          text: 'Verwerfen',
          role: 'destructive',
          handler: () => {
            void presentAlert({
              header: 'Aufzeichnung verwerfen?',
              message: 'Alle Punkte dieser Aufzeichnung werden gelöscht. Das lässt sich nicht rückgängig machen.',
              buttons: [
                { text: 'Abbrechen', role: 'cancel' },
                { text: 'Verwerfen', role: 'destructive', handler: () => void liveTracker.discard().then(onClose) },
              ],
            });
          },
        },
        { text: 'Weiter aufzeichnen', role: 'cancel' },
      ],
    });

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose} className="gf-live-modal mod-ski">
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={onClose} aria-label="Minimieren – Aufzeichnung läuft weiter">
              <IonIcon slot="icon-only" icon={chevronDown} />
            </IonButton>
          </IonButtons>
          <IonTitle>
            <span className="gf-rec-dot" aria-hidden="true" /> {live.status === 'tracking' ? clock(elapsed) : 'Skitag'}
          </IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="gf-live">
          {live.status === 'error' ? (
            <div className="gf-live-error" role="alert">
              <IonIcon icon={warningOutline} aria-hidden="true" />
              <p>{live.error}</p>
              <button className="gf-button block big" onClick={() => void liveTracker.start()}>
                Erneut versuchen
              </button>
            </div>
          ) : live.status !== 'tracking' ? (
            <div className="gf-live-wait" role="status">
              <IonSpinner name="crescent" />
              <p>Suche GPS-Signal … Geh am besten kurz ins Freie.</p>
            </div>
          ) : (
            <>
              <p className="gf-live-speed">
                <span className="gf-live-speed-value gf-num" aria-hidden="true">
                  {formatNumber(Math.round(live.speedKmh))}
                </span>
                <span className="gf-live-speed-unit" aria-hidden="true">
                  km/h
                </span>
                <span className="gf-visually-hidden">Tempo {Math.round(live.speedKmh)} Kilometer pro Stunde</span>
              </p>
              {act && (
                <p className={`gf-live-status act-${live.activity}`} role="status">
                  <IonIcon icon={act.icon} aria-hidden="true" />
                  <span>
                    {act.label}
                    {live.where ? ` · ${live.where}` : ''}
                  </span>
                </p>
              )}
            </>
          )}

          <dl className="gf-live-grid">
            <Tile label="Abfahrten" value={formatNumber(s?.runs ?? 0)} />
            <Tile label="Höhenmeter" value={formatMeters(s?.verticalDownM ?? 0)} />
            <Tile label="Strecke" value={formatKm(s?.distanceKm ?? 0)} />
            <Tile label="Max-Tempo" value={formatKmh(s?.maxSpeedKmh ?? 0)} />
            <Tile label="In Bewegung" value={formatDuration(s?.activeMin ?? 0)} />
            <Tile label="GPS" value={live.lastFix?.acc !== undefined ? `±${NBSP}${Math.round(live.lastFix.acc)}${NBSP}m` : '–'} />
          </dl>

          {live.lastGapSec !== undefined && live.lastGapSec > 60 && (
            <p className="gf-live-note">
              Die Aufzeichnung war {formatDuration(live.lastGapSec / 60)} unterbrochen (Bildschirm gesperrt?). Bergfahrten
              dazwischen werden ergänzt.
            </p>
          )}

          <div className="gf-live-actions">
            <button className="gf-button secondary big" onClick={() => setPocket(true)} disabled={live.status !== 'tracking'}>
              <IonIcon icon={moonOutline} aria-hidden="true" /> Taschenmodus
            </button>
            <button className="gf-button danger big" onClick={confirmStop}>
              <IonIcon icon={stopCircle} aria-hidden="true" /> Beenden
            </button>
          </div>
          <p className="gf-live-hint">
            {native.isNative
              ? 'Du kannst das iPhone ganz normal sperren – die Aufzeichnung läuft im Hintergrund weiter.'
              : 'Lass das iPhone entsperrt – im Taschenmodus ist der Bildschirm schwarz und gegen Tippen gesperrt. Ist das iPhone gesperrt, pausiert Safari die Aufzeichnung.'}
          </p>
        </div>
      </IonContent>
      {pocket && <PocketMode live={live} onUnlock={() => setPocket(false)} />}
    </IonModal>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="gf-live-tile">
      <dt>{label}</dt>
      <dd className="gf-num">{value}</dd>
    </div>
  );
}

const HOLD_MS = 1200;

/**
 * Taschenmodus: schwarzer Bildschirm (OLED spart Strom), nur ganz gedämpft die
 * wichtigsten Zahlen. Entsperren durch Gedrückthalten – so löst die Hosentasche
 * nichts aus. VoiceOver/Tastatur: Aktivieren genügt.
 */
function PocketMode({ live, onUnlock }: { live: LiveSnapshot; onUnlock: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const now = useNow(30_000);
  const s = live.summary;
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = () => {
    setHolding(true);
    timer.current = window.setTimeout(() => {
      haptic('medium');
      onUnlock();
    }, HOLD_MS);
  };
  const cancel = () => {
    setHolding(false);
    window.clearTimeout(timer.current);
  };
  // Tastatur und VoiceOver lösen ein Klick-Ereignis ohne Finger aus (detail 0)
  const onClick = (e: MouseEvent) => {
    if (e.detail === 0) onUnlock();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') onUnlock();
  };

  return createPortal(
    <div className="gf-pocket" role="dialog" aria-modal="true" aria-label="Taschenmodus">
      <p className="gf-pocket-time gf-num">{new Date(now).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</p>
      <p className="gf-pocket-stats gf-num">
        {plural(s?.runs ?? 0, 'Abfahrt', 'Abfahrten')} · {formatMeters(s?.verticalDownM ?? 0)}
      </p>
      <button
        className={`gf-pocket-hold${holding ? ' holding' : ''}${prefersReducedMotion() ? ' reduced' : ''}`}
        style={{ ['--hold' as string]: `${HOLD_MS}ms` }}
        onPointerDown={start}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onClick={onClick}
        onKeyDown={onKey}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Taschenmodus beenden"
      >
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="44" className="track" />
          <circle cx="50" cy="50" r="44" className="fill" pathLength={100} />
        </svg>
        <IonIcon icon={moonOutline} aria-hidden="true" />
      </button>
      <p className="gf-pocket-hint">Zum Entsperren gedrückt halten</p>
    </div>,
    document.body,
  );
}
