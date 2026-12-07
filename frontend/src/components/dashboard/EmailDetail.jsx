import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  ArrowLeft,
  Star,
  Archive,
  Trash2,
  Mail,
  Reply,
  ReplyAll,
  Forward,
  Paperclip,
  Download,
  RotateCcw,
  Sparkles,
  FileText
} from 'lucide-react';
import { useEmails } from '../../context/EmailContext';
import { formatFullEmailDate, formatFileSize } from '../../utils/dateFormatter';
import SanitizedEmailBody from '../email/SanitizedEmailBody';
import emailService from '../../services/emailService';
import { GlassCard, GlassButton, glassCx } from '../glass';

const AISmartReply = lazy(() => import('../ai/AISmartReply'));
const AISummaryPanel = lazy(() => import('../ai/AISummaryPanel'));

export default function EmailDetail() {
  const [smartReplyOpen, setSmartReplyOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const {
    selectedEmail,
    selectedEmailId,
    selectEmail,
    loadingDetail,
    toggleStar,
    archiveEmail,
    trashEmail,
    restoreEmail,
    markRead,
    handleReply,
    handleReplyAll,
    handleForward,
    currentFolder
  } = useEmails();

  useEffect(() => {
    setSmartReplyOpen(false);
    setSummaryOpen(false);
  }, [selectedEmailId]);

  if (loadingDetail) {
    return (
      <div className="flex-1 flex flex-col h-full p-6 animate-pulse space-y-5">
        <div className="w-2/3 h-6 bg-slate-400/20 rounded-xl" />
        <div className="glass-surface rounded-[18px] p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-400/20" />
          <div className="space-y-2 flex-1">
            <div className="w-1/4 h-4 bg-slate-400/20 rounded" />
            <div className="w-1/3 h-3 bg-slate-400/15 rounded" />
          </div>
        </div>
        <div className="glass-surface rounded-[18px] p-6 space-y-3">
          <div className="w-full h-3.5 bg-slate-400/15 rounded" />
          <div className="w-5/6 h-3.5 bg-slate-400/15 rounded" />
          <div className="w-4/6 h-3.5 bg-slate-400/15 rounded" />
        </div>
      </div>
    );
  }

  if (!selectedEmail) {
    return null;
  }

  const senderInitial = (selectedEmail.fromName || selectedEmail.from || 'U').charAt(0).toUpperCase();

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden animate-glass-enter">
      {/* Header Toolbar */}
      <div className="h-12 px-3 sm:px-5 border-b border-[var(--glass-border)] flex items-center justify-between gap-2 bg-white/25 dark:bg-white/[0.02] flex-shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => selectEmail(null)}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Back"
            aria-label="Back to list"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-[var(--glass-border)] mx-1" />

          {currentFolder === 'trash' ? (
            <button
              type="button"
              onClick={() => restoreEmail(selectedEmail.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-emerald-500 hover:bg-emerald-500/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => archiveEmail(selectedEmail.id)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                title="Archive"
              >
                <Archive className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => trashEmail(selectedEmail.id)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                title="Trash"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => markRead(selectedEmail.id, false)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-nexora-electric hover:bg-nexora-electric/10 transition-colors"
                title="Mark unread"
              >
                <Mail className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={(e) => toggleStar(selectedEmail.id, e)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-amber-400 transition-colors"
            title={selectedEmail.isStarred ? 'Remove star' : 'Star'}
          >
            <Star
              className={glassCx(
                'w-4 h-4',
                selectedEmail.isStarred && 'fill-amber-400 text-amber-400'
              )}
            />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <GlassButton size="xs" onClick={() => handleReply(selectedEmail)}>
            <Reply className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reply</span>
          </GlassButton>

          <GlassButton
            size="xs"
            className="hidden md:inline-flex"
            onClick={() => handleReplyAll(selectedEmail)}
          >
            <ReplyAll className="w-3.5 h-3.5" />
            <span>Reply All</span>
          </GlassButton>

          <GlassButton size="xs" onClick={() => handleForward(selectedEmail)}>
            <Forward className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Forward</span>
          </GlassButton>

          <GlassButton
            variant={summaryOpen ? 'ai' : 'glass'}
            size="xs"
            onClick={() => setSummaryOpen((v) => !v)}
            aria-label="Summarize email"
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Summarize</span>
          </GlassButton>

          <GlassButton
            variant={smartReplyOpen ? 'ai' : 'glass'}
            size="xs"
            onClick={() => setSmartReplyOpen((v) => !v)}
            className={!smartReplyOpen ? 'text-nexora-violet border-nexora-violet/30' : ''}
            aria-label="AI Reply"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Reply</span>
          </GlassButton>
        </div>
      </div>

      {/* Reading Environment */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        <h1 className="text-lg sm:text-2xl font-display font-bold text-[var(--text-primary)] tracking-tight leading-snug">
          {selectedEmail.subject || '(No Subject)'}
        </h1>

        <GlassCard className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-full glass-btn-ai text-white font-display font-semibold text-sm flex items-center justify-center flex-shrink-0">
              {senderInitial}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                  {selectedEmail.fromName || selectedEmail.from}
                </span>
                {selectedEmail.fromEmail && (
                  <span className="text-xs text-[var(--text-muted)] truncate">
                    &lt;{selectedEmail.fromEmail}&gt;
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] break-words">
                <span className="font-medium text-[var(--text-muted)]">To:</span>{' '}
                {selectedEmail.to || 'me'}
              </p>
              {selectedEmail.cc && (
                <p className="text-xs text-[var(--text-secondary)] break-words">
                  <span className="font-medium text-[var(--text-muted)]">Cc:</span>{' '}
                  {selectedEmail.cc}
                </p>
              )}
            </div>
          </div>

          <div className="text-xs text-[var(--text-muted)] tabular-nums flex-shrink-0 sm:text-right">
            {formatFullEmailDate(selectedEmail.date)}
          </div>
        </GlassCard>

        {/* Sanitized High-Contrast Reading Sheet */}
        {summaryOpen && (
          <Suspense
            fallback={
              <div className="p-4 rounded-[18px] glass-surface text-xs text-[var(--text-muted)]">
                Loading summary...
              </div>
            }
          >
            <AISummaryPanel
              email={selectedEmail}
              open={summaryOpen}
              onClose={() => setSummaryOpen(false)}
            />
          </Suspense>
        )}

        <SanitizedEmailBody
          bodyHtml={selectedEmail.bodyHtml}
          bodyText={selectedEmail.bodyText}
        />

        {/* Attachments */}
        {selectedEmail.attachments && selectedEmail.attachments.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <h4 className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5" />
              <span>Attachments ({selectedEmail.attachments.length})</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {selectedEmail.attachments.map((att, idx) => {
                const downloadUrl = emailService.getAttachmentUrl(
                  selectedEmail.id,
                  att.id,
                  att.filename,
                  att.mimeType
                );
                return (
                  <a
                    key={att.id || idx}
                    href={downloadUrl}
                    download={att.filename}
                    className="flex items-center justify-between p-3 rounded-2xl glass-surface hover:border-nexora-electric/55 hover:bg-[var(--glass-bg-hover)] transition-all group"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate group-hover:text-nexora-electric transition-colors">
                        {att.filename}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                        {formatFileSize(att.size)}
                      </p>
                    </div>
                    <div className="p-1.5 rounded-xl text-[var(--text-muted)] group-hover:text-nexora-electric group-hover:bg-nexora-electric/15 transition-colors flex-shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Reply Bar */}
        <div className="pt-1 flex flex-wrap items-center gap-2">
          <GlassButton variant="primary" size="sm" onClick={() => handleReply(selectedEmail)}>
            <Reply className="w-3.5 h-3.5" />
            <span>Reply</span>
          </GlassButton>

          <GlassButton size="sm" onClick={() => handleReplyAll(selectedEmail)}>
            <ReplyAll className="w-3.5 h-3.5" />
            <span>Reply All</span>
          </GlassButton>

          <GlassButton size="sm" onClick={() => handleForward(selectedEmail)}>
            <Forward className="w-3.5 h-3.5" />
            <span>Forward</span>
          </GlassButton>

          <GlassButton
            variant={summaryOpen ? 'ai' : 'glass'}
            size="sm"
            onClick={() => setSummaryOpen((v) => !v)}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Summarize</span>
          </GlassButton>

          <GlassButton
            variant={smartReplyOpen ? 'ai' : 'glass'}
            size="sm"
            onClick={() => setSmartReplyOpen(true)}
            className={!smartReplyOpen ? 'text-nexora-violet border-nexora-violet/35' : ''}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Reply</span>
          </GlassButton>
        </div>

        {/* Lazy-loaded Smart Reply Panel */}
        {smartReplyOpen && (
          <Suspense
            fallback={
              <div className="p-4 rounded-[18px] glass-surface text-xs text-[var(--text-muted)]">
                Loading AI Reply...
              </div>
            }
          >
            <AISmartReply
              email={selectedEmail}
              open={smartReplyOpen}
              onClose={() => setSmartReplyOpen(false)}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
