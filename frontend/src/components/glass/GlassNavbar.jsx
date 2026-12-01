import React from 'react';
import { glassCx } from './GlassPanel';

export default function GlassNavbar({ className = '', children, ...props }) {
  return (
    <header
      className={glassCx(
        'h-14 glass-panel rounded-[20px] px-3 sm:px-4 flex items-center justify-between gap-2.5 flex-shrink-0 z-20',
        className
      )}
      {...props}
    >
      {children}
    </header>
  );
}
