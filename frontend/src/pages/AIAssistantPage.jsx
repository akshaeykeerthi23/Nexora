import React, { useState, Suspense, lazy } from 'react';
import {
  Sparkles,
  Copy,
  PenSquare,
  RotateCcw,
  CalendarClock,
  Loader2,
  Download
} from 'lucide-react';
import { useAI } from '../context/AIContext';
import { useAuth } from '../context/AuthContext';
import { useEmails } from '../context/EmailContext';
import { useToast } from '../context/ToastContext';
import { LETTER_TYPES, WRITING_STYLES } from '../services/ai/aiPromptService';
import {
  generateAssistantEmail,
  generateLetter,
  plainTextToSafeHtml
} from '../services/ai/aiWritingService';
import AIModelStatus from '../components/ai/AIModelStatus';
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
  { label: 'Internship application', style: 'Executive', prompt: 'Write an internship inquiry highlighting backend & React experience.' },
  { label: 'Schedule reminder', style: 'Friendly', prompt: 'Write a friendly reminder about Friday submission deadline.' }
];

export default function AIAssistantPage() {
  const aiState = useAI();
  const { user } = useAuth();
  const { openCompose } = useEmails();
  const { success, error } = useToast();

  const [mode, setMode] = useState('email'); // email | letter
  const [style, setStyle] = useState('Professional');
  const [letterType, setLetterType] = useState(LETTER_TYPES[0].label);
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [history, setHistory] = useState([]);
  const [schedulingItemId, setSchedulingItemId] = useState(null);

  const runGeneration = async (customPrompt = prompt, customStyle = style) => {
    const cleanPrompt = String(customPrompt || '').trim();
    if (!cleanPrompt || generating) return;

    setGenerating(true);
    setStreamingText('');
    try {
      let subject = '';
      let body = '';
      if (mode === 'letter') {
        const res = await generateLetter({
          letterType,
          prompt: cleanPrompt,
          senderName: user?.displayName || '[Your Name]',
          aiState,
          onToken: (acc) => setStreamingText(acc)
        });
        subject = letterType;
        body = res.letterText || '';
      } else {
        const res = await generateAssistantEmail({
          instruction: `${cleanPrompt} (Style: ${customStyle})`,
          senderName: user?.displayName || '[Your Name]',
          aiState,
          onToken: (acc) => setStreamingText(acc)
        });
        subject = res.subject || '';
        body = res.body || '';
      }

      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          mode,
          prompt: cleanPrompt,
          subject,
          body
        },
        ...prev
      ]);
      setPrompt('');
    } catch (err) {
      error(err?.message || 'Generation failed.');
    } finally {
      setGenerating(false);
      setStreamingText('');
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
                Private on-device drafting powered by WebGPU
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-2xl glass-surface self-start sm:self-auto">
            {[
              { id: 'email', label: 'Email' },
              { id: 'letter', label: 'Letter' }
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
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  runGeneration();
                }
              }}
              placeholder={mode === 'letter' ? 'Describe the formal letter...' : 'Describe the email you want to send...'}
            />

            <div className="flex items-center justify-between gap-2">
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

              <GlassButton
                type="submit"
                variant="ai"
                size="sm"
                disabled={generating || !prompt.trim()}
                className="flex-shrink-0"
              >
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{generating ? 'Generating...' : 'Generate'}</span>
              </GlassButton>
            </div>
          </form>
        </GlassCard>

        {generating && streamingText && (
          <GlassPanel intensity="subtle" className="p-4 text-xs sm:text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
            {streamingText}
          </GlassPanel>
        )}

        {/* Draft History Thread */}
        <div className="space-y-4">
          {history.map((item) => (
            <GlassCard key={item.id} className="space-y-3 animate-glass-enter">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="truncate font-medium">Prompt: &ldquo;{item.prompt}&rdquo;</span>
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
                  <span>Insert</span>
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
