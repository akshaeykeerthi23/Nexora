import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { GlassPanel } from '../components/glass';

export default function TermsPage() {
  return (
    <div className="nexora-ambient-bg min-h-screen flex flex-col">
      <div className="sticky top-0 z-20 px-4 sm:px-10 pt-3 sm:pt-4">
        <GlassPanel
          as="header"
          className="max-w-4xl mx-auto h-14 px-4 sm:px-5 flex items-center justify-between rounded-[20px]"
        >
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/nexora-icon.png" alt="Nexora Mail" className="w-7 h-7 object-contain" />
            <span className="font-display font-bold text-sm tracking-tight text-[var(--text-primary)]">
              NEXORA MAIL
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-nexora-electric"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </GlassPanel>
      </div>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-10 py-8 sm:py-10">
        <GlassPanel className="p-6 sm:p-9 rounded-[22px] space-y-8 text-sm text-[var(--text-secondary)] leading-relaxed animate-glass-enter">
          <div className="space-y-2 border-b border-[var(--glass-border)] pb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-nexora-electric">
              <FileText className="w-3.5 h-3.5" />
              <span>Service Agreement</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[var(--text-primary)] tracking-tight">
              Terms of Service — Nexora Mail
            </h1>
            <p className="text-xs text-[var(--text-muted)]">Effective Date: November 26, 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              1. Acceptance of Terms
            </h2>
            <p>
              By connecting your Google account and using <strong>Nexora Mail</strong>, you agree to use the application solely for lawful email communication in compliance with Google&apos;s Terms of Service and applicable laws.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              2. Service Availability
            </h2>
            <p>
              Nexora Mail is provided &ldquo;as is&rdquo; as a web client interface to the official Google Gmail API. Availability depends on Google API quotas, network connectivity, and hosting infrastructure.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              3. User Responsibilities
            </h2>
            <p>
              You are responsible for maintaining the security of your Google account and for any messages composed or sent through your connected mailbox.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              4. Contact
            </h2>
            <p>
              Questions regarding these terms may be sent to{' '}
              <a href="mailto:akshaey2007@gmail.com" className="text-nexora-electric underline">
                akshaey2007@gmail.com
              </a>
              .
            </p>
          </section>
        </GlassPanel>
      </main>
    </div>
  );
}
