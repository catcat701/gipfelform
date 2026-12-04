/**
 * Native Brücke für die iOS-App (Capacitor). Wird nur im Web-Teil der App
 * geladen (`__NATIVE__`) und ersetzt die Web-Rückfälle:
 *  • GPS im Hintergrund – die Ski-Aufzeichnung läuft bei gesperrtem iPhone weiter
 *  • echte Haptik (Taptic Engine)
 *  • Mitteilungen zum Pausenende, auch wenn die App im Hintergrund ist
 *  • Bildschirm wach halten
 */
import { registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { KeepAwake } from '@capacitor-community/keep-awake';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import type { NativeBridge } from '../core/native';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

export function createNativeBridge(): NativeBridge {
  let watcherId: string | undefined;
  return {
    isNative: true,
    haptic: (kind) => {
      if (kind === 'success') void Haptics.notification({ type: NotificationType.Success });
      else if (kind === 'warning') void Haptics.notification({ type: NotificationType.Warning });
      else void Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
      return true;
    },
    keepAwake: (on) => {
      void (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
      return true;
    },
    scheduleNotification: async (title, body, at) => {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return undefined;
      const id = Math.floor(Math.random() * 2_000_000_000);
      await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(at), allowWhileIdle: true } }] });
      return id;
    },
    cancelNotification: async (id) => {
      await LocalNotifications.cancel({ notifications: [{ id }] });
    },
    startBackgroundLocation: async (onPoint, onError) => {
      if (watcherId) return true;
      watcherId = await BackgroundGeolocation.addWatcher(
        {
          // Mit backgroundMessage liefert das Plugin auch im Hintergrund Positionen
          backgroundMessage: 'Gipfelform zeichnet deinen Skitag auf.',
          backgroundTitle: 'Ski-Aufzeichnung läuft',
          requestPermissions: true,
          stale: false,
          distanceFilter: 0,
        },
        (location, error) => {
          if (error) {
            onError(
              error.code === 'NOT_AUTHORIZED'
                ? 'Kein Zugriff auf den Standort. Erlaube ihn in den iPhone-Einstellungen unter Gipfelform → Standort.'
                : error.message,
            );
            return;
          }
          if (!location) return;
          onPoint({
            t: location.time ?? Date.now(),
            lat: location.latitude,
            lon: location.longitude,
            acc: location.accuracy,
            ...(location.altitude !== null && location.altitude !== undefined ? { alt: location.altitude } : {}),
            ...(location.speed !== null && location.speed !== undefined && location.speed >= 0 ? { speed: location.speed } : {}),
          });
        },
      );
      return true;
    },
    stopBackgroundLocation: async () => {
      if (watcherId) await BackgroundGeolocation.removeWatcher({ id: watcherId });
      watcherId = undefined;
    },
  };
}
