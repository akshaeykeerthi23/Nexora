import React, { useState, useEffect, useRef } from 'react';
import {
  RefreshCw,
  Sun,
  Moon,
  LogOut,
  Settings,
  Shield,
  UserPlus,
  Menu,
  Sparkles,
  Bell,
  Inbox,
  CalendarClock
} from 'lucide-react';
import { useEmails } from '../../context/EmailContext';
import { useAuth } from '../../context/AuthContext';
import { useAI } from '../../context/AIContext';
import { useTheme } from '../../context/ThemeContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatScheduledDateTime } from '../../services/ai/nlDateParser';
import { GlassNavbar, GlassSearchBar, GlassDropdown, glassCx } from '../glass';

export default function TopNav({ onOpenMobileMenu }) {
  const {
    searchQuery,
    setSearchQuery,
    setCurrentFolder,
    loadEmails,
    loadingEmails,
    selectEmail,
    counts,
    scheduledCount,
    upcomingScheduled
  } = useEmails();
  const { user, settings, loginWithGoogle, logout, disconnect } = useAuth();
  const { isAISidebarOpen, toggleAISidebar } = useAI();
  const { isDark, toggleTheme } = useTheme();

  const [inputVal, setInputVal] = useState(searchQuery);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const debounceRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setInputVal(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const applySearch = (val) => {
    setSearchQuery(val);
    selectEmail(null);
    if (location.pathname !== '/dashboard') {
      navigate('/dashboard');
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputVal(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!val.trim()) {
      if (searchQuery) applySearch('');
      return;
    }

    if (val.trim().length >= 2) {
      debounceRef.current = setTimeout(() => {
        applySearch(val.trim());
      }, 420);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    applySearch(inputVal.trim());
  };

  const handleClearSearch = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setInputVal('');
    applySearch('');
  };

  const handleQuickFilter = (query) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setInputVal(query);
    applySearch(query);
  };

  const unreadInbox = counts?.inbox || 0;
  const hasNotifs = unreadInbox > 0 || scheduledCount > 0;

  return (
    <GlassNavbar>
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex-shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <GlassSearchBar
          value={inputVal}
          onChange={handleInputChange}
          onSubmit={handleSearchSubmit}
          onClear={handleClearSearch}
          onApplyQuickFilter={handleQuickFilter}
        />
      </div>

      {/* Right Action Cluster */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={() => loadEmails(undefined, undefined, { force: true })}
          disabled={loadingEmails}
          className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          title="Refresh"
          aria-label="Refresh mailbox"
        >
          <RefreshCw
            className={glassCx('w-4 h-4', loadingEmails && 'animate-spin text-nexora-electric')}
          />
        </button>

        {/* Notifications Popover */}
        <GlassDropdown
          open={notifOpen}
          onClose={() => setNotifOpen(false)}
          widthClass="w-72"
          trigger={
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {hasNotifs && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-nexora-electric ring-2 ring-[var(--bg-canvas)]" />
              )}
            </button>
          }
        >
          <div className="px-3.5 py-2 border-b border-[var(--glass-border)] flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)]">Notifications</span>
            <span className="text-[11px] text-[var(--text-muted)]">Live sync</span>
          </div>
          <div className="p-1.5 space-y-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setCurrentFolder('inbox');
                setSearchQuery('is:unread');
                navigate('/dashboard');
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
            >
              <span className="flex items-center gap-2 text-[var(--text-primary)] font-medium">
                <Inbox className="w-3.5 h-3.5 text-nexora-electric" />
                Unread inbox
              </span>
              <span className="tabular-nums font-semibold text-nexora-electric">{unreadInbox}</span>
            </button>
            <Link
              to="/scheduled"
              onClick={() => setNotifOpen(false)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <span className="flex items-center gap-2 text-[var(--text-primary)] font-medium">
                <CalendarClock className="w-3.5 h-3.5 text-nexora-violet" />
                Scheduled queue
              </span>
              <span className="tabular-nums font-semibold text-nexora-violet">{scheduledCount}</span>
            </Link>

            {Array.isArray(upcomingScheduled) && upcomingScheduled.length > 0 && (
              <div className="pt-1 mt-1 border-t border-[var(--glass-border)] space-y-1">
                <p className="px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Upcoming Reminders
                </p>
                {upcomingScheduled.map((item) => {
                  const fmt = formatScheduledDateTime(
                    item.scheduledAt,
                    item.timezone || settings?.timezone || 'UTC'
                  );
                  return (
                    <Link
                      key={item.id}
                      to="/scheduled"
                      onClick={() => setNotifOpen(false)}
                      className="block px-3 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <p className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                        {item.subject || '(No Subject)'}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] truncate">
                        {fmt.dateLabel} • {fmt.timeLabel}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </GlassDropdown>

        <button
          type="button"
          onClick={() => {
            localStorage.setItem('nexora_theme_manual', '1');
            toggleTheme();
          }}
          className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={toggleAISidebar}
          className={glassCx(
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-150',
            isAISidebarOpen
              ? 'glass-btn-ai text-white'
              : 'glass-surface text-[var(--text-primary)] hover:border-[var(--glass-border-strong)]'
          )}
          aria-label="Toggle Nexora AI sidebar"
          aria-pressed={isAISidebarOpen}
        >
          <Sparkles className={glassCx('w-3.5 h-3.5', !isAISidebarOpen && 'text-nexora-violet')} />
          <span className="hidden sm:inline">AI</span>
        </button>

        {/* User Profile Dropdown */}
        <GlassDropdown
          open={dropdownOpen}
          onClose={() => setDropdownOpen(false)}
          className="pl-0.5"
          trigger={
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              className="flex items-center gap-2 p-0.5 rounded-full ring-1 ring-[var(--glass-border)] hover:ring-nexora-electric/60 transition-all"
              aria-label="Account menu"
            >
              <img
                src={
                  user?.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    user?.displayName || user?.email || 'U'
                  )}&background=6D7CFF&color=fff`
                }
                alt={user?.displayName || 'Profile'}
                className="w-8 h-8 rounded-full object-cover"
              />
            </button>
          }
        >
          <div className="px-3.5 py-2.5 border-b border-[var(--glass-border)]">
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {user?.displayName || 'Google User'}
            </p>
            <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                Connected via Gmail API
              </span>
            </div>
          </div>

          <div className="p-1.5 space-y-0.5">
            <Link
              to="/settings"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-colors"
            >
              <Settings className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Settings</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false);
                loginWithGoogle();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-nexora-electric hover:bg-nexora-electric/10 rounded-xl transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Switch Google Account</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false);
                disconnect();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-amber-500 hover:bg-amber-500/10 rounded-xl transition-colors"
            >
              <Shield className="w-4 h-4" />
              <span>Disconnect Account</span>
            </button>

            <div className="my-1 border-t border-[var(--glass-border)]" />

            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false);
                logout();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-red-500 hover:bg-red-500/10 rounded-xl transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </GlassDropdown>
      </div>
    </GlassNavbar>
  );
}
