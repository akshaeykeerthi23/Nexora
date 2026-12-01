import React, { memo } from 'react';
import { Star, Paperclip, Archive, Trash2, Mail, MailOpen, RotateCcw, Check } from 'lucide-react';
import { formatEmailDate } from '../../utils/dateFormatter';
import { useEmails } from '../../context/EmailContext';
import { glassCx } from '../glass';

const EmailItem = memo(function EmailItem({ email, isSelected, isChecked, onClick }) {
  const {
    currentFolder,
    toggleStar,
    markRead,
    archiveEmail,
    trashEmail,
    restoreEmail,
    toggleSelectId
  } = useEmails();

  const isDraft = currentFolder === 'drafts' || email.isDraft;
  const isTrash = currentFolder === 'trash';

  const senderLabel = isDraft
    ? email.to
      ? `Draft to ${email.to}`
      : 'Draft'
    : currentFolder === 'sent'
    ? `To: ${email.to || '(No recipient)'}`
    : email.fromName || email.from || 'Unknown';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={glassCx(
        'group relative flex items-center gap-2.5 px-3.5 sm:px-4 py-3 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-nexora-electric/70',
        isSelected
          ? 'bg-nexora-electric/15 dark:bg-nexora-electric/20 shadow-[inset_3px_0_0_var(--accent-primary)]'
          : isChecked
          ? 'bg-nexora-electric/10'
          : email.isUnread
          ? 'bg-white/45 dark:bg-white/[0.045] hover:bg-white/75 dark:hover:bg-white/[0.08]'
          : 'bg-transparent hover:bg-white/50 dark:hover:bg-white/[0.055]'
      )}
    >
      {/* Selection Checkbox */}
      <button
        type="button"
        onClick={(e) => toggleSelectId(email.id, e)}
        className={glassCx(
          'w-4 h-4 rounded-md border flex items-center justify-center flex-shrink-0 transition-all',
          isChecked
            ? 'glass-btn-primary border-transparent text-white'
            : 'border-[var(--glass-border)] hover:border-nexora-electric bg-white/50 dark:bg-white/[0.06]'
        )}
        aria-label={isChecked ? 'Deselect email' : 'Select email'}
      >
        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
      </button>

      {/* Star Toggle */}
      {!isDraft && (
        <button
          type="button"
          onClick={(e) => toggleStar(email.id, e)}
          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-amber-400 transition-colors flex-shrink-0"
          title={email.isStarred ? 'Remove star' : 'Star message'}
          aria-label={email.isStarred ? 'Remove star' : 'Star message'}
        >
          <Star
            className={glassCx(
              'w-3.5 h-3.5',
              email.isStarred && 'fill-amber-400 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.45)]'
            )}
          />
        </button>
      )}

      {/* Unread Luminous Dot */}
      <div className="w-2 flex-shrink-0 flex justify-center">
        {email.isUnread && (
          <span
            className="w-2 h-2 rounded-full bg-nexora-electric shadow-[0_0_8px_rgba(113,133,255,0.85)]"
            aria-label="Unread"
          />
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-3">
        <div className="sm:w-36 md:w-40 flex-shrink-0 truncate text-[13px]">
          <span
            className={
              isDraft
                ? 'text-red-500 font-medium'
                : email.isUnread
                ? 'font-semibold text-[var(--text-primary)]'
                : 'font-normal text-[var(--text-secondary)]'
            }
          >
            {senderLabel}
          </span>
        </div>

        <div className="flex-1 min-w-0 flex items-baseline gap-1.5 text-[13px]">
          <span
            className={glassCx(
              'truncate',
              email.isUnread
                ? 'font-semibold text-[var(--text-primary)]'
                : 'font-normal text-[var(--text-secondary)]'
            )}
          >
            {email.subject || '(No Subject)'}
          </span>
          {email.snippet && (
            <span className="text-[var(--text-muted)] font-normal text-xs truncate hidden md:inline">
              — {email.snippet}
            </span>
          )}
        </div>
      </div>

      {email.hasAttachments && (
        <span className="flex-shrink-0 text-[var(--text-muted)]" title="Contains attachment">
          <Paperclip className="w-3.5 h-3.5" />
        </span>
      )}

      <div className="flex-shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums w-14 text-right sm:group-hover:hidden">
        {formatEmailDate(email.date)}
      </div>

      {/* Hover Quick Actions */}
      <div className="hidden sm:group-hover:flex items-center gap-0.5 px-1 py-0.5 rounded-lg glass-surface flex-shrink-0">
        {isTrash ? (
          <button
            type="button"
            onClick={(e) => restoreEmail(email.id, e)}
            className="p-1.5 rounded-md text-emerald-500 hover:bg-emerald-500/15 transition-colors"
            title="Restore to Inbox"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        ) : (
          <>
            {!isDraft && (
              <button
                type="button"
                onClick={(e) => archiveEmail(email.id, e)}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                title="Archive"
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={(e) => trashEmail(email.id, e)}
              className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-red-500 hover:bg-red-500/15 transition-colors"
              title={isDraft ? 'Delete draft' : 'Move to Trash'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>

            {!isDraft && (
              <button
                type="button"
                onClick={(e) => markRead(email.id, email.isUnread, e)}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-nexora-electric hover:bg-nexora-electric/15 transition-colors"
                title={email.isUnread ? 'Mark as read' : 'Mark as unread'}
              >
                {email.isUnread ? <MailOpen className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5" />}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
});

export default EmailItem;
