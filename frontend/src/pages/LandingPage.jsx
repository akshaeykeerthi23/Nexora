import React, { useEffect } from 'react';
import {
  Mail,
  ArrowRight,
  Sun,
  Moon,
  Sparkles,
  CalendarClock,
  Lock,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { GlassPanel, GlassButton } from '../components/glass';

function GoogleLogo({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.64 0 3.11.56 4.27 1.67l3.2-3.2C17.52 1.69 14.99.6 12 .6 7.52.6 3.65 3.17 1.77 6.91l3.73 2.9C6.39 7.12 8.97 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.47c-.28 1.5-1.12 2.77-2.39 3.62l3.71 2.88c2.17-2 3.7-4.95 3.7-8.74z"
      />
      <path
        fill="#FBBC05"
        d="M5.5 14.19a6.94 6.94 0 0 1 0-4.38L1.77 6.91a11.41 11.41 0 0 0 0 10.18l3.73-2.9z"
      />
      <path
        fill="#34A853"
        d="M12 23.4c3.24 0 5.96-1.07 7.95-2.91l-3.71-2.88c-1.07.72-2.44 1.15-4.24 1.15-3.03 0-5.61-2.08-6.5-4.87l-3.73 2.9C3.65 20.83 7.52 23.4 12 23.4z"
      />
    </svg>
  );
}

const CAPABILITIES = [
  { label: 'Gmail Sync', icon: Zap },
  { label: 'Local AI', icon: Sparkles },
  { label: 'Scheduled Send', icon: CalendarClock },
  { label: 'Encrypted OAuth', icon: Lock }
];

export default function LandingPage() {
  const { user, loginWithGoogle, logout, loading, isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // Forward Google OAuth callback query params to backend callback if redirected to root
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('code') || params.get('error')) {
      window.location.replace(`/auth/google/callback${location.search}`);
    }
  }, [location.search]);

  return (
    <div className="nexora-ambient-bg min-h-screen flex flex-col">
      {/* Top Floating Bar */}
      <div className="sticky top-0 z-30 px-4 sm:px-8 pt-3 sm:pt-4">
        <GlassPanel
          as="header"
          className="max-w-5xl mx-auto h-14 px-4 sm:px-5 flex items-center justify-between gap-3 rounded-[20px]"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl glass-surface flex items-center justify-center flex-shrink-0">
              <img src="/nexora-icon.png" alt="NEXORA MAIL" className="w-5 h-5 object-contain" />
            </div>
            <span className="font-display font-bold text-sm sm:text-base tracking-tight text-[var(--text-primary)]">
              NEXORA MAIL
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <nav className="hidden sm:flex items-center gap-4 text-xs font-medium text-[var(--text-secondary)] mr-1">
              <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">
                Privacy
              </Link>
              <Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">
                Terms
              </Link>
            </nav>

            <button
              type="button"
              onClick={() => {
                localStorage.setItem('nexora_theme_manual', '1');
                toggleTheme();
              }}
              className="p-2 rounded-xl glass-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Toggle theme"
              title={isDark ? 'Light theme' : 'Dark theme'}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {isAuthenticated && (
              <GlassButton size="xs" onClick={logout}>
                Sign Out
              </GlassButton>
            )}
          </div>
        </GlassPanel>
      </div>

      {/* Centered Hero / Primary Sign-In Stage */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <GlassPanel
          intensity="strong"
          className="max-w-xl w-full rounded-[26px] p-7 sm:p-10 text-center space-y-6 animate-glass-enter"
        >
          <div className="w-14 h-14 rounded-2xl glass-surface flex items-center justify-center mx-auto">
            <img src="/nexora-icon.png" alt="Nexora Mail" className="w-9 h-9 object-contain" />
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight leading-[1.12] text-[var(--text-primary)]">
              A faster, private workspace for Gmail.
            </h1>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
              Read, send, organize, and schedule your Gmail messages with on-device browser AI—without storing your inbox or sharing data.
            </p>
          </div>

          {/* Primary Google Sign-In Priority Action */}
          <div className="pt-1 flex flex-col items-center gap-3">
            {isAuthenticated ? (
              <GlassButton
                variant="primary"
                size="lg"
                onClick={() => navigate('/dashboard')}
                className="w-full sm:w-auto min-w-[260px]"
              >
                <Mail className="w-4 h-4" />
                <span>Open Inbox ({user?.email})</span>
                <ArrowRight className="w-4 h-4" />
              </GlassButton>
            ) : (
              <button
                type="button"
                onClick={loginWithGoogle}
                disabled={loading}
                className="w-full sm:w-auto min-w-[260px] inline-flex items-center justify-center gap-3 px-7 py-3.5 rounded-2xl bg-white text-slate-900 dark:bg-white dark:text-slate-900 font-semibold text-sm sm:text-base shadow-[0_12px_32px_-8px_rgba(79,99,255,0.45)] ring-1 ring-black/10 hover:scale-[1.015] active:scale-[0.985] transition-all duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nexora-electric"
              >
                <GoogleLogo className="w-5 h-5" />
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4 text-slate-500" />
              </button>
            )}

            <p className="text-[11px] text-[var(--text-muted)]">
              Google OAuth 2.0 &bull; Grants access only to manage your Gmail mailbox
            </p>
          </div>

          {/* Feature Pills (Labels Only) */}
          <div className="pt-4 border-t border-[var(--glass-border)] flex flex-wrap items-center justify-center gap-2">
            {CAPABILITIES.map((cap) => (
              <span
                key={cap.label}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-surface text-xs font-medium text-[var(--text-secondary)]"
              >
                <cap.icon className="w-3.5 h-3.5 text-nexora-electric" />
                <span>{cap.label}</span>
              </span>
            ))}
          </div>
        </GlassPanel>
      </main>

      {/* Minimal Footer */}
      <footer className="py-5 px-6 text-center text-xs text-[var(--text-muted)] flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6">
        <p>&copy; {new Date().getFullYear()} NEXORA MAIL</p>
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-[var(--text-primary)] underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-[var(--text-primary)] underline">
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
}
