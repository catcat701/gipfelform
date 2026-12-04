import { useLayoutEffect, useMemo, useRef, useState, type JSX } from 'react';
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonModal, IonNav, IonNavLink, IonNote, IonToggle, useIonAlert } from '@ionic/react';
import {
  barbellOutline,
  cloudOutline,
  documentTextOutline,
  personCircleOutline,
  restaurantOutline,
  serverOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { useLiveQuery } from 'dexie-react-hooks';

import { getSetting, setSetting, type Profile } from '../../core/db';
import { bodyOf, clearSampleData, loadSampleData, saveProfile, settingsOf, useHasSampleData, useProfile, type ProfileInput } from '../../core/store';
import { targetsByDayType } from '../nutrition/targets';
import { TargetsTable } from '../nutrition/TargetsTable';
import { AdaptiveCard } from '../nutrition/AdaptiveCard';
import { OFF_SETTING } from '../nutrition/off';
import { BodyFields, GoalFields } from '../onboarding/ProfileFields';
import { isValidBody } from '../onboarding/validate';
import { MealsSettingsPage } from './MealsSettingsPage';
import { TrainingSettingsPage } from './TrainingSettingsPage';
import { DataSettingsPage } from './DataSettingsPage';
import { LicensesPage } from './LicensesPage';
import { Page } from '../../ui/Page';
import './settings.css';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

/** Einstellungen als Blatt mit Unterseiten – wie die Einstellungen-App auf dem iPhone. */
export function SettingsModal({ isOpen, onClose }: Props) {
  // Karten-Darstellung wie in iOS: die App dahinter wird leicht verkleinert.
  const presenting = isOpen ? (document.querySelector<HTMLElement>('ion-tabs') ?? undefined) : undefined;
  // Stabile Wurzel: sonst springt die Navigation bei jedem Neuzeichnen der App zurück
  const closeRef = useRef(onClose);
  useLayoutEffect(() => {
    closeRef.current = onClose;
  });
  const root = useMemo(() => () => <SettingsHome onClose={() => closeRef.current()} />, []);
  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose} presentingElement={presenting} className="gf-settings">
      {isOpen && <IonNav root={root} />}
    </IonModal>
  );
}

function SettingsHome({ onClose }: { onClose: () => void }) {
  const profile = useProfile();
  const link = (icon: string, label: string, page: () => JSX.Element, note?: string) => (
    <IonNavLink routerDirection="forward" component={page}>
      <IonItem button detail lines="full">
        <IonIcon slot="start" icon={icon} className="gf-settings-icon" aria-hidden="true" />
        <IonLabel>{label}</IonLabel>
        {note && <IonNote slot="end">{note}</IonNote>}
      </IonItem>
    </IonNavLink>
  );
  return (
    <Page
      title="Einstellungen"
      actions={
        <IonButton strong onClick={onClose}>
          Fertig
        </IonButton>
      }
    >
      <IonList inset className="gf-form" aria-label="Persönlich">
        {link(personCircleOutline, 'Profil und Ziele', () => <ProfileSettingsPage />, profile ? undefined : 'fehlt')}
        {link(restaurantOutline, 'Mahlzeiten', () => <MealsSettingsPage />)}
        {link(barbellOutline, 'Training', () => <TrainingSettingsPage />)}
      </IonList>
      <IonList inset className="gf-form" aria-label="Daten">
        {link(cloudOutline, 'Online-Dienste', () => <OnlineSettingsPage />)}
        {link(serverOutline, 'Daten und Backup', () => <DataSettingsPage />)}
        {link(shieldCheckmarkOutline, 'Datenschutz', () => <PrivacyPage />)}
        {link(documentTextOutline, 'Quellen und Lizenzen', () => <LicensesPage />)}
      </IonList>
      <SampleDataSection />
      <p className="gf-settings-footer">Gipfelform {__APP_VERSION__}</p>
    </Page>
  );
}

function ProfileSettingsPage() {
  const profile = useProfile();
  return (
    <Page title="Profil und Ziele" backText="Zurück">
      {profile ? <ProfileEditor key={profile.updatedAt} profile={profile} /> : <p className="gf-secondary">Noch kein Profil angelegt.</p>}
      {profile && (
        <div className="gf-settings-card">
          <AdaptiveCard />
        </div>
      )}
    </Page>
  );
}

function ProfileEditor({ profile }: { profile: Profile }) {
  const [input, setInput] = useState<ProfileInput>(() => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = profile;
    return rest;
  });
  const [showErrors, setShowErrors] = useState(false);
  const [saved, setSaved] = useState(false);
  const valid = isValidBody(input);
  const preview = useMemo(
    () => (valid ? targetsByDayType(bodyOf({ ...profile, ...input }), settingsOf({ ...profile, ...input })) : undefined),
    [valid, profile, input],
  );

  const save = async () => {
    if (!valid) {
      setShowErrors(true);
      return;
    }
    await saveProfile(input);
    setSaved(true);
  };
  const change = (v: ProfileInput) => {
    setInput(v);
    setSaved(false);
  };

  return (
    <>
      <h3 className="gf-form-heading">Über dich</h3>
      <BodyFields value={input} onChange={change} showErrors={showErrors} />
      <GoalFields value={input} onChange={change} />
      {preview && (
        <>
          <h3 className="gf-form-heading">Daraus ergeben sich diese Ziele</h3>
          <section className="gf-card mod-nutrition gf-settings-card">
            <TargetsTable targets={preview} />
          </section>
        </>
      )}
      <div className="gf-settings-actions mod-nutrition">
        <button className="gf-button block" onClick={() => void save()} disabled={saved}>
          {saved ? 'Gesichert' : 'Änderungen sichern'}
        </button>
      </div>
    </>
  );
}

