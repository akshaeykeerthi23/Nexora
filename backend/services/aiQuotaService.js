import AiUsage from '../models/AiUsage.js';
import { isDbConnected } from '../config/db.js';
import { logger } from '../utils/logger.js';

const memoryDailyCounters = new Map();
const memoryMinuteWindows = new Map();
let upstreamCooldownUntil = 0;

function parseBoundedInt(raw, fallback, min, max) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

function getUtcDayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function getDayExpiry(now = new Date()) {
  // Automatically expire daily counters after 48 hours to keep MongoDB storage compact
  return new Date(now.getTime() + 48 * 60 * 60 * 1000);
}

function pruneMemoryMaps(todayKey) {
  if (memoryDailyCounters.size > 2000) {
    for (const [k] of memoryDailyCounters) {
      if (!k.endsWith(`:${todayKey}`)) {
        memoryDailyCounters.delete(k);
      }
    }
  }
  if (memoryMinuteWindows.size > 1000) {
    const cutoff = Date.now() - 60_000;
    for (const [userKey, timestamps] of memoryMinuteWindows) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) memoryMinuteWindows.delete(userKey);
      else memoryMinuteWindows.set(userKey, fresh);
    }
  }
}

export function getCloudAiConfig(env = process.env) {
  const adminFlag = String(env.AI_CLOUD_ENABLED ?? 'true').trim().toLowerCase();
  const adminEnabled = !['false', '0', 'off', 'no', 'disabled'].includes(adminFlag);
  const provider = String(env.AI_CLOUD_PROVIDER || 'gemini').trim().toLowerCase();

  const geminiKey = String(env.GEMINI_API_KEY || '').trim();
  const groqKey = String(env.GROQ_API_KEY || '').trim();
  const apiKey = provider === 'groq' ? groqKey : geminiKey;
  const placeholderKey = /your_gemini_api_key|your_groq_api_key|replace_with|placeholder/i.test(apiKey);
  const configured = Boolean(apiKey && !placeholderKey && (provider === 'gemini' || provider === 'groq'));

  const model =
    provider === 'groq'
      ? String(env.GROQ_MODEL || 'llama-3.1-8b-instant').trim()
      : String(env.GEMINI_MODEL || 'gemini-2.5-flash').trim();

  return {
    adminEnabled,
    provider,
    apiKey,
    configured,
    model,
    userDailyLimit: parseBoundedInt(env.AI_USER_DAILY_LIMIT, 25, 1, 5000),
    globalDailyLimit: parseBoundedInt(env.AI_GLOBAL_DAILY_LIMIT, 250, 1, 100000),
    userMinuteLimit: parseBoundedInt(env.AI_USER_MINUTE_LIMIT, 6, 1, 120),
    maxOutputTokens: parseBoundedInt(env.AI_MAX_OUTPUT_TOKENS, 460, 64, 700),
    timeoutMs: parseBoundedInt(env.AI_REQUEST_TIMEOUT_MS, 12000, 2000, 30000)
  };
}

export function normalizeUserQuotaKey(user) {
  if (!user) return 'anonymous';
  const raw = user._id || user.id || user.googleId || user.email || 'anonymous';
  return String(raw).trim().toLowerCase();
}

async function readDailyCount(scopeKey) {
  if (isDbConnected()) {
    try {
      const doc = await AiUsage.findOne({ scopeKey }).lean();
      return doc?.count || 0;
    } catch (err) {
      logger.warn('Failed reading AiUsage count, falling back to memory count', err.message);
    }
  }
  return memoryDailyCounters.get(scopeKey) || 0;
}

async function tryIncrementDailyCount(scopeKey, limit, now = new Date()) {
  if (isDbConnected()) {
    try {
      const expiresAt = getDayExpiry(now);
      let updated = await AiUsage.findOneAndUpdate(
        { scopeKey, count: { $lt: limit } },
        { $inc: { count: 1 }, $set: { expiresAt } },
        { new: true }
      ).lean();

      if (!updated) {
        await AiUsage.updateOne(
          { scopeKey },
          { $setOnInsert: { count: 0, expiresAt } },
          { upsert: true }
        );
        updated = await AiUsage.findOneAndUpdate(
          { scopeKey, count: { $lt: limit } },
          { $inc: { count: 1 }, $set: { expiresAt } },
          { new: true }
        ).lean();
      }

      if (!updated) {
        const current = await readDailyCount(scopeKey);
        return { allowed: false, count: current };
      }
      return { allowed: true, count: updated.count };
    } catch (err) {
      logger.warn('AiUsage atomic increment failed, using memory counter', err.message);
    }
  }

  const current = memoryDailyCounters.get(scopeKey) || 0;
  if (current >= limit) {
    return { allowed: false, count: current };
  }
  const next = current + 1;
  memoryDailyCounters.set(scopeKey, next);
  return { allowed: true, count: next };
}

async function decrementDailyCount(scopeKey) {
  if (isDbConnected()) {
    try {
      await AiUsage.findOneAndUpdate(
        { scopeKey, count: { $gt: 0 } },
        { $inc: { count: -1 } }
      );
      return;
    } catch {
      // Ignore rollback error cleanly
    }
  }
  const current = memoryDailyCounters.get(scopeKey) || 0;
  if (current > 0) {
    memoryDailyCounters.set(scopeKey, current - 1);
  }
}

