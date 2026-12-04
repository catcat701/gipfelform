/**
 * Barcode-Erkennung (ZXing, WebAssembly) und Texterkennung (Tesseract, Deutsch).
 * Beide laufen vollständig auf dem Gerät; die Bibliotheken werden erst geladen,
 * wenn du die Funktion zum ersten Mal benutzt, und danach offline gespeichert.
 */
import zxingWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import type { readBarcodes } from 'zxing-wasm/reader';
import type { createWorker } from 'tesseract.js';

type ReadBarcodes = typeof readBarcodes;
let reader: Promise<ReadBarcodes> | null = null;

async function getReader(): Promise<ReadBarcodes> {
  reader ??= import('zxing-wasm/reader').then((m) => {
    m.prepareZXingModule({ overrides: { locateFile: (path: string) => (path.endsWith('.wasm') ? zxingWasmUrl : path) }, fireImmediately: true });
    return m.readBarcodes;
  });
  return reader;
}

/** Sucht einen EAN/UPC-Code in einem Kamerabild. */
export async function scanBarcode(image: ImageData): Promise<string | undefined> {
  const read = await getReader();
  const results = await read(image, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 });
  return results.find((r) => r.isValid)?.text;
}

type TesseractWorker = Awaited<ReturnType<typeof createWorker>>;
let worker: Promise<TesseractWorker> | null = null;

/** Texterkennung (Deutsch) für ein Foto der Nährwerttabelle. */
export async function recognizeText(image: Blob, onProgress?: (p: number) => void): Promise<string> {
  worker ??= import('tesseract.js').then(({ createWorker }) => {
    const base = `${location.origin}${import.meta.env.BASE_URL}ocr/`;
    return createWorker('deu', 1, {
      workerPath: `${base}worker.min.js`,
      corePath: `${base}core`,
      langPath: `${base}lang`,
      gzip: true,
      workerBlobURL: false,
      logger: (m: { status: string; progress: number }) => {
        if (m.status === 'recognizing text') onProgress?.(m.progress);
      },
    });
  });
  const w = await worker;
  const { data } = await w.recognize(image);
  return data.text;
}
