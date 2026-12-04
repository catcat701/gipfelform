// Berechnet die Text-Merkmale (CLIP) für alle Foto-Klassen einmalig vorab.
// Das iPhone lädt danach nur noch den Bild-Teil des Modells.
// Aufruf: npm run photo-labels   (braucht einmalig Internet für das Modell)
import { writeFile, mkdir } from 'node:fs/promises';
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import { PHOTO_LABELS } from '../src/features/nutrition/photo/photoLabels.ts';

export const MODEL = 'Xenova/clip-vit-base-patch32';
const TEMPLATES = [
  'a photo of {}, a type of food.',
  'a photo of a plate of {}.',
  'a close-up photo of {}.',
  'a photo of {} on a table.',
  'a top-down photo of {}.',
];

const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'q8' });

const normalize = (v) => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};

const rows = [];
for (const label of PHOTO_LABELS) {
  const texts = TEMPLATES.map((t) => t.replace('{}', label.prompt));
  const inputs = tokenizer(texts, { padding: true, truncation: true });
  const { text_embeds } = await model(inputs);
  const [n, d] = text_embeds.dims;
  const data = text_embeds.data;
  const mean = new Array(d).fill(0);
  for (let i = 0; i < n; i++) {
    const row = normalize(Array.from(data.slice(i * d, (i + 1) * d)));
    for (let j = 0; j < d; j++) mean[j] += row[j] / n;
  }
  rows.push(normalize(mean));
}

const dims = rows[0].length;
const flat = new Float32Array(rows.length * dims);
rows.forEach((r, i) => flat.set(r, i * dims));
const out = new URL('../public/models/', import.meta.url);
await mkdir(out, { recursive: true });
await writeFile(new URL('food-labels.bin', out), Buffer.from(flat.buffer));
await writeFile(
  new URL('food-labels.json', out),
  JSON.stringify({ model: MODEL, dims, templates: TEMPLATES, labels: PHOTO_LABELS.map((l) => l.code) }, null, 0),
);
console.log(`${rows.length} Klassen × ${dims} Merkmale → public/models/food-labels.bin`);
