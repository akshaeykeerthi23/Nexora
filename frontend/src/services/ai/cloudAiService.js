import api from '../api.js';

const STATUS_CACHE_TTL_MS = 20_000;
let cachedStatus = null;
let cachedAt = 0;

export const cloudAiService = {
  getStatus: async ({ force = false } = {}) => {
    const now = Date.now();
    if (!force && cachedStatus && now - cachedAt < STATUS_CACHE_TTL_MS) {
      return cachedStatus;
    }

    const res = await api.get('/api/ai/status');
    cachedStatus = res?.cloud || null;
    cachedAt = now;
    return cachedStatus;
  },

  invalidateStatusCache: () => {
    cachedStatus = null;
    cachedAt = 0;
  },

  assist: async (payload, { signal = null, timeoutMs = 16000 } = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        const abortErr = new Error('AI request cancelled.');
        abortErr.code = 'REQUEST_CANCELLED';
        throw abortErr;
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const res = await api.post('/api/ai/assist', payload, {
        signal: controller.signal,
        timeout: timeoutMs
      });

      if (res?.quota && cachedStatus) {
        cachedStatus = {
          ...cachedStatus,
          ...res.quota,
          statusCode:
            res.quota.userRemaining <= 0 || res.quota.globalRemaining <= 0
              ? 'limit_reached'
              : 'available'
        };
        cachedAt = Date.now();
      }

      return res;
    } catch (err) {
      const originalCode = err?.originalError?.code;
      if (signal?.aborted || originalCode === 'ERR_CANCELED' || err?.name === 'CanceledError') {
        const cancelErr = new Error('AI request cancelled.');
        cancelErr.code = 'REQUEST_CANCELLED';
        throw cancelErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (signal) {
        signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }
};

export default cloudAiService;
