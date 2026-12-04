/**
 * Foto → Lebensmittel-Vorschläge, komplett auf dem Gerät.
 *
 * 1. Das Foto wird verkleinert und in Ausschnitte geteilt (ganzes Bild + vier
 *    Viertel), damit auch mehrere Dinge auf einem Teller auffallen.
 * 2. Ein Bildmodell (CLIP) berechnet für jeden Ausschnitt Merkmale.
 * 3. Diese werden mit vorab berechneten Merkmalen von 92 Lebensmitteln
 *    verglichen. Das Modell liefert nur „was ist es" – die Nährwerte kommen
 *    immer aus der Datenbank (BLS), nie vom Modell.
 * 4. Was du früher auf ähnlichen Fotos bestätigt hast, rückt nach oben.
 */
import { PHOTO_LABELS, type PhotoLabel } from './photoLabels';

export const CLIP_MODEL = 'Xenova/clip-vit-base-patch32';

export interface LabelBank {
  dims: number;
  /** Normierte Text-Merkmale, Zeile für Zeile in Reihenfolge von PHOTO_LABELS. */
  vectors: Float32Array;
  labels: PhotoLabel[];
}

export async function loadLabelBank(): Promise<LabelBank> {
  const base = import.meta.env.BASE_URL;
  const [meta, bin] = await Promise.all([
    fetch(`${base}models/food-labels.json`).then((r) => r.json() as Promise<{ dims: number; labels: string[] }>),
    fetch(`${base}models/food-labels.bin`).then((r) => r.arrayBuffer()),
  ]);
  const byCode = new Map(PHOTO_LABELS.map((l) => [l.code, l]));
  return { dims: meta.dims, vectors: new Float32Array(bin), labels: meta.labels.map((c) => byCode.get(c)!) };
}

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>, bOffset = 0, dims = a.length): number {
  let s = 0;
  for (let i = 0; i < dims; i++) s += a[i]! * b[bOffset + i]!;
  return s;
}

/** Wahrscheinlichkeit je Klasse (Softmax über Ähnlichkeiten, CLIP-Temperatur 100). */
export function classify(embedding: ArrayLike<number>, bank: LabelBank): number[] {
  const n = bank.labels.length;
  const logits = new Array<number>(n);
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    logits[i] = 100 * cosine(embedding, bank.vectors, i * bank.dims, bank.dims);
    max = Math.max(max, logits[i]!);
  }
  let sum = 0;
  for (let i = 0; i < n; i++) {
    logits[i] = Math.exp(logits[i]! - max);
    sum += logits[i]!;
  }
  return logits.map((x) => x / sum);
}

export interface Memory {
  foodKey: string;
  embedding: ArrayLike<number>;
}

export interface Suggestion {
  /** BLS-Code bzw. Schlüssel des bestätigten Lebensmittels. */
  foodKey: string;
  label?: PhotoLabel;
  /** 0–1: wie sicher die Erkennung ist. */
  confidence: number;
  /** Vorgeschlagen, weil du es auf einem ähnlichen Foto bestätigt hast. */
  remembered?: boolean;
}

/**
 * Vorschläge aus Gesamtbild und Ausschnitten:
 * - Das beste Ergebnis fürs ganze Bild steht immer drin.
 * - Weitere Klassen kommen dazu, wenn sie im Gesamtbild ≥ 15 % haben oder in
 *   einem Ausschnitt klar vorne liegen (≥ 45 %).
 * - Ähnliche frühere Fotos (Kosinus ≥ 0,88) bringen deine damalige Wahl mit.
 */
