import React, { useState, useRef, useEffect, startTransition, Suspense, lazy } from 'react';
import {
  Sparkles,
  X,
  Copy,
  Download,
  RotateCcw,
  Trash2,
  PenSquare,
  CalendarClock,
  Loader2,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Square,
  FileText,
  Reply
} from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { useAuth } from '../../context/AuthContext';
import { useEmails } from '../../context/EmailContext';
import { useToast } from '../../context/ToastContext';
import { useNavigate } from 'react-router-dom';
import {
  LETTER_TYPES,
  WRITING_STYLES
} from '../../services/ai/aiPromptService';
import {
  generateAssistantEmail,
  generateLetter,
  generateSmartReply,
  generateStructuredEmail,
  htmlToPlainText,
  plainTextToSafeHtml,
  runWritingTool,
  summarizeEmail
} from '../../services/ai/aiWritingService';
import AIModelStatus from './AIModelStatus';
import AIPrivacyConsentBanner from './AIPrivacyConsentBanner';
import { GlassButton, GlassInput, GlassTextarea, GlassSelect, glassCx } from '../glass';

const AISchedulePanel = lazy(() => import('./AISchedulePanel'));

const QUICK_PROMPTS = [
  'Follow up on project status',
  'Request leave for tomorrow',
  'Confirm meeting time',
  'Send thank-you note'
];

