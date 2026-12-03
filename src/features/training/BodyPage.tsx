import { useMemo, useState } from 'react';
import { IonItem, IonItemOption, IonItemOptions, IonItemSliding, IonLabel, IonList, IonSegment, IonSegmentButton, useIonAlert, useIonToast } from '@ionic/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { cameraOutline, resizeOutline } from 'ionicons/icons';

import { db, type Measurement, type ProgressPhoto } from '../../core/db';
import { fromDayKey, todayKey } from '../../core/dates';
import { formatNumber, formatShortDate } from '../../core/format';
import { parseDecimal } from '../body/useWeightPrompt';
import { Card } from '../../ui/Card';
import { LineChart } from '../../ui/LineChart';
import { Page } from '../../ui/Page';
import './training.css';

type Key = keyof Measurement['values'];

const NO_MEASUREMENTS: Measurement[] = [];
const NO_PHOTOS: ProgressPhoto[] = [];

const FIELDS: { key: Key; label: string; unit: string }[] = [
  { key: 'chest', label: 'Brust', unit: 'cm' },
  { key: 'waist', label: 'Taille', unit: 'cm' },
  { key: 'hips', label: 'Hüfte', unit: 'cm' },
  { key: 'arm', label: 'Oberarm', unit: 'cm' },
  { key: 'thigh', label: 'Oberschenkel', unit: 'cm' },
  { key: 'calf', label: 'Wade', unit: 'cm' },
  { key: 'bodyFat', label: 'Körperfett', unit: '%' },
];

/** Bild verkleinern (für Vorschau und um Speicher zu sparen). */
async function shrink(file: Blob, maxSide: number, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', quality));
}

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(b);
  });

