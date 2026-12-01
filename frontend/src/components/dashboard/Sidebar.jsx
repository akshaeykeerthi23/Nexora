import React from 'react';
import {
  Inbox,
  Star,
  Bookmark,
  Send,
  FileText,
  Archive,
  AlertOctagon,
  Trash2,
  PenSquare,
  Settings,
  ChevronLeft,
  ChevronRight,
  Tag,
  X,
  CalendarClock,
  Sparkles
} from 'lucide-react';
import { useEmails } from '../../context/EmailContext';
import { useAuth } from '../../context/AuthContext';
import { useAI } from '../../context/AIContext';
import { FOLDERS } from '../../utils/constants';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GlassSidebar, GlassTooltip, glassCx } from '../glass';

const ICON_MAP = {
  Inbox,
  Star,
  Bookmark,
  Send,
  FileText,
  Archive,
  AlertOctagon,
  Trash2
};

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const {
    currentFolder,
    setCurrentFolder,
    setSearchQuery,
    counts,
    scheduledCount,
    customLabels,
    openCompose,
    selectEmail
  } = useEmails();
  const { user } = useAuth();
  const { isAISidebarOpen, toggleAISidebar } = useAI();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSelectFolder = (folderId) => {
    setSearchQuery('');
    setCurrentFolder(folderId);
    selectEmail(null);
    if (location.pathname !== '/dashboard') {
      navigate('/dashboard');
    }
    setMobileOpen?.(false);
  };

  const handleCompose = () => {
    openCompose();
    setMobileOpen?.(false);
  };

  const handleOpenAI = () => {
    toggleAISidebar();
    setMobileOpen?.(false);
  };

  const renderNavContent = (isMobile = false) => {
    const isRail = !isMobile && collapsed;

    return (
      <div className="h-full flex flex-col select-none">
        {/* Brand Header */}
        <div className="h-14 flex items-center justify-between px-3.5 border-b border-[var(--glass-border)] flex-shrink-0">
          <Link
            to="/dashboard"
            onClick={() => handleSelectFolder('inbox')}
            className="flex items-center gap-2.5 min-w-0 group"
          >
            <div className="w-8 h-8 rounded-xl glass-surface flex items-center justify-center flex-shrink-0 shadow-glass-glow/20">
              <img
                src="/nexora-icon.png"
                alt="Nexora Mail"
                className="w-5 h-5 object-contain"
              />
            </div>
            {!isRail && (
              <span className="font-display font-bold text-sm tracking-tight text-[var(--text-primary)] truncate">
                NEXORA
              </span>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Compose CTA */}
        <div className="p-3 flex-shrink-0">
          <GlassTooltip label="Compose" enabled={isRail} className="w-full">
            <button
              type="button"
              onClick={handleCompose}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-2xl glass-btn-primary text-white font-medium text-sm transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nexora-electric"
              aria-label="Compose email"
            >
              <PenSquare className="w-4 h-4 flex-shrink-0" />
              {!isRail && <span>Compose</span>}
            </button>
          </GlassTooltip>
        </div>

        {/* Folder Navigation */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-1 space-y-0.5" aria-label="Mailbox folders">
          {FOLDERS.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const isActive = location.pathname === '/dashboard' && currentFolder === item.id;
            const count = item.countKey ? counts[item.countKey] || 0 : 0;

            return (
              <GlassTooltip key={item.id} label={item.label} enabled={isRail} className="w-full">
                <button
                  type="button"
                  onClick={() => handleSelectFolder(item.id)}
                  className={glassCx(
                    'w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-all duration-150',
                    isRail && 'justify-center px-0',
                    isActive
                      ? 'bg-nexora-electric/15 text-nexora-electric dark:text-indigo-300 font-semibold border border-nexora-electric/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'text-[var(--text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.07] hover:text-[var(--text-primary)] font-medium border border-transparent'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <div className={glassCx('flex items-center gap-2.5 min-w-0', isRail && 'justify-center')}>
                    <Icon
                      className={glassCx(
                        'w-4 h-4 flex-shrink-0 transition-colors',
                        isActive ? 'text-nexora-electric dark:text-indigo-300' : 'text-[var(--text-muted)]'
                      )}
                    />
                    {!isRail && <span className="truncate">{item.label}</span>}
                  </div>

                  {!isRail && item.showCount && count > 0 && (
                    <span
                      className={glassCx(
                        'px-2 py-0.5 text-[11px] rounded-full font-semibold tabular-nums',
                        item.id === 'inbox'
                          ? 'glass-btn-primary text-white'
                          : 'bg-black/[0.06] dark:bg-white/[0.09] text-[var(--text-secondary)]'
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              </GlassTooltip>
            );
          })}

          {/* Scheduled */}
          <GlassTooltip label="Scheduled" enabled={isRail} className="w-full">
            <Link
              to="/scheduled"
              onClick={() => setMobileOpen?.(false)}
              className={glassCx(
                'w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-all duration-150',
                isRail && 'justify-center px-0',
                location.pathname === '/scheduled'
                  ? 'bg-nexora-electric/15 text-nexora-electric dark:text-indigo-300 font-semibold border border-nexora-electric/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                  : 'text-[var(--text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.07] hover:text-[var(--text-primary)] font-medium border border-transparent'
              )}
            >
              <div className={glassCx('flex items-center gap-2.5 min-w-0', isRail && 'justify-center')}>
                <CalendarClock
                  className={glassCx(
                    'w-4 h-4 flex-shrink-0',
                    location.pathname === '/scheduled'
                      ? 'text-nexora-electric dark:text-indigo-300'
                      : 'text-[var(--text-muted)]'
                  )}
                />
                {!isRail && <span className="truncate">Scheduled</span>}
              </div>

              {!isRail && scheduledCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] rounded-full font-semibold tabular-nums bg-nexora-electric/15 text-nexora-electric dark:text-indigo-300">
                  {scheduledCount}
                </span>
              )}
            </Link>
          </GlassTooltip>

          {/* Real Custom Gmail Labels */}
          {!isRail && customLabels && customLabels.length > 0 && (
            <div className="pt-4 mt-3 border-t border-[var(--glass-border)]">
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Labels
              </div>
              <div className="space-y-0.5">
                {customLabels.map((label) => {
                  const folderKey = `label:${label.id}`;
                  const isActive = location.pathname === '/dashboard' && currentFolder === folderKey;
                  return (
                    <button
                      type="button"
                      key={label.id}
                      onClick={() => handleSelectFolder(folderKey)}
                      className={glassCx(
                        'w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-[13px] transition-colors',
                        isActive
                          ? 'bg-nexora-electric/15 text-nexora-electric dark:text-indigo-300 font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.07] font-medium'
                      )}
                    >
                      <Tag className="w-3.5 h-3.5 flex-shrink-0 text-[var(--text-muted)]" />
                      <span className="truncate">{label.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* Bottom AI Assistant, Settings & Connected Account */}
        <div className="p-2.5 border-t border-[var(--glass-border)] space-y-1 flex-shrink-0">
          <GlassTooltip label="AI Assistant" enabled={isRail} className="w-full">
            <button
              type="button"
              onClick={handleOpenAI}
              className={glassCx(
                'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150',
                isRail && 'justify-center px-0',
                isAISidebarOpen || location.pathname === '/ai'
                  ? 'glass-ai-accent text-nexora-electric dark:text-violet-300 font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.07] hover:text-[var(--text-primary)]'
              )}
              aria-label="Toggle AI Assistant"
            >
              <Sparkles
                className={glassCx(
                  'w-4 h-4 flex-shrink-0',
                  isAISidebarOpen || location.pathname === '/ai'
                    ? 'text-nexora-violet'
                    : 'text-[var(--text-muted)]'
                )}
              />
              {!isRail && <span>AI Assistant</span>}
            </button>
          </GlassTooltip>

          <GlassTooltip label="Settings" enabled={isRail} className="w-full">
            <Link
              to="/settings"
              onClick={() => setMobileOpen?.(false)}
              className={glassCx(
                'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150',
                isRail && 'justify-center px-0',
                location.pathname === '/settings'
                  ? 'bg-nexora-electric/15 text-nexora-electric dark:text-indigo-300 font-semibold border border-nexora-electric/25'
                  : 'text-[var(--text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.07] hover:text-[var(--text-primary)] border border-transparent'
              )}
            >
              <Settings className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
              {!isRail && <span>Settings</span>}
            </Link>
          </GlassTooltip>

          {user && (
            <div
              className={glassCx(
                'flex items-center gap-2.5 p-2 rounded-2xl glass-surface mt-1.5',
                isRail && 'justify-center'
              )}
            >
              <div className="relative flex-shrink-0">
                <img
                  src={
                    user.avatarUrl ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      user.displayName || user.email
                    )}&background=6D7CFF&color=fff`
                  }
                  alt={user.displayName || user.email}
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-white/25"
                />
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[var(--bg-canvas)] bg-emerald-500"
                  title="Connected to Gmail"
                />
              </div>

              {!isRail && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {user.displayName || 'Google Account'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">{user.email}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <GlassSidebar
      collapsed={collapsed}
      mobileOpen={mobileOpen}
      onCloseMobile={() => setMobileOpen(false)}
    >
      {renderNavContent(mobileOpen)}
    </GlassSidebar>
  );
}
