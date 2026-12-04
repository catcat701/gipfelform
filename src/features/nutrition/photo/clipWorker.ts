/// <reference lib="webworker" />
/**
 * Hintergrund-Worker für die Foto-Erkennung. Das Bildmodell (CLIP ViT-B/32,
 * quantisiert, ca. 88 MB) wird beim ersten Mal von Hugging Face geladen und
 * danach im Browser-Cache gehalten – ab dann offline. Fotos verlassen das
 * Gerät nie: Es wird nur das Modell heruntergeladen, nie ein Bild hochgeladen.
 */
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env, type Processor } from '@huggingface/transformers';

declare const self: DedicatedWorkerGlobalScope;

type Vision = Awaited<ReturnType<typeof CLIPVisionModelWithProjection.from_pretrained>>;

let ready: Promise<{ processor: Processor; vision: Vision }> | null = null;

function init(model: string, wasmPath: string) {
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  const onnx = env.backends.onnx as { wasm?: { wasmPaths?: string; numThreads?: number } };
  if (onnx.wasm) {
    onnx.wasm.wasmPaths = wasmPath;
    // GitHub Pages kann keine COOP/COEP-Header setzen → ohne Threads
    onnx.wasm.numThreads = 1;
  }
  const progress = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status === 'progress' && p.total) self.postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total });
  };
  ready ??= Promise.all([
    AutoProcessor.from_pretrained(model, { progress_callback: progress }),
    CLIPVisionModelWithProjection.from_pretrained(model, { dtype: 'q8', device: 'wasm', progress_callback: progress }),
  ]).then(([processor, vision]) => ({ processor, vision }));
  return ready;
}

self.onmessage = async (e: MessageEvent) => {
  const msg = e.data as { id: number; type: 'embed'; model: string; wasmPath: string; images: Blob[] };
  try {
    const { processor, vision } = await init(msg.model, msg.wasmPath);
    const out: Float32Array[] = [];
    for (const blob of msg.images) {
      const image = await RawImage.fromBlob(blob);
      const inputs = await processor(image);
      const { image_embeds } = (await vision(inputs)) as { image_embeds: { data: Float32Array } };
      const v = Float32Array.from(image_embeds.data);
      let n = 0;
      for (const x of v) n += x * x;
      n = Math.sqrt(n) || 1;
      for (let i = 0; i < v.length; i++) v[i] = v[i]! / n;
      out.push(v);
    }
    self.postMessage({ type: 'result', id: msg.id, embeddings: out });
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, message: err instanceof Error ? err.message : String(err) });
  }
};
