import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import { GlassPanel, GlassButton } from '../components/glass';

export default function NotFoundPage() {
  return (
    <div className="nexora-ambient-bg min-h-screen flex items-center justify-center p-6 text-center">
      <GlassPanel
        intensity="strong"
        className="max-w-md w-full rounded-[22px] p-8 space-y-4 animate-glass-enter"
      >
        <div className="w-12 h-12 rounded-2xl glass-ai-accent text-nexora-electric flex items-center justify-center mx-auto">
          <Mail className="w-6 h-6" />
        </div>
        <h1 className="text-3xl font-display font-bold text-[var(--text-primary)]">404</h1>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Page Not Found</h2>
        <p className="text-xs text-[var(--text-muted)]">
          The page you requested does not exist or has been moved.
        </p>
        <Link to="/dashboard" className="inline-block">
          <GlassButton variant="primary" size="sm">
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Inbox</span>
          </GlassButton>
        </Link>
      </GlassPanel>
    </div>
  );
}
