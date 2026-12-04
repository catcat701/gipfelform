import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonReorder, IonReorderGroup, useIonAlert } from '@ionic/react';
import { addCircle, removeCircle } from 'ionicons/icons';

import { db } from '../../core/db';
import { DEFAULT_MEAL_SLOTS, useProfile } from '../../core/store';
import { Page } from '../../ui/Page';

const MAX_SLOTS = 6;

async function saveSlots(mealSlots: string[]) {
  await db.profile.update('me', { mealSlots, updatedAt: Date.now() });
}

/** Mahlzeiten umbenennen, sortieren, hinzufügen und entfernen. Einträge alter Namen bleiben sichtbar. */
export function MealsSettingsPage() {
  const profile = useProfile();
  const slots = profile?.mealSlots ?? DEFAULT_MEAL_SLOTS;
  const [presentAlert] = useIonAlert();

  const ask = (header: string, value: string, onOk: (name: string) => void) =>
    presentAlert({
      header,
      inputs: [{ name: 'name', type: 'text', value, attributes: { maxlength: 24, autocapitalize: 'sentences' } }],
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Sichern',
          handler: (v: { name: string }) => {
            const name = v.name.trim();
            if (!name || (name !== value && slots.includes(name))) return false;
            onOk(name);
            return true;
          },
        },
      ],
    });

  if (!profile) {
    return (
      <Page title="Mahlzeiten" backText="Zurück">
        <p className="gf-secondary">Bitte zuerst das Profil anlegen.</p>
      </Page>
    );
  }

  return (
    <Page title="Mahlzeiten" backText="Zurück">
      <p className="gf-settings-intro">So gliedert sich dein Tag in der Ernährung. Antippen zum Umbenennen, ziehen zum Sortieren.</p>
      <IonList inset className="gf-form">
        <IonReorderGroup
          disabled={false}
          onIonItemReorder={(e) => {
            const next = e.detail.complete([...slots]) as string[];
            void saveSlots(next);
          }}
        >
          {slots.map((s, i) => (
            <IonItem key={s} lines="full">
              <IonButton
                slot="start"
                fill="clear"
                color="danger"
                disabled={slots.length <= 1}
                aria-label={`${s} entfernen`}
                onClick={() =>
                  void presentAlert({
                    header: `„${s}“ entfernen?`,
                    message: 'Bisherige Einträge dieser Mahlzeit bleiben erhalten und erscheinen weiter am jeweiligen Tag.',
                    buttons: [
                      { text: 'Abbrechen', role: 'cancel' },
                      { text: 'Entfernen', role: 'destructive', handler: () => void saveSlots(slots.filter((_, k) => k !== i)) },
                    ],
                  })
                }
              >
                <IonIcon slot="icon-only" icon={removeCircle} />
              </IonButton>
              <IonLabel>
                <button
                  className="gf-text-button"
                  onClick={() => void ask('Mahlzeit umbenennen', s, (name) => void saveSlots(slots.map((x, k) => (k === i ? name : x))))}
                  aria-label={`${s} umbenennen`}
                >
                  {s}
                </button>
              </IonLabel>
              <IonReorder slot="end" />
            </IonItem>
          ))}
        </IonReorderGroup>
        <IonItem
          button
          detail={false}
          lines="none"
          disabled={slots.length >= MAX_SLOTS}
          onClick={() => void ask('Neue Mahlzeit', '', (name) => void saveSlots([...slots, name]))}
        >
          <IonIcon slot="start" icon={addCircle} color="success" aria-hidden="true" />
          <IonLabel>Mahlzeit hinzufügen</IonLabel>
        </IonItem>
      </IonList>
    </Page>
  );
}
