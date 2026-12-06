import React from 'react';
import { glassCx } from './GlassPanel';

const VARIANTS = {
  primary: 'glass-btn-primary text-white border border-white/20',
  ai: 'glass-btn-ai text-white border border-white/25',
  glass:
    'glass-surface text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] hover:border-[var(--glass-border-strong)]',
  ghost:
    'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-slate-900/5 dark:hover:bg-white/10',
  danger:
    'bg-red-500/12 text-red-600 dark:text-red-300 border border-red-500/25 hover:bg-red-500/20',
  success:
    'bg-emerald-600 hover:bg-emerald-500 text-white border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
};

const SIZES = {
  xs: 'px-2.5 py-1 text-xs rounded-lg gap-1',
  sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2 text-xs sm:text-sm rounded-xl gap-2',
  lg: 'px-6 py-3 text-sm sm:text-base rounded-2xl gap-2.5'
};

export default function GlassButton({
  variant = 'glass',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={glassCx(
        'inline-flex items-center justify-center font-medium transition-[transform,background-color,border-color,opacity,filter] duration-200 ease-apple active:scale-[0.985] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nexora-electric/70 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent select-none',
        VARIANTS[variant] || VARIANTS.glass,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
