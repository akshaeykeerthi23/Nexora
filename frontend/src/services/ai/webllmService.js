import {
  checkWebGPUSupport,
  detectDeviceCapabilities,
  evaluateDeviceCapabilities,
  evaluateModelCompatibility
} from './deviceCapabilityService.js';
import {
  clearTransformersCache,
  transformersWasmRunner
} from './transformersWasmService.js';

export {
  checkWebGPUSupport,
  detectDeviceCapabilities,
  evaluateDeviceCapabilities,
  evaluateModelCompatibility
};

let webllmModulePromise = null;
async function getWebLLM() {
  if (!webllmModulePromise) {
    webllmModulePromise = import('@mlc-ai/web-llm');
  }
  return await webllmModulePromise;
}

export const DEFAULT_AI_MODEL_ID = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC';

export const AI_MODELS = [
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    f32FallbackId: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',
    name: 'Qwen 2.5 0.5B Instruct',
    provider: 'Alibaba Qwen (MLC WebGPU)',
    runtime: 'webllm',
    supportsCpuWasm: false,
    badge: 'Recommended Compact',
    approxDownload: '~390 MB',
    approxDownloadMB: 390,
    vramMB: 945,
    speed: 'Fast',
    description:
      'Recommended compact WebGPU model (~390 MB) with strong instruction-following for natural emails & formal letters.'
  },
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    f32FallbackId: 'Llama-3.2-1B-Instruct-q4f32_1-MLC',
    name: 'Llama 3.2 1B Instruct',
    provider: 'Meta (MLC WebGPU)',
    runtime: 'webllm',
    supportsCpuWasm: false,
    badge: 'High Accuracy',
    approxDownload: '~700 MB',
    approxDownloadMB: 700,
    vramMB: 879,
    speed: 'Fast',
    description:
      'Higher-accuracy local WebGPU model (~700 MB) for richer phrasing, nuanced rewrites, and crisp summaries.'
  },
  {
    id: 'gemma3-1b-it-q4f16_1-MLC',
    f32FallbackId: 'Llama-3.2-1B-Instruct-q4f32_1-MLC',
    name: 'Gemma 3 1B Instruct',
    provider: 'Google (MLC WebGPU)',
    runtime: 'webllm',
    supportsCpuWasm: false,
    badge: 'Rich Writing',
    approxDownload: '~650 MB',
    approxDownloadMB: 650,
    vramMB: 711,
    speed: 'Fast',
    description:
      'Compact Google Gemma 3 1B instruction model (~650 MB, ~711 MB VRAM) tailored for natural correspondence.'
  },
  {
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    f32FallbackId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
    name: 'SmolLM2 360M Instruct',
    provider: 'HuggingFace (MLC WebGPU)',
    runtime: 'webllm',
    supportsCpuWasm: false,
    badge: 'Ultra Light',
    approxDownload: '~250 MB',
    approxDownloadMB: 250,
    vramMB: 376,
    speed: 'Very Fast',
    description:
      'Smallest WebGPU model (~250 MB) for minimal bandwidth and fast short replies.'
  },
  {
    id: 'Xenova/LaMini-Flan-T5-77M',
    f32FallbackId: null,
    name: 'LaMini Flan-T5 77M',
    provider: 'Transformers.js (CPU/WASM)',
    runtime: 'transformers-wasm',
    supportsCpuWasm: true,
    badge: 'CPU / WASM Compact',
    approxDownload: '~85 MB',
    approxDownloadMB: 85,
    vramMB: 0,
    speed: 'Light CPU',
    description:
      'Optional ~85 MB quantized ONNX model for non-WebGPU browsers with at least 4 CPU cores & 4 GB RAM.'
  }
];

export function getModelMetadata(modelId) {
  return (
    AI_MODELS.find((m) => m.id === modelId || m.f32FallbackId === modelId) ||
    AI_MODELS[0]
  );
}

export function resolveRuntimeModelId(preferredModelId, shaderF16Supported = true) {
  const meta = getModelMetadata(preferredModelId);
  if (meta.runtime === 'transformers-wasm') {
    return meta.id;
  }
  if (!shaderF16Supported && meta.f32FallbackId) {
    return meta.f32FallbackId;
  }
  return meta.id;
}

