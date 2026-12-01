import React, { useState } from 'react';
import { Check, X, Loader2, Wand2 } from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { REWRITE_TONES } from '../../services/ai/aiPromptService';
import {
  generateStructuredEmail,
  htmlToPlainText,
  plainTextToSafeHtml,
  runWritingTool
} from '../../services/ai/aiWritingService';
import AIModelStatus from './AIModelStatus';
import { GlassPanel, GlassButton, GlassInput, GlassTextarea, GlassSelect } from '../glass';

export default function AIWritingPanel({
  subject,
  bodyHtml,
  onApplySubject,
  onApplyBodyHtml,
  onClose
}) {
  const aiState = useAI();
  const { user } = useAuth();
  const { error } = useToast();

  const [instruction, setInstruction] = useState('');
  const [selectedTone, setSelectedTone] = useState(REWRITE_TONES[0]);
  const [busyTool, setBusyTool] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [pendingChange, setPendingChange] = useState(null);

  const currentPlain = htmlToPlainText(bodyHtml);

  const handlePromptWrite = async (e) => {
    e.preventDefault();
    if (!instruction.trim()) {
      error('Enter a prompt first.');
      return;
    }
    setBusyTool('write_prompt');
    setStreamingText('');
    try {
      const res = await generateStructuredEmail({
        prompt: instruction.trim(),
        style: 'Professional',
        senderName: user?.displayName || '[Your Name]',
        aiState,
        onToken: (acc) => setStreamingText(acc)
      });

      setPendingChange({
        kind: 'email',
        originalText: currentPlain,
        proposedSubject: res.subject,
        proposedText: res.body
      });
    } catch (err) {
      error(err?.message || 'Generation failed.');
    } finally {
      setBusyTool('');
      setStreamingText('');
    }
  };

  const handleTool = async (tool, extraTone = null) => {
    if (tool !== 'generate_subject' && !currentPlain.trim()) {
      error('Write a draft first.');
      return;
    }
    if (tool === 'generate_subject' && !currentPlain.trim() && !subject.trim()) {
      error('Write a message body first.');
      return;
    }

    setBusyTool(tool);
    setStreamingText('');
    try {
      const res = await runWritingTool({
        tool,
        text: currentPlain,
        subject,
        targetTone: extraTone || selectedTone,
        aiState,
        onToken: (acc) => setStreamingText(acc)
      });

      setPendingChange({
        kind: tool === 'generate_subject' ? 'subject' : 'body',
        originalText: tool === 'generate_subject' ? subject || '' : currentPlain,
        proposedText: res.text,
        subjectSuggestions: res.suggestions || [res.text]
      });
    } catch (err) {
      error(err?.message || 'Action failed.');
    } finally {
      setBusyTool('');
      setStreamingText('');
    }
  };

  const handleAccept = () => {
    if (!pendingChange) return;
    if (pendingChange.kind === 'subject') {
      onApplySubject(pendingChange.proposedText);
    } else if (pendingChange.kind === 'email') {
      if (pendingChange.proposedSubject) {
        onApplySubject(pendingChange.proposedSubject);
      }
      onApplyBodyHtml(plainTextToSafeHtml(pendingChange.proposedText));
    } else {
      onApplyBodyHtml(plainTextToSafeHtml(pendingChange.proposedText));
    }
    setPendingChange(null);
  };

  return (
    <div className="border-b border-[var(--glass-border)] bg-white/25 dark:bg-white/[0.025] px-4 py-3 space-y-2.5 animate-glass-enter">
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <AIModelStatus compact />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 flex-shrink-0"
          aria-label="Close AI toolbar"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <form onSubmit={handlePromptWrite} className="flex items-center gap-2">
        <GlassInput
          type="text"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Ask Nexora AI to write..."
          className="flex-1 py-1.5 text-xs"
        />
        <GlassButton type="submit" variant="ai" size="xs" disabled={Boolean(busyTool)}>
          {busyTool === 'write_prompt' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Wand2 className="w-3.5 h-3.5" />
          )}
          <span>Write</span>
        </GlassButton>
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'improve', label: 'Improve' },
          { id: 'fix_grammar', label: 'Grammar' },
          { id: 'make_professional', label: 'Professional' },
          { id: 'make_concise', label: 'Shorten' },
          { id: 'expand', label: 'Expand' },
          { id: 'continue_writing', label: 'Continue' },
          { id: 'generate_subject', label: 'Subject' }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={Boolean(busyTool)}
            onClick={() => handleTool(item.id)}
            className="px-2.5 py-1 rounded-lg glass-surface text-[11px] font-medium text-[var(--text-primary)] hover:border-nexora-violet/50 disabled:opacity-50 transition-colors"
          >
            {busyTool === item.id ? '...' : item.label}
          </button>
        ))}

        <div className="inline-flex items-center gap-1 ml-auto">
          <GlassSelect
            value={selectedTone}
            onChange={(e) => setSelectedTone(e.target.value)}
            className="px-2 py-1 text-[11px] w-auto"
            aria-label="Tone"
          >
            {REWRITE_TONES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </GlassSelect>
          <GlassButton
            variant="ai"
            size="xs"
            disabled={Boolean(busyTool)}
            onClick={() => handleTool('change_tone', selectedTone)}
          >
            Tone
          </GlassButton>
        </div>
      </div>

      {busyTool && streamingText && (
        <div className="p-2.5 rounded-xl glass-surface text-xs text-[var(--text-secondary)] max-h-24 overflow-y-auto whitespace-pre-wrap">
          {streamingText}
        </div>
      )}

      {pendingChange && (
        <GlassPanel intensity="subtle" className="p-3 border-nexora-violet/40 space-y-2">
          {pendingChange.kind === 'subject' && pendingChange.subjectSuggestions?.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {pendingChange.subjectSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPendingChange((prev) => ({ ...prev, proposedText: s }))}
                  className={`px-2 py-0.5 rounded-lg text-[11px] border ${
                    pendingChange.proposedText === s
                      ? 'border-nexora-violet bg-nexora-violet/15 text-nexora-violet'
                      : 'border-[var(--glass-border)] text-[var(--text-secondary)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl glass-surface max-h-28 overflow-y-auto whitespace-pre-wrap text-[var(--text-muted)]">
              {pendingChange.originalText || '(Empty)'}
            </div>

            <div className="space-y-1.5">
              {pendingChange.kind === 'email' && (
                <GlassInput
                  type="text"
                  value={pendingChange.proposedSubject || ''}
                  onChange={(e) =>
                    setPendingChange((prev) => ({ ...prev, proposedSubject: e.target.value }))
                  }
                  className="py-1 text-xs font-medium"
                />
              )}
              <GlassTextarea
                rows={4}
                value={pendingChange.proposedText}
                onChange={(e) =>
                  setPendingChange((prev) => ({ ...prev, proposedText: e.target.value }))
                }
                className="p-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-1.5">
            <GlassButton size="xs" onClick={() => setPendingChange(null)}>
              <X className="w-3 h-3" />
              <span>Reject</span>
            </GlassButton>
            <GlassButton variant="success" size="xs" onClick={handleAccept}>
              <Check className="w-3 h-3" />
              <span>Apply</span>
            </GlassButton>
          </div>
        </GlassPanel>
      )}
    </div>
  );
}
