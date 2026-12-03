import { useIonAlert, useIonToast } from '@ionic/react';
import { addWeight, deleteWeight } from '../../core/store';
import { formatKg } from '../../core/format';

/** Liest „65,4" oder „65.4" – deutsche Tastatur liefert ein Komma. */
export function parseDecimal(input: string): number | undefined {
  const cleaned = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return undefined;
  return Number(cleaned);
}

export const isPlausibleWeight = (kg: number) => kg >= 30 && kg <= 250;

/** Dialog zum Eintragen des Gewichts, mit „Widerrufen" danach. */
export function useWeightPrompt() {
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();

  return () =>
    presentAlert({
      header: 'Gewicht eintragen',
      message: 'Am besten morgens, nach dem Aufstehen.',
      inputs: [
        {
          name: 'kg',
          type: 'text',
          placeholder: 'z. B. 65,4',
          attributes: { inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Gewicht in Kilogramm' },
        },
      ],
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Sichern',
          handler: (values: { kg: string }) => {
            const kg = parseDecimal(values.kg ?? '');
            if (kg === undefined || !isPlausibleWeight(kg)) {
              void presentToast({ message: 'Bitte ein Gewicht zwischen 30 und 250 kg eingeben.', duration: 3000, position: 'top' });
              return false;
            }
            void addWeight(Math.round(kg * 10) / 10).then((id) =>
              presentToast({
                message: `${formatKg(kg)} eingetragen`,
                duration: 5000,
                position: 'top',
                buttons: [{ text: 'Widerrufen', handler: () => void deleteWeight(id) }],
              }),
            );
            return true;
          },
        },
      ],
    });
}
