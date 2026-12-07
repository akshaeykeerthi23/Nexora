/**
 * Inspects browser hardware & API capabilities before offering optional local AI downloads.
 * Never triggers network requests or downloads weights.
 */
export async function checkWebGPUSupport() {
  if (typeof navigator === 'undefined') {
    return {
      supported: false,
      shaderF16: false,
      reason: 'WebGPU is only available inside a compatible desktop or mobile browser.'
    };
  }

  if (!('gpu' in navigator) || !navigator.gpu) {
    return {
      supported: false,
      shaderF16: false,
      reason:
        'WebGPU is unavailable in this browser. Lightweight Cloud AI or offline templates can still be used.'
    };
  }

  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return {
        supported: false,
        shaderF16: false,
        reason:
          'No WebGPU hardware adapter found on this device. Cloud AI or offline templates remain available.'
      };
    }

    const shaderF16 = adapter.features ? adapter.features.has('shader-f16') : false;
    const maxBufferMB = adapter.limits?.maxStorageBufferBindingSize
      ? Math.round(adapter.limits.maxStorageBufferBindingSize / (1024 * 1024))
      : null;

    let adapterLabel = 'WebGPU Graphics Adapter';
    try {
      const info =
        adapter.info ||
        (typeof adapter.requestAdapterInfo === 'function'
          ? await adapter.requestAdapterInfo()
          : null);
      if (info) {
        const parts = [info.vendor, info.architecture, info.description, info.device].filter(Boolean);
        if (parts.length > 0) adapterLabel = parts.join(' • ');
      }
    } catch {
      // Optional adapter label lookup
    }

    return {
      supported: true,
      shaderF16,
      maxBufferMB,
      adapterLabel,
      reason: ''
    };
  } catch (err) {
    return {
      supported: false,
      shaderF16: false,
      reason: err?.message || 'Unable to access WebGPU adapter.'
    };
  }
}

export function evaluateDeviceCapabilities({
  webgpu,
  deviceMemoryGB = null,
  hardwareConcurrency = null,
  wasmSupported = false,
  storageEstimate = null
} = {}) {
  const mem = typeof deviceMemoryGB === 'number' && deviceMemoryGB > 0 ? deviceMemoryGB : null;
  const cores = typeof hardwareConcurrency === 'number' && hardwareConcurrency > 0 ? hardwareConcurrency : null;

  const isLowMemory = mem !== null && mem < 4;
  const isLowCpu = cores !== null && cores < 4;
  const lowEndDevice = isLowMemory || isLowCpu;

  // CPU/WASM local inference is offered only when device has enough RAM & CPU cores for reasonable speed
  const cpuWasmReasonable = Boolean(
    wasmSupported &&
      !isLowMemory &&
      cores !== null &&
      cores >= 4
  );

  let cpuWasmReason = '';
  if (!wasmSupported) {
    cpuWasmReason = 'WebAssembly is unavailable in this browser.';
  } else if (lowEndDevice) {
    cpuWasmReason =
      'CPU/WASM local models are disabled on devices under 4 CPU cores or 4 GB RAM to keep inbox fast.';
  } else if (cores === null) {
    cpuWasmReason = 'CPU capability could not be verified for local WASM inference.';
  }

  return {
    webgpu: webgpu || { supported: false, shaderF16: false, reason: 'WebGPU unavailable' },
    wasmSupported: Boolean(wasmSupported),
    deviceMemoryGB: mem,
    hardwareConcurrency: cores,
    lowEndDevice,
    cpuWasmReasonable,
    cpuWasmReason,
    storageEstimate
  };
}

export async function detectDeviceCapabilities() {
  const webgpu = await checkWebGPUSupport();
  const wasmSupported = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
  const deviceMemoryGB =
    typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number'
      ? navigator.deviceMemory
      : null;
  const hardwareConcurrency =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : null;

  let storageEstimate = null;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      storageEstimate = {
        usageBytes: est.usage || 0,
        quotaBytes: est.quota || 0
      };
    }
  } catch {
    // Ignore storage estimate unavailability
  }

  return evaluateDeviceCapabilities({
    webgpu,
    deviceMemoryGB,
    hardwareConcurrency,
    wasmSupported,
    storageEstimate
  });
}

export function evaluateModelCompatibility(modelMeta, capabilities) {
  if (!modelMeta || !capabilities) {
    return { compatible: false, warning: 'Capabilities unknown', recommendedBackend: 'none' };
  }

  const quotaRemainingBytes = capabilities.storageEstimate?.quotaBytes
    ? capabilities.storageEstimate.quotaBytes - (capabilities.storageEstimate.usageBytes || 0)
    : null;
  const neededBytes = (modelMeta.approxDownloadMB || 0) * 1024 * 1024;

  if (quotaRemainingBytes !== null && neededBytes > 0 && quotaRemainingBytes < neededBytes * 1.15) {
    return {
      compatible: false,
      recommendedBackend: modelMeta.runtime,
      warning: `Insufficient browser cache space for ${modelMeta.approxDownload} download.`
    };
  }

  if (modelMeta.runtime === 'transformers-wasm') {
    if (!capabilities.cpuWasmReasonable) {
      return {
        compatible: false,
        recommendedBackend: 'wasm',
        warning: capabilities.cpuWasmReason || 'Device is below minimum specs for CPU/WASM local inference.'
      };
    }
    return {
      compatible: true,
      recommendedBackend: 'wasm',
      warning: capabilities.webgpu?.supported
        ? 'WebGPU is supported on this device — WebGPU models run faster than CPU/WASM.'
        : ''
    };
  }

  // WebLLM WebGPU models
  if (!capabilities.webgpu?.supported) {
    return {
      compatible: false,
      recommendedBackend: 'webgpu',
      warning: capabilities.webgpu?.reason || 'WebGPU is not supported in this browser.'
    };
  }

  if (capabilities.deviceMemoryGB !== null && capabilities.deviceMemoryGB < 4 && modelMeta.vramMB > 600) {
    return {
      compatible: false,
      recommendedBackend: 'webgpu',
      warning: `Low device RAM (${capabilities.deviceMemoryGB} GB) — choose a smaller model or Cloud AI.`
    };
  }

  return {
    compatible: true,
    recommendedBackend: 'webgpu',
    warning: modelMeta.approxDownloadMB >= 650 ? `Larger download (${modelMeta.approxDownload})` : ''
  };
}
