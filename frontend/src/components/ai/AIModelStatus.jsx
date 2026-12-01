import React from 'react';
import {
  Sparkles,
  Download,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Square
} from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { glassCx } from '../glass';

export default function AIModelStatus({ compact = false }) {
  const {
    aiEnabled,
    selectedModelMeta,
    status,
    progress,
    progressText,
    cached,
    webgpu,
    initializeAI,
    cancelGeneration,
    unloadAI
  } = useAI();

  const pct = Math.round((progress || 0) * 100);
  const isUnsupported = status === 'unsupported' || (webgpu && !webgpu.supported);

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl glass-ai-accent text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {status === 'loading' || status === 'generating' ? (
              <Loader2 className="w-3.5 h-3.5 text-nexora-violet animate-spin flex-shrink-0" />
            ) : status === 'ready' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
            ) : isUnsupported ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-nexora-violet flex-shrink-0" />
            )}

            <span className="text-[var(--text-primary)] font-medium truncate">
              {status === 'ready'
                ? `${selectedModelMeta.name} ready`
                : status === 'loading'
                ? progressText || `Loading (${pct}%)`
                : status === 'generating'
                ? 'Generating...'
                : isUnsupported
                ? 'Templates'
                : !aiEnabled
                ? 'AI Off'
                : cached
                ? `${selectedModelMeta.name} (cached)`
                : `${selectedModelMeta.name} (${selectedModelMeta.approxDownload})`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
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
            {aiEnabled && !isUnsupported && status !== 'ready' && status !== 'loading' && status !== 'generating' && (
              <button
                type="button"
                onClick={() => initializeAI()}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg glass-btn-ai text-white text-[11px] font-medium hover:brightness-110 transition-all"
              >
                <Download className="w-3 h-3" />
                <span>Load</span>
              </button>
            )}
          </div>
        </div>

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
    <div className="p-4 rounded-[18px] glass-ai-accent space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-display font-semibold text-[var(--text-primary)] truncate">
            {selectedModelMeta.name}
          </span>
          <span
            className={glassCx(
              'px-2.5 py-0.5 rounded-full text-[11px] font-semibold',
              status === 'ready'
                ? 'bg-emerald-500/15 text-emerald-500'
                : status === 'loading' || status === 'generating'
                ? 'bg-nexora-violet/20 text-nexora-violet'
                : isUnsupported
                ? 'bg-amber-500/15 text-amber-500'
                : 'bg-black/[0.06] dark:bg-white/[0.08] text-[var(--text-secondary)]'
            )}
          >
            {status === 'ready'
              ? 'Ready'
              : status === 'loading'
              ? `${pct}%`
              : status === 'generating'
              ? 'Generating'
              : isUnsupported
              ? 'Unsupported'
              : !aiEnabled
              ? 'Disabled'
              : cached
              ? 'Cached'
              : 'Standby'}
          </span>
        </div>

        <div className="flex items-center gap-2">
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
              Unload
            </button>
          )}
          {aiEnabled && !isUnsupported && status !== 'ready' && status !== 'loading' && status !== 'generating' && (
            <button
              type="button"
              onClick={() => initializeAI()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl glass-btn-ai text-white text-xs font-medium hover:brightness-110 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{cached ? 'Load' : 'Download'}</span>
            </button>
          )}
        </div>
      </div>

      {status === 'loading' && (
        <div className="space-y-1.5">
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full glass-btn-ai transition-all duration-200 rounded-full"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] truncate">{progressText}</p>
        </div>
      )}
    </div>
  );
}
