import React, { forwardRef } from 'react';
import { glassCx } from './GlassPanel';

const BASE_FIELD_CLASS =
  'w-full rounded-xl bg-white/60 dark:bg-white/[0.05] border border-[var(--glass-border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all duration-150 focus:outline-none focus:bg-white/90 dark:focus:bg-white/[0.08] focus:border-nexora-electric/65 focus:ring-2 focus:ring-nexora-electric/20';

export const GlassInput = forwardRef(function GlassInput({ className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      className={glassCx(BASE_FIELD_CLASS, 'px-3 py-2 text-xs sm:text-sm', className)}
      {...props}
    />
  );
});

export const GlassTextarea = forwardRef(function GlassTextarea({ className = '', ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={glassCx(BASE_FIELD_CLASS, 'p-3 text-xs sm:text-sm leading-relaxed', className)}
      {...props}
    />
  );
});

export const GlassSelect = forwardRef(function GlassSelect({ className = '', children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={glassCx(
        BASE_FIELD_CLASS,
        'px-3 py-2 text-xs sm:text-sm dark:[&>option]:bg-slate-900 dark:[&>option]:text-white',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export default GlassInput;