export default function AISidebar() {
  const aiState = useAI();
  const { isAISidebarOpen, closeAISidebar } = aiState;
  const { user } = useAuth();
  const { selectedEmail, openCompose } = useEmails();
  const { success, error } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('write'); // write | letter | polish | schedule
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Professional');
  const [letterType, setLetterType] = useState(LETTER_TYPES[0].label);
  const [showMoreFields, setShowMoreFields] = useState(false);

  const [recipientName, setRecipientName] = useState('');
  const [recipientRole, setRecipientRole] = useState('');
  const [importantDetails, setImportantDetails] = useState('');

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [hasOutput, setHasOutput] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [inlineSchedule, setInlineSchedule] = useState(false);
  const [providerMeta, setProviderMeta] = useState(null);
  const [pendingConsentRetry, setPendingConsentRetry] = useState(null);

  const reqSeqRef = useRef(0);
  const localAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      reqSeqRef.current += 1;
      localAbortRef.current?.abort();
    };
  }, []);

  if (!isAISidebarOpen) return null;

  const beginRequest = () => {
    const seq = ++reqSeqRef.current;
    localAbortRef.current?.abort();
    const controller = new AbortController();
    localAbortRef.current = controller;
    return { seq, signal: controller.signal };
  };

  const stopGeneration = () => {
    reqSeqRef.current += 1;
    localAbortRef.current?.abort();
    localAbortRef.current = null;
    aiState.cancelGeneration();
    setGenerating(false);
    setStreamingText('');
  };

  const buildEffectiveState = (forceBasicOffline) =>
    forceBasicOffline
      ? { ...aiState, cloudAiEnabled: false, localAiEnabled: false, status: 'idle', webgpu: { supported: false } }
      : aiState;

  const handleGenerate = async (
    e,
    { consentConfirmed = false, forceBasicOffline = false } = {}
  ) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;

    const { seq, signal } = beginRequest();
    setGenerating(true);
    setStreamingText('');
    setPendingConsentRetry(null);
    setSubjectOptions([]);

    const effectiveAiState = buildEffectiveState(forceBasicOffline);

    try {
      if (tab === 'letter') {
        const res = await generateLetter({
          letterType,
          prompt: prompt.trim(),
          recipientName: recipientName.trim() || '[Recipient Name]',
          recipientTitle: recipientRole.trim() || '[Recipient Title]',
          senderName: user?.displayName || '[Your Name]',
          importantDetails: importantDetails.trim(),
          aiState: effectiveAiState,
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        if (reqSeqRef.current !== seq) return;
        setSubject(letterType);
        setBody(res.letterText || '');
        setProviderMeta({
          providerLabel: res.providerLabel,
          usedFallback: res.usedFallback,
          fallbackReason: res.fallbackReason
        });
        setHasOutput(true);
      } else if (showMoreFields && (recipientName || recipientRole || importantDetails || style !== 'Professional')) {
        const res = await generateStructuredEmail({
          prompt: prompt.trim(),
          style,
          recipientName: recipientName.trim(),
          recipientRole: recipientRole.trim(),
          importantDetails: importantDetails.trim(),
          senderName: user?.displayName || '[Your Name]',
          aiState: effectiveAiState,
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        if (reqSeqRef.current !== seq) return;
        setSubject(res.subject || '');
        setBody(res.body || '');
        setProviderMeta({
          providerLabel: res.providerLabel,
          usedFallback: res.usedFallback,
          fallbackReason: res.fallbackReason
        });
        setHasOutput(true);
      } else {
        const res = await generateAssistantEmail({
          instruction: prompt.trim(),
          style,
          senderName: user?.displayName || '[Your Name]',
          aiState: effectiveAiState,
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        if (reqSeqRef.current !== seq) return;
        setSubject(res.subject || '');
        setBody(res.body || '');
        setProviderMeta({
          providerLabel: res.providerLabel,
          usedFallback: res.usedFallback,
          fallbackReason: res.fallbackReason
        });
        setHasOutput(true);
      }
    } catch (err) {
      if (reqSeqRef.current === seq && err?.code !== 'REQUEST_CANCELLED') {
        error(err?.message || 'Generation failed.');
      }
    } finally {
      if (reqSeqRef.current === seq) {
        setGenerating(false);
        setStreamingText('');
      }
    }
  };

  const runToolOnCurrent = async (
    tool,
    textOverride = body,
    { consentConfirmed = false, forceBasicOffline = false } = {}
  ) => {
    const sourceText = String(textOverride || '').trim();
    if (!sourceText && tool !== 'generate_subject') {
      error('Enter or generate draft text to edit first.');
      return;
    }

    const { seq, signal } = beginRequest();
    setGenerating(true);
    setStreamingText('');
    setPendingConsentRetry(null);

    try {
      const res = await runWritingTool({
        tool,
        text: sourceText,
        subject,
        targetTone: 'Formal',
        senderName: user?.displayName || '[Your Name]',
        aiState: buildEffectiveState(forceBasicOffline),
        privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
        signal,
        onToken: (acc) => {
          if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
        }
      });

      if (reqSeqRef.current !== seq) return;
      if (tool === 'generate_subject') {
        setSubject(res.text || subject);
        setSubjectOptions(res.suggestions || [res.text]);
      } else {
        setBody(res.text || sourceText);
      }
      setHasOutput(true);
      setProviderMeta({
        providerLabel: res.providerLabel,
        usedFallback: res.usedFallback,
        fallbackReason: res.fallbackReason
      });

      if (res.needsPrivacyConsent && !forceBasicOffline) {
        setPendingConsentRetry({ kind: 'tool', tool, text: sourceText });
      }
    } catch (err) {
      if (reqSeqRef.current === seq && err?.code !== 'REQUEST_CANCELLED') {
        error(err?.message || 'Tool action failed.');
      }
    } finally {
      if (reqSeqRef.current === seq) {
        setGenerating(false);
        setStreamingText('');
      }
    }
  };

  const handleSelectedEmailAction = async (
    kind,
    { consentConfirmed = false, forceBasicOffline = false } = {}
  ) => {
    if (!selectedEmail) {
      error('Select an email from your inbox first.');
      return;
    }

    const { seq, signal } = beginRequest();
    setGenerating(true);
    setStreamingText('');
    setPendingConsentRetry(null);
    setSubjectOptions([]);

    try {
      if (kind === 'summarize') {
        const res = await summarizeEmail({
          incomingEmail: selectedEmail,
          aiState: buildEffectiveState(forceBasicOffline),
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        if (reqSeqRef.current !== seq) return;
        setSubject(`Summary: ${selectedEmail.subject || '(No Subject)'}`);
        setBody(res.summary || '');
        setHasOutput(true);
        setProviderMeta({
          providerLabel: res.providerLabel,
          usedFallback: res.usedFallback,
          fallbackReason: res.fallbackReason
        });
        if (res.needsPrivacyConsent && !forceBasicOffline) {
          setPendingConsentRetry({ kind: 'summarize' });
        }
      } else {
        const res = await generateSmartReply({
          incomingEmail: selectedEmail,
          style: 'Professional',
          senderName: user?.displayName || '[Your Name]',
          aiState: buildEffectiveState(forceBasicOffline),
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        if (reqSeqRef.current !== seq) return;
        setSubject(res.subject || '');
        setBody(res.body || '');
        setHasOutput(true);
        setProviderMeta({
          providerLabel: res.providerLabel,
          usedFallback: res.usedFallback,
          fallbackReason: res.fallbackReason
        });
        if (res.needsPrivacyConsent && !forceBasicOffline) {
          setPendingConsentRetry({ kind: 'reply' });
        }
      }
    } catch (err) {
      if (reqSeqRef.current === seq && err?.code !== 'REQUEST_CANCELLED') {
        error(err?.message || 'Unable to process selected email.');
      }
    } finally {
      if (reqSeqRef.current === seq) {
        setGenerating(false);
        setStreamingText('');
      }
    }
  };

  const handleInsert = () => {
    const isReplyAction = Boolean(selectedEmail && subject.startsWith('Re:'));
    openCompose({
      to: isReplyAction ? selectedEmail.fromEmail || selectedEmail.from || '' : '',
      subject: tab === 'letter' ? '' : subject,
      body: plainTextToSafeHtml(body),
      ...(isReplyAction && {
        inReplyTo: selectedEmail.messageId,
        references: selectedEmail.references
          ? `${selectedEmail.references} ${selectedEmail.messageId}`
          : selectedEmail.messageId,
        threadId: selectedEmail.threadId
      })
    });
  };

  const handleCopy = async () => {
    const content = tab === 'letter' ? body : `Subject: ${subject}\n\n${body}`;
    await navigator.clipboard.writeText(content);
    success('Copied.');
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${letterType.toLowerCase().replace(/\s+/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setHasOutput(false);
    setSubject('');
    setBody('');
    setSubjectOptions([]);
    setProviderMeta(null);
    setPendingConsentRetry(null);
    setInlineSchedule(false);
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-30 lg:hidden"
        onClick={closeAISidebar}
      />

      <aside className="fixed lg:static inset-y-2.5 right-2.5 lg:inset-auto z-40 w-[calc(100vw-1.25rem)] sm:w-[385px] lg:w-[395px] flex-shrink-0 h-[calc(100dvh-1.25rem)] lg:h-full glass-floating rounded-[22px] flex flex-col overflow-hidden animate-glass-slide">
        {/* Header */}
        <div className="h-14 px-4 border-b border-[var(--glass-border)] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl glass-btn-ai flex items-center justify-center text-white">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="text-sm font-display font-semibold text-[var(--text-primary)]">
              Nexora Assistant
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                closeAISidebar();
                navigate('/ai');
              }}
              className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Open AI Studio"
              aria-label="Open full AI workspace"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                stopGeneration();
                closeAISidebar();
              }}
              className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              aria-label="Close AI sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="px-3.5 pt-3 pb-2.5 border-b border-[var(--glass-border)] flex items-center gap-1.5 flex-shrink-0">
          {[
            { id: 'write', label: 'Write' },
            { id: 'letter', label: 'Letter' },
            { id: 'polish', label: 'Edit / Inbox' },
            { id: 'schedule', label: 'Schedule' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={glassCx(
                'flex-1 py-1.5 rounded-xl text-[11px] font-medium transition-all',
                tab === t.id
                  ? 'glass-btn-ai text-white'
                  : 'glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Hybrid Status */}
        <div className="px-3.5 pt-3 flex-shrink-0">
          <AIModelStatus compact />
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          {pendingConsentRetry && (
            <AIPrivacyConsentBanner
              busy={generating}
              onAllowCloud={async () => {
                await aiState.updateAISettings({ cloudAiConsent: true });
                if (pendingConsentRetry.kind === 'summarize' || pendingConsentRetry.kind === 'reply') {
                  await handleSelectedEmailAction(pendingConsentRetry.kind, { consentConfirmed: true });
                } else {
                  await runToolOnCurrent(pendingConsentRetry.tool, pendingConsentRetry.text, {
                    consentConfirmed: true
                  });
                }
              }}
              onUseBasic={() => setPendingConsentRetry(null)}
            />
          )}

          {tab === 'schedule' ? (
            <Suspense fallback={<div className="text-xs text-[var(--text-muted)]">Loading...</div>}>
              <AISchedulePanel
                onScheduled={() => {
                  closeAISidebar();
                  navigate('/scheduled');
                }}
              />
            </Suspense>
          ) : tab === 'polish' ? (
            <div className="space-y-3">
              {selectedEmail && (
                <div className="p-3 rounded-2xl glass-surface space-y-2">
                  <p className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                    Selected: {selectedEmail.subject || '(No Subject)'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <GlassButton
                      size="xs"
                      onClick={() => handleSelectedEmailAction('summarize')}
                    >
                      <FileText className="w-3 h-3" />
                      <span>Summarize Email</span>
                    </GlassButton>
                    <GlassButton
                      variant="ai"
                      size="xs"
                      onClick={() => handleSelectedEmailAction('reply')}
                    >
                      <Reply className="w-3 h-3" />
                      <span>Generate Reply</span>
                    </GlassButton>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Paste or edit draft text to polish
                </label>
                <GlassTextarea
                  rows={5}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    if (e.target.value) setHasOutput(true);
                  }}
                  placeholder={
                    selectedEmail
                      ? 'Paste a draft here, or summarize / generate a reply above...'
                      : 'Paste draft text to rewrite, shorten, make professional, fix grammar, or suggest subjects...'
                  }
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'improve', label: 'Rewrite' },
                    { id: 'make_professional', label: 'Professional' },
                    { id: 'make_concise', label: 'Shorten' },
                    { id: 'fix_grammar', label: 'Grammar' },
                    { id: 'generate_subject', label: 'Subject' }
                  ].map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() =>
                        runToolOnCurrent(
                          tool.id,
                          body || htmlToPlainText(selectedEmail?.bodyHtml || selectedEmail?.bodyText || '')
                        )
                      }
                      className="px-2.5 py-1 rounded-lg glass-surface text-[11px] font-medium text-[var(--text-primary)] hover:border-nexora-violet/50"
                    >
                      {tool.label}
                    </button>
                  ))}
              {generating && (
                <GlassButton size="xs" variant="danger" onClick={() => stopGeneration()}>
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </GlassButton>
              )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleGenerate} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                {tab === 'letter' ? (
                  <GlassSelect
                    value={letterType}
                    onChange={(e) => setLetterType(e.target.value)}
                    className="col-span-2 py-1.5 text-xs"
                    aria-label="Letter type"
                  >
                    {LETTER_TYPES.map((lt) => (
                      <option key={lt.id} value={lt.label}>
                        {lt.label}
                      </option>
                    ))}
                  </GlassSelect>
                ) : (
                  <GlassSelect
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="py-1.5 text-xs"
                    aria-label="Style"
                  >
                    {WRITING_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </GlassSelect>
                )}

                {tab === 'write' && (
                  <button
                    type="button"
                    onClick={() => setShowMoreFields((v) => !v)}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl glass-surface text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <span>Details</span>
                    {showMoreFields ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>

              {showMoreFields && (
                <div className="space-y-2 p-2.5 rounded-2xl glass-surface">
                  <div className="grid grid-cols-2 gap-2">
                    <GlassInput
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Recipient"
                      className="py-1.5 text-xs"
                    />
                    <GlassInput
                      type="text"
                      value={recipientRole}
                      onChange={(e) => setRecipientRole(e.target.value)}
                      placeholder="Role"
                      className="py-1.5 text-xs"
                    />
                  </div>
                  <GlassInput
                    type="text"
                    value={importantDetails}
                    onChange={(e) => setImportantDetails(e.target.value)}
                    placeholder="Key details"
                    className="py-1.5 text-xs"
                  />
                </div>
              )}

              <GlassTextarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleGenerate();
                  }
                }}
                placeholder={tab === 'letter' ? 'Describe formal letter...' : 'Describe email...'}
                className="resize-none"
              />

              {!hasOutput && (
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => setPrompt(qp)}
                      className="px-2.5 py-1 rounded-full glass-surface text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-nexora-violet/45 transition-colors"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              )}

              {generating ? (
                <GlassButton
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => stopGeneration()}
                  className="w-full"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop Generating</span>
                </GlassButton>
              ) : (
                <GlassButton
                  type="submit"
                  variant="ai"
                  size="sm"
                  disabled={!prompt.trim()}
                  className="w-full"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Draft</span>
                </GlassButton>
              )}
            </form>
          )}

          {generating && streamingText && (
            <div className="p-3 rounded-2xl glass-surface text-xs text-[var(--text-secondary)] max-h-40 overflow-y-auto whitespace-pre-wrap" style={{ contain: 'content' }}>
              {streamingText}
            </div>
          )}

          {hasOutput && tab !== 'schedule' && (
            <div className="space-y-2.5 pt-2.5 border-t border-[var(--glass-border)] animate-glass-enter">
              {providerMeta && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  {providerMeta.usedFallback
                    ? providerMeta.fallbackReason || `Drafted via ${providerMeta.providerLabel}`
                    : `Drafted via ${providerMeta.providerLabel} — review & edit before inserting`}
                </p>
              )}

              {subjectOptions.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {subjectOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSubject(opt)}
                      className={glassCx(
                        'px-2 py-0.5 rounded-lg text-[11px] border',
                        subject === opt
                          ? 'border-nexora-violet bg-nexora-violet/15 text-nexora-violet'
                          : 'border-[var(--glass-border)] text-[var(--text-secondary)]'
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {tab !== 'letter' && (
                <GlassInput
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="py-1.5 text-xs font-medium"
                />
              )}

              <GlassTextarea
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />

              <div className="flex flex-wrap items-center gap-1.5">
                <GlassButton variant="primary" size="xs" onClick={handleInsert}>
                  <PenSquare className="w-3.5 h-3.5" />
                  <span>Insert into Compose</span>
                </GlassButton>

                <GlassButton size="xs" onClick={handleCopy}>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </GlassButton>

                {tab === 'letter' && (
                  <GlassButton size="xs" onClick={handleDownloadTxt}>
                    <Download className="w-3.5 h-3.5" />
                    <span>TXT</span>
                  </GlassButton>
                )}

                {tab === 'write' && (
                  <GlassButton size="xs" onClick={() => setInlineSchedule((v) => !v)}>
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Schedule</span>
                  </GlassButton>
                )}

                {(tab === 'write' || tab === 'letter') && (
                  <button
                    type="button"
                    onClick={() => handleGenerate()}
                    disabled={generating}
                    className="p-1.5 rounded-lg glass-surface text-[var(--text-muted)] hover:text-[var(--text-primary)] ml-auto"
                    aria-label="Regenerate"
                    title="Regenerate"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleClear}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10"
                  aria-label="Discard"
                  title="Discard"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {inlineSchedule && (
                <Suspense fallback={null}>
                  <AISchedulePanel
                    initialDraft={{
                      subject,
                      bodyHtml: plainTextToSafeHtml(body)
                    }}
                    onScheduled={() => setInlineSchedule(false)}
                    onCancel={() => setInlineSchedule(false)}
                  />
                </Suspense>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
