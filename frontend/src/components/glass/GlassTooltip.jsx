import React from 'react';
import { glassCx } from './GlassPanel';

export default function GlassTooltip({
  label,
  enabled = true,
  side = 'right',
  children,
  className = ''
}) {
  if (!enabled || !label) {
    return children;
  }

  const posClass =
    side === 'top'
      ? 'bottom-full left-1/2 -translate-x-1/2 mb-2'
      : side === 'bottom'
      ? 'top-full left-1/2 -translate-x-1/2 mt-2'
      : 'left-full top-1/2 -translate-y-1/2 ml-2.5';

  return (
    <div className={glassCx('relative group/tip inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={glassCx(
          'pointer-events-none absolute z-50 whitespace-nowrap px-2.5 py-1 rounded-lg glass-floating text-[11px] font-medium text-[var(--text-primary)] opacity-0 scale-95 group-hover/tip:opacity-100 group-hover/tip:scale-100 group-focus-within/tip:opacity-100 transition-all duration-150',
          posClass
        )}
      >
        {label}
      </span>
    </div>
  );
}
