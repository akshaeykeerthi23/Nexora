import React, { useState, useEffect, useCallback, useMemo, Suspense, lazy } from 'react';
import {
  CalendarClock,
  RefreshCw,
  Edit3,
  Trash2,
  Ban,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Send,
  X,
  Eye
} from 'lucide-react';
import schedulingService from '../services/scheduling/schedulingService';
import { useEmails } from '../context/EmailContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatScheduledDateTime } from '../services/ai/nlDateParser';
import { plainTextToSafeHtml } from '../services/ai/aiWritingService';
import SanitizedEmailBody from '../components/email/SanitizedEmailBody';
import {
  GlassCard,
  GlassPanel,
  GlassButton,
  GlassInput,
  GlassTextarea,
  glassCx
} from '../components/glass';

const AISchedulePanel = lazy(() => import('../components/ai/AISchedulePanel'));

const STATUS_BADGES = {
  Scheduled: 'bg-nexora-electric/15 text-nexora-electric dark:text-indigo-300 border border-nexora-electric/25',
  Processing: 'bg-nexora-violet/15 text-nexora-violet border border-nexora-violet/25',
  Sent: 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/25',
  Failed: 'bg-red-500/15 text-red-500 border border-red-500/25',
  Cancelled: 'bg-slate-500/15 text-[var(--text-muted)] border border-[var(--glass-border)]'
};

