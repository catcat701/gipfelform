/**
 * Brücke zur nativen Hülle (Capacitor, Meilenstein 9). In der Webapp sind
 * alle Funktionen ohne Wirkung und geben `false` zurück – dann greift der
 * Web-Rückfall. In der nativen App registriert `src/native/bridge.ts` die
 * echten Plugins (Haptik, Bildschirm wach, Mitteilungen, Hintergrund-GPS).
 */
import type { HapticKind } from './device';
import type { TrackPoint } from '../features/ski/types';

export interface NativeBridge {
  isNative: boolean;
  haptic: (kind: HapticKind) => boolean;
  keepAwake: (on: boolean) => boolean;
  /** Mitteilung zu einem Zeitpunkt planen (z. B. Pausenende). Gibt eine ID zurück. */
  scheduleNotification: (title: string, body: string, at: number) => Promise<number | undefined>;
  cancelNotification: (id: number) => Promise<void>;
  /** GPS im Hintergrund starten; jeder Punkt geht an `onPoint`. */
  startBackgroundLocation: (onPoint: (p: TrackPoint) => void, onError: (message: string) => void) => Promise<boolean>;
  stopBackgroundLocation: () => Promise<void>;
}

const webFallback: NativeBridge = {
  isNative: false,
  haptic: () => false,
  keepAwake: () => false,
  scheduleNotification: async () => undefined,
  cancelNotification: async () => undefined,
  startBackgroundLocation: async () => false,
  stopBackgroundLocation: async () => undefined,
};

export let native: NativeBridge = webFallback;

export function installNativeBridge(bridge: NativeBridge): void {
  native = bridge;
}
