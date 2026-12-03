import { useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';

import type { Profile } from '../../core/db';
import {
  bodyOf,
  clearSampleData,
  loadSampleData,
  saveProfile,
  settingsOf,
  useHasSampleData,
  useProfile,
  type ProfileInput,
} from '../../core/store';
import { targetsByDayType } from '../nutrition/targets';
import { TargetsTable } from '../nutrition/TargetsTable';
import { BodyFields, GoalFields } from '../onboarding/ProfileFields';
import { isValidBody } from '../onboarding/validate';
import './settings.css';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const LICENSES = [
  ['React', 'MIT'],
  ['Ionic Framework', 'MIT'],
  ['Ionicons', 'MIT'],
  ['Dexie.js', 'Apache-2.0'],
  ['Workbox', 'MIT'],
] as const;

export function SettingsModal({ isOpen, onClose }: Props) {
  const profile = useProfile();
  // Karten-Darstellung wie in iOS: die App dahinter wird leicht verkleinert.
  const presenting = isOpen ? (document.querySelector<HTMLElement>('ion-tabs') ?? undefined) : undefined;

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose} presentingElement={presenting}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Einstellungen</IonTitle>
          <IonButtons slot="end">
            <IonButton strong onClick={onClose}>
              Fertig
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="gf-settings">
        {profile && isOpen && <ProfileEditor key={profile.updatedAt} profile={profile} />}
        <SampleDataSection />
        <h3 className="gf-form-heading">Daten und Datenschutz</h3>
        <IonList inset className="gf-form">
          <IonItem lines="none">
            <IonLabel className="ion-text-wrap">
              <p className="gf-settings-text">
                Alle Einträge liegen nur auf diesem iPhone, in der Datenbank des Browsers. Es gibt kein Konto und keinen
                Server. Backup und Export als Datei für die Dateien-App kommen mit einem späteren Update.
              </p>
            </IonLabel>
          </IonItem>
        </IonList>
        <h3 className="gf-form-heading">Über Gipfelform</h3>
        <IonList inset className="gf-form">
          <IonItem lines="full">
            <IonLabel>Version</IonLabel>
            <IonNote slot="end">{__APP_VERSION__}</IonNote>
          </IonItem>
          {LICENSES.map(([name, license]) => (
            <IonItem key={name} lines="full">
              <IonLabel>{name}</IonLabel>
              <IonNote slot="end">{license}</IonNote>
            </IonItem>
          ))}
        </IonList>
        <div className="gf-settings-bottom" />
      </IonContent>
    </IonModal>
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
  const preview = valid ? targetsByDayType(bodyOf({ ...profile, ...input }), settingsOf({ ...profile, ...input })) : undefined;

  const save = async () => {
    if (!valid) {
      setShowErrors(true);
      return;
    }
    await saveProfile(input);
    setSaved(true);
  };

  return (
    <>
      <h3 className="gf-form-heading">Über dich</h3>
      <BodyFields
        value={input}
        onChange={(v) => {
          setInput(v);
          setSaved(false);
        }}
        showErrors={showErrors}
      />
      <GoalFields
        value={input}
        onChange={(v) => {
          setInput(v);
          setSaved(false);
        }}
      />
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
              Sechs Wochen erfundene Einträge zum Ausprobieren. Sie sind markiert und lassen sich jederzeit entfernen,
              ohne deine echten Daten anzufassen.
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
