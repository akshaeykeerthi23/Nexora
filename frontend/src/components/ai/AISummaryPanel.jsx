import React, { useState, useEffect, useCallback, useRef, startTransition } from 'react';
import { Copy, RotateCcw, Loader2, X, FileText, Square } from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { useToast } from '../../context/ToastContext';
import { summarizeEmail } from '../../services/ai/aiWritingService';
import AIModelStatus from './AIModelStatus';
import AIPrivacyConsentBanner from './AIPrivacyConsentBanner';
import { GlassCard, GlassButton } from '../glass';

export default function AISummaryPanel({ email, open, onClose }) {
  const aiState = useAI();
  const { success, error } = useToast();

  const [loading, setLoading] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [providerMeta, setProviderMeta] = useState(null);
  const [showConsentPrompt, setShowConsentPrompt] = useState(false);

  const reqSeqRef = useRef(0);
  const localAbortRef = useRef(null);

  const stopGeneration = useCallback(() => {
    reqSeqRef.current += 1;
    localAbortRef.current?.abort();
    localAbortRef.current = null;
    aiState.cancelGeneration();
    setLoading(false);
  }, [aiState]);

  const runSummary = useCallback(
    async ({ consentConfirmed = false, forceBasicOffline = false } = {}) => {
      if (!email) return;
      const seq = ++reqSeqRef.current;
      localAbortRef.current?.abort();
      const controller = new AbortController();
      localAbortRef.current = controller;

      setLoading(true);
      setShowConsentPrompt(false);

      const effectiveAiState = forceBasicOffline
        ? { ...aiState, cloudAiEnabled: false, localAiEnabled: false, status: 'idle', webgpu: { supported: false } }
        : aiState;

      try {
        const res = await summarizeEmail({
          incomingEmail: email,
          aiState: effectiveAiState,
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal: controller.signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setSummaryText(acc));
          }
        });

        if (reqSeqRef.current !== seq) return;
        setSummaryText(res.summary || '');
        setProviderMeta({
          provider: res.provider,
          providerLabel: res.providerLabel,
          usedFallback: res.usedFallback,
          fallbackReason: res.fallbackReason
        });

        if (res.needsPrivacyConsent && !forceBasicOffline) {
          setShowConsentPrompt(true);
        }
      } catch (err) {
        if (reqSeqRef.current === seq && err?.code !== 'REQUEST_CANCELLED') {
          error(err?.message || 'Unable to summarize email.');
        }
      } finally {
        if (reqSeqRef.current === seq) {
          setLoading(false);
        }
      }
    },
    [aiState, email, error]
  );

  useEffect(() => {
    setSummaryText('');
    setProviderMeta(null);
    setShowConsentPrompt(false);
    if (open && email?.id) {
      runSummary();
    }
    return () => {
      reqSeqRef.current += 1;
      localAbortRef.current?.abort();
    };
  }, [open, email?.id]);

  if (!open || !email) return null;

  const handleCopy = async () => {
    if (!summaryText) return;
    await navigator.clipboard.writeText(summaryText);
    success('Summary copied.');
  };

  return (
    <GlassCard accent="ai" className="space-y-3 animate-glass-enter">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-nexora-electric flex-shrink-0" />
          <span className="text-xs font-display font-semibold text-[var(--text-primary)] truncate">
            Email Summary
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {loading ? (
            <GlassButton size="xs" variant="danger" onClick={() => stopGeneration()}>
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </GlassButton>
          ) : (
            <GlassButton size="xs" onClick={() => runSummary()}>
              <RotateCcw className="w-3 h-3" />
              <span>Refresh</span>
            </GlassButton>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Close summary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <AIModelStatus compact />

      {showConsentPrompt && (
        <AIPrivacyConsentBanner
          busy={loading}
          onAllowCloud={async () => {
            await aiState.updateAISettings({ cloudAiConsent: true });
            await runSummary({ consentConfirmed: true });
          }}
          onUseBasic={() => runSummary({ forceBasicOffline: true })}
        />
      )}

      {loading && !summaryText && (
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-nexora-violet" />
          <span>Summarizing key points...</span>
        </div>
      )}

      {summaryText && (
        <div className="space-y-2">
          <div className="p-3 rounded-xl glass-surface text-xs sm:text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
            {summaryText}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {providerMeta && (
              <span className="text-[11px] text-[var(--text-muted)]">
                {providerMeta.usedFallback
                  ? providerMeta.fallbackReason || `Drafted via ${providerMeta.providerLabel}`
                  : `Summarized via ${providerMeta.providerLabel}`}
              </span>
            )}
            <GlassButton size="xs" onClick={handleCopy} className="ml-auto">
              <Copy className="w-3 h-3" />
              <span>Copy Summary</span>
            </GlassButton>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
