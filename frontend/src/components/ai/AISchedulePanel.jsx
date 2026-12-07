import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Loader2, X, CalendarClock } from 'lucide-react';
import { useAI } from '../../context/AIContext';
import { useAuth } from '../../context/AuthContext';
import { useEmails } from '../../context/EmailContext';
import { useToast } from '../../context/ToastContext';
import { interpretNaturalScheduleInstruction, plainTextToSafeHtml } from '../../services/ai/aiWritingService';
import {
  formatScheduledDateTime,
  parseNaturalScheduleText,
  zonedWallClockToUtc
} from '../../services/ai/nlDateParser';
import schedulingService from '../../services/scheduling/schedulingService';
import { GlassPanel, GlassButton, GlassInput, GlassTextarea, GlassSelect } from '../glass';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Australia/Sydney'
];

function stripHtmlForPreview(html = '') {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
}

export default function AISchedulePanel({ initialDraft = {}, onScheduled, onCancel }) {
  const aiState = useAI();
  const { settings } = useAuth();
  const { refreshScheduledCount } = useEmails();
  const { success, error } = useToast();

  const detectedTz =
    settings?.timezone && settings.timezone !== 'UTC'
      ? settings.timezone
      : (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC') ||
        'UTC';

  const [instruction, setInstruction] = useState('');
  const [recipient, setRecipient] = useState(initialDraft.to || '');
  const [cc, setCc] = useState(initialDraft.cc || '');
  const [bcc, setBcc] = useState(initialDraft.bcc || '');
  const [subject, setSubject] = useState(initialDraft.subject || '');
  const [bodyHtml, setBodyHtml] = useState(initialDraft.bodyHtml || '');
  const [bodyText, setBodyText] = useState(
    initialDraft.bodyText || stripHtmlForPreview(initialDraft.bodyHtml)
  );
  const [timezone, setTimezone] = useState(detectedTz);
  const [localDate, setLocalDate] = useState('');
  const [localTime, setLocalTime] = useState('');
  const [parsedPreview, setParsedPreview] = useState(null);
  const [interpreting, setInterpreting] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [parseError, setParseError] = useState('');

  useEffect(() => {
    if (initialDraft.to !== undefined) setRecipient(initialDraft.to || '');
    if (initialDraft.cc !== undefined) setCc(initialDraft.cc || '');
    if (initialDraft.bcc !== undefined) setBcc(initialDraft.bcc || '');
    if (initialDraft.subject !== undefined) setSubject(initialDraft.subject || '');
    if (initialDraft.bodyHtml !== undefined) {
      setBodyHtml(initialDraft.bodyHtml || '');
      if (!initialDraft.bodyText) {
        setBodyText(stripHtmlForPreview(initialDraft.bodyHtml));
      }
    }
    if (initialDraft.bodyText !== undefined) {
      setBodyText(initialDraft.bodyText || '');
    }
  }, [initialDraft.to, initialDraft.cc, initialDraft.bcc, initialDraft.subject, initialDraft.bodyHtml, initialDraft.bodyText]);

  const interpretInstructionText = async () => {
    const clean = instruction.trim();
    if (!clean) return null;

    setInterpreting(true);
    setParseError('');
    try {
      const res = await interpretNaturalScheduleInstruction({
        instruction: clean,
        timezone,
        existingDraft: { to: recipient, subject, body: bodyText },
        aiState,
        useModelIfReady: true
      });

      const resolvedRecipient = recipient || res.extracted?.recipientEmail || '';
      const resolvedSubject = subject || res.extracted?.subject || '';
      const resolvedBody = bodyText || res.extracted?.body || '';

      if (res.extracted?.recipientEmail && !recipient) setRecipient(res.extracted.recipientEmail);
      if (res.extracted?.subject && !subject) setSubject(res.extracted.subject);
      if (res.extracted?.body && !bodyText) {
        setBodyText(res.extracted.body);
        setBodyHtml(plainTextToSafeHtml(res.extracted.body));
      }

      if (!res.schedule.success) {
        setParseError(res.schedule.error);
        setParsedPreview(null);
        return null;
      }

      setLocalDate(res.schedule.localDateInput);
      setLocalTime(res.schedule.localTimeInput);
      setParsedPreview(res.schedule);

      return {
        localDate: res.schedule.localDateInput,
        localTime: res.schedule.localTimeInput,
        recipient: resolvedRecipient,
        subject: resolvedSubject,
        bodyText: resolvedBody
      };
    } catch (err) {
      setParseError(err?.message || 'Unable to parse schedule.');
      return null;
    } finally {
      setInterpreting(false);
    }
  };

  const handleReviewSchedule = async () => {
    setParseError('');

    let effectiveDate = localDate;
    let effectiveTime = localTime;
    let effectiveRecipient = recipient;

    if ((!effectiveDate || !effectiveTime) && instruction.trim()) {
      const parsed = await interpretInstructionText();
      if (!parsed) return;
      effectiveDate = parsed.localDate;
      effectiveTime = parsed.localTime;
      effectiveRecipient = parsed.recipient;
    }

    if (!effectiveRecipient.trim() || !effectiveRecipient.includes('@')) {
      setParseError('Enter a valid recipient email.');
      return;
    }

    if (!effectiveDate || !effectiveTime) {
      setParseError('Choose a date and time (or enter e.g. "tomorrow at 9 AM").');
      return;
    }

    const dateParts = effectiveDate.split('-').map(Number);
    const timeParts = effectiveTime.split(':').map(Number);
    if (dateParts.length !== 3 || timeParts.length < 2) {
      setParseError('Invalid date or time.');
      return;
    }

    const utc = zonedWallClockToUtc(
      {
        year: dateParts[0],
        month: dateParts[1],
        day: dateParts[2],
        hour: timeParts[0],
        minute: timeParts[1]
      },
      timezone
    );

    if (utc.getTime() <= Date.now()) {
      setParseError('Scheduled time must be in the future.');
      return;
    }

    setParsedPreview({
      ...formatScheduledDateTime(utc, timezone),
      timezone,
      ambiguous: parsedPreview?.ambiguous,
      ambiguityReason: parsedPreview?.ambiguityReason
    });
    setConfirmStep(true);
  };

  const handleConfirmSchedule = async () => {
    setSubmitting(true);
    setParseError('');
    try {
      const finalHtml = bodyHtml || plainTextToSafeHtml(bodyText);
      const res = await schedulingService.createScheduledEmail({
        recipient: recipient.trim(),
        cc: cc.trim(),
        bcc: bcc.trim(),
        subject: subject.trim() || '(No Subject)',
        body: finalHtml,
        localDate,
        localTime,
        timezone,
        naturalLanguageInput: instruction.trim()
      });

      success(res?.message || 'Email scheduled.');
      refreshScheduledCount();
      setConfirmStep(false);
      setInstruction('');
      if (onScheduled) onScheduled(res?.scheduledEmail);
    } catch (err) {
      const msg = err?.message || 'Failed to schedule email.';
      setParseError(msg);
      error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const tzOptions = COMMON_TIMEZONES.includes(detectedTz)
    ? COMMON_TIMEZONES
    : [detectedTz, ...COMMON_TIMEZONES];

  const liveScheduleSummary = (() => {
    if (parsedPreview) {
      return `${parsedPreview.dateLabel} at ${parsedPreview.timeLabel}`;
    }
    if (localDate && localTime) {
      const dp = localDate.split('-').map(Number);
      const tp = localTime.split(':').map(Number);
      if (dp.length === 3 && tp.length >= 2) {
        const dt = zonedWallClockToUtc(
          { year: dp[0], month: dp[1], day: dp[2], hour: tp[0], minute: tp[1] },
          timezone
        );
        if (!Number.isNaN(dt.getTime())) {
          const fmt = formatScheduledDateTime(dt, timezone);
          return `${fmt.dateLabel} at ${fmt.timeLabel}`;
        }
      }
    }
    return '';
  })();

  const previewDateSummary = liveScheduleSummary || `${localDate} ${localTime}`;

  return (
    <GlassPanel intensity="subtle" className="p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-nexora-electric" />
          <span className="text-xs font-display font-semibold text-[var(--text-primary)]">
            Schedule Send
          </span>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!confirmStep ? (
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <GlassInput
              type="text"
              value={instruction}
              onChange={(e) => {
                const val = e.target.value;
                setInstruction(val);
                const live = parseNaturalScheduleText(val, { timezone });
                if (live.success) {
                  setLocalDate(live.localDateInput);
                  setLocalTime(live.localTimeInput);
                  setParsedPreview(live);
                  setParseError('');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  interpretInstructionText();
                }
              }}
              placeholder='When (e.g. "tomorrow at 9 AM" or "6:52 pm")'
              className="flex-1 py-1.5 text-xs"
            />
            <GlassButton
              variant="glass"
              size="xs"
              onClick={interpretInstructionText}
              disabled={interpreting || !instruction.trim()}
            >
              {interpreting ? '...' : 'Parse'}
            </GlassButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <GlassInput
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="To (email)"
              className="py-1.5 text-xs"
            />
            <GlassInput
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="py-1.5 text-xs"
            />
          </div>

          {!initialDraft.bodyHtml && (
            <GlassTextarea
              rows={3}
              value={bodyText}
              onChange={(e) => {
                setBodyText(e.target.value);
                setBodyHtml(plainTextToSafeHtml(e.target.value));
              }}
              placeholder="Message..."
              className="p-2.5 text-xs"
            />
          )}

          <div className="grid grid-cols-3 gap-2">
            <GlassInput
              type="date"
              value={localDate}
              onChange={(e) => {
                setLocalDate(e.target.value);
                setParsedPreview(null);
              }}
              className="px-2 py-1.5 text-xs"
              aria-label="Date"
            />
            <GlassInput
              type="time"
              value={localTime}
              onChange={(e) => {
                setLocalTime(e.target.value);
                setParsedPreview(null);
              }}
              className="px-2 py-1.5 text-xs"
              aria-label="Time"
            />
            <GlassSelect
              value={timezone}
              onChange={(e) => {
                setTimezone(e.target.value);
                setParsedPreview(null);
              }}
              className="px-2 py-1.5 text-xs"
              aria-label="Timezone"
            >
              {tzOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </GlassSelect>
          </div>

          {liveScheduleSummary && !parseError && (
            <div className="space-y-1.5">
              <div className="px-3 py-1.5 rounded-xl bg-nexora-electric/12 border border-nexora-electric/25 text-[11px] text-nexora-electric dark:text-indigo-300 font-medium">
                {liveScheduleSummary} ({timezone})
              </div>
              {parsedPreview?.ambiguous && parsedPreview?.ambiguityReason && (
                <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-600 dark:text-amber-300">
                  {parsedPreview.ambiguityReason}
                </div>
              )}
            </div>
          )}

          {parsedPreview?.ambiguous && parsedPreview?.ambiguityReason && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-600 dark:text-amber-300">
              Confirmation check: {parsedPreview.ambiguityReason}
            </div>
          )}

          {parseError && (
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-500 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          <div className="flex justify-end">
            <GlassButton
              variant="primary"
              size="sm"
              onClick={handleReviewSchedule}
              disabled={interpreting}
            >
              {interpreting ? 'Parsing...' : 'Review'}
            </GlassButton>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 text-xs animate-glass-enter">
          <div className="p-3 rounded-2xl glass-surface space-y-1.5">
            <div>
              <span className="text-[var(--text-muted)]">To: </span>
              <span className="font-medium text-[var(--text-primary)]">{recipient}</span>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">When: </span>
              <span className="font-medium text-nexora-electric dark:text-indigo-300">
                {previewDateSummary} ({timezone})
              </span>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Subject: </span>
              <span className="font-medium text-[var(--text-primary)]">
                {subject || '(No Subject)'}
              </span>
            </div>
            {bodyText && (
              <p className="pt-1.5 border-t border-[var(--glass-border)] text-[var(--text-secondary)] line-clamp-3 whitespace-pre-wrap">
                {bodyText}
              </p>
            )}
          </div>

          {parsedPreview?.ambiguous && parsedPreview?.ambiguityReason && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-600 dark:text-amber-300">
              Confirmation check: {parsedPreview.ambiguityReason}
            </div>
          )}

          {parseError && (
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-500">
              {parseError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <GlassButton size="xs" onClick={() => setConfirmStep(false)}>
              Back
            </GlassButton>
            <GlassButton
              variant="success"
              size="sm"
              onClick={handleConfirmSchedule}
              disabled={submitting}
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{submitting ? 'Scheduling...' : 'Confirm'}</span>
            </GlassButton>
          </div>
        </div>
      )}
    </GlassPanel>
  );
}
