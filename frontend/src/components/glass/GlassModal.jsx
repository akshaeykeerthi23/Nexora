import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { glassCx } from './GlassPanel';

export default function GlassModal({
  open,
  onClose,
  title,
  maxWidth = 'max-w-lg',
  children,
  className = ''
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : 'Dialog'}
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div
        className={glassCx(
          'relative z-10 w-full rounded-[22px] glass-floating p-5 sm:p-6 animate-glass-enter',
          maxWidth,
          className
        )}
      >
        {(title || onClose) && (
          <div className="flex items-center justify-between gap-3 mb-4">
            {title && (
              <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
                {title}
              </h2>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