export function suggest(full: number[], crops: number[][], bank: LabelBank, fullEmbedding?: ArrayLike<number>, memories: Memory[] = [], max = 5): Suggestion[] {
  const score = new Map<string, Suggestion>();
  const add = (s: Suggestion) => {
    const prev = score.get(s.foodKey);
    if (!prev || s.confidence > prev.confidence) score.set(s.foodKey, { ...prev, ...s, ...(prev?.remembered ? { remembered: true } : {}) });
  };
  const order = full.map((p, i) => [p, i] as const).sort((a, b) => b[0] - a[0]);
  const best = order[0];
  if (best) add({ foodKey: `bls:${bank.labels[best[1]]!.code}`, label: bank.labels[best[1]]!, confidence: best[0] });
  for (const [p, i] of order.slice(1)) if (p >= 0.15) add({ foodKey: `bls:${bank.labels[i]!.code}`, label: bank.labels[i]!, confidence: p });
  for (const c of crops) {
    let bi = 0;
    for (let i = 1; i < c.length; i++) if (c[i]! > c[bi]!) bi = i;
    if (c[bi]! >= 0.45) add({ foodKey: `bls:${bank.labels[bi]!.code}`, label: bank.labels[bi]!, confidence: c[bi]! * 0.8 });
  }
  if (fullEmbedding) {
    for (const m of memories) {
      const sim = cosine(fullEmbedding, m.embedding, 0, Math.min(fullEmbedding.length, m.embedding.length));
      if (sim >= 0.88) add({ foodKey: m.foodKey, confidence: Math.min(0.99, 0.6 + (sim - 0.88) * 3), remembered: true });
    }
  }
  return [...score.values()].sort((a, b) => b.confidence - a.confidence).slice(0, max);
}

/** Weitere mögliche Klassen fürs Austauschen (beste zuerst). */
export function alternatives(full: number[], bank: LabelBank, exclude: Set<string>, n = 8): PhotoLabel[] {
  return full
    .map((p, i) => [p, i] as const)
    .sort((a, b) => b[0] - a[0])
    .map(([, i]) => bank.labels[i]!)
    .filter((l) => !exclude.has(`bls:${l.code}`))
    .slice(0, n);
}

// ---------- Bild vorbereiten (Browser) ----------

/** Verkleinertes Gesamtbild und vier überlappende Viertel als JPEG-Blobs. */
export async function cropsFor(file: Blob): Promise<Blob[]> {
  const bitmap = await createImageBitmap(file);
  const W = bitmap.width;
  const H = bitmap.height;
  const toBlob = (sx: number, sy: number, sw: number, sh: number, size: number) => {
    const scale = Math.min(1, size / Math.max(sw, sh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    canvas.getContext('2d')!.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9));
  };
  const cw = W * 0.6;
  const ch = H * 0.6;
  return Promise.all([
    toBlob(0, 0, W, H, 448),
    toBlob(0, 0, cw, ch, 336),
    toBlob(W - cw, 0, cw, ch, 336),
    toBlob(0, H - ch, cw, ch, 336),
    toBlob(W - cw, H - ch, cw, ch, 336),
  ]);
}

// ---------- Worker-Anbindung ----------

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: Float32Array[]) => void; reject: (e: Error) => void }>();
let onProgress: ((loaded: number, total: number) => void) | null = null;
const fileProgress = new Map<string, { loaded: number; total: number }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./clipWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data as { type: string; id?: number; embeddings?: Float32Array[]; message?: string; file?: string; loaded?: number; total?: number };
    if (m.type === 'progress' && m.file) {
      fileProgress.set(m.file, { loaded: m.loaded ?? 0, total: m.total ?? 0 });
      const all = [...fileProgress.values()];
      onProgress?.(
        all.reduce((s, f) => s + f.loaded, 0),
        all.reduce((s, f) => s + f.total, 0),
      );
      return;
    }
    const p = m.id !== undefined ? pending.get(m.id) : undefined;
    if (!p) return;
    pending.delete(m.id!);
    if (m.type === 'result' && m.embeddings) p.resolve(m.embeddings);
    else p.reject(new Error(m.message ?? 'Erkennung fehlgeschlagen'));
  };
  return worker;
}

/** Merkmale für Bilder berechnen (lädt beim ersten Mal das Modell). */
export function embedImages(images: Blob[], progress?: (loaded: number, total: number) => void): Promise<Float32Array[]> {
  onProgress = progress ?? null;
  const id = ++seq;
  const w = getWorker();
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, type: 'embed', model: CLIP_MODEL, wasmPath: `${location.origin}${import.meta.env.BASE_URL}models/ort/`, images });
  });
}
