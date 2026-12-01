import React, { useEffect } from 'react';
import { Shield, Zap, Lock, Mail, ArrowRight, Sun, Moon, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { GlassPanel, GlassCard, GlassButton } from '../components/glass';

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
      {/* Floating Top Navigation */}
      <div className="sticky top-0 z-30 px-4 sm:px-8 lg:px-14 pt-3 sm:pt-4">
        <GlassPanel
          as="header"
          className="max-w-6xl mx-auto h-14 px-4 sm:px-5 flex items-center justify-between gap-3 rounded-[20px]"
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
            <nav className="hidden md:flex items-center gap-4 text-xs font-medium text-[var(--text-secondary)] mr-1">
              <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">
                Features
              </a>
              <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">
                Privacy Policy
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

            {isAuthenticated ? (
              <>
                <span className="hidden lg:inline text-xs text-[var(--text-muted)]">
                  {user?.email}
                </span>
                <GlassButton variant="primary" size="sm" onClick={() => navigate('/dashboard')}>
                  <span>Open Inbox</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </GlassButton>
                <GlassButton size="sm" onClick={logout}>
                  Sign Out
                </GlassButton>
              </>
            ) : (
              <GlassButton
                variant="primary"
                size="sm"
                onClick={loginWithGoogle}
                disabled={loading}
              >
                <span>Sign in with Google</span>
              </GlassButton>
            )}
          </div>
        </GlassPanel>
      </div>

      {/* Hero Section */}
      <main className="flex-1 max-w-5xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-20 flex flex-col items-center text-center animate-glass-enter">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-ai-accent text-nexora-electric dark:text-indigo-300 font-medium text-xs mb-6">
          <Sparkles className="w-3.5 h-3.5 text-nexora-violet" />
          <span>Google OAuth 2.0 &bull; Gmail API v1 &bull; Local WebGPU AI</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold tracking-tight max-w-3xl leading-[1.1] text-[var(--text-primary)]">
          A refined Liquid Glass workspace for Gmail.
        </h1>

        <p className="mt-5 text-sm sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          Read conversations cleanly, draft with private on-device AI, schedule future delivery, and manage your Gmail mailbox securely without clutter.
        </p>

        <div className="mt-9">
          {isAuthenticated ? (
            <GlassButton variant="primary" size="lg" onClick={() => navigate('/dashboard')}>
              <Mail className="w-4 h-4" />
              <span>Go to Inbox ({user?.email})</span>
              <ArrowRight className="w-4 h-4" />
            </GlassButton>
          ) : (
            <GlassButton
              variant="primary"
              size="lg"
              onClick={loginWithGoogle}
              disabled={loading}
            >
              <Mail className="w-4 h-4" />
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4" />
            </GlassButton>
          )}
        </div>

        {/* Architectural Pillars */}
        <div className="mt-16 sm:mt-20 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 w-full text-left">
          <GlassCard interactive>
            <div className="w-9 h-9 rounded-xl bg-nexora-electric/15 text-nexora-electric flex items-center justify-center mb-3.5">
              <Zap className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-display font-semibold text-[var(--text-primary)] mb-1.5">
              Direct Gmail API Sync
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              Every folder, draft, label, search query, and bulk action syncs directly with your real Gmail account.
            </p>
          </GlassCard>

          <GlassCard interactive>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mb-3.5">
              <Lock className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-display font-semibold text-[var(--text-primary)] mb-1.5">
              AES-256-GCM Token Security
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              OAuth credentials are encrypted server-side alongside HTTP-only sessions without third-party exposure.
            </p>
          </GlassCard>

          <GlassCard interactive accent="ai">
            <div className="w-9 h-9 rounded-xl glass-btn-ai text-white flex items-center justify-center mb-3.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-display font-semibold text-[var(--text-primary)] mb-1.5">
              On-Device AI &amp; Sanitization
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              WebGPU drafting stays in your browser while HTML bodies are DOMPurify-sanitized before rendering.
            </p>
          </GlassCard>
        </div>

        {/* Google Data Transparency */}
        <GlassPanel
          as="section"
          id="how-it-works"
          className="mt-14 w-full text-left p-6 sm:p-8 rounded-[22px] space-y-5"
        >
          <div className="space-y-2">
            <h2 className="text-lg sm:text-xl font-display font-bold text-[var(--text-primary)]">
              About NEXORA MAIL &amp; Google Data Transparency
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              NEXORA MAIL provides a focused workspace over your Gmail mailbox. Users can browse Inbox, Starred, Important, Sent, Drafts, Archive, Spam, Trash, and custom labels, reply or forward threads, stream attachments safely, and schedule sends via the official Gmail API.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm text-[var(--text-muted)]">
            <div className="space-y-1.5">
              <h3 className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-nexora-electric" />
                <span>Requested OAuth Permissions</span>
              </h3>
              <p>
                NEXORA MAIL requests <code>openid</code>, <code>userinfo.email</code>,{' '}
                <code>userinfo.profile</code>, and <code>gmail.modify</code> solely so you can read, compose, send, label, archive, and trash messages inside the app.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-semibold text-[var(--text-primary)]">
                Compliance &amp; Privacy Policy
              </h3>
              <p>
                We never store inbox bodies, sell data, or send emails to external AI APIs. Review our{' '}
                <Link to="/privacy" className="text-nexora-electric underline font-medium">
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link to="/terms" className="text-nexora-electric underline font-medium">
                  Terms of Service
                </Link>{' '}
                before signing in.
              </p>
            </div>
          </div>
        </GlassPanel>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--glass-border)] py-6 px-6 text-center text-xs text-[var(--text-muted)] flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6">
        <p>&copy; {new Date().getFullYear()} NEXORA MAIL &bull; Gmail API Client</p>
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
