import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import { GlassPanel } from '../components/glass';

export default function PrivacyPolicyPage() {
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
              <Shield className="w-3.5 h-3.5" />
              <span>Legal &amp; Data Privacy</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[var(--text-primary)] tracking-tight">
              Privacy Policy — Nexora Mail
            </h1>
            <p className="text-xs text-[var(--text-muted)]">Effective Date: November 26, 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              1. Information We Access
            </h2>
            <p>
              When you sign in to <strong>Nexora Mail</strong> using Google OAuth 2.0, we request access only to the minimum scopes required to operate the email client:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li><code>openid</code>, <code>userinfo.email</code>, and <code>userinfo.profile</code>: to display your name, email address, and profile avatar.</li>
              <li><code>https://www.googleapis.com/auth/gmail.modify</code>: to read, compose, send, search, label, star, archive, draft, and move messages to or from Trash on your behalf.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              2. How We Use &amp; Store Your Data
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Gmail Is the Source of Truth:</strong> Nexora Mail does not permanently store your incoming inbox messages or email attachments in our database or on server disk. If you explicitly confirm and queue a <strong>Scheduled Email</strong>, only that scheduled draft payload (recipient, subject, body, schedule timestamp, timezone) is saved in MongoDB until sent via the Gmail API or deleted.</li>
              <li><strong>On-Device Browser AI (Zero Paid External AI APIs):</strong> AI writing, rewriting, and smart-reply generation run locally inside your browser via WebLLM / WebGPU. Your email content is never forwarded to external OpenAI, Gemini, or Claude servers or used to train models.</li>
              <li><strong>Encrypted Credentials:</strong> OAuth tokens are encrypted at rest using AES-256-GCM and are stored strictly server-side alongside HTTP-only session cookies.</li>
              <li><strong>No Third-Party Sharing or Ads:</strong> We never sell, rent, share, or use your Gmail content for advertising, data brokering, or training AI/ML models.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              3. Google API Services User Data Policy (Limited Use)
            </h2>
            <p>
              Nexora Mail&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-nexora-electric underline"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              4. Revoking Access &amp; Data Deletion
            </h2>
            <p>
              You may disconnect your account at any time via <strong>Settings &rarr; Disconnect</strong> inside Nexora Mail (which removes stored tokens from our database) or revoke permissions directly from your{' '}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-nexora-electric underline"
              >
                Google Account Third-Party Access
              </a>{' '}
              page.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-display font-semibold text-[var(--text-primary)]">
              5. Contact
            </h2>
            <p>
              For questions regarding privacy or data handling, contact the developer at{' '}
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
