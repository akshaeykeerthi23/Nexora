import React from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, HelpCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GlassPanel, GlassCard, GlassButton } from '../components/glass';

export default function AuthErrorPage() {
  const [searchParams] = useSearchParams();
  const errorParam = searchParams.get('error') || 'unknown_error';
  const { loginWithGoogle } = useAuth();

  return (
    <div className="nexora-ambient-bg min-h-screen flex items-center justify-center p-5">
      <GlassPanel
        intensity="strong"
        className="max-w-md w-full rounded-[22px] p-6 sm:p-8 space-y-5 animate-glass-enter"
      >
        <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>

        <div className="text-center space-y-2">
          <h1 className="text-lg font-display font-bold text-[var(--text-primary)]">
            Google Sign-In Failed
          </h1>
          <p className="text-xs font-mono bg-red-500/10 border border-red-500/25 text-red-500 px-3 py-2 rounded-xl break-all">
            {errorParam}
          </p>
        </div>

        <GlassCard className="text-xs space-y-2 text-[var(--text-secondary)] leading-relaxed">
          <div className="font-semibold flex items-center gap-1.5 text-[var(--text-primary)]">
            <HelpCircle className="w-4 h-4 text-nexora-electric" />
            <span>Troubleshooting</span>
          </div>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <strong>Test User Access:</strong> Add your Gmail under Google Cloud OAuth <em>Audience &rarr; Test users</em> or publish the app.
            </li>
            <li>
              <strong>Redirect URI:</strong> Verify callback URL matches <code>GOOGLE_REDIRECT_URI</code>.
            </li>
            <li>
              <strong>Cancelled Authorization:</strong> Retry and grant Gmail permissions on consent.
            </li>
          </ul>
        </GlassCard>

        <div className="space-y-2.5">
          <GlassButton variant="primary" className="w-full" onClick={loginWithGoogle}>
            <RefreshCw className="w-4 h-4" />
            <span>Try Signing In Again</span>
          </GlassButton>

          <div className="text-center pt-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Home</span>
            </Link>
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}
