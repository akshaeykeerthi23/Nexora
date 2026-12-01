import React from 'react';
import {
  RefreshCw,
  Inbox,
  Search,
  Check,
  Minus,
  Archive,
  Trash2,
  MailOpen,
  Mail,
  Star,
  RotateCcw,
  PenSquare,
  ChevronDown
} from 'lucide-react';
import EmailItem from './EmailItem';
import { useEmails } from '../../context/EmailContext';
import { EMPTY_STATES } from '../../utils/constants';
import { GlassButton, glassCx } from '../glass';

export default function EmailList() {
  const {
    currentFolder,
    customLabels,
    emails,
    selectedEmailId,
    selectEmail,
    selectedIds,
    toggleSelectAll,
    performBulkAction,
    loadingEmails,
    loadingMore,
    nextPageToken,
    loadMoreEmails,
    loadEmails,
    searchQuery,
    setSearchQuery,
    openCompose
  } = useEmails();

  const resolveFolderTitle = () => {
    if (searchQuery) return `Search: "${searchQuery}"`;
    if (currentFolder.startsWith('label:')) {
      const labelId = currentFolder.slice(6);
      const found = customLabels.find((l) => l.id === labelId);
      return found ? found.name : 'Label';
    }
    return currentFolder.charAt(0).toUpperCase() + currentFolder.slice(1);
  };

  const folderTitle = resolveFolderTitle();
  const emptyMeta = EMPTY_STATES[currentFolder] || {
    title: 'No messages found.',
    description: 'There are currently no messages in this view.'
  };

  const allSelected = emails.length > 0 && selectedIds.length === emails.length;
  const someSelected = selectedIds.length > 0 && selectedIds.length < emails.length;
  const isTrash = currentFolder === 'trash';
  const isDrafts = currentFolder === 'drafts';

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="h-12 px-3 sm:px-4 border-b border-[var(--glass-border)] flex items-center justify-between gap-2 bg-white/25 dark:bg-white/[0.02] flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {emails.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className={glassCx(
                'w-4 h-4 rounded-md border flex items-center justify-center flex-shrink-0 transition-all',
                allSelected || someSelected
                  ? 'glass-btn-primary border-transparent text-white'
                  : 'border-[var(--glass-border)] hover:border-nexora-electric bg-white/50 dark:bg-white/[0.06]'
              )}
              title={allSelected ? 'Deselect all' : 'Select all'}
              aria-label="Select all messages"
            >
              {allSelected && <Check className="w-3 h-3 stroke-[3]" />}
              {someSelected && <Minus className="w-3 h-3 stroke-[3]" />}
            </button>
          )}

          {selectedIds.length > 0 ? (
            <div className="flex items-center gap-1 overflow-x-auto animate-glass-enter">
              <span className="px-2 py-0.5 rounded-full bg-nexora-electric/15 text-nexora-electric dark:text-indigo-300 text-[11px] font-semibold mr-1 whitespace-nowrap">
                {selectedIds.length}
              </span>

              {isTrash ? (
                <button
                  type="button"
                  onClick={() => performBulkAction('restore')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              ) : (
                <>
                  {!isDrafts && (
                    <>
                      <button
                        type="button"
                        onClick={() => performBulkAction('archive')}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        title="Archive selected"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => performBulkAction('markRead')}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        title="Mark as read"
                      >
                        <MailOpen className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => performBulkAction('markUnread')}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        title="Mark as unread"
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => performBulkAction('star')}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                        title="Star selected"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => performBulkAction('trash')}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                    title={isDrafts ? 'Delete selected drafts' : 'Move selected to Trash'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-display font-semibold text-[var(--text-primary)] truncate">
                {folderTitle}
              </h2>
              {!loadingEmails && (
                <span className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.07] text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                  {emails.length}
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => loadEmails(undefined, undefined, { force: true })}
          disabled={loadingEmails}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex-shrink-0"
          title="Refresh"
        >
          <RefreshCw
            className={glassCx('w-3.5 h-3.5', loadingEmails && 'animate-spin text-nexora-electric')}
          />
        </button>
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto">
        {loadingEmails ? (
          <div className="divide-y divide-[var(--glass-border)]">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="flex items-center gap-3 px-4 py-3 animate-pulse">
                <div className="w-4 h-4 rounded bg-slate-400/20" />
                <div className="w-4 h-4 rounded-full bg-slate-400/20" />
                <div className="w-28 h-3 rounded-full bg-slate-400/20" />
                <div className="flex-1 h-3 rounded-full bg-slate-400/15" />
                <div className="w-12 h-3 rounded-full bg-slate-400/20" />
              </div>
            ))}
          </div>
        ) : emails.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-2xl glass-surface flex items-center justify-center mb-3 text-[var(--text-muted)]">
              {searchQuery ? <Search className="w-5 h-5" /> : <Inbox className="w-5 h-5" />}
            </div>
            <h3 className="text-sm font-display font-semibold text-[var(--text-primary)] mb-1">
              {searchQuery ? 'No matching emails found.' : emptyMeta.title}
            </h3>
            <p className="text-xs text-[var(--text-muted)] max-w-xs mb-4 leading-relaxed">
              {searchQuery
                ? 'Try different search keywords or clear the active filter.'
                : emptyMeta.description}
            </p>
            {searchQuery ? (
              <GlassButton size="sm" onClick={() => setSearchQuery('')}>
                Clear search
              </GlassButton>
            ) : (
              <GlassButton variant="primary" size="sm" onClick={() => openCompose()}>
                <PenSquare className="w-3.5 h-3.5" />
                <span>Compose</span>
              </GlassButton>
            )}
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--glass-border)]">
              {emails.map((email) => (
                <EmailItem
                  key={email.id}
                  email={email}
                  isSelected={selectedEmailId === email.id}
                  isChecked={selectedIds.includes(email.id)}
                  onClick={() => selectEmail(email.id, email)}
                />
              ))}
            </div>

            {nextPageToken && (
              <div className="p-4 flex justify-center border-t border-[var(--glass-border)]">
                <GlassButton
                  size="sm"
                  onClick={loadMoreEmails}
                  disabled={loadingMore}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>{loadingMore ? 'Loading...' : 'Load older messages'}</span>
                </GlassButton>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
