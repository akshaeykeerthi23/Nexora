import React, { useState, useRef, useEffect, startTransition, Suspense, lazy } from 'react';
import {
  Sparkles,
  Copy,
  PenSquare,
  RotateCcw,
  CalendarClock,
  Loader2,
  Download,
  Square
} from 'lucide-react';
import { useAI } from '../context/AIContext';
import { useAuth } from '../context/AuthContext';
import { useEmails } from '../context/EmailContext';
import { useToast } from '../context/ToastContext';
import { LETTER_TYPES, REWRITE_TONES, WRITING_STYLES } from '../services/ai/aiPromptService';
import {
  generateAssistantEmail,
  generateLetter,
  plainTextToSafeHtml,
  runWritingTool
} from '../services/ai/aiWritingService';
import AIModelStatus from '../components/ai/AIModelStatus';
import AIPrivacyConsentBanner from '../components/ai/AIPrivacyConsentBanner';
import {
  GlassCard,
  GlassPanel,
  GlassButton,
  GlassInput,
  GlassTextarea,
  GlassSelect,
  glassCx
} from '../components/glass';

const AISchedulePanel = lazy(() => import('../components/ai/AISchedulePanel'));

const SUGGESTED_CARDS = [
  { label: 'Client follow-up', style: 'Professional', prompt: 'Write a polite follow-up regarding our pending proposal.' },
  { label: 'Meeting agenda', style: 'Concise', prompt: 'Draft an email sharing agenda items for tomorrow morning sync.' },
  { label: 'Internship application', style: 'Formal', prompt: 'Write an internship inquiry highlighting software engineering projects.' },
  { label: 'Schedule reminder', style: 'Friendly', prompt: 'Write a friendly reminder about Friday submission deadline.' }
];

