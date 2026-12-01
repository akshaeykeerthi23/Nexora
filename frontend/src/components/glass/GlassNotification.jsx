import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { glassCx } from './GlassPanel';

const TONE_BORDER = {
  success: 'border-emerald-500/35',
  error: 'border-red-500/35',
  warning: 'border-amber-500/35',
  info: 'border-nexora-electric/35'
};

export default function GlassNotification({
  type = 'info',
  message,
  onClose,
  className = ''
}) {
  return (
    <div
      role="status"
      className={glassCx(
        'pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-2xl glass-floating animate-glass-enter',
        TONE_BORDER[type] || TONE_BORDER.info,
        className
      )}
    >
      <div className="flex-shrink-0 mt-0.5">
        {type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
        {type === 'error' && <AlertCircle className="w-4 h-4 text-red-500" />}
        {type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-500" />}
        {type === 'info' && <Info className="w-4 h-4 text-nexora-electric" />}
      </div>
      <div className="flex-1 text-xs sm:text-sm font-medium text-[var(--text-primary)] leading-snug">
        {message}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          aria-label="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
