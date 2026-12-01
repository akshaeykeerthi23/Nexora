import React, { useState, useRef, useEffect } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { glassCx } from './GlassPanel';

const QUICK_FILTERS = [
  { id: 'all', label: 'All', query: '' },
  { id: 'unread', label: 'Unread', query: 'is:unread' },
  { id: 'starred', label: 'Starred', query: 'is:starred' },
  { id: 'attachments', label: 'Attachments', query: 'has:attachment' }
];

export default function GlassSearchBar({
  value = '',
  onChange,
  onSubmit,
  onClear,
  onApplyQuickFilter,
  placeholder = 'Search mail, senders, or is:unread...',
  className = ''
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    const handleKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setFiltersOpen(false);
      }
    };
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setFiltersOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, []);

  return (
    <div ref={wrapRef} className={glassCx('relative flex-1 max-w-2xl', className)}>
      <form onSubmit={onSubmit} className="relative flex items-center">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          aria-label="Search mailbox"
          className="w-full pl-10 pr-24 py-2 rounded-2xl bg-white/60 dark:bg-white/[0.06] border border-[var(--glass-border)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:outline-none focus:bg-white/90 dark:focus:bg-white/[0.1] focus:border-nexora-electric/65 focus:ring-2 focus:ring-nexora-electric/20 transition-all duration-150"
        />

        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {value ? (
            <button
              type="button"
              onClick={onClear}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded-md border border-[var(--glass-border)] text-[var(--text-muted)] bg-white/40 dark:bg-white/[0.04]">
              ⌘K
            </kbd>
          )}

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className={glassCx(
              'p-1.5 rounded-lg transition-colors',
              filtersOpen
                ? 'bg-nexora-electric/15 text-nexora-electric'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10'
            )}
            aria-label="Search filters"
            aria-expanded={filtersOpen}
            title="Search filters"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>

      {filtersOpen && (
        <div className="absolute left-0 right-0 mt-2 p-2.5 rounded-2xl glass-floating z-50 animate-glass-enter">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_FILTERS.map((f) => {
              const active = f.query ? value.includes(f.query) : !value;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onApplyQuickFilter?.(f.query);
                    setFiltersOpen(false);
                  }}
                  className={glassCx(
                    'px-2.5 py-1 rounded-xl text-xs font-medium transition-colors',
                    active
                      ? 'glass-btn-primary text-white'
                      : 'glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
