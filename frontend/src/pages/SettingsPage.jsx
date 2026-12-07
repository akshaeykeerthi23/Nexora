import React, { useState, useEffect } from 'react';
import {
  Sun,
  Moon,
  Monitor,
  Save,
  LogOut,
  Mail,
  Bell,
  Sliders,
  UserCheck,
  Sparkles,
  Cpu,
  HardDrive,
  Trash2,
  ShieldCheck,
  Cloud
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAI } from '../context/AIContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import settingsService from '../services/settingsService';
import AIModelStatus from '../components/ai/AIModelStatus';
import { formatFileSize } from '../utils/dateFormatter';
import {
  GlassCard,
  GlassButton,
  GlassInput,
  GlassTextarea,
  GlassSelect,
  glassCx
} from '../components/glass';

export default function SettingsPage() {
  const { user, mailboxProfile, loginWithGoogle, disconnect, logout, settings, setSettings } = useAuth();
  const {
    aiEnabled,
    localAiEnabled,
    cloudAiEnabled,
    cloudAiConsent,
    selectedModelId,
    models,
    webgpu,
    capabilities,
    compatibility,
    cloudStatus,
    storageEstimate,
    cached,
    updateAISettings,
    clearCachedModel,
    clearAllCachedModels
  } = useAI();
  const { theme, setTheme } = useTheme();
  const { success, error } = useToast();

  const [signature, setSignature] = useState(settings?.signature || '');
  const [emailsPerPage, setEmailsPerPage] = useState(settings?.emailsPerPage || 25);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(Boolean(settings?.sidebarCollapsed));
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    settings?.notificationsEnabled !== undefined ? Boolean(settings.notificationsEnabled) : true
  );
  const [timezone, setTimezone] = useState(
    settings?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setSignature(settings.signature || '');
      setEmailsPerPage(settings.emailsPerPage || 25);
      setSidebarCollapsed(Boolean(settings.sidebarCollapsed));
      if (settings.notificationsEnabled !== undefined) {
        setNotificationsEnabled(Boolean(settings.notificationsEnabled));
      }
      if (settings.timezone) {
        setTimezone(settings.timezone);
      }
    }
  }, [settings]);

  const persistSettings = async (patch) => {
    setSaving(true);
    try {
      const res = await settingsService.updateSettings(patch);
      if (res?.settings) {
        setSettings(res.settings);
        success('Settings saved.');
      }
    } catch (err) {
      error(err.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeChange = (nextTheme) => {
    localStorage.setItem('nexora_theme_manual', '1');
    setTheme(nextTheme);
    persistSettings({ theme: nextTheme });
  };

  const handleNotificationsToggle = async () => {
    const nextVal = !notificationsEnabled;
    if (nextVal && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    setNotificationsEnabled(nextVal);
    persistSettings({ notificationsEnabled: nextVal });
  };

  const handleSidebarDefaultToggle = () => {
    const nextVal = !sidebarCollapsed;
    setSidebarCollapsed(nextVal);
    persistSettings({ sidebarCollapsed: nextVal });
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-5 pb-10 animate-glass-enter">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[var(--text-primary)]">
            Settings
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Connected mailbox, appearance, writing assistant, and preferences.
          </p>
        </div>

        {/* 1. Account & Connected Mailbox */}
        <GlassCard as="section" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-nexora-electric/15 text-nexora-electric flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-display font-semibold text-[var(--text-primary)]">
                  Account & Connected Mailbox
                </h2>
                <p className="text-xs text-[var(--text-muted)]">Google Mail</p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Connected
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl glass-surface">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={
                  user?.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    user?.displayName || user?.email || 'U'
                  )}&background=6D7CFF&color=fff`
                }
                alt={user?.displayName || 'Profile'}
                className="w-11 h-11 rounded-full object-cover ring-1 ring-[var(--glass-border)] flex-shrink-0"
              />
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                  {user?.displayName || 'Google User'}
                </p>
                <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
                {mailboxProfile && (
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                    {mailboxProfile.messagesTotal?.toLocaleString()} messages &bull;{' '}
                    {mailboxProfile.threadsTotal?.toLocaleString()} threads
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <GlassButton variant="primary" size="sm" onClick={loginWithGoogle}>
                Switch Account
              </GlassButton>
              <GlassButton size="sm" onClick={logout}>
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </GlassButton>
              <GlassButton variant="danger" size="sm" onClick={disconnect}>
                Disconnect
              </GlassButton>
            </div>
          </div>
        </GlassCard>

        {/* 2. Email Preferences */}
        <GlassCard as="section" className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl glass-surface text-[var(--text-secondary)] flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-display font-semibold text-[var(--text-primary)]">
                Email Preferences
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Page size, timezone, and outgoing signature.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Messages per page
              </label>
              <GlassSelect
                value={emailsPerPage}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEmailsPerPage(val);
                  persistSettings({ emailsPerPage: val });
                }}
              >
                <option value={10}>10 messages</option>
                <option value={25}>25 messages</option>
                <option value={50}>50 messages</option>
              </GlassSelect>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Timezone
              </label>
              <GlassInput
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                onBlur={() => persistSettings({ timezone })}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--glass-border)]">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Email Signature
            </label>
            <GlassTextarea
              rows={3}
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="Optional signature appended to new emails..."
            />
            <div className="flex justify-end">
              <GlassButton
                variant="primary"
                size="sm"
                onClick={() => persistSettings({ signature })}
                disabled={saving}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save'}</span>
              </GlassButton>
            </div>
          </div>
        </GlassCard>

        {/* 3. Appearance & Notifications */}
        <GlassCard as="section" className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl glass-surface text-[var(--text-secondary)] flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-display font-semibold text-[var(--text-primary)]">
                Appearance & Notifications
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Theme, navigation rail density, and alerts.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">Theme</p>
              <p className="text-xs text-[var(--text-muted)]">Light, dark, or match OS</p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-2xl glass-surface self-start sm:self-auto">
              {[
                { id: 'light', label: 'Light', icon: Sun, iconClass: 'text-amber-500' },
                { id: 'dark', label: 'Dark', icon: Moon, iconClass: 'text-indigo-400' },
                { id: 'system', label: 'System', icon: Monitor, iconClass: '' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleThemeChange(t.id)}
                  className={glassCx(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
                    theme === t.id
                      ? 'glass-btn-primary text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <t.icon className={glassCx('w-3.5 h-3.5', theme !== t.id && t.iconClass)} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[var(--glass-border)]">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">Compact sidebar</p>
              <p className="text-xs text-[var(--text-muted)]">
                Collapse the left navigation to icons by default.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={sidebarCollapsed}
              onClick={handleSidebarDefaultToggle}
              className={glassCx(
                'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                sidebarCollapsed ? 'bg-nexora-electric' : 'bg-slate-400/40'
              )}
            >
              <span
                className={glassCx(
                  'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                  sidebarCollapsed ? 'translate-x-[18px]' : 'translate-x-1'
                )}
              />
            </button>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[var(--glass-border)]">
            <div className="flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-[var(--text-muted)] mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Browser new-mail notifications
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Desktop alert when unread count increases.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={notificationsEnabled}
              onClick={handleNotificationsToggle}
              className={glassCx(
                'relative inline-flex h-5 w-9 items-center rounded-full transition-colors flex-shrink-0',
                notificationsEnabled ? 'bg-nexora-electric' : 'bg-slate-400/40'
              )}
            >
              <span
                className={glassCx(
                  'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                  notificationsEnabled ? 'translate-x-[18px]' : 'translate-x-1'
                )}
              />
            </button>
          </div>
        </GlassCard>

        {/* 4. Nexora AI (3-Layer Privacy-First Hybrid AI) */}
        <GlassCard as="section" accent="ai" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl glass-btn-ai text-white flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-display font-semibold text-[var(--text-primary)]">
                  Nexora AI &amp; Privacy
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Free 3-layer assistant: optional local AI, free-tier cloud AI, and offline templates.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={aiEnabled}
              onClick={() => updateAISettings({ aiEnabled: !aiEnabled })}
              className={glassCx(
                'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                aiEnabled ? 'bg-nexora-violet' : 'bg-slate-400/40'
              )}
              aria-label="Enable Nexora AI"
            >
              <span
                className={glassCx(
                  'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                  aiEnabled ? 'translate-x-[18px]' : 'translate-x-1'
                )}
              />
            </button>
          </div>

          <AIModelStatus />

          {/* Layer 2: Free Cloud AI & Email Privacy Consent */}
          <div className="p-3.5 rounded-2xl glass-surface space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Cloud className="w-4 h-4 text-nexora-electric mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Free Cloud AI ({cloudStatus?.configured && cloudStatus?.adminEnabled ? `${cloudStatus.userRemaining ?? cloudStatus.userDailyLimit}/${cloudStatus.userDailyLimit} daily remaining` : cloudStatus?.adminEnabled === false ? 'Disabled by admin' : 'Not configured'})
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Lightweight server-side free-tier generation with automatic fallback when quota runs out.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={cloudAiEnabled}
                onClick={() => updateAISettings({ cloudAiEnabled: !cloudAiEnabled })}
                className={glassCx(
                  'relative inline-flex h-5 w-9 items-center rounded-full transition-colors flex-shrink-0',
                  cloudAiEnabled ? 'bg-nexora-electric' : 'bg-slate-400/40'
                )}
                aria-label="Enable Free Cloud AI"
              >
                <span
                  className={glassCx(
                    'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                    cloudAiEnabled ? 'translate-x-[18px]' : 'translate-x-1'
                  )}
                />
              </button>
            </div>

            <div className="pt-2.5 border-t border-[var(--glass-border)] flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Allow Cloud AI for incoming email summaries &amp; draft rewrites
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Private Gmail content, attachments, and OAuth tokens are never sent automatically or logged. When enabled, only shortened plain text is forwarded on explicit AI actions.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={cloudAiConsent}
                onClick={() => updateAISettings({ cloudAiConsent: !cloudAiConsent })}
                className={glassCx(
                  'relative inline-flex h-5 w-9 items-center rounded-full transition-colors flex-shrink-0',
                  cloudAiConsent ? 'bg-emerald-500' : 'bg-slate-400/40'
                )}
                aria-label="Allow Cloud AI for private email content"
              >
                <span
                  className={glassCx(
                    'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                    cloudAiConsent ? 'translate-x-[18px]' : 'translate-x-1'
                  )}
                />
              </button>
            </div>
          </div>

          {/* Layer 3: Optional Browser-Local AI */}
          <div className="p-3.5 rounded-2xl glass-surface space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Optional Browser-Local AI (Opt-In)
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Runs quantized models inside your browser — never downloads automatically or blocks your inbox.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={localAiEnabled}
                onClick={() => updateAISettings({ localAiEnabled: !localAiEnabled })}
                className={glassCx(
                  'relative inline-flex h-5 w-9 items-center rounded-full transition-colors flex-shrink-0',
                  localAiEnabled ? 'bg-nexora-violet' : 'bg-slate-400/40'
                )}
                aria-label="Enable Optional Local AI"
              >
                <span
                  className={glassCx(
                    'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                    localAiEnabled ? 'translate-x-[18px]' : 'translate-x-1'
                  )}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Optional Local Model (Name &amp; Download Size)
                </label>
                <GlassSelect
                  value={selectedModelId}
                  onChange={(e) => updateAISettings({ aiModelId: e.target.value })}
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.approxDownload} • {m.runtime === 'transformers-wasm' ? 'CPU/WASM' : 'WebGPU'})
                    </option>
                  ))}
                </GlassSelect>
              </div>

              <div className="p-3 rounded-xl glass-surface text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                  <Cpu className="w-3.5 h-3.5 text-nexora-violet" />
                  <span>
                    WebGPU: {webgpu?.supported ? 'Ready' : webgpu ? 'Unavailable' : 'Checking...'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  CPU/WASM: {capabilities?.cpuWasmReasonable ? 'Eligible' : 'Restricted on low-spec hardware'}
                  {capabilities?.deviceMemoryGB ? ` • ${capabilities.deviceMemoryGB} GB RAM` : ''}
                  {capabilities?.hardwareConcurrency ? ` • ${capabilities.hardwareConcurrency} cores` : ''}
                </p>
                {compatibility && !compatibility.compatible && (
                  <p className="text-[11px] text-amber-500">{compatibility.warning}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--glass-border)] text-xs">
              <div className="flex items-center gap-2 text-[var(--text-muted)]">
                <HardDrive className="w-4 h-4 flex-shrink-0" />
                <span>
                  {cached ? 'Cached in browser storage' : 'Not downloaded'}
                  {storageEstimate ? ` • ${formatFileSize(storageEstimate.usageBytes)} used` : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <GlassButton size="xs" onClick={() => clearCachedModel()}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Selected</span>
                </GlassButton>
                <GlassButton variant="danger" size="xs" onClick={() => clearAllCachedModels()}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All Models</span>
                </GlassButton>
              </div>
            </div>
          </div>
        </GlassCard>

      </div>
    </div>
  );
}
