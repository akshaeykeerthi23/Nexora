import React from 'react';
import { glassCx } from './GlassPanel';

export default function GlassComposeWindow({
  isMinimized = false,
  isExpanded = false,
  children,
  className = ''
}) {
  const containerSize = isMinimized
    ? 'h-12 w-full sm:w-80 bottom-0 right-0 sm:right-5'
    : isExpanded
    ? 'inset-3 sm:inset-7 max-w-4xl mx-auto'
    : 'bottom-0 right-0 sm:bottom-4 sm:right-5 w-full sm:w-[600px] h-[100dvh] sm:h-[610px] sm:max-h-[86vh]';

  return (
    <div
      role="dialog"
      aria-label="Compose message"
      className={glassCx(
        'fixed z-50 glass-floating overflow-hidden flex flex-col transition-all duration-200 ease-apple animate-glass-enter',
        isExpanded || !isMinimized ? 'sm:rounded-[22px]' : 'sm:rounded-t-[18px]',
        containerSize,
        className
      )}
    >
      {children}
    </div>
  );
}
