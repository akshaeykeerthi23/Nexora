import React, { useState, useEffect } from 'react';
import { Send, PenSquare, RotateCcw, Loader2, X } from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { useAuth } from '../../context/AuthContext';
import { useEmails } from '../../context/EmailContext';
import { useToast } from '../../context/ToastContext';
import { SMART_REPLY_STYLES } from '../../services/ai/aiPromptService';
import { generateSmartReply, plainTextToSafeHtml } from '../../services/ai/aiWritingService';
import emailService from '../../services/emailService';
import AIModelStatus from './AIModelStatus';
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
  const [generated, setGenerated] = useState(false);

  useEffect(() => {
    setReplyBody('');
    setReplySubject(
      email?.subject?.startsWith('Re:') ? email.subject : `Re: ${email?.subject || ''}`
    );
    setGenerated(false);
  }, [email?.id, email?.subject]);

  const handleGenerate = async (styleOverride = replyStyle) => {
    if (!email) return;
    setGenerating(true);
    setReplyStyle(styleOverride);
    try {
      const res = await generateSmartReply({
        incomingEmail: email,
        style: styleOverride,
        senderName: user?.displayName || '[Your Name]',
        aiState,
        onToken: (acc) => setReplyBody(acc)
      });
      setReplySubject(res.subject);
      setReplyBody(res.body);
      setGenerated(true);
    } catch (err) {
      error(err?.message || 'Reply generation failed.');
    } finally {
      setGenerating(false);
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

  const handleApprovedSend = async () => {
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
          onClick={onClose}
          className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 flex-shrink-0 transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {SMART_REPLY_STYLES.map((styleName) => (
            <button
              key={styleName}
              type="button"
              onClick={() => handleGenerate(styleName)}
              disabled={generating}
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

        <GlassButton
          variant="ai"
          size="xs"
          onClick={() => handleGenerate(replyStyle)}
          disabled={generating}
        >
          {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
          <span>{generated ? 'Regenerate' : 'Generate'}</span>
        </GlassButton>
      </div>

      {(generated || generating || replyBody) && (
        <div className="space-y-2.5">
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
            placeholder="Reply draft..."
          />

          <div className="flex items-center justify-between gap-2">
            <GlassButton
              size="xs"
              onClick={handleOpenInCompose}
              disabled={!replyBody.trim()}
            >
              <PenSquare className="w-3.5 h-3.5" />
              <span>Compose</span>
            </GlassButton>

            <GlassButton
              variant="primary"
              size="sm"
              onClick={handleApprovedSend}
              disabled={sending || generating || !replyBody.trim()}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </GlassButton>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
