import React, { useRef, useEffect } from 'react';
import { Search, X } from 'lucide-react';
import { glassCx } from './GlassPanel';

export default function GlassSearchBar({
  value = '',
  onChange,
  onSubmit,
  onClear,
  placeholder = 'Search mail, senders, or is:unread...',
  className = ''
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    const handleKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <div className={glassCx('relative flex-1 max-w-2xl', className)}>
      <form onSubmit={onSubmit} className="relative flex items-center">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          aria-label="Search mailbox"
          className="w-full pl-10 pr-14 py-2 rounded-2xl bg-white/60 dark:bg-white/[0.06] border border-[var(--glass-border)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:outline-none focus:bg-white/90 dark:focus:bg-white/[0.1] focus:border-nexora-electric/65 focus:ring-2 focus:ring-nexora-electric/20 transition-all duration-150"
        />

        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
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
        </div>
      </form>
    </div>
  );
}