class LocalAIManager {
  constructor() {
    this.engine = null;
    this.loadedRuntime = null; // 'webllm' | 'transformers-wasm'
    this.loadedModelId = null;
    this.loadPromise = null;
    this.worker = null;
    this.appConfig = null;
    this.listeners = new Set();
    this.state = {
      status: 'idle', // idle | checking | loading | ready | generating | unsupported | error
      modelId: DEFAULT_AI_MODEL_ID,
      runtimeModelId: null,
      progress: 0,
      progressText: 'Opt-in only — downloads nothing unless you install a local model',
      cached: false,
      generationProgress: '',
      error: null,
      webgpu: null,
      capabilities: null,
      compatibility: null
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => this.listeners.delete(listener);
  }

  emit(patch) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener({ ...this.state });
    }
  }

  getState() {
    return { ...this.state };
  }

  async inspectEnvironment(preferredModelId = this.state.modelId) {
    const capabilities = await detectDeviceCapabilities();
    const meta = getModelMetadata(preferredModelId);
    const runtimeId = resolveRuntimeModelId(meta.id, capabilities.webgpu.shaderF16);
    const compatibility = evaluateModelCompatibility(meta, capabilities);
    const cached = await this.hasCachedModel(meta.id);

    const alreadyLoaded = this.loadedModelId === runtimeId && this.engine !== null;

    this.emit({
      modelId: meta.id,
      webgpu: capabilities.webgpu,
      capabilities,
      compatibility,
      cached,
      status: alreadyLoaded
        ? 'ready'
        : !compatibility.compatible
        ? 'unsupported'
        : 'idle',
      progressText: alreadyLoaded
        ? `${meta.name} ready locally`
        : !compatibility.compatible
        ? compatibility.warning
        : cached
        ? `${meta.name} cached on device`
        : `${meta.name} (${meta.approxDownload})`
    });

    return {
      webgpu: capabilities.webgpu,
      capabilities,
      compatibility,
      cached,
      runtimeId
    };
  }

  async getAppConfig() {
    if (!this.appConfig) {
      const { prebuiltAppConfig } = await getWebLLM();
      this.appConfig = {
        ...prebuiltAppConfig,
        cacheBackend: 'cache'
      };
    }
    return this.appConfig;
  }

  async hasCachedModel(modelId = this.state.modelId) {
    try {
      if (typeof caches === 'undefined') {
        return false;
      }
      const meta = getModelMetadata(modelId);
      const cacheNames = await caches.keys();

      if (meta.runtime === 'transformers-wasm') {
        const tfCaches = cacheNames.filter((name) => /transformers|huggingface/i.test(name));
        for (const cacheName of tfCaches) {
          const cache = await caches.open(cacheName);
          const requests = await cache.keys();
          if (requests.some((req) => String(req?.url || '').toLowerCase().includes('lamini'))) {
            return true;
          }
        }
        return false;
      }

      const webllmCaches = cacheNames.filter((name) => /webllm|mlc/i.test(name));
      if (webllmCaches.length === 0) {
        return false;
      }

      const runtimeId = resolveRuntimeModelId(
        modelId,
        this.state.webgpu ? this.state.webgpu.shaderF16 : true
      );
      const needles = [runtimeId, meta.id, meta.f32FallbackId]
        .filter(Boolean)
        .map((id) => id.replace(/-q\df\d+_1-MLC$/i, '').toLowerCase());

      for (const cacheName of webllmCaches) {
        const cache = await caches.open(cacheName);
        const requests = await cache.keys();
        if (
          requests.some((req) => {
            const urlLower = String(req?.url || '').toLowerCase();
            return needles.some((n) => urlLower.includes(n));
          })
        ) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  async getStorageInfo() {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
        const estimate = await navigator.storage.estimate();
        return {
          usageBytes: estimate.usage || 0,
          quotaBytes: estimate.quota || 0
        };
      }
    } catch {
      // Storage API optional
    }
    return null;
  }

  async initialize(preferredModelId = this.state.modelId) {
    const meta = getModelMetadata(preferredModelId);
    const capabilities = this.state.capabilities
      ? {
          ...this.state.capabilities,
          webgpu: this.state.webgpu || this.state.capabilities.webgpu
        }
      : this.state.webgpu
      ? { webgpu: this.state.webgpu, wasmSupported: true, cpuWasmReasonable: false }
      : await detectDeviceCapabilities();
    const compatibility = evaluateModelCompatibility(meta, capabilities);

    if (!compatibility.compatible) {
      const reason = compatibility.warning || 'Device does not support this local model.';
      this.emit({
        status: 'unsupported',
        webgpu: capabilities.webgpu,
        capabilities,
        compatibility,
        error: reason,
        progressText: reason
      });
      throw new Error(reason);
    }

    const runtimeId = resolveRuntimeModelId(meta.id, capabilities.webgpu.shaderF16);

    const activeRuntime = this.loadedRuntime || 'webllm';
    if (this.engine && this.loadedModelId === runtimeId && activeRuntime === meta.runtime) {
      this.emit({
        status: 'ready',
        modelId: meta.id,
        runtimeModelId: runtimeId,
        progress: 1,
        cached: true,
        error: null,
        progressText: `${meta.name} ready locally in your browser`
      });
      return this.engine;
    }

    if (this.loadPromise) {
      return await this.loadPromise;
    }

    this.loadPromise = (async () => {
      try {
        // Unload conflicting runtime before switching WebGPU <-> CPU/WASM
        if (this.loadedRuntime && this.loadedRuntime !== meta.runtime) {
          await this.unload();
        }

        const alreadyCached = await this.hasCachedModel(meta.id);
        this.emit({
          status: 'loading',
          modelId: meta.id,
          runtimeModelId: runtimeId,
          progress: 0.02,
          cached: alreadyCached,
          error: null,
          progressText: alreadyCached
            ? `Loading cached ${meta.name}...`
            : `Downloading ${meta.name} (${meta.approxDownload})...`
        });

        if (meta.runtime === 'transformers-wasm') {
          await transformersWasmRunner.initialize(runtimeId, ({ progress, text }) => {
            const pct = typeof progress === 'number' ? Math.max(0.02, Math.min(1, progress)) : 0.1;
            this.emit({
              status: 'loading',
              progress: pct,
              progressText: text || `Loading ${meta.name} (${Math.round(pct * 100)}%)`
            });
          });
          this.engine = transformersWasmRunner;
          this.loadedRuntime = 'transformers-wasm';
        } else {
          const initProgressCallback = (report) => {
            const pct =
              typeof report?.progress === 'number' ? Math.max(0, Math.min(1, report.progress)) : 0;
            const rawText = String(report?.text || '');
            const friendlyText = alreadyCached
              ? `Loading from browser cache (${Math.round(pct * 100)}%)`
              : rawText.replace(/Fetching param cache/i, 'Downloading model');
            this.emit({
              status: 'loading',
              progress: pct,
              progressText: friendlyText || `${Math.round(pct * 100)}%`
            });
          };

          const { CreateWebWorkerMLCEngine } = await getWebLLM();
          const appConfig = await this.getAppConfig();

          if (this.engine && this.loadedRuntime === 'webllm' && typeof this.engine.reload === 'function') {
            await this.engine.reload(runtimeId);
          } else {
            if (typeof Worker === 'undefined') {
              throw new Error('Web Workers are unavailable; running local AI off the main thread is not supported in this browser.');
            }
            if (!this.worker) {
              this.worker = new Worker(new URL('./aiWorker.js', import.meta.url), {
                type: 'module'
              });
            }
            // Never fall back to main-thread CreateMLCEngine (would freeze UI during inference)
            this.engine = await CreateWebWorkerMLCEngine(this.worker, runtimeId, {
              appConfig,
              initProgressCallback
            });
          }
          this.loadedRuntime = 'webllm';
        }

        this.loadedModelId = runtimeId;
        this.emit({
          status: 'ready',
          modelId: meta.id,
          runtimeModelId: runtimeId,
          progress: 1,
          cached: true,
          error: null,
          progressText: `${meta.name} ready locally on device`
        });

        return this.engine;
      } catch (err) {
        const message = err?.message || 'Failed to load local AI model.';
        this.emit({
          status: 'error',
          error: message,
          progressText: `Local model error: ${message}`
        });
        throw err;
      } finally {
        this.loadPromise = null;
      }
    })();

    return await this.loadPromise;
  }

  async generate({
    systemPrompt,
    userPrompt,
    messages = null,
    temperature = 0.45,
    maxTokens = 280,
    onToken = null,
    preferredModelId = this.state.modelId
  }) {
    const meta = getModelMetadata(preferredModelId);
    const engine = await this.initialize(meta.id);
    const cappedTokens = Math.min(maxTokens || 280, 320);

    this.emit({
      status: 'generating',
      generationProgress: `Generating locally (${meta.runtime === 'transformers-wasm' ? 'CPU/WASM' : 'WebGPU'})...`,
      error: null
    });

    try {
      if (this.loadedRuntime === 'transformers-wasm') {
        const text = await engine.generate({
          systemPrompt,
          userPrompt,
          maxTokens: cappedTokens,
          temperature
        });
        if (typeof onToken === 'function' && text) {
          onToken(text, text, 1);
        }
        this.emit({ status: 'ready', generationProgress: '' });
        return text;
      }

      const chatMessages = messages || [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ];

      if (typeof onToken === 'function') {
        const chunks = await engine.chat.completions.create({
          messages: chatMessages,
          temperature,
          max_tokens: cappedTokens,
          stream: true
        });

        let accumulated = '';
        let tokenCount = 0;
        let lastUiFlushAt = 0;
        const STREAM_UI_INTERVAL_MS = 90;

        for await (const chunk of chunks) {
          const delta = chunk.choices?.[0]?.delta?.content || '';
          if (delta) {
            accumulated += delta;
            tokenCount += 1;
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (now - lastUiFlushAt >= STREAM_UI_INTERVAL_MS) {
              lastUiFlushAt = now;
              onToken(accumulated, delta, tokenCount);
            }
          }
        }

        if (accumulated) {
          onToken(accumulated, '', tokenCount);
        }
        this.emit({ status: 'ready', generationProgress: '' });
        return accumulated;
      }

      const completion = await engine.chat.completions.create({
        messages: chatMessages,
        temperature,
        max_tokens: cappedTokens
      });

      const content = completion.choices?.[0]?.message?.content || '';
      this.emit({ status: 'ready', generationProgress: '' });
      return content;
    } catch (err) {
      const msg = err?.message || 'Generation interrupted or failed.';
      this.emit({
        status: this.engine ? 'ready' : 'idle',
        generationProgress: '',
        error: msg
      });
      throw err;
    }
  }

  interrupt() {
    try {
      if (this.loadedRuntime === 'transformers-wasm') {
        transformersWasmRunner.unload();
        this.engine = null;
        this.loadedModelId = null;
        this.loadedRuntime = null;
      } else if (this.engine && typeof this.engine.interruptGenerate === 'function') {
        this.engine.interruptGenerate();
      }
    } finally {
      this.emit({
        status: this.engine ? 'ready' : 'idle',
        generationProgress: ''
      });
    }
  }

  async unload() {
    try {
      if (this.loadedRuntime === 'transformers-wasm') {
        transformersWasmRunner.unload();
      } else if (this.engine && typeof this.engine.unload === 'function') {
        await this.engine.unload();
      }
    } catch {
      // Ignore cleanup errors
    } finally {
      if (this.worker && typeof this.worker.terminate === 'function') {
        this.worker.terminate();
      }
      this.worker = null;
      this.engine = null;
      this.loadedModelId = null;
      this.loadedRuntime = null;
      const stillCached = await this.hasCachedModel(this.state.modelId);
      this.emit({
        status: 'idle',
        runtimeModelId: null,
        progress: 0,
        cached: stillCached,
        generationProgress: '',
        progressText: 'Local AI unloaded from device memory'
      });
    }
  }

  async clearCachedModel(modelId = this.state.modelId) {
    const meta = getModelMetadata(modelId);
    if (this.loadedModelId === meta.id || this.loadedModelId === meta.f32FallbackId) {
      await this.unload();
    }

    if (meta.runtime === 'transformers-wasm') {
      await clearTransformersCache();
    } else {
      const { deleteModelAllInfoInCache } = await getWebLLM();
      const appConfig = await this.getAppConfig();
      const idsToDelete = [meta.id, meta.f32FallbackId].filter(Boolean);
      for (const id of idsToDelete) {
        try {
          await deleteModelAllInfoInCache(id, appConfig);
        } catch {
          // Ignore missing entries
        }
      }
    }

    const cached = await this.hasCachedModel(this.state.modelId);
    this.emit({
      cached,
      progress: 0,
      progressText: 'Cached model files removed from browser storage'
    });
  }

  async clearAllCachedModels() {
    await this.unload();

    try {
      const { deleteModelAllInfoInCache } = await getWebLLM();
      const appConfig = await this.getAppConfig();
      for (const m of AI_MODELS) {
        if (m.runtime !== 'webllm') continue;
        for (const id of [m.id, m.f32FallbackId].filter(Boolean)) {
          try {
            await deleteModelAllInfoInCache(id, appConfig);
          } catch {
            // Ignore cleanup error
          }
        }
      }
    } catch {
      // Ignore if webllm chunk wasn't needed
    }

    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => /webllm|mlc|transformers|huggingface/i.test(k))
          .map((k) => caches.delete(k))
      );
    }

    this.emit({
      cached: false,
      progress: 0,
      progressText: 'All cached local AI models cleared'
    });
  }
}

export const webllmManager = new LocalAIManager();
export default webllmManager;
