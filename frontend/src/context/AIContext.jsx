import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import webllmManager, {
  AI_MODELS,
  DEFAULT_AI_MODEL_ID,
  getModelMetadata
} from '../services/ai/webllmService';
import cloudAiService from '../services/ai/cloudAiService';
import { resolveAIStatusSummary } from '../services/ai/aiStatus';
import settingsService from '../services/settingsService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const AIContext = createContext(null);

function readBoolStorage(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val === 'true' : fallback;
  } catch {
    return fallback;
  }
}

export function AIProvider({ children }) {
  const { settings, setSettings, isAuthenticated } = useAuth();
  const { success, error, info } = useToast();

  const [aiEnabled, setAiEnabled] = useState(() => readBoolStorage('nexora_ai_enabled', true));
  const [localAiEnabled, setLocalAiEnabled] = useState(() => readBoolStorage('nexora_local_ai_enabled', false));
  const [cloudAiEnabled, setCloudAiEnabled] = useState(() => readBoolStorage('nexora_cloud_ai_enabled', true));
  const [cloudAiConsent, setCloudAiConsent] = useState(() => readBoolStorage('nexora_cloud_ai_consent', false));
  const [selectedModelId, setSelectedModelId] = useState(() => {
    try {
      return localStorage.getItem('nexora_ai_model_id') || DEFAULT_AI_MODEL_ID;
    } catch {
      return DEFAULT_AI_MODEL_ID;
    }
  });

  const [engineState, setEngineState] = useState(() => webllmManager.getState());
  const [storageEstimate, setStorageEstimate] = useState(null);
  const [cloudStatus, setCloudStatus] = useState(null);
  const [isAISidebarOpen, setIsAISidebarOpen] = useState(false);

  const activeRequestAbortRef = useRef(null);

  const openAISidebar = useCallback(() => setIsAISidebarOpen(true), []);
  const closeAISidebar = useCallback(() => setIsAISidebarOpen(false), []);
  const toggleAISidebar = useCallback(() => setIsAISidebarOpen((v) => !v), []);

  useEffect(() => {
    const unsubscribe = webllmManager.subscribe((nextState) => {
      setEngineState(nextState);
    });
    return unsubscribe;
  }, []);

  // Sync persisted settings cleanly without downloading any local model weights automatically
  useEffect(() => {
    if (!settings) return;
    if (settings.aiEnabled !== undefined) {
      const val = Boolean(settings.aiEnabled);
      setAiEnabled(val);
      localStorage.setItem('nexora_ai_enabled', String(val));
    }
    if (settings.localAiEnabled !== undefined) {
      const val = Boolean(settings.localAiEnabled);
      setLocalAiEnabled(val);
      localStorage.setItem('nexora_local_ai_enabled', String(val));
    }
    if (settings.cloudAiEnabled !== undefined) {
      const val = Boolean(settings.cloudAiEnabled);
      setCloudAiEnabled(val);
      localStorage.setItem('nexora_cloud_ai_enabled', String(val));
    }
    if (settings.cloudAiConsent !== undefined) {
      const val = Boolean(settings.cloudAiConsent);
      setCloudAiConsent(val);
      localStorage.setItem('nexora_cloud_ai_consent', String(val));
    }
    if (settings.aiModelId) {
      const meta = getModelMetadata(settings.aiModelId);
      setSelectedModelId(meta.id);
      localStorage.setItem('nexora_ai_model_id', meta.id);
    }
  }, [settings]);

  const refreshCloudStatus = useCallback(
    async ({ force = false } = {}) => {
      if (!isAuthenticated) return null;
      try {
        const status = await cloudAiService.getStatus({ force });
        if (status) {
          setCloudStatus((prev) => ({ ...status, lastErrorCode: prev?.lastErrorCode === status.statusCode ? prev.lastErrorCode : null }));
        }
        return status;
      } catch {
        return null;
      }
    },
    [isAuthenticated]
  );

  const refreshEnvironmentStatus = useCallback(
    async (modelId = selectedModelId) => {
      const env = await webllmManager.inspectEnvironment(modelId);
      if (env?.capabilities?.storageEstimate) {
        setStorageEstimate(env.capabilities.storageEstimate);
      } else {
        const estimate = await webllmManager.getStorageInfo();
        setStorageEstimate(estimate);
      }
      return env;
    },
    [selectedModelId]
  );

  // Lazy capability inspection + lightweight cloud quota check when authenticated (NEVER auto-downloads or loads heavy AI models on login!)
  useEffect(() => {
    if (!isAuthenticated) {
      setCloudStatus(null);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      refreshCloudStatus();
      refreshEnvironmentStatus(selectedModelId);
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isAuthenticated, selectedModelId, refreshCloudStatus, refreshEnvironmentStatus]);

  // Wake already-cached Local AI silently in the background Worker ONLY when user opens the AI sidebar (zero network download, zero login overhead)
  useEffect(() => {
    if (
      isAISidebarOpen &&
      aiEnabled &&
      localAiEnabled &&
      engineState.cached &&
      engineState.compatibility?.compatible &&
      engineState.status === 'idle'
    ) {
      webllmManager.initialize(selectedModelId).catch(() => {});
    }
  }, [
    isAISidebarOpen,
    aiEnabled,
    localAiEnabled,
    engineState.cached,
    engineState.compatibility?.compatible,
    engineState.status,
    selectedModelId
  ]);

  const updateAISettings = useCallback(
    async ({
      aiEnabled: nextAiEnabled,
      localAiEnabled: nextLocalEnabled,
      cloudAiEnabled: nextCloudEnabled,
      cloudAiConsent: nextCloudConsent,
      aiModelId: nextModelId
    }) => {
      const patch = {};
      if (nextAiEnabled !== undefined) {
        const val = Boolean(nextAiEnabled);
        setAiEnabled(val);
        localStorage.setItem('nexora_ai_enabled', String(val));
        patch.aiEnabled = val;
        if (!val) {
          await webllmManager.unload();
        }
      }
      if (nextLocalEnabled !== undefined) {
        const val = Boolean(nextLocalEnabled);
        setLocalAiEnabled(val);
        localStorage.setItem('nexora_local_ai_enabled', String(val));
        patch.localAiEnabled = val;
        if (!val) {
          await webllmManager.unload();
        }
      }
      if (nextCloudEnabled !== undefined) {
        const val = Boolean(nextCloudEnabled);
        setCloudAiEnabled(val);
        localStorage.setItem('nexora_cloud_ai_enabled', String(val));
        patch.cloudAiEnabled = val;
        cloudAiService.invalidateStatusCache();
      }
      if (nextCloudConsent !== undefined) {
        const val = Boolean(nextCloudConsent);
        setCloudAiConsent(val);
        localStorage.setItem('nexora_cloud_ai_consent', String(val));
        patch.cloudAiConsent = val;
      }
      if (nextModelId) {
        const meta = getModelMetadata(nextModelId);
        setSelectedModelId(meta.id);
        localStorage.setItem('nexora_ai_model_id', meta.id);
        patch.aiModelId = meta.id;
        await refreshEnvironmentStatus(meta.id);
      }

      try {
        const res = await settingsService.updateSettings(patch);
        if (res?.settings) {
          setSettings(res.settings);
        }
      } catch {
        // Local storage already persisted cleanly
      }
      if (nextCloudEnabled !== undefined || nextCloudConsent !== undefined) {
        refreshCloudStatus({ force: true });
      }
    },
    [refreshCloudStatus, refreshEnvironmentStatus, setSettings]
  );

  const initializeAI = useCallback(
    async (modelId = selectedModelId) => {
      if (!aiEnabled) {
        error('Nexora AI is disabled. Enable AI in Settings first.');
        return null;
      }
      const meta = getModelMetadata(modelId);
      try {
        if (!localAiEnabled) {
          await updateAISettings({ localAiEnabled: true, aiModelId: meta.id });
        }
        const engine = await webllmManager.initialize(meta.id);
        const estimate = await webllmManager.getStorageInfo();
        setStorageEstimate(estimate);
        success(`${meta.name} is ready locally on your device.`);
        return engine;
      } catch (err) {
        error(err?.message || `Unable to initialize ${meta.name}.`);
        return null;
      }
    },
    [aiEnabled, localAiEnabled, selectedModelId, updateAISettings, error, success]
  );

  const clearCachedModel = useCallback(
    async (modelId = selectedModelId) => {
      await webllmManager.clearCachedModel(modelId);
      const estimate = await webllmManager.getStorageInfo();
      setStorageEstimate(estimate);
      info('Removed cached local AI model weights.');
    },
    [selectedModelId, info]
  );

  const clearAllCachedModels = useCallback(async () => {
    await webllmManager.clearAllCachedModels();
    const estimate = await webllmManager.getStorageInfo();
    setStorageEstimate(estimate);
    info('All cached local AI models cleared.');
  }, [info]);

  const cancelGeneration = useCallback(() => {
    webllmManager.interrupt();
    if (activeRequestAbortRef.current) {
      activeRequestAbortRef.current.abort();
      activeRequestAbortRef.current = null;
    }
  }, []);

  const createRequestAbortSignal = useCallback(() => {
    if (activeRequestAbortRef.current) {
      activeRequestAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeRequestAbortRef.current = controller;
    return controller.signal;
  }, []);

  const unloadAI = useCallback(async () => {
    await webllmManager.unload();
    info('Local AI unloaded from device memory.');
  }, [info]);

  const onCloudQuotaUpdate = useCallback((quota) => {
    if (!quota) return;
    setCloudStatus((prev) => ({
      ...(prev || {}),
      ...quota,
      lastErrorCode: null,
      statusCode:
        quota.userRemaining <= 0 || quota.globalRemaining <= 0 ? 'limit_reached' : 'available'
    }));
  }, []);

  const onCloudError = useCallback((err) => {
    const code = err?.code;
    setCloudStatus((prev) => ({
      ...(prev || {}),
      lastErrorCode: code,
      statusCode:
        code === 'AI_LIMIT_REACHED' || code === 'AI_RATE_LIMITED'
          ? 'limit_reached'
          : code === 'CLOUD_AI_DISABLED'
          ? 'disabled'
          : prev?.statusCode || 'available'
    }));
  }, []);

  const selectedModelMeta = getModelMetadata(selectedModelId);

  const statusSummary = useMemo(
    () =>
      resolveAIStatusSummary({
        aiEnabled,
        localAiEnabled,
        cloudAiEnabled,
        cloudAiConsent,
        status: engineState.status,
        error: engineState.error,
        compatibility: engineState.compatibility,
        cloudStatus,
        selectedModelMeta
      }),
    [
      aiEnabled,
      localAiEnabled,
      cloudAiEnabled,
      cloudAiConsent,
      engineState.status,
      engineState.error,
      engineState.compatibility,
      cloudStatus,
      selectedModelMeta
    ]
  );

  const contextValue = useMemo(
    () => ({
      aiEnabled,
      localAiEnabled,
      cloudAiEnabled,
      cloudAiConsent,
      selectedModelId,
      models: AI_MODELS,
      selectedModelMeta,
      status: !aiEnabled ? 'disabled' : engineState.status,
      progress: engineState.progress,
      progressText: !aiEnabled
        ? 'AI features are off in Settings. Basic email assistant stays active.'
        : engineState.progressText,
      generationProgress: engineState.generationProgress,
      cached: engineState.cached,
      webgpu: engineState.webgpu,
      capabilities: engineState.capabilities,
      compatibility: engineState.compatibility,
      cloudStatus,
      statusSummary,
      error: engineState.error,
      storageEstimate,
      initializeAI,
      updateAISettings,
      clearCachedModel,
      clearAllCachedModels,
      cancelGeneration,
      createRequestAbortSignal,
      unloadAI,
      refreshEnvironmentStatus,
      refreshCloudStatus,
      onCloudQuotaUpdate,
      onCloudError,
      isAISidebarOpen,
      openAISidebar,
      closeAISidebar,
      toggleAISidebar
    }),
    [
      aiEnabled,
      localAiEnabled,
      cloudAiEnabled,
      cloudAiConsent,
      selectedModelId,
      selectedModelMeta,
      engineState,
      cloudStatus,
      statusSummary,
      storageEstimate,
      initializeAI,
      updateAISettings,
      clearCachedModel,
      clearAllCachedModels,
      cancelGeneration,
      createRequestAbortSignal,
      unloadAI,
      refreshEnvironmentStatus,
      refreshCloudStatus,
      onCloudQuotaUpdate,
      onCloudError,
      isAISidebarOpen,
      openAISidebar,
      closeAISidebar,
      toggleAISidebar
    ]
  );

  return <AIContext.Provider value={contextValue}>{children}</AIContext.Provider>;
}

export function useAI() {
  const ctx = useContext(AIContext);
  if (!ctx) {
    throw new Error('useAI must be used within an AIProvider');
  }
  return ctx;
}
