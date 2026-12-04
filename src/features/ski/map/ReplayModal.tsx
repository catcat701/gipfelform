import { useEffect, useMemo, useRef, useState } from 'react';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar } from '@ionic/react';
import { locateOutline, pause, play } from 'ionicons/icons';

import { formatKmh, NBSP } from '../../../core/format';
import { prefersReducedMotion } from '../../../core/hooks';
import type { TrackAnalysis } from '../engine/analyze';
import type { SkiData } from '../engine/skiData';
import { ACTIVITY_NAMES, type SkiDaySummary } from '../types';
import { MapAttribution, SkiMapView, SpeedLegend } from './SkiMapView';

const FACTORS = [120, 300, 900];
const time = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Index des letzten Punkts mit Zeit ≤ t (binäre Suche). */
function indexAt(ts: Float64Array, t: number): number {
  let lo = 0;
  let hi = ts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ts[mid]! <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

interface ReplayModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: SkiData;
  analysis: TrackAnalysis;
  summary: SkiDaySummary;
  title: string;
}

/** Vollbild-Karte mit Wiedergabe des Skitags. */
export function ReplayModal({ isOpen, onClose, data, analysis, summary, title }: ReplayModalProps) {
  const ts = analysis.track.t;
  const t0 = ts[0] ?? 0;
  const t1 = ts.at(-1) ?? 0;
  const [t, setTState] = useState(t0);
  const tRef = useRef(t0);
  const setT = (v: number) => {
    tRef.current = v;
    setTState(v);
  };
  const [playing, setPlaying] = useState(false);
  const [factor, setFactor] = useState(FACTORS[1]!);
  const [follow, setFollow] = useState(true);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let prev: number | null = null;
    const step = (now: number) => {
      const dt = prev === null ? 0 : now - prev;
      prev = now;
      const next = Math.min(t1, tRef.current + dt * factor);
      tRef.current = next;
      setTState(next);
      if (next >= t1) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, factor, t1]);

  const togglePlay = () => {
    if (tRef.current >= t1) {
      setT(t0);
      setPlaying(true);
    } else setPlaying((p) => !p);
  };

  const idx = indexAt(ts, t);
  const act = analysis.track.act[idx];
  const where = useMemo(() => {
    if (act === 'lift') return summary.liftList?.find((l) => (l.startIdx ?? 0) <= idx && idx <= (l.endIdx ?? -1))?.liftName;
    if (act === 'downhill') return summary.runList?.find((r) => r.startIdx <= idx && idx <= r.endIdx)?.pisteName;
    return undefined;
  }, [act, idx, summary]);
  const kmh = (analysis.track.speed[idx] ?? 0) * 3.6;
  const label = act && act !== 'gap' ? ACTIVITY_NAMES[act] : 'Lücke';

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose} className="mod-ski">
      <IonHeader>
        <IonToolbar>
          <IonTitle>Wiedergabe</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onClose}>Fertig</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent scrollY={false}>
        <div className="gf-map-full">
          <SkiMapView
            data={data}
            track={analysis.track}
            {...(analysis.summary.maxSpeedIdx !== undefined ? { maxSpeedIdx: analysis.summary.maxSpeedIdx } : {})}
            maxSpeedKmh={analysis.summary.maxSpeedKmh}
            replayIdx={idx}
            follow={follow && playing && !prefersReducedMotion()}
            interactive
            label={`Karte: ${title}. Wiedergabe-Position ${time(t)}, ${label}`}
          />
        </div>
        <div className="gf-replay-bar">
          <div className="gf-replay-row">
            <button className="gf-replay-play" onClick={togglePlay} aria-label={playing ? 'Anhalten' : 'Abspielen'}>
              <IonIcon icon={playing ? pause : play} aria-hidden="true" />
            </button>
            <div className="gf-replay-info" aria-live="off">
              <strong>
                {time(t)} · {Math.round(kmh)}
                {NBSP}km/h
              </strong>
              <span>
                {label}
                {where ? ` · ${where}` : ''}
              </span>
            </div>
            <button
              className="gf-replay-speed"
              onClick={() => setFactor((f) => FACTORS[(FACTORS.indexOf(f) + 1) % FACTORS.length]!)}
              aria-label={`Wiedergabetempo ${factor}-fach, antippen zum Ändern`}
            >
              {factor}×
            </button>
            <button
              className="gf-replay-speed"
              onClick={() => setFollow((f) => !f)}
              aria-pressed={follow}
              aria-label="Karte folgt der Position"
              style={{ opacity: follow ? 1 : 0.55 }}
            >
              <IonIcon icon={locateOutline} aria-hidden="true" />
            </button>
          </div>
          <input
            className="gf-replay-range"
            type="range"
            min={t0}
            max={t1}
            step={1000}
            value={t}
            onChange={(e) => {
              setPlaying(false);
              setT(Number(e.target.value));
            }}
            aria-label="Zeitpunkt"
            aria-valuetext={`${time(t)}, ${label}${where ? `, ${where}` : ''}, ${formatKmh(kmh)}`}
          />
          <SpeedLegend />
          <MapAttribution />
        </div>
      </IonContent>
    </IonModal>
  );
}
