/**
 * Optional CPU/WASM Transformers.js runtime loaded lazily via a dedicated Blob Web Worker
 * ONLY when a capable user explicitly enables CPU/WASM local inference.
 * Adds 0 KB to the initial bundle and never runs on low-end devices.
 */

const TRANSFORMERS_CDN_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.2/+esm';

function buildWasmWorkerCode() {
  return `
let generator = null;
let loadedModel = null;

self.addEventListener('message', async (event) => {
  const msg = event.data || {};
  if (msg.type === 'load') {
    try {
      const { env, pipeline } = await import('${TRANSFORMERS_CDN_URL}');
      env.allowLocalModels = false;
      env.useBrowserCache = true;

      if (!generator || loadedModel !== msg.modelId) {
        generator = await pipeline('text2text-generation', msg.modelId, {
          dtype: 'q8',
          progress_callback: (info) => {
            if (info && typeof info.progress === 'number') {
              self.postMessage({
                type: 'progress',
                id: msg.id,
                progress: info.progress / 100,
                text: info.file ? 'Downloading ' + info.file : 'Preparing CPU/WASM model...'
              });
            }
          }
        });
        loadedModel = msg.modelId;
      }

      self.postMessage({ type: 'loaded', id: msg.id });
    } catch (err) {
      self.postMessage({
        type: 'error',
        id: msg.id,
        error: err && err.message ? err.message : 'Unable to load CPU/WASM local model.'
      });
    }
    return;
  }

  if (msg.type === 'generate') {
    try {
      if (!generator) {
        throw new Error('CPU/WASM model is not initialized.');
      }
      const promptText = [msg.systemPrompt, msg.userPrompt].filter(Boolean).join('\\n\\n');
      const output = await generator(promptText, {
        max_new_tokens: Math.min(msg.maxTokens || 240, 280),
        temperature: typeof msg.temperature === 'number' ? msg.temperature : 0.4,
        do_sample: msg.temperature > 0.25
      });
      const text = (Array.isArray(output) && output[0] && output[0].generated_text) || '';
      self.postMessage({ type: 'result', id: msg.id, text: String(text).trim() });
    } catch (err) {
      self.postMessage({
        type: 'error',
        id: msg.id,
        error: err && err.message ? err.message : 'CPU/WASM generation failed.'
      });
    }
  }
});
`;
}

export class TransformersWasmRunner {
  constructor() {
    this.worker = null;
    this.loadedModelId = null;
    this.reqSeq = 0;
    this.pending = new Map();
  }

  ensureWorker() {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      throw new Error('Web Workers are unavailable in this browser for non-blocking CPU/WASM inference.');
    }

    const blob = new Blob([buildWasmWorkerCode()], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl, { type: 'module' });
    URL.revokeObjectURL(workerUrl);

    worker.onmessage = (e) => {
      const msg = e.data || {};
      const entry = this.pending.get(msg.id);
      if (!entry) return;

      if (msg.type === 'progress') {
        entry.onProgress?.({ progress: msg.progress, text: msg.text });
        return;
      }

      this.pending.delete(msg.id);
      if (msg.type === 'loaded') {
        entry.resolve(true);
      } else if (msg.type === 'result') {
        entry.resolve(msg.text || '');
      } else {
        entry.reject(new Error(msg.error || 'CPU/WASM worker error'));
      }
    };

    worker.onerror = () => {
      for (const [, entry] of this.pending) {
        entry.reject(new Error('CPU/WASM worker terminated unexpectedly.'));
      }
      this.pending.clear();
      this.unload();
    };

    this.worker = worker;
    return worker;
  }

  request(payload, onProgress = null) {
    const worker = this.ensureWorker();
    const id = ++this.reqSeq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      worker.postMessage({ ...payload, id });
    });
  }

  async initialize(modelId, onProgress = null) {
    if (this.worker && this.loadedModelId === modelId) {
      return true;
    }
    await this.request({ type: 'load', modelId }, onProgress);
    this.loadedModelId = modelId;
    return true;
  }

  async generate({ systemPrompt, userPrompt, maxTokens, temperature }) {
    return await this.request({
      type: 'generate',
      systemPrompt,
      userPrompt,
      maxTokens,
      temperature
    });
  }

  unload() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.loadedModelId = null;
    for (const [, entry] of this.pending) {
      entry.reject(new Error('Local CPU/WASM runtime unloaded.'));
    }
    this.pending.clear();
  }
}

export async function clearTransformersCache() {
  if (typeof caches === 'undefined') return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((name) => /transformers|huggingface/i.test(name))
        .map((name) => caches.delete(name))
    );
  } catch {
    // Ignore optional cache cleanup error
  }
}

export const transformersWasmRunner = new TransformersWasmRunner();
