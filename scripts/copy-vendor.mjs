// Kopiert Laufzeit-Dateien der Texterkennung aus node_modules nach public/ocr,
// damit die App sie selbst ausliefert (offline, ohne fremden Server).
// Läuft automatisch vor `dev` und `build`.
import { copyFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('public/ocr/', root);
await mkdir(new URL('core/', out), { recursive: true });

await mkdir(new URL('public/models/ort/', root), { recursive: true });

const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  // ONNX Runtime für die Foto-Erkennung (Transformers.js)
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', '../models/ort/ort-wasm-simd-threaded.mjs'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', '../models/ort/ort-wasm-simd-threaded.wasm'],
];
for (const [from, to] of files) {
  await copyFile(new URL(from, root), new URL(to, out));
}
console.log(`Texterkennung und Foto-Erkennung: ${files.length} Laufzeitdateien nach public/ kopiert`);
