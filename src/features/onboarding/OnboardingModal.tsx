import { useState } from 'react';
import { IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar } from '@ionic/react';
import { barbell, restaurant, snow } from 'ionicons/icons';

import { todayKey } from '../../core/dates';
import { requestPersistentStorage } from '../../core/db';
import { bodyOf, defaultProfileInput, loadSampleData, saveProfile, settingsOf, type ProfileInput } from '../../core/store';
import { targetsByDayType } from '../nutrition/targets';
import { TargetsTable } from '../nutrition/TargetsTable';
import { BodyFields, GoalFields } from './ProfileFields';
import { isValidBody } from './validate';
import './onboarding.css';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS = ['Willkommen', 'Über dich', 'Alltag und Ziel', 'Deine Ziele'] as const;

/**
 * Einrichtung beim ersten Start: kurz, überspringbar, Daten bleiben lokal.
 * Bewusst ohne Vorbelegung echter Werte – die gibst du hier selbst ein.
 */
export function OnboardingModal({ isOpen, onClose }: Props) {
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<ProfileInput>(() => ({ ...defaultProfileInput(), age: Number.NaN, heightCm: Number.NaN, weightKg: Number.NaN }));
  const [showErrors, setShowErrors] = useState(false);

  const close = () => {
    onClose();
    setStep(0);
    setShowErrors(false);
  };

  const next = async () => {
    if (step === 1 && !isValidBody(input)) {
      setShowErrors(true);
      return;
    }
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    await saveProfile({ ...input, ageSetOn: todayKey() });
    void requestPersistentStorage();
    close();
  };

  const tryWithSample = async () => {
    await saveProfile({ ...defaultProfileInput(), age: 24, heightCm: 178, weightKg: 64.5 });
    await loadSampleData();
    close();
  };

  return (
    <IonModal isOpen={isOpen} onDidDismiss={close} canDismiss>
      <IonHeader>
        <IonToolbar>
          {step > 0 && (
            <IonButtons slot="start">
              <IonButton onClick={() => setStep(step - 1)}>Zurück</IonButton>
            </IonButtons>
          )}
          <IonTitle>{STEPS[step]}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={close}>Später</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="gf-onb">
          {step === 0 && <Welcome />}
          {step === 1 && (
            <>
              <p className="gf-onb-step">Schritt 1 von 3</p>
              <h2>Ein paar Angaben zu dir</h2>
              <BodyFields value={input} onChange={setInput} showErrors={showErrors} />
              <p className="gf-form-note">Daraus berechnet die App deinen Grundumsatz (Mifflin-St-Jeor).</p>
            </>
          )}
          {step === 2 && (
            <>
              <p className="gf-onb-step">Schritt 2 von 3</p>
              <h2>Wie sieht dein Alltag aus?</h2>
              <GoalFields value={input} onChange={setInput} />
            </>
          )}
          {step === 3 && (
            <>
              <p className="gf-onb-step">Schritt 3 von 3</p>
              <h2>So viel brauchst du am Tag</h2>
              <section className="gf-card mod-nutrition">
                <TargetsTable targets={targetsByDayType(bodyOf({ ...input, id: 'me', createdAt: 0, updatedAt: 0 }), settingsOf({ ...input, id: 'me', createdAt: 0, updatedAt: 0 }))} />
              </section>
              <p className="gf-form-note">
                Startwerte zum Ausprobieren. Nach etwa drei Wochen gleicht die App sie mit deinem Gewichtstrend ab und
                schlägt Anpassungen vor. Ändern kannst du alles jederzeit in den Einstellungen.
              </p>
            </>
          )}
        </div>
      </IonContent>
      <IonFooter className="ion-no-border">
        <div className="gf-onb-footer mod-nutrition">
          <button className="gf-button block" onClick={() => void next()}>
            {step === 0 ? 'Los geht’s' : step === STEPS.length - 1 ? 'Fertig' : 'Weiter'}
          </button>
          {step === 0 && (
            <button className="gf-link mod-nutrition" style={{ alignSelf: 'center' }} onClick={() => void tryWithSample()}>
              Erst mit Beispieldaten umsehen
            </button>
          )}
        </div>
      </IonFooter>
    </IonModal>
  );
}

function Welcome() {
  return (
    <>
      <div className="gf-onb-hero">
        <img className="gf-app-mark" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width={84} height={84} />
        <h1>Gipfelform</h1>
        <p>Training, Ernährung und Ski – an einem Ort.</p>
      </div>
      <ul className="gf-onb-features">
        <li className="mod-training">
          <IonIcon icon={barbell} aria-hidden="true" />
          <div>
            <strong>Dein Trainingsplan</strong>
            <span>Push, Pull, Beine, Oberkörper – mit Gewichtsvorschlägen.</span>
          </div>
        </li>
        <li className="mod-nutrition">
          <IonIcon icon={restaurant} aria-hidden="true" />
          <div>
            <strong>Kalorien und Makros</strong>
            <span>Ziele, die sich nach Ruhe-, Trainings- und Skitag richten.</span>
          </div>
        </li>
        <li className="mod-ski">
          <IonIcon icon={snow} aria-hidden="true" />
          <div>
            <strong>Skitage am Fellhorn und Nebelhorn</strong>
            <span>Abfahrten, Höhenmeter und Saisonrekorde.</span>
          </div>
        </li>
      </ul>
      <p className="gf-onb-privacy">Alles bleibt auf diesem iPhone. Kein Konto, kein Server.</p>
    </>
  );
}
