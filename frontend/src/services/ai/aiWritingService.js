import webllmManager from './webllmService.js';
import cloudAiService from './cloudAiService.js';
import {
  buildAssistantPrompt,
  buildEmailWriterPrompt,
  buildFallbackTemplate,
  buildLetterPrompt,
  buildNaturalSchedulePrompt,
  buildSmartReplyPrompt,
  buildSummarizePrompt,
  buildWritingToolPrompt
} from './aiPromptService.js';
import { parseNaturalScheduleText } from './nlDateParser.js';

import { resolveAIStatusSummary } from './aiStatus.js';
export { resolveAIStatusSummary };

/**
 * Escapes plain text and preserves line breaks as clean, XSS-safe HTML paragraphs for ComposeModal.
 */
export function plainTextToSafeHtml(text = '') {
  const escaped = String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/**
 * Converts HTML from Compose editor back into clean plain text before passing to AI.
 */
export function htmlToPlainText(html = '') {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|blockquote|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Parses LLM output into clean { subject, body }.
 */
export function parseSubjectAndBody(rawOutput = '', fallbackSubject = '') {
  const cleaned = String(rawOutput || '')
    .replace(/^```[\w]*\n?/gm, '')
    .replace(/```$/gm, '')
    .trim();

  const subjectMatch = cleaned.match(/^(?:\*\*)?Subject\s*:\s*(?:\*\*)?\s*(.+)$/im);
  let subject = fallbackSubject || '';
  let body = cleaned;

  if (subjectMatch) {
    subject = subjectMatch[1].replace(/^["']|["']$/g, '').trim();
    const lines = cleaned.split(/\r?\n/);
    const idx = lines.findIndex((l) => /subject\s*:/i.test(l));
    if (idx !== -1) {
      lines.splice(idx, 1);
      body = lines.join('\n').trim();
    }
  }

  return {
    subject: subject || 'Follow-up',
    body
  };
}

function shouldAttemptLocalAI(aiState) {
  if (!aiState || aiState.aiEnabled === false) return false;
  if (aiState.localAiRunner) return true;
  if (aiState.localAiEnabled === false) return false;
  // Never block an interactive Generate click waiting to download/initialize an unloaded local model;
  // only route to Local AI when the model is already loaded & ready in the Web Worker.
  if (aiState.status === 'ready') return true;
  if (aiState.forceLocalAttempt === true && aiState.webgpu?.supported === true) return true;
  return false;
}

function canAttemptCloudAI(aiState) {
  if (!aiState || aiState.aiEnabled === false || aiState.cloudAiEnabled === false) return false;
  const cloud = aiState.cloudStatus;
  if (!cloud) return Boolean(aiState.cloudAiRunner);
  if (cloud.adminEnabled === false || cloud.configured === false || cloud.userEnabled === false) {
    return false;
  }
  if (cloud.statusCode === 'limit_reached' || cloud.userRemaining === 0 || cloud.globalRemaining === 0) {
    return false;
  }
  return true;
}

/**
 * Orchestrates the 3-Layer Fallback Hierarchy:
 *   1. User-selected Local AI (if enabled/ready on capable hardware)
 *   2. Free Cloud AI (if enabled, configured, consented for private text, and within free quota)
 *   3. Layer 1 Native JavaScript templates & deterministic utilities
 */
async function generateWithPriority({
  aiState,
  promptPayload,
  cloudPayload,
  temperature,
  maxTokens,
  onToken,
  fallbackFn,
  isPrivateContent = false,
  signal = null
}) {
  if (aiState?.aiEnabled === false) {
    return {
      result: fallbackFn(),
      provider: 'basic',
      providerLabel: 'Basic Email Assistant',
      usedFallback: true,
      fallbackReason: 'AI is turned off in Settings; using basic email assistant.',
      needsPrivacyConsent: false
    };
  }

  let localFailureReason = '';

  // Priority 1: Local AI (only if loaded/ready off the main thread)
  if (shouldAttemptLocalAI(aiState)) {
    try {
      const runner = aiState?.localAiRunner || webllmManager;
      const raw = await runner.generate({
        ...promptPayload,
        temperature,
        maxTokens,
        preferredModelId: aiState?.selectedModelId,
        onToken
      });

      if (raw && String(raw).trim()) {
        return {
          raw,
          provider: 'local',
          providerLabel: 'Local AI',
          usedFallback: false,
          fallbackReason: '',
          needsPrivacyConsent: false
        };
      }
      localFailureReason = 'Local AI returned an empty response.';
    } catch (err) {
      if (err?.code === 'REQUEST_CANCELLED' || signal?.aborted) {
        throw err;
      }
      localFailureReason = err?.message || 'Local AI unavailable.';
    }
  }

  // Priority 2: Free Cloud AI (if permitted, configured, and within free quota)
  if (canAttemptCloudAI(aiState)) {
    const consentGranted = Boolean(
      aiState?.cloudAiConsent === true || cloudPayload?.privacyConsentConfirmed === true
    );

    if (isPrivateContent && !consentGranted) {
      return {
        result: fallbackFn(),
        provider: 'basic',
        providerLabel: 'Basic Email Assistant',
        usedFallback: true,
        fallbackReason:
          'Cloud AI requires your permission before processing private email text — using basic offline assistant.',
        needsPrivacyConsent: true
      };
    }

    try {
      const assistFn = aiState?.cloudAiRunner || cloudAiService.assist;
      const cloudRes = await assistFn(
        {
          ...cloudPayload,
          privacyConsentConfirmed: consentGranted
        },
        { signal }
      );

      if (cloudRes?.quota && typeof aiState?.onCloudQuotaUpdate === 'function') {
        aiState.onCloudQuotaUpdate(cloudRes.quota);
      }

      if (cloudRes?.text) {
        return {
          raw: cloudRes.text,
          provider: 'cloud',
          providerLabel: 'Free Cloud AI',
          usedFallback: false,
          fallbackReason: '',
          quota: cloudRes.quota,
          needsPrivacyConsent: false
        };
      }
    } catch (err) {
      if (err?.code === 'REQUEST_CANCELLED') {
        throw err;
      }

      if (typeof aiState?.onCloudError === 'function') {
        aiState.onCloudError(err);
      }

      const code = err?.code;
      const reason =
        code === 'AI_LIMIT_REACHED' || code === 'AI_RATE_LIMITED'
          ? 'Free AI limit reached — using basic email assistant.'
          : code === 'CLOUD_PRIVACY_CONSENT_REQUIRED'
          ? 'Cloud AI consent required for private email text — using basic assistant.'
          : err?.message || 'AI temporarily unavailable — using basic email assistant.';

      return {
        result: fallbackFn(),
        provider: 'basic',
        providerLabel: 'Basic Email Assistant',
        usedFallback: true,
        fallbackReason: reason,
        needsPrivacyConsent: code === 'CLOUD_PRIVACY_CONSENT_REQUIRED',
        cloudErrorCode: code
      };
    }
  }

  // Priority 3: Always-available Layer 1 Native JavaScript templates & tools
  const cloud = aiState?.cloudStatus;
  let fallbackReason = localFailureReason;
  if (!fallbackReason) {
    if (cloud?.statusCode === 'limit_reached' || cloud?.userRemaining === 0 || cloud?.globalRemaining === 0) {
      fallbackReason = 'Free AI limit reached — using basic email assistant.';
    } else if (aiState?.cloudAiEnabled === false) {
      fallbackReason = 'Cloud AI disabled in Settings — using basic email assistant.';
    } else {
      fallbackReason = 'Using basic email assistant.';
    }
  }

  return {
    result: fallbackFn(),
    provider: 'basic',
    providerLabel: 'Basic Email Assistant',
    usedFallback: true,
    fallbackReason,
    needsPrivacyConsent: false
  };
}

export async function generateAssistantEmail({
  instruction,
  conversationHistory = [],
  senderName = '[Your Name]',
  style = 'Professional',
  aiState,
  privacyConsentConfirmed = false,
  signal = null,
  onToken
}) {
  const promptPayload = buildAssistantPrompt({ instruction, conversationHistory, style, senderName });
  const outcome = await generateWithPriority({
    aiState,
    promptPayload,
    cloudPayload: {
      task: 'write_email',
      prompt: instruction,
      style,
      senderName,
      privacyConsentConfirmed
    },
    temperature: 0.45,
    maxTokens: 280,
    onToken,
    signal,
    isPrivateContent: false,
    fallbackFn: () => buildFallbackTemplate('email', { prompt: instruction, style, senderName })
  });

  if (outcome.usedFallback) {
    return {
      ...outcome.result,
      provider: outcome.provider,
      providerLabel: outcome.providerLabel,
      usedFallback: true,
      fallbackReason: outcome.fallbackReason,
      needsPrivacyConsent: outcome.needsPrivacyConsent
    };
  }
  return {
    ...parseSubjectAndBody(outcome.raw),
    provider: outcome.provider,
    providerLabel: outcome.providerLabel,
    quota: outcome.quota,
    usedFallback: false
  };
}

export async function generateStructuredEmail({
  prompt,
  style,
  recipientName,
  recipientRole,
  purpose,
  importantDetails,
  tone,
  additionalInstructions,
  senderName,
  aiState,
  privacyConsentConfirmed = false,
  signal = null,
  onToken
}) {
  const promptPayload = buildEmailWriterPrompt({
    prompt,
    style,
    recipientName,
    recipientRole,
    purpose,
    importantDetails,
    tone,
    additionalInstructions,
    senderName
  });

  const outcome = await generateWithPriority({
    aiState,
    promptPayload,
    cloudPayload: {
      task: 'write_email',
      prompt: prompt || purpose,
      style,
      recipientName,
      recipientTitle: recipientRole,
      importantDetails,
      senderName,
      privacyConsentConfirmed
    },
    temperature: 0.45,
    maxTokens: 300,
    onToken,
    signal,
    isPrivateContent: false,
    fallbackFn: () =>
      buildFallbackTemplate('email', {
        prompt,
        style,
        recipientName,
        purpose,
        importantDetails,
        senderName
      })
  });

  if (outcome.usedFallback) {
    return {
      ...outcome.result,
      provider: outcome.provider,
      providerLabel: outcome.providerLabel,
      usedFallback: true,
      fallbackReason: outcome.fallbackReason,
      needsPrivacyConsent: outcome.needsPrivacyConsent
    };
  }
  return {
    ...parseSubjectAndBody(outcome.raw, purpose || prompt),
    provider: outcome.provider,
    providerLabel: outcome.providerLabel,
    quota: outcome.quota,
    usedFallback: false
  };
}

export async function generateLetter({
  letterType,
  prompt,
  recipientName,
  recipientTitle,
  senderName,
  importantDetails,
  aiState,
  privacyConsentConfirmed = false,
  signal = null,
  onToken
}) {
  const promptPayload = buildLetterPrompt({
    letterType,
    prompt,
    recipientName,
    recipientTitle,
    senderName,
    importantDetails
  });

  const outcome = await generateWithPriority({
    aiState,
    promptPayload,
    cloudPayload: {
      task: 'write_letter',
      letterType,
      prompt,
      recipientName,
      recipientTitle,
      senderName,
      importantDetails,
      privacyConsentConfirmed
    },
    temperature: 0.4,
    maxTokens: 320,
    onToken,
    signal,
    isPrivateContent: false,
    fallbackFn: () =>
      buildFallbackTemplate('letter', {
        letterType,
        prompt,
        recipientName,
        recipientTitle,
        senderName,
        importantDetails
      })
  });

  if (outcome.usedFallback) {
    return {
      letterText: outcome.result,
      provider: outcome.provider,
      providerLabel: outcome.providerLabel,
      usedFallback: true,
      fallbackReason: outcome.fallbackReason,
      needsPrivacyConsent: outcome.needsPrivacyConsent
    };
  }
  return {
    letterText: outcome.raw.trim(),
    provider: outcome.provider,
    providerLabel: outcome.providerLabel,
    quota: outcome.quota,
    usedFallback: false
  };
}

export async function runWritingTool({
  tool,
  text,
  subject,
  targetTone,
  senderName = '[Your Name]',
  aiState,
  privacyConsentConfirmed = false,
  signal = null,
  onToken
}) {
  const promptPayload = buildWritingToolPrompt({ tool, text, subject, targetTone });

  const outcome = await generateWithPriority({
    aiState,
    promptPayload,
    cloudPayload: {
      task: tool,
      text,
      subject,
      tone: targetTone,
      senderName,
      privacyConsentConfirmed
    },
    temperature: tool === 'fix_grammar' ? 0.2 : 0.4,
    maxTokens: tool === 'generate_subject' ? 80 : 260,
    onToken,
    signal,
    isPrivateContent: true,
    fallbackFn: () => buildFallbackTemplate('rewrite', { tool, text, subject, targetTone, senderName })
  });

  if (outcome.usedFallback) {
    if (tool === 'generate_subject') {
      const suggestions = String(outcome.result || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);
      return {
        text: suggestions[0] || 'Follow-up',
        suggestions: suggestions.length ? suggestions : ['Follow-up'],
        provider: outcome.provider,
        providerLabel: outcome.providerLabel,
        usedFallback: true,
        fallbackReason: outcome.fallbackReason,
        needsPrivacyConsent: outcome.needsPrivacyConsent
      };
    }

    return {
      text: outcome.result,
      provider: outcome.provider,
      providerLabel: outcome.providerLabel,
      usedFallback: true,
      fallbackReason: outcome.fallbackReason,
      needsPrivacyConsent: outcome.needsPrivacyConsent
    };
  }

  const cleaned = outcome.raw.replace(/^```[\w]*\n?/gm, '').replace(/```$/gm, '').trim();

  if (tool === 'generate_subject') {
    const suggestions = cleaned
      .split(/\r?\n/)
      .map((line) => line.replace(/^\d+[\).\-\s]+|^[-*]\s+|^Subject:\s*/i, '').replace(/^["']|["']$/g, '').trim())
      .filter(Boolean)
      .slice(0, 3);
    return {
      text: suggestions[0] || 'Follow-up',
      suggestions,
      provider: outcome.provider,
      providerLabel: outcome.providerLabel,
      quota: outcome.quota,
      usedFallback: false
    };
  }

  return {
    text: cleaned,
    provider: outcome.provider,
    providerLabel: outcome.providerLabel,
    quota: outcome.quota,
    usedFallback: false
  };
}

export async function generateSmartReply({
  incomingEmail,
  style = 'Professional',
  senderName = '[Your Name]',
  aiState,
  privacyConsentConfirmed = false,
  signal = null,
  onToken
}) {
  const replySubject = incomingEmail?.subject?.startsWith('Re:')
    ? incomingEmail.subject
    : `Re: ${incomingEmail?.subject || ''}`;

  const promptPayload = buildSmartReplyPrompt({ incomingEmail, style, senderName });

  const outcome = await generateWithPriority({
    aiState,
    promptPayload,
    cloudPayload: {
      task: 'smart_reply',
      style,
      senderName,
      incomingEmail: {
        fromName: incomingEmail?.fromName,
        fromEmail: incomingEmail?.fromEmail,
        subject: incomingEmail?.subject,
        bodyText:
          incomingEmail?.bodyText ||
          htmlToPlainText(incomingEmail?.bodyHtml || '')
      },
      privacyConsentConfirmed
    },
    temperature: 0.45,
    maxTokens: style === 'Short' ? 140 : 220,
    onToken,
    signal,
    isPrivateContent: true,
    fallbackFn: () => buildFallbackTemplate('smart_reply', { incomingEmail, style, senderName })
  });

  if (outcome.usedFallback) {
    return {
      subject: replySubject,
      body: outcome.result,
      provider: outcome.provider,
      providerLabel: outcome.providerLabel,
      usedFallback: true,
      fallbackReason: outcome.fallbackReason,
      needsPrivacyConsent: outcome.needsPrivacyConsent
    };
  }

  return {
    subject: replySubject,
    body: outcome.raw.replace(/^```[\w]*\n?/gm, '').replace(/```$/gm, '').trim(),
    provider: outcome.provider,
    providerLabel: outcome.providerLabel,
    quota: outcome.quota,
    usedFallback: false
  };
}

export async function summarizeEmail({
  incomingEmail,
  aiState,
  privacyConsentConfirmed = false,
  signal = null,
  onToken
}) {
  const promptPayload = buildSummarizePrompt({ incomingEmail });

  const outcome = await generateWithPriority({
    aiState,
    promptPayload,
    cloudPayload: {
      task: 'summarize',
      incomingEmail: {
        fromName: incomingEmail?.fromName,
        fromEmail: incomingEmail?.fromEmail,
        subject: incomingEmail?.subject,
        bodyText:
          incomingEmail?.bodyText ||
          htmlToPlainText(incomingEmail?.bodyHtml || '')
      },
      privacyConsentConfirmed
    },
    temperature: 0.2,
    maxTokens: 160,
    onToken,
    signal,
    isPrivateContent: true,
    fallbackFn: () => buildFallbackTemplate('summarize', { incomingEmail })
  });

  if (outcome.usedFallback) {
    return {
      summary: outcome.result,
      provider: outcome.provider,
      providerLabel: outcome.providerLabel,
      usedFallback: true,
      fallbackReason: outcome.fallbackReason,
      needsPrivacyConsent: outcome.needsPrivacyConsent
    };
  }

  return {
    summary: outcome.raw.replace(/^```[\w]*\n?/gm, '').replace(/```$/gm, '').trim(),
    provider: outcome.provider,
    providerLabel: outcome.providerLabel,
    quota: outcome.quota,
    usedFallback: false
  };
}

/**
 * Combines optional local AI extraction (when already active) with strict deterministic date/email parsing.
 * Scheduling never depends on AI availability.
 */
export async function interpretNaturalScheduleInstruction({
  instruction,
  timezone = 'UTC',
  existingDraft = {},
  aiState,
  useModelIfReady = true
}) {
  const emailMatch = String(instruction || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  let extracted = {
    recipientEmail: existingDraft.to || (emailMatch ? emailMatch[0] : ''),
    subject: existingDraft.subject || '',
    body: existingDraft.body || '',
    schedulePhrase: instruction
  };

  let aiUsed = false;

  if (
    useModelIfReady &&
    aiState?.aiEnabled !== false &&
    aiState?.status === 'ready'
  ) {
    try {
      const promptPayload = buildNaturalSchedulePrompt({ instruction });
      const raw = await webllmManager.generate({
        ...promptPayload,
        temperature: 0.1,
        maxTokens: 240,
        preferredModelId: aiState?.selectedModelId
      });
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsedJson = JSON.parse(jsonMatch[0]);
        extracted = {
          recipientEmail: parsedJson.recipientEmail || extracted.recipientEmail,
          subject: parsedJson.subject || extracted.subject,
          body: parsedJson.body || extracted.body,
          schedulePhrase: parsedJson.schedulePhrase || instruction
        };
        aiUsed = true;
      }
    } catch {
      // Deterministic parser handles all schedule parsing reliably
    }
  }

  let parsedSchedule = parseNaturalScheduleText(extracted.schedulePhrase, { timezone });
  if (!parsedSchedule.success && extracted.schedulePhrase !== instruction) {
    parsedSchedule = parseNaturalScheduleText(instruction, { timezone });
  }

  return {
    extracted,
    schedule: parsedSchedule,
    aiUsed
  };
}