export default function AIAssistantPage() {
  const aiState = useAI();
  const { user } = useAuth();
  const { openCompose } = useEmails();
  const { success, error } = useToast();

  const [mode, setMode] = useState('email'); // email | letter | rewrite
  const [style, setStyle] = useState('Professional');
  const [letterType, setLetterType] = useState(LETTER_TYPES[0].label);
  const [rewriteTool, setRewriteTool] = useState('make_professional');
  const [rewriteTone, setRewriteTone] = useState(REWRITE_TONES[0]);
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [history, setHistory] = useState([]);
  const [schedulingItemId, setSchedulingItemId] = useState(null);
  const [consentRetry, setConsentRetry] = useState(null);

  const reqSeqRef = useRef(0);
  const localAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      reqSeqRef.current += 1;
      localAbortRef.current?.abort();
    };
  }, []);

  const stopGeneration = () => {
    reqSeqRef.current += 1;
    localAbortRef.current?.abort();
    localAbortRef.current = null;
    aiState.cancelGeneration();
    setGenerating(false);
    setStreamingText('');
  };

  const runGeneration = async (
    customPrompt = prompt,
    customStyle = style,
    { consentConfirmed = false, forceBasicOffline = false } = {}
  ) => {
    const cleanPrompt = String(customPrompt || '').trim();
    if (!cleanPrompt) return;

    const seq = ++reqSeqRef.current;
    localAbortRef.current?.abort();
    const controller = new AbortController();
    localAbortRef.current = controller;

    setGenerating(true);
    setStreamingText('');
    setConsentRetry(null);

    const effectiveAiState = forceBasicOffline
      ? { ...aiState, cloudAiEnabled: false, localAiEnabled: false, status: 'idle', webgpu: { supported: false } }
      : aiState;
    const signal = controller.signal;

    try {
      let subject = '';
      let body = '';
      let meta = null;
      let needsConsent = false;

      if (mode === 'letter') {
        const res = await generateLetter({
          letterType,
          prompt: cleanPrompt,
          senderName: user?.displayName || '[Your Name]',
          aiState: effectiveAiState,
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        subject = letterType;
        body = res.letterText || '';
        meta = res;
      } else if (mode === 'rewrite') {
        const res = await runWritingTool({
          tool: rewriteTool,
          text: cleanPrompt,
          targetTone: rewriteTone,
          senderName: user?.displayName || '[Your Name]',
          aiState: effectiveAiState,
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        subject = rewriteTool === 'generate_subject' ? res.text : 'Edited Draft';
        body = rewriteTool === 'generate_subject' ? (res.suggestions || [res.text]).join('\n') : res.text;
        meta = res;
        needsConsent = Boolean(res.needsPrivacyConsent && !forceBasicOffline);
      } else {
        const res = await generateAssistantEmail({
          instruction: cleanPrompt,
          style: customStyle,
          senderName: user?.displayName || '[Your Name]',
          aiState: effectiveAiState,
          privacyConsentConfirmed: consentConfirmed || aiState.cloudAiConsent,
          signal,
          onToken: (acc) => {
            if (reqSeqRef.current === seq) startTransition(() => setStreamingText(acc));
          }
        });
        subject = res.subject || '';
        body = res.body || '';
        meta = res;
      }

      if (reqSeqRef.current !== seq) return;

      if (needsConsent) {
        setConsentRetry({ prompt: cleanPrompt, style: customStyle });
      }

      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          mode,
          prompt: cleanPrompt,
          subject,
          body,
          providerLabel: meta?.providerLabel || 'Basic Email Assistant',
          usedFallback: Boolean(meta?.usedFallback),
          fallbackReason: meta?.fallbackReason || ''
        },
        ...prev
      ]);
      if (!needsConsent) {
        setPrompt('');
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

  const updateItem = (id, patch) => {
    setHistory((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleCopy = async (item) => {
    const txt = item.mode === 'letter' ? item.body : `Subject: ${item.subject}\n\n${item.body}`;
    await navigator.clipboard.writeText(txt);
    success('Copied.');
  };

  const handleDownload = (item) => {
    const blob = new Blob([item.body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(item.subject || 'nexora-draft').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-5 pb-10 animate-glass-enter">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl glass-btn-ai flex items-center justify-center text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[var(--text-primary)]">
                Nexora AI Studio
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Hybrid assistant: optional local models, free-tier cloud AI, and instant offline templates
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-2xl glass-surface self-start sm:self-auto">
            {[
              { id: 'email', label: 'Email' },
              { id: 'letter', label: 'Letter' },
              { id: 'rewrite', label: 'Edit & Polish' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={glassCx(
                  'px-4 py-1.5 rounded-xl text-xs font-medium transition-all',
                  mode === m.id
                    ? 'glass-btn-ai text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <AIModelStatus />

        {consentRetry && (
          <AIPrivacyConsentBanner
            busy={generating}
            onAllowCloud={async () => {
              await aiState.updateAISettings({ cloudAiConsent: true });
              await runGeneration(consentRetry.prompt, consentRetry.style, { consentConfirmed: true });
            }}
            onUseBasic={() => setConsentRetry(null)}
          />
        )}

        {/* Prompt Composer */}
        <GlassCard accent="ai" className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {mode === 'letter' ? (
              <GlassSelect
                value={letterType}
                onChange={(e) => setLetterType(e.target.value)}
                aria-label="Letter type"
              >
                {LETTER_TYPES.map((lt) => (
                  <option key={lt.id} value={lt.label}>
                    {lt.label}
                  </option>
                ))}
              </GlassSelect>
            ) : mode === 'rewrite' ? (
              <>
                <GlassSelect
                  value={rewriteTool}
                  onChange={(e) => setRewriteTool(e.target.value)}
                  aria-label="Editing action"
                >
                  <option value="improve">Rewrite cleanly</option>
                  <option value="make_professional">Make it more professional</option>
                  <option value="make_concise">Make it shorter</option>
                  <option value="fix_grammar">Correct grammar</option>
                  <option value="generate_subject">Suggest 3 subjects</option>
                  <option value="change_tone">Change tone</option>
                </GlassSelect>
                {rewriteTool === 'change_tone' && (
                  <GlassSelect
                    value={rewriteTone}
                    onChange={(e) => setRewriteTone(e.target.value)}
                    aria-label="Target tone"
                  >
                    {REWRITE_TONES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </GlassSelect>
                )}
              </>
            ) : (
              <GlassSelect
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                aria-label="Writing style"
              >
                {WRITING_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </GlassSelect>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runGeneration();
            }}
            className="space-y-3"
          >
            <GlassTextarea
              rows={mode === 'rewrite' ? 5 : 3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && mode !== 'rewrite') {
                  e.preventDefault();
                  runGeneration();
                }
              }}
              placeholder={
                mode === 'letter'
                  ? 'Describe the formal letter...'
                  : mode === 'rewrite'
                  ? 'Paste email draft text to rewrite, shorten, fix grammar, or suggest subject lines...'
                  : 'Describe the email you want to draft...'
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              {mode === 'email' ? (
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_CARDS.map((card) => (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => {
                        setMode('email');
                        setStyle(card.style);
                        setPrompt(card.prompt);
                      }}
                      className="px-2.5 py-1 rounded-full glass-surface text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-nexora-violet/45 transition-colors"
                    >
                      {card.label}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-[var(--text-muted)]">
                  All drafts remain un-sent until you review and confirm.
                </span>
              )}

              {generating ? (
                <GlassButton
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => stopGeneration()}
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </GlassButton>
              ) : (
                <GlassButton
                  type="submit"
                  variant="ai"
                  size="sm"
                  disabled={!prompt.trim()}
                  className="flex-shrink-0 ml-auto"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{mode === 'rewrite' ? 'Process Text' : 'Generate'}</span>
                </GlassButton>
              )}
            </div>
          </form>
        </GlassCard>

        {generating && streamingText && (
          <GlassPanel intensity="subtle" className="p-4 text-xs sm:text-sm text-[var(--text-secondary)] max-h-48 overflow-y-auto whitespace-pre-wrap" style={{ contain: 'content' }}>
            {streamingText}
          </GlassPanel>
        )}

        {generating && !streamingText && (
          <GlassPanel intensity="subtle" className="p-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-nexora-violet" />
            <span>Drafting cleanly...</span>
          </GlassPanel>
        )}

        {/* Draft History Thread */}
        <div className="space-y-4">
          {history.map((item) => (
            <GlassCard key={item.id} className="space-y-3 animate-glass-enter">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="truncate font-medium">Input: &ldquo;{item.prompt.slice(0, 80)}&rdquo;</span>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full glass-surface text-[10px] font-medium">
                    {item.usedFallback ? item.providerLabel : `Generated with ${item.providerLabel}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => runGeneration(item.prompt, style)}
                    disabled={generating}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex-shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Regenerate</span>
                  </button>
                </div>
              </div>

              {item.usedFallback && item.fallbackReason && (
                <p className="text-[11px] text-amber-500">{item.fallbackReason}</p>
              )}

              {item.mode !== 'letter' && (
                <GlassInput
                  type="text"
                  value={item.subject}
                  onChange={(e) => updateItem(item.id, { subject: e.target.value })}
                  className="font-medium"
                />
              )}

              <GlassTextarea
                rows={7}
                value={item.body}
                onChange={(e) => updateItem(item.id, { body: e.target.value })}
              />

              <div className="flex flex-wrap items-center gap-2">
                <GlassButton
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    openCompose({
                      subject: item.mode === 'letter' ? '' : item.subject,
                      body: plainTextToSafeHtml(item.body)
                    })
                  }
                >
                  <PenSquare className="w-3.5 h-3.5" />
                  <span>Insert into Compose</span>
                </GlassButton>

                <GlassButton size="sm" onClick={() => handleCopy(item)}>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </GlassButton>

                {item.mode === 'letter' && (
                  <GlassButton size="sm" onClick={() => handleDownload(item)}>
                    <Download className="w-3.5 h-3.5" />
                    <span>TXT</span>
                  </GlassButton>
                )}

                <GlassButton
                  size="sm"
                  onClick={() =>
                    setSchedulingItemId((prev) => (prev === item.id ? null : item.id))
                  }
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Schedule</span>
                </GlassButton>
              </div>

              {schedulingItemId === item.id && (
                <Suspense fallback={null}>
                  <AISchedulePanel
                    initialDraft={{
                      subject: item.subject,
                      bodyHtml: plainTextToSafeHtml(item.body)
                    }}
                    onScheduled={() => setSchedulingItemId(null)}
                    onCancel={() => setSchedulingItemId(null)}
                  />
                </Suspense>
              )}
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  );
}
