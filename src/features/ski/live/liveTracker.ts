/**
 * Live-Aufzeichnung. Läuft außerhalb von React weiter (Tabwechsel, Ansicht
 * minimiert) und speichert alle paar Sekunden ein Stück in IndexedDB – so
 * geht nichts verloren, wenn iOS die App beendet.
 *
 * Grenze der Webapp: Ist das iPhone gesperrt oder die App im Hintergrund,
 * hält iOS das JavaScript an und es kommen keine Positionen. Deshalb hält die
 * Live-Ansicht den Bildschirm wach (Taschenmodus: schwarz, gesperrt gegen
 * versehentliches Tippen). Lücken werden in der Auswertung erkannt und, wo
 * möglich, überbrückt (z. B. eine Bergfahrt). In der nativen Hülle (M9) läuft
 * das GPS auch bei gesperrtem Bildschirm.
 */
import { useSyncExternalStore } from 'react';
import { native } from '../../../core/native';
import type { SkiDaySummary, TrackPoint } from '../types';
import { analyzeTrack, currentLift, type PointActivity } from '../engine/analyze';
import type { SkiData } from '../engine/skiData';
import {
  appendLivePoints,
  discardLiveTrack,
  finishLiveTrack,
  getLiveSession,
  loadLivePoints,
  skiDataOrUndefined,
  startLiveTrack,
  type LiveSession,
} from '../skiStore';
import { db, isPreview } from '../../../core/db';
import { todayKey } from '../../../core/dates';

export type LiveStatus = 'idle' | 'starting' | 'tracking' | 'error';

export interface LiveSnapshot {
  status: LiveStatus;
  session?: LiveSession;
  error?: string;
  points: number;
  lastFix?: TrackPoint;
  /** Aktuelles Tempo in km/h. */
  speedKmh: number;
  activity?: PointActivity;
  /** Lift- oder Pistenname zur aktuellen Tätigkeit. */
  where?: string;
  summary?: SkiDaySummary;
  /** Zuletzt erkannte Lücke in Sekunden (z. B. nach dem Entsperren). */
  lastGapSec?: number;
}

const FLUSH_EVERY_MS = 10_000;
const ANALYZE_EVERY_MS = 15_000;
/** Seltener auswerten, wenn niemand hinsieht (Taschenmodus, Ansicht zu). */
const ANALYZE_LOW_POWER_MS = 60_000;

class LiveController {
  private snap: LiveSnapshot = { status: 'idle', points: 0, speedKmh: 0 };
  private listeners = new Set<() => void>();
  private points: TrackPoint[] = [];
  private buffer: TrackPoint[] = [];
  private watchId: number | undefined;
  private usingNative = false;
  private data: SkiData | undefined;
  private lastFlush = 0;
  private lastAnalyze = 0;
  private flushing: Promise<void> = Promise.resolve();
  private lowPower = false;

