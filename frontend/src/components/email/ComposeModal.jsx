import React, { useState, useRef, useEffect, Suspense, lazy } from 'react';
import {
  X,
  Minus,
  Maximize2,
  Minimize2,
  Paperclip,
  Send,
  Save,
  Trash2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link as LinkIcon,
  RemoveFormatting,
  Sparkles,
  CalendarClock
} from 'lucide-react';
import { useEmails } from '../../context/EmailContext';
import { useToast } from '../../context/ToastContext';
import emailService from '../../services/emailService';
import { formatFileSize } from '../../utils/dateFormatter';
import { GlassComposeWindow, GlassButton, glassCx } from '../glass';

const AIWritingPanel = lazy(() => import('../ai/AIWritingPanel'));
const AISchedulePanel = lazy(() => import('../ai/AISchedulePanel'));

export default function ComposeModal() {
  const { isComposeOpen, closeCompose, composeData, loadEmails, fetchCounts } = useEmails();
  const { success, error } = useToast();

  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [linkInputOpen, setLinkInputOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [schedulePanelOpen, setSchedulePanelOpen] = useState(false);

  const editorRef = useRef(null);

  useEffect(() => {
    setTo(composeData.to || '');
    setCc(composeData.cc || '');
    setBcc(composeData.bcc || '');
    setSubject(composeData.subject || '');
    setBodyHtml(composeData.body || '');
    setShowCc(Boolean(composeData.cc));
    setShowBcc(Boolean(composeData.bcc));
    setAttachments([]);
    setIsMinimized(false);
    setLinkInputOpen(false);
    setLinkUrl('');
    setAiPanelOpen(false);
    setSchedulePanelOpen(false);

    if (editorRef.current) {
      editorRef.current.innerHTML = composeData.body || '';
    }
  }, [composeData, isComposeOpen]);

  if (!isComposeOpen) return null;

  const syncEditorContent = () => {
    if (editorRef.current) {
      setBodyHtml(editorRef.current.innerHTML);
    }
  };

  const applyBodyFromAI = (nextHtml) => {
    setBodyHtml(nextHtml);
    if (editorRef.current) {
      editorRef.current.innerHTML = nextHtml;
    }
  };

  const execCommand = (command, value = null) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, value);
    syncEditorContent();
  };

  const handleInsertLink = (e) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    const formatted = /^https?:\/\//i.test(linkUrl.trim()) ? linkUrl.trim() : `https://${linkUrl.trim()}`;
    execCommand('createLink', formatted);
    setLinkUrl('');
    setLinkInputOpen(false);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    const combined = [...attachments, ...files];
    if (combined.length > 5) {
      error('Maximum 5 attachments allowed per email.');
      return;
    }
    const totalSize = combined.reduce((acc, f) => acc + f.size, 0);
    if (totalSize > 15 * 1024 * 1024) {
      error('Total attachment size exceeds 15MB limit.');
      return;
    }
    setAttachments(combined);
    e.target.value = '';
  };

  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const validateRecipients = (input) => {
    const list = input
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length === 0) return false;
    return list.every((addr) => {
      const m = addr.match(/<([^>]+)>/);
      const emailOnly = (m ? m[1] : addr).trim();
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailOnly);
    });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!validateRecipients(to)) {
      error('Please enter valid recipient email address(es) separated by commas.');
      return;
    }

    const currentHtml = editorRef.current ? editorRef.current.innerHTML : bodyHtml;

    setSending(true);
    try {
      const formData = new FormData();
      formData.append('to', to.trim());
      if (cc.trim()) formData.append('cc', cc.trim());
      if (bcc.trim()) formData.append('bcc', bcc.trim());
      formData.append('subject', subject);
      formData.append('body', currentHtml);
      if (composeData.inReplyTo) formData.append('inReplyTo', composeData.inReplyTo);
      if (composeData.references) formData.append('references', composeData.references);
      if (composeData.threadId) formData.append('threadId', composeData.threadId);
      if (composeData.draftId) formData.append('draftId', composeData.draftId);

      for (const file of attachments) {
        formData.append('attachments', file);
      }

      await emailService.sendEmail(formData);
      success('Message sent.');
      closeCompose();
      loadEmails(undefined, undefined, { force: true });
      fetchCounts();
    } catch (err) {
      error(err.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSaveDraft = async () => {
    const currentHtml = editorRef.current ? editorRef.current.innerHTML : bodyHtml;
    setSavingDraft(true);
    try {
      const formData = new FormData();
      formData.append('to', to.trim());
      formData.append('cc', cc.trim());
      formData.append('bcc', bcc.trim());
      formData.append('subject', subject);
      formData.append('body', currentHtml);
      if (composeData.threadId) formData.append('threadId', composeData.threadId);

      for (const file of attachments) {
        formData.append('attachments', file);
      }

      if (composeData.draftId) {
        await emailService.updateDraft(composeData.draftId, formData);
      } else {
        await emailService.createDraft(formData);
      }

      success('Draft saved.');
      closeCompose();
      loadEmails(undefined, undefined, { force: true });
      fetchCounts();
    } catch (err) {
      error(err.message || 'Failed to save draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDiscard = async () => {
    if (composeData.draftId) {
      try {
        await emailService.deleteDraft(composeData.draftId);
        success('Draft discarded.');
        loadEmails(undefined, undefined, { force: true });
        fetchCounts();
      } catch {
        error('Failed to discard draft.');
        return;
      }
    }
    closeCompose();
  };

  return (
    <GlassComposeWindow isMinimized={isMinimized} isExpanded={isExpanded}>
      {/* Floating Header */}
      <div
        onClick={() => isMinimized && setIsMinimized(false)}
        className="h-12 px-4 border-b border-[var(--glass-border)] bg-white/30 dark:bg-white/[0.04] flex items-center justify-between flex-shrink-0 select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-nexora-electric shadow-[0_0_8px_rgba(113,133,255,0.8)]" />
          <span className="font-display font-semibold text-sm text-[var(--text-primary)] truncate pr-2">
            {subject ? subject : composeData.draftId ? 'Edit Draft' : 'New Message'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMinimized(!isMinimized);
            }}
            className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title={isMinimized ? 'Restore' : 'Minimize'}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMinimized(false);
              setIsExpanded(!isExpanded);
            }}
            className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title={isExpanded ? 'Default size' : 'Expand'}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeCompose();
            }}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Close"
            aria-label="Close compose window"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <form onSubmit={handleSend} className="flex-1 flex flex-col overflow-hidden">
          {/* Recipients & Subject */}
          <div className="border-b border-[var(--glass-border)] divide-y divide-[var(--glass-border)] text-sm">
            <div className="flex items-center px-4 py-2.5 gap-2">
              <label className="w-12 text-[var(--text-muted)] font-medium text-xs">To</label>
              <input
                type="text"
                required
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="recipient@domain.com"
                className="flex-1 bg-transparent border-none focus:outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
              />
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-medium">
                {!showCc && (
                  <button
                    type="button"
                    onClick={() => setShowCc(true)}
                    className="hover:text-nexora-electric transition-colors"
                  >
                    Cc
                  </button>
                )}
                {!showBcc && (
                  <button
                    type="button"
                    onClick={() => setShowBcc(true)}
                    className="hover:text-nexora-electric transition-colors"
                  >
                    Bcc
                  </button>
                )}
              </div>
            </div>

            {showCc && (
              <div className="flex items-center px-4 py-2.5 gap-2">
                <label className="w-12 text-[var(--text-muted)] font-medium text-xs">Cc</label>
                <input
                  type="text"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  placeholder="Comma-separated emails"
                  className="flex-1 bg-transparent border-none focus:outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
              </div>
            )}

            {showBcc && (
              <div className="flex items-center px-4 py-2.5 gap-2">
                <label className="w-12 text-[var(--text-muted)] font-medium text-xs">Bcc</label>
                <input
                  type="text"
                  value={bcc}
                  onChange={(e) => setBcc(e.target.value)}
                  placeholder="Comma-separated emails"
                  className="flex-1 bg-transparent border-none focus:outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
              </div>
            )}

            <div className="flex items-center px-4 py-2.5 gap-2">
              <label className="w-12 text-[var(--text-muted)] font-medium text-xs">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="flex-1 bg-transparent border-none focus:outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-medium"
              />
            </div>
          </div>

          {/* Formatting Toolbar + Contextual AI Write */}
          <div className="px-3 py-1.5 bg-white/30 dark:bg-white/[0.02] border-b border-[var(--glass-border)] flex flex-wrap items-center gap-1 text-[var(--text-secondary)]">
            {[
              { cmd: 'bold', icon: Bold, title: 'Bold' },
              { cmd: 'italic', icon: Italic, title: 'Italic' },
              { cmd: 'underline', icon: Underline, title: 'Underline' }
            ].map((b) => (
              <button
                key={b.cmd}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execCommand(b.cmd);
                }}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)] transition-colors"
                title={b.title}
              >
                <b.icon className="w-3.5 h-3.5" />
              </button>
            ))}

            <div className="h-3.5 w-px bg-[var(--glass-border)] mx-0.5" />

            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execCommand('insertUnorderedList');
              }}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)] transition-colors"
              title="Bulleted list"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execCommand('insertOrderedList');
              }}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)] transition-colors"
              title="Numbered list"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLinkInputOpen(!linkInputOpen)}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)] transition-colors"
              title="Insert link"
            >
              <LinkIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execCommand('removeFormat');
              }}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)] transition-colors"
              title="Clear formatting"
            >
              <RemoveFormatting className="w-3.5 h-3.5" />
            </button>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSchedulePanelOpen(false);
                  setAiPanelOpen((v) => !v);
                }}
                className={glassCx(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-medium transition-all',
                  aiPanelOpen
                    ? 'glass-btn-ai text-white'
                    : 'glass-ai-accent text-nexora-electric dark:text-violet-300 hover:brightness-110'
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Write</span>
              </button>
            </div>
          </div>

          {aiPanelOpen && (
            <Suspense
              fallback={
                <div className="px-4 py-3 text-xs text-[var(--text-muted)] border-b border-[var(--glass-border)]">
                  Loading AI Writer...
                </div>
              }
            >
              <AIWritingPanel
                subject={subject}
                bodyHtml={editorRef.current ? editorRef.current.innerHTML : bodyHtml}
                onApplySubject={setSubject}
                onApplyBodyHtml={applyBodyFromAI}
                onClose={() => setAiPanelOpen(false)}
              />
            </Suspense>
          )}

          {schedulePanelOpen && (
            <div className="p-3 border-b border-[var(--glass-border)] max-h-72 overflow-y-auto bg-white/20 dark:bg-white/[0.02]">
              <Suspense
                fallback={<div className="text-xs text-[var(--text-muted)]">Loading scheduler...</div>}
              >
                <AISchedulePanel
                  initialDraft={{
                    to,
                    cc,
                    bcc,
                    subject,
                    bodyHtml: editorRef.current ? editorRef.current.innerHTML : bodyHtml
                  }}
                  onScheduled={() => {
                    setSchedulePanelOpen(false);
                    closeCompose();
                  }}
                  onCancel={() => setSchedulePanelOpen(false)}
                />
              </Suspense>
            </div>
          )}

          {linkInputOpen && (
            <div className="px-4 py-2 border-b border-[var(--glass-border)] flex items-center gap-2 bg-white/25 dark:bg-white/[0.02]">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com"
                className="flex-1 px-3 py-1.5 rounded-xl glass-surface text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-nexora-electric"
              />
              <GlassButton variant="primary" size="xs" onClick={handleInsertLink}>
                Add Link
              </GlassButton>
            </div>
          )}

          {/* Rich Text Body */}
          <div className="flex-1 p-4 overflow-y-auto">
            <div
              ref={editorRef}
              contentEditable
              onInput={syncEditorContent}
              data-placeholder="Write your message..."
              className="nexora-editor w-full min-h-full text-sm text-[var(--text-primary)] leading-relaxed"
            />
          </div>

          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className="px-4 py-2 border-t border-[var(--glass-border)] flex flex-wrap gap-2 max-h-24 overflow-y-auto bg-white/20 dark:bg-white/[0.02]">
              {attachments.map((file, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl glass-surface text-xs"
                >
                  <Paperclip className="w-3 h-3 text-nexora-electric" />
                  <span className="truncate max-w-[150px] font-medium text-[var(--text-primary)]">
                    {file.name}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    ({formatFileSize(file.size)})
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    className="text-[var(--text-muted)] hover:text-red-500 ml-0.5"
                    aria-label="Remove attachment"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Footer Actions */}
          <div className="px-4 py-3 border-t border-[var(--glass-border)] flex items-center justify-between bg-white/25 dark:bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <GlassButton type="submit" variant="primary" size="sm" disabled={sending}>
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'Sending...' : 'Send'}</span>
              </GlassButton>

              <label
                className="p-2 rounded-xl glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                title="Attach files (max 15MB)"
              >
                <Paperclip className="w-4 h-4" />
                <input type="file" multiple onChange={handleFileChange} className="hidden" />
              </label>

              <GlassButton size="sm" onClick={handleSaveDraft} disabled={savingDraft}>
                <Save className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{savingDraft ? 'Saving...' : 'Draft'}</span>
              </GlassButton>

              <GlassButton
                size="sm"
                variant={schedulePanelOpen ? 'ai' : 'glass'}
                onClick={() => {
                  setAiPanelOpen(false);
                  setSchedulePanelOpen((v) => !v);
                }}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Schedule</span>
              </GlassButton>
            </div>

            <button
              type="button"
              onClick={handleDiscard}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
              title="Discard"
              aria-label="Discard draft"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
    </GlassComposeWindow>
  );
}
