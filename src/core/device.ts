/**
 * Geräte-Funktionen mit Rückfall für Webapps:
 * - Haptik: in der nativen Hülle echte Vibration; in Safari (iOS 18+) ein
 *   kurzer Tick über einen versteckten Schalter – nur direkt nach einem Tippen.
 * - Ton: kurzer Signalton über Web Audio (wird beim ersten Tippen freigeschaltet).
 * - Bildschirm wach halten (Wake Lock), z. B. im Workout und beim Ski-Tracking.
 */
import { useEffect } from 'react';
import { native } from './native';

export type HapticKind = 'light' | 'medium' | 'success' | 'warning';

let switchEl: HTMLLabelElement | null = null;

function webHapticTick(): void {
  if (typeof document === 'undefined') return;
  if (!switchEl) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-10px;top:0';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    switchEl = label;
  }
  switchEl.click();
}

/** Kurzes haptisches Feedback, wo das Gerät es kann. */
export function haptic(kind: HapticKind = 'light'): void {
  if (native.haptic(kind)) return;
  webHapticTick();
}

let audio: AudioContext | null = null;

/** Muss aus einem Tipp heraus aufgerufen werden, damit iOS später Töne erlaubt. */
export function unlockAudio(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    /* ohne Ton weiter */
  }
}

/** Zwei kurze Töne (Pause vorbei) bzw. ein heller Ton (Rekord). */
export function beep(kind: 'rest-done' | 'record' = 'rest-done'): void {
  if (!audio) return;
  const ctx = audio;
  const tones = kind === 'record' ? [880, 1175, 1568] : [880, 880];
  tones.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.18;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  });
}

/**
 * Hält den Bildschirm an, solange `active` wahr ist. iOS gibt die Sperre beim
 * App-Wechsel frei – wir holen sie zurück, sobald die App wieder sichtbar ist.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    if (native.keepAwake(true)) return () => void native.keepAwake(false);
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
        sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) void sentinel.release();
      } catch {
        /* nicht unterstützt oder abgelehnt – App funktioniert trotzdem */
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void request();
    };
    void request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release();
    };
  }, [active]);
}
