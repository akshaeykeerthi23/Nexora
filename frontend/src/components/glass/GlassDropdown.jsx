import React, { useEffect, useRef } from 'react';
import { glassCx } from './GlassPanel';

export default function GlassDropdown({
  open,
  onClose,
  trigger,
  align = 'right',
  widthClass = 'w-64',
  children,
  className = ''
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose?.();
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  return (
    <div ref={containerRef} className={glassCx('relative', className)}>
      {trigger}
      {open && (
        <div
          className={glassCx(
            'absolute mt-2.5 rounded-[20px] glass-floating py-1.5 z-50 animate-glass-enter',
            align === 'left' ? 'left-0' : 'right-0',
            widthClass
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}