export function BodyPage() {
  const measurements = useLiveQuery(() => db.measurements.orderBy('date').toArray(), []) ?? NO_MEASUREMENTS;
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray(), []) ?? NO_PHOTOS;
  const [chartKey, setChartKey] = useState<Key>('waist');
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const [compare, setCompare] = useState<[number, number] | null>(null);

  const addMeasurement = () =>
    void presentAlert({
      header: 'Körpermaße',
      message: 'Nur ausfüllen, was du gemessen hast. Morgens, entspannt, Maßband waagrecht.',
      inputs: FIELDS.map((f) => ({ name: f.key, type: 'text' as const, placeholder: `${f.label} (${f.unit})`, attributes: { inputmode: 'decimal' } })),
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Sichern',
          handler: (v: Record<string, string>) => {
            const values: Measurement['values'] = {};
            for (const f of FIELDS) {
              const n = parseDecimal(v[f.key] ?? '');
              if (n !== undefined && n > 0) values[f.key] = n;
            }
            if (Object.keys(values).length === 0) {
              void presentToast({ message: 'Nichts eingetragen.', duration: 2500, position: 'top' });
              return false;
            }
            void db.measurements.add({ date: todayKey(), values, at: Date.now() });
            return true;
          },
        },
      ],
    });

  const addPhoto = async (file: File) => {
    const blob = await shrink(file, 1600);
    const thumb = await blobToDataUrl(await shrink(file, 240, 0.7));
    await db.photos.add({ date: todayKey(), blob, thumb, at: Date.now() });
  };

  const series = useMemo(
    () => measurements.filter((m) => m.values[chartKey] !== undefined).map((m) => ({ x: fromDayKey(m.date).getTime(), y: m.values[chartKey]! })),
    [measurements, chartKey],
  );
  const field = FIELDS.find((f) => f.key === chartKey)!;

  return (
    <Page title="Körper" backText="Training" subtitle="Maße und Fotos bleiben nur auf diesem iPhone.">
      <Card mod="mod-training" icon={resizeOutline} title="Maße" meta={measurements.length ? `${measurements.length} Messungen` : undefined}>
        {measurements.length > 0 && (
          <>
            <IonSegment value={chartKey} onIonChange={(e) => setChartKey(e.detail.value as Key)} scrollable aria-label="Maß wählen">
              {FIELDS.map((f) => (
                <IonSegmentButton key={f.key} value={f.key}>
                  {f.label}
                </IonSegmentButton>
              ))}
            </IonSegment>
            <LineChart
              points={series}
              label={`${field.label} im Verlauf`}
              formatY={(y) => `${formatNumber(y, { maxDecimals: 1 })} ${field.unit}`}
              formatX={(x) => formatShortDate(`${new Date(x).getFullYear()}-${String(new Date(x).getMonth() + 1).padStart(2, '0')}-${String(new Date(x).getDate()).padStart(2, '0')}`)}
              color="var(--gf-training)"
              height={150}
            />
            <IonList inset className="gf-plain-list" aria-label="Messungen">
              {[...measurements].reverse().map((m) => (
                <IonItemSliding key={m.id}>
                  <IonItem lines="full">
                    <IonLabel className="ion-text-wrap">
                      <h3>{formatShortDate(m.date)}</h3>
                      <p>
                        {FIELDS.filter((f) => m.values[f.key] !== undefined)
                          .map((f) => `${f.label} ${formatNumber(m.values[f.key]!, { maxDecimals: 1 })} ${f.unit}`)
                          .join(' · ')}
                      </p>
                    </IonLabel>
                  </IonItem>
                  <IonItemOptions side="end">
                    <IonItemOption color="danger" onClick={() => void db.measurements.delete(m.id!)}>
                      Löschen
                    </IonItemOption>
                  </IonItemOptions>
                </IonItemSliding>
              ))}
            </IonList>
          </>
        )}
        <button className="gf-button block" onClick={addMeasurement}>
          Maße eintragen
        </button>
      </Card>

      <Card mod="mod-training" icon={cameraOutline} title="Fortschrittsfotos" meta={photos.length ? `${photos.length}` : undefined}>
        {photos.length === 0 && <p className="gf-secondary">Gleiches Licht, gleiche Pose, alle paar Wochen – dann siehst du Veränderungen, die die Waage nicht zeigt.</p>}
        {photos.length > 0 && (
          <div className="gf-photo-grid">
            {[...photos].reverse().map((p) => (
              <button
                key={p.id}
                className={`gf-photo${compare?.includes(p.id!) ? ' selected' : ''}`}
                onClick={() => {
                  const id = p.id!;
                  setCompare((c) => (!c ? [id, id] : c[0] === c[1] && c[0] !== id ? [c[0], id] : [id, id]));
                }}
                aria-label={`Foto vom ${formatShortDate(p.date)}${compare?.includes(p.id!) ? ', ausgewählt' : ''}`}
              >
                <img src={p.thumb} alt="" />
                <span>{formatShortDate(p.date)}</span>
              </button>
            ))}
          </div>
        )}
        {photos.length >= 2 && <p className="gf-secondary gf-footnote">Zwei Fotos antippen, um sie nebeneinander zu vergleichen.</p>}
        {compare && compare[0] !== compare[1] && <PhotoCompare ids={compare} onClose={() => setCompare(null)} />}
        {compare && compare[0] === compare[1] && (
          <div className="gf-button-row">
            <button
              className="gf-button secondary gf-danger"
              onClick={() =>
                void presentAlert({
                  header: 'Foto löschen?',
                  buttons: [
                    { text: 'Abbrechen', role: 'cancel' },
                    {
                      text: 'Löschen',
                      role: 'destructive',
                      handler: () => {
                        void db.photos.delete(compare[0]);
                        setCompare(null);
                      },
                    },
                  ],
                })
              }
            >
              Ausgewähltes Foto löschen
            </button>
          </div>
        )}
        <label className="gf-button block gf-file-button">
          Foto aufnehmen oder wählen
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void addPhoto(f);
              e.target.value = '';
            }}
          />
        </label>
      </Card>
      <MeasurementsHint />
    </Page>
  );
}

function PhotoCompare({ ids, onClose }: { ids: [number, number]; onClose: () => void }) {
  const photos = useLiveQuery(() => db.photos.bulkGet(ids), [ids[0], ids[1]]);
  const urls = useMemo(() => (photos ?? []).map((p) => (p ? URL.createObjectURL(p.blob) : '')), [photos]);
  if (!photos || photos.some((p) => !p)) return null;
  const [a, b] = photos as NonNullable<(typeof photos)[number]>[];
  const ordered = a!.date <= b!.date ? [0, 1] : [1, 0];
  return (
    <div className="gf-compare">
      <div className="gf-compare-row">
        {ordered.map((i) => (
          <figure key={i}>
            <img src={urls[i]} alt={`Fortschrittsfoto vom ${formatShortDate(photos[i]!.date)}`} />
            <figcaption>{formatShortDate(photos[i]!.date)}</figcaption>
          </figure>
        ))}
      </div>
      <button className="gf-link mod-neutral" onClick={onClose}>
        Vergleich schließen
      </button>
    </div>
  );
}

function MeasurementsHint() {
  return (
    <p className="gf-secondary gf-footnote" style={{ margin: '0 4px' }}>
      Messung löschen: nach links wischen. Foto: antippen, dann löschen oder ein zweites zum Vergleich wählen.
    </p>
  );
}
