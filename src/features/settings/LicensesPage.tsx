import { IonItem, IonLabel, IonList, IonNote } from '@ionic/react';
import { Page } from '../../ui/Page';

interface Source {
  name: string;
  license: string;
  note: string;
  url: string;
}

/** Daten, die in der App stecken – mit Pflicht-Namensnennung. */
const DATA: Source[] = [
  {
    name: 'Bundeslebensmittelschlüssel (BLS) 4.0',
    license: 'CC BY 4.0',
    note: 'Max Rubner-Institut, DOI 10.25826/Data20251217-134202-0. Nährwerte von über 7.000 Lebensmitteln, für die App gekürzt.',
    url: 'https://www.blsdb.de',
  },
  {
    name: 'Open Food Facts',
    license: 'ODbL 1.0 / DbCL',
    note: 'Produktdaten zu Barcodes, © Open-Food-Facts-Mitwirkende.',
    url: 'https://world.openfoodfacts.org',
  },
  {
    name: 'OpenStreetMap',
    license: 'ODbL 1.0',
    note: 'Pisten, Lifte, Hütten und Grundkarte: © OpenStreetMap-Mitwirkende.',
    url: 'https://www.openstreetmap.org/copyright',
  },
  {
    name: 'Copernicus DEM GLO-30',
    license: 'Copernicus-Lizenz',
    note: '© DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018, bereitgestellt im Rahmen von COPERNICUS durch die Europäische Union und die ESA.',
    url: 'https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model',
  },
  {
    name: 'Open-Meteo',
    license: 'CC BY 4.0',
    note: 'Wettervorhersage (optional).',
    url: 'https://open-meteo.com',
  },
  {
    name: 'CLIP ViT-B/32 (OpenAI), quantisiert von Xenova',
    license: 'MIT',
    note: 'Bildmodell der Foto-Erkennung, läuft auf dem iPhone.',
    url: 'https://huggingface.co/Xenova/clip-vit-base-patch32',
  },
  {
    name: 'Tesseract Sprachdaten Deutsch',
    license: 'Apache-2.0',
    note: 'Texterkennung für Nährwert-Etiketten.',
    url: 'https://github.com/tesseract-ocr/tessdata_fast',
  },
];

const CODE: [string, string][] = [
  ['React', 'MIT'],
  ['Ionic Framework, Ionicons', 'MIT'],
  ['Dexie.js', 'Apache-2.0'],
  ['Workbox / vite-plugin-pwa', 'MIT'],
  ['MapLibre GL JS', 'BSD-3-Clause'],
  ['Transformers.js', 'Apache-2.0'],
  ['ONNX Runtime Web', 'MIT'],
  ['Tesseract.js', 'Apache-2.0'],
  ['zxing-wasm (ZXing-C++)', 'MIT / Apache-2.0'],
];

export function LicensesPage() {
  return (
    <Page title="Quellen und Lizenzen" backText="Zurück">
      <h3 className="gf-form-heading">Daten</h3>
      <IonList inset className="gf-form">
        {DATA.map((s, i) => (
          <IonItem key={s.name} lines={i === DATA.length - 1 ? 'none' : 'full'} href={s.url} target="_blank" rel="noopener" detail={false}>
            <IonLabel className="ion-text-wrap">
              <h3>{s.name}</h3>
              <p>{s.note}</p>
            </IonLabel>
            <IonNote slot="end">{s.license}</IonNote>
          </IonItem>
        ))}
      </IonList>
      <h3 className="gf-form-heading">Software</h3>
      <IonList inset className="gf-form">
        {CODE.map(([name, license], i) => (
          <IonItem key={name} lines={i === CODE.length - 1 ? 'none' : 'full'}>
            <IonLabel className="ion-text-wrap">{name}</IonLabel>
            <IonNote slot="end">{license}</IonNote>
          </IonItem>
        ))}
      </IonList>
      <p className="gf-settings-intro">
        Kalorienziele beruhen auf der Mifflin-St-Jeor-Formel und dem Compendium of Physical Activities. Alle Werte sind Schätzungen
        und ersetzen keine ärztliche oder ernährungsfachliche Beratung.
      </p>
    </Page>
  );
}
