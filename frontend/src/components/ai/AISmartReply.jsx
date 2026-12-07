import React, { useState, useEffect, useRef, startTransition } from 'react';
import { Send, PenSquare, RotateCcw, Loader2, X, Square, CheckCircle2 } from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { useAuth } from '../../context/AuthContext';
import { useEmails } from '../../context/EmailContext';
import { useToast } from '../../context/ToastContext';
import { SMART_REPLY_STYLES } from '../../services/ai/aiPromptService';
import { generateSmartReply, plainTextToSafeHtml } from '../../services/ai/aiWritingService';
import emailService from '../../services/emailService';
import AIModelStatus from './AIModelStatus';
import AIPrivacyConsentBanner from './AIPrivacyConsentBanner';
import { GlassCard, GlassButton, GlassInput, GlassTextarea, glassCx } from '../glass';

export default function AISmartReply({ email, open, onClose }) {
  const aiState = useAI();
  const { user } = useAuth();
  const { openCompose, loadEmails, fetchCounts } = useEmails();
  const { success, error } = useToast();

  const [replyStyle, setReplyStyle] = useState('Professional');
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmSendStep, setConfirmSendStep] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [providerMeta, setProviderMeta] = useState(null);
  const [showConsentPrompt, setShowConsentPrompt] = useState(false);

  const reqSeqRef = useRef(0);
  const localAbortRef = useRef(null);

  useEffect(() => {
    reqSeqRef.current += 1;
    localAbortRef.current?.abort();
    setReplyBody('');
    setReplySubject(
      email?.subject?.startsWith('Re:') ? email.subject : `Re: ${email?.subject || ''}`
    );
    setGenerating(false);
    setGenerated(false);
    setConfirmSendStep(false);
    setProviderMeta(null);
    setShowConsentPrompt(false);

    return () => {
      reqSeqRef.current += 1;
      localAbortRef.current?.abort();
    };
  }, [email?.id, email?.subject]);

  const stopGeneration = () => {
    reqSeqRef.current += 1;
    localAbortRef.current?.abort();
    localAbortRef.current = null;
    aiState.cancelGeneration();
    setGenerating(false);
  };

  const handleGenerate = async (
    styleOverride = replyStyle,
    { consentConfirmed = false, forceBasicOffline = false } = {}
  ) => {
    if (!email) return;
    const seq = ++reqSeqRef.current;
    localAbortRef.current?.abort();
    const controller = new AbortController();
    localAbortRef.current = controller;

    setGenerating(true);
    setReplyStyle(styleOverride);
    setConfirmSendStep(false);
    setShowConsentPrompt(false);

    const effectiveAiState = forceBasicOffline
      ? { ...aiState, cloudAiEnabled: false, localAiEnabled: false, status: 'idle', webgpu: { supported: false } }
      : aiState;

    try {
      const res = await generateSmartReply({
        incomingEmail: email,
        style: styleOverride,
        senderName: user?.displayName || '[Your Name]',
        aiState: effectiveAiState,
        privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
        signal: controller.signal,
        onToken: (acc) => {
          if (reqSeqRef.current === seq) startTransition(() => setReplyBody(acc));
        }
      });
      if (reqSeqRef.current !== seq) return;
      setReplySubject(res.subject);
      setReplyBody(res.body);
      setGenerated(true);
      setProviderMeta({
        providerLabel: res.providerLabel,
        usedFallback: res.usedFallback,
        fallbackReason: res.fallbackReason
      });
      if (res.needsPrivacyConsent && !forceBasicOffline) {
        setShowConsentPrompt(true);
      }
    } catch (err) {
      if (reqSeqRef.current === seq && err?.code !== 'REQUEST_CANCELLED') {
        error(err?.message || 'Reply generation failed.');
      }
    } finally {
      if (reqSeqRef.current === seq) {
        setGenerating(false);
      }
    }
  };

  const handleOpenInCompose = () => {
    if (!email) return;
    openCompose({
      to: email.fromEmail || email.from,
      subject: replySubject,
      inReplyTo: email.messageId,
      references: email.references ? `${email.references} ${email.messageId}` : email.messageId,
      threadId: email.threadId,
      body: `${plainTextToSafeHtml(replyBody)}<br><blockquote style="border-left:2px solid #cbd5e1;padding-left:12px;margin:0;color:#64748b;">On ${email.date}, ${email.fromName || email.from} wrote:<br>${email.bodyHtml || email.bodyText || ''}</blockquote>`
    });
    if (onClose) onClose();
  };

  const handleConfirmedSend = async () => {
    if (!email || !replyBody.trim()) return;
    setSending(true);
    try {
      const formData = new FormData();
      formData.append('to', (email.fromEmail || email.from || '').trim());
      formData.append('subject', replySubject);
      formData.append('body', plainTextToSafeHtml(replyBody));
      if (email.messageId) formData.append('inReplyTo', email.messageId);
      if (email.references || email.messageId) {
        formData.append('references', email.references ? `${email.references} ${email.messageId}` : email.messageId);
      }
      if (email.threadId) formData.append('threadId', email.threadId);

      await emailService.sendEmail(formData);
      success('Reply sent.');
      setGenerated(false);
      setConfirmSendStep(false);
      setReplyBody('');
      if (onClose) onClose();
      loadEmails(undefined, undefined, { force: true });
      fetchCounts();
    } catch (err) {
      error(err?.message || 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return (
    <GlassCard accent="ai" className="space-y-3 animate-glass-enter">
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <AIModelStatus compact />
        </div>
        <button
          type="button"
          onClick={() => {
            stopGeneration();
            onClose?.();
          }}
          className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 flex-shrink-0 transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {showConsentPrompt && (
        <AIPrivacyConsentBanner
          busy={generating}
          onAllowCloud={async () => {
            await aiState.updateAISettings({ cloudAiConsent: true });
            await handleGenerate(replyStyle, { consentConfirmed: true });
          }}
          onUseBasic={() => handleGenerate(replyStyle, { forceBasicOffline: true })}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {SMART_REPLY_STYLES.map((styleName) => (
            <button
              key={styleName}
              type="button"
              onClick={() => handleGenerate(styleName)}
              className={glassCx(
                'px-2.5 py-1 rounded-xl text-xs font-medium transition-all',
                replyStyle === styleName
                  ? 'glass-btn-ai text-white'
                  : 'glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {styleName}
            </button>
          ))}
        </div>

        {generating ? (
          <GlassButton variant="danger" size="xs" onClick={() => stopGeneration()}>
            <Square className="w-3 h-3 fill-current" />
            <span>Stop</span>
          </GlassButton>
        ) : (
          <GlassButton
            variant="ai"
            size="xs"
            onClick={() => handleGenerate(replyStyle)}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{generated ? 'Regenerate' : 'Generate'}</span>
          </GlassButton>
        )}
      </div>

      {generating && !replyBody && (
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] py-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-nexora-violet" />
          <span>Drafting reply...</span>
        </div>
      )}

      {(generated || generating || replyBody) && (
        <div className="space-y-2.5">
          {providerMeta && (
            <p className="text-[11px] text-[var(--text-muted)]">
              {providerMeta.usedFallback
                ? providerMeta.fallbackReason || `Drafted via ${providerMeta.providerLabel}`
                : `Drafted via ${providerMeta.providerLabel} — review or edit before sending`}
            </p>
          )}

          <GlassInput
            type="text"
            value={replySubject}
            onChange={(e) => setReplySubject(e.target.value)}
            aria-label="Subject"
          />

          <GlassTextarea
            rows={5}
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder="Review or edit reply draft..."
          />

          {confirmSendStep ? (
            <div className="p-2.5 rounded-xl glass-surface border border-nexora-electric/35 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--text-primary)]">
                Send this reply to <strong className="truncate">{email?.fromEmail || email?.from}</strong>?
              </span>
              <div className="flex items-center gap-1.5">
                <GlassButton size="xs" onClick={() => setConfirmSendStep(false)} disabled={sending}>
                  Cancel
                </GlassButton>
                <GlassButton
                  variant="primary"
                  size="xs"
                  onClick={handleConfirmedSend}
                  disabled={sending}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{sending ? 'Sending...' : 'Confirm & Send'}</span>
                </GlassButton>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <GlassButton
                size="xs"
                onClick={handleOpenInCompose}
                disabled={!replyBody.trim()}
              >
                <PenSquare className="w-3.5 h-3.5" />
                <span>Edit in Compose</span>
              </GlassButton>

              <GlassButton
                variant="primary"
                size="sm"
                onClick={() => setConfirmSendStep(true)}
                disabled={sending || generating || !replyBody.trim()}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Reply</span>
              </GlassButton>
            </div>
          )}
        </div>
      )}
    </GlassCard>
  );
}
