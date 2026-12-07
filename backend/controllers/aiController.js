import mongoose from 'mongoose';
import UserSettings from '../models/UserSettings.js';
import { isDbConnected } from '../config/db.js';
import {
  ALLOWED_CLOUD_TASKS,
  PRIVATE_CONTENT_TASKS,
  generateWithFreeCloudAi
} from '../services/aiService.js';
import {
  checkAndConsumeCloudQuota,
  getCloudQuotaSnapshot,
  rollbackCloudQuota
} from '../services/aiQuotaService.js';

async function loadUserAiSettings(req) {
  if (!isDbConnected() || !req.user?._id || !mongoose.Types.ObjectId.isValid(req.user._id)) {
    return req.session?.tempSettings || {
      aiEnabled: true,
      cloudAiEnabled: true,
      cloudAiConsent: false,
      localAiEnabled: false
    };
  }

  try {
    const doc = await UserSettings.findOne({ userId: req.user._id }).lean();
    return (
      doc || {
        aiEnabled: true,
        cloudAiEnabled: true,
        cloudAiConsent: false,
        localAiEnabled: false
      }
    );
  } catch {
    return {
      aiEnabled: true,
      cloudAiEnabled: true,
      cloudAiConsent: false,
      localAiEnabled: false
    };
  }
}

export async function getAiStatus(req, res) {
  const [userSettings, cloudSnapshot] = await Promise.all([
    loadUserAiSettings(req),
    getCloudQuotaSnapshot(req.user)
  ]);

  const userEnabled = userSettings?.aiEnabled !== false && userSettings?.cloudAiEnabled !== false;

  return res.json({
    success: true,
    cloud: {
      ...cloudSnapshot,
      userEnabled,
      consentGranted: Boolean(userSettings?.cloudAiConsent)
    }
  });
}

export async function assistWithCloudAi(req, res) {
  const body = req.body || {};
  const task = String(body.task || '').trim();

  if (!ALLOWED_CLOUD_TASKS.has(task)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_AI_TASK',
      message: 'Unsupported AI assistant task.'
    });
  }

  const userSettings = await loadUserAiSettings(req);
  if (userSettings?.aiEnabled === false || userSettings?.cloudAiEnabled === false) {
    return res.status(403).json({
      success: false,
      code: 'CLOUD_AI_USER_DISABLED',
      message: 'Cloud AI is disabled in your Settings.'
    });
  }

  const hasIncomingEmail = Boolean(
    body.incomingEmail &&
      (body.incomingEmail.subject || body.incomingEmail.bodyText || body.incomingEmail.fromEmail)
  );
  const touchesPrivateEmailData = PRIVATE_CONTENT_TASKS.has(task) || hasIncomingEmail;

  if (touchesPrivateEmailData && !body.privacyConsentConfirmed && !userSettings?.cloudAiConsent) {
    return res.status(403).json({
      success: false,
      code: 'CLOUD_PRIVACY_CONSENT_REQUIRED',
      message: 'Explicit user consent is required before sending private email text to Cloud AI.'
    });
  }

  // Validate required text before consuming free quota
  const hasPromptOrText = Boolean(
    String(body.prompt || '').trim() ||
      String(body.text || '').trim() ||
      String(body.subject || '').trim() ||
      String(body.incomingEmail?.bodyText || '').trim() ||
      String(body.incomingEmail?.subject || '').trim()
  );

  if (!hasPromptOrText) {
    return res.status(400).json({
      success: false,
      code: 'EMPTY_AI_INPUT',
      message: 'Please enter a prompt or email text first.'
    });
  }

  const quotaCheck = await checkAndConsumeCloudQuota(req.user);
  if (!quotaCheck.allowed) {
    return res.status(quotaCheck.status || 429).json({
      success: false,
      code: quotaCheck.code,
      message: quotaCheck.message
    });
  }

  const abortController = new AbortController();
  const handleClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  req.on('close', handleClose);

  try {
    const result = await generateWithFreeCloudAi(
      {
        task,
        prompt: body.prompt,
        text: body.text,
        subject: body.subject,
        tone: body.tone,
        style: body.style,
        letterType: body.letterType,
        recipientName: body.recipientName,
        recipientTitle: body.recipientTitle,
        importantDetails: body.importantDetails,
        senderName: body.senderName || req.user?.displayName || '[Your Name]',
        incomingEmail: body.incomingEmail
      },
      { externalSignal: abortController.signal }
    );

    return res.json({
      success: true,
      provider: 'cloud',
      model: result.model,
      text: result.text,
      quota: quotaCheck.quota
    });
  } catch (err) {
    if (err.refundQuota) {
      await rollbackCloudQuota(quotaCheck);
    }
    if (res.writableEnded || err.code === 'REQUEST_CANCELLED') {
      return undefined;
    }

    return res.status(err.status || 503).json({
      success: false,
      code: err.code || 'AI_TEMPORARILY_UNAVAILABLE',
      message: err.message || 'Cloud AI temporarily unavailable.'
    });
  } finally {
    req.off('close', handleClose);
  }
}