function useToggleSetting(key: string, fallback: boolean): [boolean, (v: boolean) => void] {
  const value = useLiveQuery(() => getSetting(key, fallback), [key, fallback]) ?? fallback;
  return [value, (v) => void setSetting(key, v)];
}

function OnlineSettingsPage() {
  const [off, setOff] = useToggleSetting(OFF_SETTING, true);
  const [weather, setWeather] = useToggleSetting('ski.weather.enabled', true);
  return (
    <Page title="Online-Dienste" backText="Zurück">
      <p className="gf-settings-intro">
        Alles Wichtige läuft ohne Internet. Diese kostenlosen Dienste ergänzen nur – ohne Konto, ohne Schlüssel. Ergebnisse werden
        auf dem iPhone gespeichert und sind danach auch offline da.
      </p>
      <IonList inset className="gf-form">
        <IonItem lines="full">
          <IonToggle checked={off} onIonChange={(e) => setOff(e.detail.checked)}>
            <IonLabel className="ion-text-wrap">
              Open Food Facts
              <p>Unbekannte Barcodes nachschlagen. Gesendet wird nur der Barcode.</p>
            </IonLabel>
          </IonToggle>
        </IonItem>
        <IonItem lines="none">
          <IonToggle checked={weather} onIonChange={(e) => setWeather(e.detail.checked)}>
            <IonLabel className="ion-text-wrap">
              Bergwetter (Open-Meteo)
              <p>Vorhersage für die Skigebiete. Gesendet werden nur deren feste Koordinaten – nie dein Standort.</p>
            </IonLabel>
          </IonToggle>
        </IonItem>
      </IonList>
      <IonList inset className="gf-form">
        <IonItem lines="none">
          <IonLabel className="ion-text-wrap">
            Foto-Erkennung
            <p>
              Das Bildmodell (ca. 90 MB) wird beim ersten Foto einmal geladen und danach offline genutzt. Deine Fotos verlassen das
              iPhone nie.
            </p>
          </IonLabel>
        </IonItem>
      </IonList>
    </Page>
  );
}

function PrivacyPage() {
  return (
    <Page title="Datenschutz" backText="Zurück">
      <IonList inset className="gf-form">
        <IonItem lines="none">
          <IonLabel className="ion-text-wrap">
            <p className="gf-settings-text">
              Gipfelform hat kein Konto und keinen Server. Alle Einträge, Fotos und Ski-Aufzeichnungen liegen nur in der Datenbank
              des Browsers auf diesem iPhone. Nichts wird hochgeladen oder ausgewertet.
            </p>
            <p className="gf-settings-text">
              Online gehen nur die Abfragen unter „Online-Dienste“ (abschaltbar) und das einmalige Laden des Bildmodells. Eine Datei
              mit deinen Daten entsteht nur, wenn du unter „Daten und Backup“ selbst eine erstellst und teilst.
            </p>
            <p className="gf-settings-text">
              Wichtig: Löschst du die App vom Home-Bildschirm oder die Website-Daten in Safari, sind die Daten weg. Mach deshalb ab
              und zu ein Backup in die Dateien-App.
            </p>
          </IonLabel>
        </IonItem>
      </IonList>
    </Page>
  );
}

function SampleDataSection() {
  const hasSample = useHasSampleData();
  const [presentAlert] = useIonAlert();
  return (
    <>
      <h3 className="gf-form-heading">Beispieldaten</h3>
      <IonList inset className="gf-form">
        <IonItem lines="full">
          <IonLabel className="ion-text-wrap">
            <p className="gf-settings-text">
              Sechs Wochen erfundene Einträge zum Ausprobieren. Sie sind markiert und lassen sich jederzeit entfernen, ohne deine
              echten Daten anzufassen.
            </p>
          </IonLabel>
        </IonItem>
        {hasSample ? (
          <IonItem
            button
            detail={false}
            lines="none"
            onClick={() =>
              void presentAlert({
                header: 'Beispieldaten entfernen?',
                message: 'Deine eigenen Einträge bleiben erhalten.',
                buttons: [
                  { text: 'Abbrechen', role: 'cancel' },
                  { text: 'Entfernen', role: 'destructive', handler: () => void clearSampleData() },
                ],
              })
            }
          >
            <IonLabel color="danger">Beispieldaten entfernen</IonLabel>
          </IonItem>
        ) : (
          <IonItem button detail={false} lines="none" onClick={() => void loadSampleData()}>
            <IonLabel className="gf-settings-action">Beispieldaten laden</IonLabel>
          </IonItem>
        )}
      </IonList>
    </>
  );
}
