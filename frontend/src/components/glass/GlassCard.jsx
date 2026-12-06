import React from 'react';
import { glassCx } from './GlassPanel';

export default function GlassCard({
  as: Component = 'div',
  interactive = false,
  accent = 'default',
  className = '',
  children,
  ...props
}) {
  return (
    <Component
      className={glassCx(
        accent === 'ai' ? 'glass-panel glass-ai-accent' : 'glass-surface',
        'rounded-[18px] p-4 sm:p-5 transition-[transform,background-color,border-color,box-shadow,opacity] duration-200 ease-apple',
        interactive &&
          'hover:bg-[var(--glass-bg-hover)] hover:border-[var(--glass-border-strong)] hover:-translate-y-0.5 hover:shadow-nexora-md',
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
