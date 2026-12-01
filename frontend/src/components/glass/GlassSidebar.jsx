import React from 'react';
import { glassCx } from './GlassPanel';

export default function GlassSidebar({
  collapsed = false,
  mobileOpen = false,
  onCloseMobile,
  children,
  className = ''
}) {
  return (
    <>
      <aside
        className={glassCx(
          'hidden lg:flex flex-col h-full flex-shrink-0 transition-[width] duration-200 ease-apple glass-panel rounded-[22px] overflow-hidden',
          collapsed ? 'w-[72px]' : 'w-[248px]',
          className
        )}
      >
        {children}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex p-2.5">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[86vw] h-full z-10 glass-floating rounded-[22px] overflow-hidden animate-glass-enter">
            {children}
          </aside>
        </div>
      )}
    </>
  );
}
