import { useEffect, useRef, useState } from 'react';
import { IonIcon, IonItem, IonLabel, IonList, IonNote, IonSpinner, IonToggle, useIonAlert, useIonToast } from '@ionic/react';
import { archiveOutline, downloadOutline, gridOutline, lockClosedOutline, trashOutline } from 'ionicons/icons';
import { useLiveQuery } from 'dexie-react-hooks';

import { deleteAllData, exportBackup, foodCsv, importBackup, parseBackup, skiCsv, trainingCsv, weightCsv } from '../../core/backup';
import { getSetting, requestPersistentStorage, setSetting } from '../../core/db';
import { todayKey } from '../../core/dates';
import { formatNumber, NBSP } from '../../core/format';
import { useNow } from '../../core/hooks';
import { shareFile } from '../ski/shareImage';
import { Page } from '../../ui/Page';

const mb = (bytes: number) => `${formatNumber(bytes / 1_048_576, { maxDecimals: bytes < 10_485_760 ? 1 : 0 })}${NBSP}MB`;

function useStorage() {
  const [info, setInfo] = useState<{ usage?: number; quota?: number; persisted?: boolean }>({});
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const est = await navigator.storage?.estimate?.().catch(() => undefined);
      const persisted = await navigator.storage?.persisted?.().catch(() => undefined);
      if (!cancelled) setInfo({ ...(est?.usage !== undefined ? { usage: est.usage } : {}), ...(est?.quota !== undefined ? { quota: est.quota } : {}), ...(persisted !== undefined ? { persisted } : {}) });
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);
  return { info, refresh: () => setTick((t) => t + 1) };
}

