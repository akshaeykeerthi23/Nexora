import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { GlassButton } from '../glass';

/**
 * Explicit opt-in prompt before any private email or draft content is sent to Cloud AI.
 */
export default function AIPrivacyConsentBanner({
  onAllowCloud,
  onUseBasic,
  onDismiss,
  busy = false
}) {
  const [saving, setSaving] = useState(false);

  const handleAllow = async () => {
    setSaving(true);
    try {
      await onAllowCloud?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-3 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] space-y-2 text-xs animate-glass-enter">
      <div className="flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
        <div className="space-y-1 text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">
            Confirm Cloud AI access for private email text
          </p>
          <p className="leading-relaxed">
            Sending real message or draft text to Free Cloud AI requires your consent. Only a shortened plain-text snippet is sent — never attachments or OAuth credentials.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {onUseBasic && (
          <GlassButton size="xs" onClick={onUseBasic} disabled={saving || busy}>
            Use Offline Basic
          </GlassButton>
        )}
        {onDismiss && !onUseBasic && (
          <GlassButton size="xs" onClick={onDismiss} disabled={saving || busy}>
            Cancel
          </GlassButton>
        )}
        <GlassButton
          variant="primary"
          size="xs"
          onClick={handleAllow}
          disabled={saving || busy}
        >
          {saving ? 'Saving...' : 'Allow & Continue'}
        </GlassButton>
      </div>
    </div>
  );
}