export default function ScheduledEmailsPage() {
  const { settings } = useAuth();
  const { refreshScheduledCount } = useEmails();
  const { success, error, info } = useToast();

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({});
  const [storageMode, setStorageMode] = useState('database');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [processingNow, setProcessingNow] = useState(false);
  const [showNewScheduler, setShowNewScheduler] = useState(false);

  const [viewingItem, setViewingItem] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({
    recipient: '',
    cc: '',
    bcc: '',
    subject: '',
    bodyText: '',
    localDate: '',
    localTime: '',
    timezone: 'UTC'
  });

  const loadScheduled = useCallback(async () => {
    setLoading(true);
    try {
      const res = await schedulingService.listScheduledEmails(
        statusFilter === 'all' ? '' : statusFilter
      );
      setItems(res?.scheduledEmails || []);
      setSummary(res?.summary || {});
      if (res?.storageMode) setStorageMode(res.storageMode);
      refreshScheduledCount();
    } catch (err) {
      error(err?.message || 'Failed to load scheduled emails.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, error, refreshScheduledCount]);

  useEffect(() => {
    loadScheduled();
  }, [loadScheduled]);

  const startEdit = (item) => {
    const tz = item.timezone || settings?.timezone || 'UTC';
    const parts = formatScheduledDateTime(item.scheduledAt, tz);
    setEditingItem(item);
    setViewingItem(null);
    setEditForm({
      recipient: item.recipient || '',
      cc: item.cc || '',
      bcc: item.bcc || '',
      subject: item.subject || '',
      bodyText: String(item.body || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<[^>]+>/g, '')
        .trim(),
      localDate: parts.localDateInput,
      localTime: parts.localTimeInput,
      timezone: tz
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      await schedulingService.updateScheduledEmail(editingItem.id, {
        recipient: editForm.recipient,
        cc: editForm.cc,
        bcc: editForm.bcc,
        subject: editForm.subject,
        body: plainTextToSafeHtml(editForm.bodyText),
        localDate: editForm.localDate,
        localTime: editForm.localTime,
        timezone: editForm.timezone
      });
      success('Updated.');
      setEditingItem(null);
      loadScheduled();
    } catch (err) {
      error(err?.message || 'Update failed.');
    }
  };

  const handleCancel = async (id) => {
    try {
      await schedulingService.cancelScheduledEmail(id);
      success('Cancelled.');
      loadScheduled();
    } catch (err) {
      error(err?.message || 'Could not cancel.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await schedulingService.deleteScheduledEmail(id);
      success('Deleted.');
      if (viewingItem?.id === id) setViewingItem(null);
      loadScheduled();
    } catch (err) {
      error(err?.message || 'Could not delete.');
    }
  };

  const handleProcessDueNow = async () => {
    setProcessingNow(true);
    try {
      const res = await schedulingService.processMineNow();
      const s = res?.summary || {};
      if ((s.sent || 0) > 0) {
        success(`Sent ${s.sent} due email(s).`);
      } else if ((s.failed || 0) > 0) {
        error(`${s.failed} failed.`);
      } else {
        info('No due emails.');
      }
      loadScheduled();
    } catch (err) {
      error(err?.message || 'Check failed.');
    } finally {
      setProcessingNow(false);
    }
  };

  // Group scheduled emails by local date for clean timeline presentation
  const groupedTimeline = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      const fmt = formatScheduledDateTime(item.scheduledAt, item.timezone || 'UTC');
      const key = fmt.dateLabel || 'Scheduled';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ item, formatted: fmt });
    }
    return Array.from(groups.entries());
  }, [items]);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-5 pb-10 animate-glass-enter">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl glass-ai-accent flex items-center justify-center text-nexora-electric">
                <CalendarClock className="w-5 h-5" />
              </span>
              <span>Scheduled</span>
            </h1>
            {storageMode === 'session' && (
              <p className="text-xs text-amber-500 mt-1">
                Active-session memory mode (configure MONGODB_URI to persist across Render restarts).
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GlassButton size="sm" onClick={handleProcessDueNow} disabled={processingNow}>
              <Send className="w-3.5 h-3.5" />
              <span>{processingNow ? 'Checking...' : 'Check Due'}</span>
            </GlassButton>

            <GlassButton
              variant="primary"
              size="sm"
              onClick={() => setShowNewScheduler(!showNewScheduler)}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule</span>
            </GlassButton>

            <button
              type="button"
              onClick={loadScheduled}
              disabled={loading}
              className="p-2 rounded-xl glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Refresh"
            >
              <RefreshCw className={glassCx('w-4 h-4', loading && 'animate-spin')} />
            </button>
          </div>
        </div>

        {showNewScheduler && (
          <Suspense fallback={<div className="text-xs text-[var(--text-muted)]">Loading scheduler...</div>}>
            <AISchedulePanel
              onScheduled={() => {
                setShowNewScheduler(false);
                loadScheduled();
              }}
              onCancel={() => setShowNewScheduler(false)}
            />
          </Suspense>
        )}

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {['all', 'Scheduled', 'Sent', 'Failed', 'Cancelled'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={glassCx(
                'px-3.5 py-1.5 rounded-full text-xs font-medium transition-all',
                statusFilter === status
                  ? 'glass-btn-primary text-white'
                  : 'glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {status === 'all' ? 'All' : status}
              {status !== 'all' && summary[status] !== undefined && ` (${summary[status]})`}
            </button>
          ))}
        </div>

        {/* Edit Panel */}
        {editingItem && (
          <GlassCard as="form" onSubmit={handleSaveEdit} className="border-nexora-electric/45 space-y-3 animate-glass-enter">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-semibold text-[var(--text-primary)]">
                Edit Scheduled Email
              </h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <GlassInput
                type="text"
                required
                value={editForm.recipient}
                onChange={(e) => setEditForm((p) => ({ ...p, recipient: e.target.value }))}
                placeholder="Recipient"
              />
              <GlassInput
                type="text"
                value={editForm.subject}
                onChange={(e) => setEditForm((p) => ({ ...p, subject: e.target.value }))}
                placeholder="Subject"
              />
            </div>

            <GlassTextarea
              rows={4}
              value={editForm.bodyText}
              onChange={(e) => setEditForm((p) => ({ ...p, bodyText: e.target.value }))}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <GlassInput
                type="date"
                required
                value={editForm.localDate}
                onChange={(e) => setEditForm((p) => ({ ...p, localDate: e.target.value }))}
              />
              <GlassInput
                type="time"
                required
                value={editForm.localTime}
                onChange={(e) => setEditForm((p) => ({ ...p, localTime: e.target.value }))}
              />
              <GlassInput
                type="text"
                required
                value={editForm.timezone}
                onChange={(e) => setEditForm((p) => ({ ...p, timezone: e.target.value }))}
              />
            </div>

            <div className="flex justify-end gap-2">
              <GlassButton size="xs" onClick={() => setEditingItem(null)}>
                Cancel
              </GlassButton>
              <GlassButton type="submit" variant="primary" size="sm">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Save</span>
              </GlassButton>
            </div>
          </GlassCard>
        )}

        {/* Preview Drawer */}
        {viewingItem && (
          <GlassCard className="space-y-3 animate-glass-enter">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-display font-bold text-[var(--text-primary)]">
                  {viewingItem.subject || '(No Subject)'}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  To: {viewingItem.recipient} &bull; {viewingItem.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <SanitizedEmailBody bodyHtml={viewingItem.body} />
          </GlassCard>
        )}

        {/* Timeline List */}
        {loading ? (
          <GlassPanel className="p-8 text-center text-xs text-[var(--text-muted)]">
            Loading...
          </GlassPanel>
        ) : items.length === 0 ? (
          <GlassPanel className="p-10 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-[var(--text-muted)] mx-auto opacity-60" />
            <p className="text-sm font-display font-semibold text-[var(--text-primary)]">
              No scheduled emails
            </p>
          </GlassPanel>
        ) : (
          <div className="space-y-4">
            {groupedTimeline.map(([dateLabel, groupItems]) => (
              <div key={dateLabel} className="space-y-2">
                <div className="px-1 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-nexora-electric" />
                  <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {dateLabel}
                  </h3>
                </div>

                <GlassPanel intensity="subtle" className="overflow-hidden divide-y divide-[var(--glass-border)]">
                  {groupItems.map(({ item, formatted }) => {
                    const canModify = item.status === 'Scheduled' || item.status === 'Failed';
                    const canDelete = item.status !== 'Processing';

                    return (
                      <div
                        key={item.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/40 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <div className="min-w-0 space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={glassCx(
                                'px-2.5 py-0.5 rounded-full text-[11px] font-semibold',
                                STATUS_BADGES[item.status] || STATUS_BADGES.Scheduled
                              )}
                            >
                              {item.status}
                            </span>
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              To: {item.recipient}
                            </span>
                          </div>

                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {item.subject || '(No Subject)'}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 text-xs text-[var(--text-muted)] tabular-nums">
                            <span>
                              {formatted.timeLabel} ({item.timezone})
                            </span>
                            {item.sentAt && (
                              <span className="text-emerald-500">
                                Sent {formatScheduledDateTime(item.sentAt, item.timezone).timeLabel}
                              </span>
                            )}
                          </div>

                          {item.errorDetails && item.status !== 'Sent' && (
                            <p className="text-[11px] text-amber-500 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                              <span>{item.errorDetails}</span>
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                          <GlassButton size="xs" onClick={() => setViewingItem(item)}>
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </GlassButton>

                          {canModify && (
                            <>
                              <GlassButton size="xs" onClick={() => startEdit(item)}>
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </GlassButton>

                              <GlassButton
                                size="xs"
                                className="text-amber-500 border-amber-500/25 hover:bg-amber-500/10"
                                onClick={() => handleCancel(item.id)}
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Cancel</span>
                              </GlassButton>
                            </>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                              aria-label="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </GlassPanel>
              </div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-[var(--text-muted)]">
          Free-tier note: Render Free Web Services sleep on inactivity and GitHub Actions cron runs every ~15 minutes, so scheduled sends are best-effort.
        </p>
      </div>
    </div>
  );
}