/** Backup, Einspielen, CSV-Export, Speicherplatz und Löschen. */
export function DataSettingsPage() {
  const [withPhotos, setWithPhotos] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const lastBackup = useLiveQuery(() => getSetting<number | null>('backup.lastAt', null), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const { info, refresh } = useStorage();
  const now = useNow(60_000);
  const toast = (message: string) => void presentToast({ message, duration: 2600, position: 'top' });

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Das hat nicht geklappt.');
    } finally {
      setBusy(null);
    }
  };

  const backup = () =>
    run('backup', async () => {
      const { json } = await exportBackup({ photos: withPhotos });
      await shareFile(new File([json], `gipfelform-backup-${todayKey()}.json`, { type: 'application/json' }), 'Gipfelform-Backup');
      await setSetting('backup.lastAt', Date.now());
    });

  const csv = (name: string, make: () => Promise<string>) =>
    run(name, async () => {
      await shareFile(new File([await make()], `gipfelform-${name}-${todayKey()}.csv`, { type: 'text/csv' }), `Gipfelform ${name}`);
    });

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      const date = new Date(parsed.exportedAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
      void presentAlert({
        header: 'Backup einspielen?',
        message: `Backup vom ${date}. Alle Bereiche im Backup ersetzen die Daten auf diesem iPhone.`,
        buttons: [
          { text: 'Abbrechen', role: 'cancel' },
          {
            text: 'Einspielen',
            role: 'destructive',
            handler: () =>
              void run('import', async () => {
                const rows = await importBackup(parsed);
                toast(`${formatNumber(rows)} Einträge eingespielt.`);
                refresh();
              }),
          },
        ],
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Datei nicht lesbar.');
    }
  };

  const removeAll = () =>
    presentAlert({
      header: 'Alle Daten löschen?',
      message: 'Profil, Essen, Training, Skitage und Fotos werden von diesem iPhone entfernt. Ohne Backup ist das endgültig.',
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Alles löschen',
          role: 'destructive',
          handler: () =>
            void presentAlert({
              header: 'Wirklich alles löschen?',
              buttons: [
                { text: 'Nein', role: 'cancel' },
                {
                  text: 'Ja, löschen',
                  role: 'destructive',
                  handler: () =>
                    void deleteAllData().then(() => {
                      location.reload();
                    }),
                },
              ],
            }),
        },
      ],
    });

  const days = lastBackup ? Math.floor((now - lastBackup) / 86_400_000) : undefined;

  return (
    <Page title="Daten und Backup" backText="Zurück">
      <h3 className="gf-form-heading">Backup</h3>
      <IonList inset className="gf-form">
        <IonItem lines="full">
          <IonLabel className="ion-text-wrap">
            <p className="gf-settings-text">
              Sichert alles in eine Datei. Im Teilen-Menü „In Dateien sichern“ wählen – zum Beispiel in iCloud Drive.
              {days !== undefined && ` Letztes Backup: ${days === 0 ? 'heute' : days === 1 ? 'gestern' : `vor ${days} Tagen`}.`}
            </p>
          </IonLabel>
        </IonItem>
        <IonItem lines="full">
          <IonToggle checked={withPhotos} onIonChange={(e) => setWithPhotos(e.detail.checked)}>
            Fortschrittsfotos mitsichern
          </IonToggle>
        </IonItem>
        <IonItem button detail={false} lines="full" onClick={() => void backup()} disabled={busy !== null}>
          <IonIcon slot="start" icon={archiveOutline} aria-hidden="true" />
          <IonLabel className="gf-settings-action">Backup erstellen</IonLabel>
          {busy === 'backup' && <IonSpinner slot="end" name="crescent" />}
        </IonItem>
        <IonItem button detail={false} lines="none" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
          <IonIcon slot="start" icon={downloadOutline} aria-hidden="true" />
          <IonLabel className="gf-settings-action">Backup einspielen …</IonLabel>
          {busy === 'import' && <IonSpinner slot="end" name="crescent" />}
        </IonItem>
      </IonList>
      <input
        ref={fileRef}
        className="gf-file-input"
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void onImport(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <h3 className="gf-form-heading">Tabellen (CSV)</h3>
      <IonList inset className="gf-form">
        {(
          [
            ['ernaehrung', 'Ernährung', foodCsv],
            ['gewicht', 'Gewicht', weightCsv],
            ['training', 'Training (alle Sätze)', trainingCsv],
            ['skitage', 'Skitage', skiCsv],
          ] as const
        ).map(([key, label, make], i) => (
          <IonItem key={key} button detail={false} lines={i === 3 ? 'none' : 'full'} onClick={() => void csv(key, make)} disabled={busy !== null}>
            <IonIcon slot="start" icon={gridOutline} aria-hidden="true" />
            <IonLabel>{label}</IonLabel>
            {busy === key && <IonSpinner slot="end" name="crescent" />}
          </IonItem>
        ))}
      </IonList>

      <h3 className="gf-form-heading">Speicher</h3>
      <IonList inset className="gf-form">
        <IonItem lines="full">
          <IonLabel>Belegt</IonLabel>
          <IonNote slot="end">{info.usage !== undefined ? mb(info.usage) : '–'}</IonNote>
        </IonItem>
        <IonItem
          lines="none"
          button={!info.persisted}
          detail={false}
          onClick={() => {
            if (!info.persisted) void requestPersistentStorage().then(refresh);
          }}
        >
          <IonIcon slot="start" icon={lockClosedOutline} aria-hidden="true" />
          <IonLabel className="ion-text-wrap">
            {info.persisted ? 'Daten sind vor automatischem Löschen geschützt' : 'Vor automatischem Löschen schützen'}
            {!info.persisted && <p>Bittet iOS, die Daten auch bei knappem Speicher zu behalten.</p>}
          </IonLabel>
        </IonItem>
      </IonList>

      <IonList inset className="gf-form">
        <IonItem button detail={false} lines="none" onClick={() => void removeAll()}>
          <IonIcon slot="start" icon={trashOutline} color="danger" aria-hidden="true" />
          <IonLabel color="danger">Alle Daten löschen</IonLabel>
        </IonItem>
      </IonList>
    </Page>
  );
}
