/**
 * Vorschau-Modus für Screenshots und zum Ausprobieren:
 *   #vorschau        App mit Beispielprofil und sechs Wochen Beispieldaten
 *   #vorschau-leer   App ohne Profil (Erststart mit Einrichtung)
 * Läuft in einer eigenen Datenbank – echte Daten werden nie berührt.
 */
import { todayKey } from '../core/dates';
import { db, isPreview } from '../core/db';
import { defaultProfileInput, loadSampleData, saveProfile } from '../core/store';

export async function preparePreview(): Promise<void> {
  if (!isPreview) return;
  await db.delete();
  await db.open();
  if (location.hash.startsWith('#vorschau-leer')) return;
  // Neutrales Beispielprofil – nicht die Daten einer echten Person.
  await saveProfile({ ...defaultProfileInput(), sex: 'male', age: 24, heightCm: 178, weightKg: 64.5, activity: 'moderate', goal: 'gain' });
  await loadSampleData(todayKey());
}
