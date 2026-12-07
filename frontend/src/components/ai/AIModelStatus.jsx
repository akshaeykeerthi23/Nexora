import React, { useState } from 'react';
import {
  Sparkles,
  Download,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Square,
  Cloud,
  Cpu
} from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { glassCx } from '../glass';

export default function AIModelStatus({ compact = false }) {
  const {
    aiEnabled,
    localAiEnabled,
    selectedModelMeta,
    status,
    progress,
    progressText,
    cached,
    compatibility,
    cloudStatus,
    statusSummary,
    initializeAI,
    cancelGeneration,
    unloadAI,
    updateAISettings
  } = useAI();

  const [confirmInstall, setConfirmInstall] = useState(false);

  const pct = Math.round((progress || 0) * 100);
  const compatible = compatibility ? compatibility.compatible : true;
  const label = statusSummary?.label || 'Using basic email assistant';
  const isBusy = status === 'loading' || status === 'generating';

  const statusTone = (() => {
    if (statusSummary?.code === 'local_ready') return 'text-emerald-500';
    if (statusSummary?.code === 'available') return 'text-nexora-electric dark:text-indigo-300';
    if (statusSummary?.code === 'limit_reached') return 'text-amber-500';
    if (statusSummary?.code === 'unavailable') return 'text-amber-500';
    return 'text-[var(--text-secondary)]';
  })();

  const renderStatusIcon = () => {
    if (isBusy) return <Loader2 className="w-3.5 h-3.5 text-nexora-violet animate-spin flex-shrink-0" />;
    if (statusSummary?.code === 'local_ready') {
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />;
    }
    if (statusSummary?.code === 'limit_reached' || statusSummary?.code === 'unavailable') {
      return <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />;
    }
    if (statusSummary?.code === 'available') {
      return <Cloud className="w-3.5 h-3.5 text-nexora-electric dark:text-indigo-300 flex-shrink-0" />;
    }
    return <Sparkles className="w-3.5 h-3.5 text-[var(--text-muted)] flex-shrink-0" />;
  };

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl glass-ai-accent text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {renderStatusIcon()}
            <span className={glassCx('font-medium truncate', statusTone)} title={statusSummary?.detail}>
              {status === 'loading'
                ? progressText || `Loading local model (${pct}%)`
                : status === 'generating'
                ? 'Generating...'
                : label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {typeof cloudStatus?.userRemaining === 'number' &&
              cloudStatus.configured &&
              cloudStatus.adminEnabled &&
              statusSummary?.code !== 'local_ready' && (
                <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                  {cloudStatus.userRemaining}/{cloudStatus.userDailyLimit}
                </span>
              )}

            {status === 'generating' && (
              <button
                type="button"
                onClick={cancelGeneration}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-600 text-white text-[11px] font-medium hover:bg-red-500 transition-colors"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>Stop</span>
              </button>
            )}

            {aiEnabled &&
              compatible &&
              status !== 'ready' &&
              status !== 'loading' &&
              status !== 'generating' &&
              statusSummary?.code !== 'available' &&
              !confirmInstall && (
                <button
                  type="button"
                  onClick={async () => {
                    if (cached) {
                      await updateAISettings({ localAiEnabled: true });
                      initializeAI();
                    } else {
                      setConfirmInstall(true);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg glass-btn-ai text-white text-[10px] font-medium hover:brightness-110 transition-all"
                  title={`Load ${selectedModelMeta.name} (${selectedModelMeta.approxDownload}) locally`}
                >
                  <Cpu className="w-2.5 h-2.5" />
                  <span>{cached ? 'Load Local' : `Use Local (${selectedModelMeta.approxDownload})`}</span>
                </button>
              )}
          </div>
        </div>

        {confirmInstall && (
          <div className="p-2.5 rounded-xl glass-surface border border-nexora-violet/35 space-y-1.5 text-[11px]">
            <p className="font-medium text-[var(--text-primary)]">
              Download {selectedModelMeta.name} ({selectedModelMeta.approxDownload}) for full in-browser AI?
            </p>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmInstall(false)}
                className="px-2 py-0.5 rounded-lg glass-surface text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmInstall(false);
                  await updateAISettings({ localAiEnabled: true });
                  initializeAI();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg glass-btn-primary text-white font-medium"
              >
                <Download className="w-2.5 h-2.5" />
                <span>Confirm</span>
              </button>
            </div>
          </div>
        )}

        {status === 'loading' && (
          <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full glass-btn-ai transition-all duration-200 rounded-full"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 rounded-[18px] glass-ai-accent space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            {renderStatusIcon()}
            <span className={glassCx('text-xs sm:text-sm font-display font-semibold', statusTone)}>
              {label}
            </span>
            {localAiEnabled && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium glass-surface text-[var(--text-secondary)]">
                {selectedModelMeta.name} ({selectedModelMeta.approxDownload})
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {status === 'loading' ? progressText : statusSummary?.detail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {status === 'generating' && (
            <button
              type="button"
              onClick={cancelGeneration}
              className="px-3 py-1 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-medium"
            >
              Stop
            </button>
          )}

          {status === 'ready' && (
            <button
              type="button"
              onClick={unloadAI}
              className="px-3 py-1 rounded-xl glass-surface text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
            >
              Unload Local
            </button>
          )}

          {aiEnabled &&
            compatible &&
            status !== 'ready' &&
            status !== 'loading' &&
            status !== 'generating' &&
            !confirmInstall && (
              <button
                type="button"
                onClick={() => {
                  if (cached) {
                    initializeAI();
                  } else {
                    setConfirmInstall(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn-ai text-white text-xs font-medium hover:brightness-110 transition-all"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>{cached ? 'Load Local' : `Optional Local (${selectedModelMeta.approxDownload})`}</span>
              </button>
            )}
        </div>
      </div>

      {confirmInstall && (
        <div className="p-3 rounded-xl glass-surface border border-nexora-violet/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="text-[var(--text-secondary)]">
            <p className="font-semibold text-[var(--text-primary)]">
              Download {selectedModelMeta.name} ({selectedModelMeta.approxDownload})?
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Optional on-device weights ({selectedModelMeta.runtime === 'transformers-wasm' ? 'CPU/WASM' : 'WebGPU'}). Your inbox stays usable while downloading.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setConfirmInstall(false)}
              className="px-2.5 py-1 rounded-lg glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                setConfirmInstall(false);
                await updateAISettings({ localAiEnabled: true });
                initializeAI();
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg glass-btn-primary text-white font-medium"
            >
              <Download className="w-3 h-3" />
              <span>Confirm Download</span>
            </button>
          </div>
        </div>
      )}

      {status === 'loading' && (
        <div className="space-y-1.5">
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full glass-btn-ai transition-all duration-200 rounded-full"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {progressText} — you can continue reading &amp; composing while this finishes.
          </p>
        </div>
      )}
    </div>
  );
}