  /** Weniger rechnen, solange die Zahlen nicht sichtbar sind. */
  setLowPower(on: boolean) {
    const wasLow = this.lowPower;
    this.lowPower = on;
    // Beim Zurückkommen sofort aktuelle Zahlen zeigen
    if (wasLow && !on && this.active) this.analyze();
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getSnapshot = () => this.snap;

  private set(patch: Partial<LiveSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  get active() {
    return this.snap.status === 'starting' || this.snap.status === 'tracking';
  }

  /** Neue Aufzeichnung starten oder eine laufende fortsetzen. */
  async start(): Promise<void> {
    if (this.active) return;
    this.set({ status: 'starting', error: undefined });
    const session = await startLiveTrack();
    await this.attach(session);
  }

  /** Beim App-Start: eine nicht beendete Aufzeichnung fortsetzen oder abschließen. */
  async recover(): Promise<'resumed' | 'finished' | 'none'> {
    if (this.active) return 'none';
    const session = await getLiveSession();
    if (!session) return 'none';
    const track = await db.skiTracks.get(session.trackId);
    const pts = await loadLivePoints(session.trackId);
    const last = pts.at(-1)?.t ?? session.startedAt;
    // Von gestern oder lange nichts mehr gekommen: abschließen statt weiter zu messen
    if (track?.date !== todayKey() || Date.now() - last > 6 * 3600_000) {
      await finishLiveTrack(session.trackId);
      return 'finished';
    }
    this.set({ status: 'starting' });
    await this.attach(session);
    return 'resumed';
  }

  private async attach(session: LiveSession) {
    const track = await db.skiTracks.get(session.trackId);
    this.points = [...(track?.points ?? []), ...(await loadLivePoints(session.trackId))].sort((a, b) => a.t - b.t);
    this.buffer = [];
    this.data = await skiDataOrUndefined();
    this.set({ session, points: this.points.length });
    this.analyze();
    this.listenLifecycle(true);
    if (await native.startBackgroundLocation((p) => this.onPoint(p), (m) => this.fail(m))) {
      this.usingNative = true;
      this.set({ status: 'tracking' });
      return;
    }
    if (!('geolocation' in navigator)) {
      this.fail('Dieses Gerät kann keinen Standort bestimmen.');
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const c = pos.coords;
        this.onPoint({
          t: pos.timestamp || Date.now(),
          lat: c.latitude,
          lon: c.longitude,
          acc: c.accuracy,
          ...(c.altitude !== null ? { alt: c.altitude } : {}),
          ...(c.speed !== null && c.speed >= 0 ? { speed: c.speed } : {}),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          this.fail('Kein Zugriff auf den Standort. Erlaube ihn unter Einstellungen → Datenschutz → Ortungsdienste.');
        } else if (this.snap.status !== 'tracking') {
          // Kein Fix (noch): weiter warten, der Watch läuft weiter
          this.set({ status: 'starting' });
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
    );
  }

  private fail(message: string) {
    this.stopWatching();
    this.set({ status: 'error', error: message });
  }

  private onPoint(p: TrackPoint) {
    if (p.acc !== undefined && p.acc > 100) return;
    const prev = this.points.at(-1);
    if (prev && p.t <= prev.t) return;
    const gap = prev ? (p.t - prev.t) / 1000 : 0;
    this.points.push(p);
    this.buffer.push(p);
    const speedKmh = p.speed !== undefined ? p.speed * 3.6 : this.estimateSpeed() * 3.6;
    this.set({
      status: 'tracking',
      lastFix: p,
      points: this.points.length,
      speedKmh,
      ...(gap > 60 ? { lastGapSec: Math.round(gap) } : {}),
    });
    const now = Date.now();
    if (now - this.lastFlush >= FLUSH_EVERY_MS || this.buffer.length >= 30) void this.flush();
    if (now - this.lastAnalyze >= (this.lowPower ? ANALYZE_LOW_POWER_MS : ANALYZE_EVERY_MS) || gap > 60) this.analyze();
  }

  /** Punkte von außen einspielen (Vorschau/Tests). */
  feed(points: readonly TrackPoint[]) {
    if (!this.active) return;
    for (const p of points) this.onPoint(p);
    this.analyze();
  }

  /** Tempo aus den letzten Sekunden, falls das Gerät keins liefert. */
  private estimateSpeed(): number {
    const n = this.points.length;
    if (n < 2) return 0;
    const last = this.points[n - 1]!;
    let i = n - 2;
    while (i > 0 && last.t - this.points[i]!.t < 5000) i--;
    const a = this.points[i]!;
    const dt = (last.t - a.t) / 1000;
    if (dt <= 0 || dt > 30) return 0;
    const R = 6_371_000;
    const dLat = ((last.lat - a.lat) * Math.PI) / 180;
    const dLon = (((last.lon - a.lon) * Math.PI) / 180) * Math.cos((last.lat * Math.PI) / 180);
    return (Math.hypot(dLat, dLon) * R) / dt;
  }

  private analyze() {
    this.lastAnalyze = Date.now();
    if (this.points.length < 2) return;
    const { summary, track } = analyzeTrack(this.points, this.data);
    let activity = track.act.at(-1);
    let where: string | undefined;
    // Laufende Bergfahrt schon erkennen, bevor die Tagesauswertung sie zählt
    const riding = activity !== 'lift' && this.data ? currentLift(this.points, this.data) : undefined;
    if (riding) {
      activity = 'lift';
      where = riding.lift.name;
    } else if (activity === 'lift') where = summary.liftList?.at(-1)?.liftName;
    else if (activity === 'downhill') where = summary.runList?.at(-1)?.pisteName;
    this.set({ summary, activity, where });
  }

  private flush(): Promise<void> {
    const session = this.snap.session;
    if (!session || !this.buffer.length) return this.flushing;
    const chunk = this.buffer;
    this.buffer = [];
    this.lastFlush = Date.now();
    this.flushing = this.flushing.then(() => appendLivePoints(session.trackId, chunk)).catch(() => {
      // Speichern fehlgeschlagen: beim nächsten Mal erneut versuchen
      this.buffer = [...chunk, ...this.buffer];
    });
    return this.flushing;
  }

  private onHide = () => {
    if (document.visibilityState === 'hidden') void this.flush();
  };

  private listenLifecycle(on: boolean) {
    if (on) {
      document.addEventListener('visibilitychange', this.onHide);
      window.addEventListener('pagehide', this.onHide);
    } else {
      document.removeEventListener('visibilitychange', this.onHide);
      window.removeEventListener('pagehide', this.onHide);
    }
  }

  private stopWatching() {
    if (this.watchId !== undefined) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = undefined;
    if (this.usingNative) void native.stopBackgroundLocation();
    this.usingNative = false;
    this.listenLifecycle(false);
  }

  /** Aufzeichnung beenden und auswerten. Gibt die betroffenen Tage zurück. */
  async finish(): Promise<string[]> {
    const session = this.snap.session;
    this.stopWatching();
    await this.flush();
    this.reset();
    return session ? finishLiveTrack(session.trackId) : [];
  }

  async discard(): Promise<void> {
    const session = this.snap.session;
    this.stopWatching();
    await this.flushing;
    this.buffer = [];
    this.reset();
    if (session) await discardLiveTrack(session.trackId);
  }

  private reset() {
    this.points = [];
    this.buffer = [];
    this.snap = { status: 'idle', points: 0, speedKmh: 0 };
    for (const l of this.listeners) l();
  }
}

export const liveTracker = new LiveController();

// Nur in der Vorschau: Punkte mit eigenen Zeitstempeln einspielen (für Tests der Live-Ansicht)
if (isPreview && typeof window !== 'undefined') {
  (window as unknown as { __gfLiveFeed: (pts: TrackPoint[]) => void }).__gfLiveFeed = (pts) => liveTracker.feed(pts);
}

export function useLiveTracker(): LiveSnapshot {
  return useSyncExternalStore(liveTracker.subscribe, liveTracker.getSnapshot);
}