export function markUpstreamRateLimited(durationMs = 60_000) {
  upstreamCooldownUntil = Date.now() + Math.max(5_000, durationMs);
}

export function isUpstreamCoolingDown(nowMs = Date.now()) {
  return upstreamCooldownUntil > nowMs;
}

/**
 * Checks admin kill switch, upstream cooldown, per-minute burst limit, and daily quotas.
 */
export async function checkAndConsumeCloudQuota(user, { env = process.env, now = new Date() } = {}) {
  const config = getCloudAiConfig(env);
  if (!config.adminEnabled) {
    return {
      allowed: false,
      status: 503,
      code: 'CLOUD_AI_DISABLED',
      message: 'Cloud AI is currently disabled by server configuration.'
    };
  }

  if (!config.configured) {
    return {
      allowed: false,
      status: 503,
      code: 'CLOUD_AI_NOT_CONFIGURED',
      message: 'Free Cloud AI provider key is not configured on this server.'
    };
  }

  if (isUpstreamCoolingDown(now.getTime())) {
    return {
      allowed: false,
      status: 429,
      code: 'AI_LIMIT_REACHED',
      message: 'Free AI limit reached. Try again later or use offline templates.'
    };
  }

  const dayKey = getUtcDayKey(now);
  pruneMemoryMaps(dayKey);

  const userKey = normalizeUserQuotaKey(user);
  const nowMs = now.getTime();
  const windowStart = nowMs - 60_000;
  const recentTimestamps = (memoryMinuteWindows.get(userKey) || []).filter((ts) => ts > windowStart);

  if (recentTimestamps.length >= config.userMinuteLimit) {
    return {
      allowed: false,
      status: 429,
      code: 'AI_RATE_LIMITED',
      message: 'Too many AI requests in a short window. Please wait a moment.'
    };
  }

  const userScope = `user:${userKey}:${dayKey}`;
  const globalScope = `global:${dayKey}`;

  const [userInc, globalInc] = await Promise.all([
    tryIncrementDailyCount(userScope, config.userDailyLimit, now),
    tryIncrementDailyCount(globalScope, config.globalDailyLimit, now)
  ]);

  if (!userInc.allowed || !globalInc.allowed) {
    if (userInc.allowed && !globalInc.allowed) {
      await decrementDailyCount(userScope);
    } else if (!userInc.allowed && globalInc.allowed) {
      await decrementDailyCount(globalScope);
    }

    if (!userInc.allowed) {
      return {
        allowed: false,
        status: 429,
        code: 'AI_LIMIT_REACHED',
        message: `Daily free Cloud AI limit (${config.userDailyLimit}) reached for your account.`
      };
    }

    return {
      allowed: false,
      status: 429,
      code: 'AI_LIMIT_REACHED',
      message: 'Daily shared free Cloud AI quota has been reached. Basic assistant remains available.'
    };
  }

  recentTimestamps.push(nowMs);
  memoryMinuteWindows.set(userKey, recentTimestamps);

  return {
    allowed: true,
    dayKey,
    userScope,
    globalScope,
    quota: {
      userDailyUsed: userInc.count,
      userDailyLimit: config.userDailyLimit,
      userRemaining: Math.max(0, config.userDailyLimit - userInc.count),
      globalDailyUsed: globalInc.count,
      globalDailyLimit: config.globalDailyLimit,
      globalRemaining: Math.max(0, config.globalDailyLimit - globalInc.count)
    }
  };
}

export async function rollbackCloudQuota({ userScope, globalScope } = {}) {
  if (userScope) await decrementDailyCount(userScope);
  if (globalScope) await decrementDailyCount(globalScope);
}

export async function getCloudQuotaSnapshot(user, { env = process.env, now = new Date() } = {}) {
  const config = getCloudAiConfig(env);
  const dayKey = getUtcDayKey(now);
  const userKey = normalizeUserQuotaKey(user);

  const [userDailyUsed, globalDailyUsed] = await Promise.all([
    readDailyCount(`user:${userKey}:${dayKey}`),
    readDailyCount(`global:${dayKey}`)
  ]);

  const userRemaining = Math.max(0, config.userDailyLimit - userDailyUsed);
  const globalRemaining = Math.max(0, config.globalDailyLimit - globalDailyUsed);

  let statusCode = 'available';
  if (!config.adminEnabled) statusCode = 'disabled';
  else if (!config.configured) statusCode = 'unconfigured';
  else if (isUpstreamCoolingDown(now.getTime()) || userRemaining <= 0 || globalRemaining <= 0) {
    statusCode = 'limit_reached';
  }

  return {
    provider: config.provider,
    model: config.model,
    adminEnabled: config.adminEnabled,
    configured: config.configured,
    statusCode,
    userDailyUsed,
    userDailyLimit: config.userDailyLimit,
    userRemaining,
    globalDailyUsed,
    globalDailyLimit: config.globalDailyLimit,
    globalRemaining
  };
}

export function resetQuotaStoreForTests() {
  memoryDailyCounters.clear();
  memoryMinuteWindows.clear();
  upstreamCooldownUntil = 0;
}
