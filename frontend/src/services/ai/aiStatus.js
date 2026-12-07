/**
 * Maps live local + cloud AI state to the exact user-visible status label.
 */
export function resolveAIStatusSummary(aiState = {}) {
  if (aiState?.aiEnabled === false) {
    return {
      code: 'basic',
      label: 'Using basic email assistant',
      detail: 'AI features disabled in Settings; templates and date parsing remain active.'
    };
  }

  if (
    aiState?.localAiEnabled === true &&
    (aiState?.status === 'ready' || aiState?.status === 'generating')
  ) {
    return {
      code: 'local_ready',
      label: 'Local AI ready',
      detail: `${aiState?.selectedModelMeta?.name || 'Local model'} active on your device`
    };
  }

  const cloud = aiState?.cloudStatus || {};
  const cloudUserEnabled = aiState?.cloudAiEnabled !== false && cloud?.userEnabled !== false;

  if (
    cloud?.statusCode === 'limit_reached' ||
    (cloud?.configured &&
      (cloud?.userRemaining === 0 || cloud?.globalRemaining === 0))
  ) {
    return {
      code: 'limit_reached',
      label: 'Free AI limit reached',
      detail: 'Daily free Cloud AI quota reached; using basic email assistant or optional local AI.'
    };
  }

  if (cloud?.lastErrorCode === 'AI_TEMPORARILY_UNAVAILABLE') {
    return {
      code: 'unavailable',
      label: 'AI temporarily unavailable',
      detail: 'Cloud AI had a temporary error; using basic email assistant.'
    };
  }

  if (
    cloudUserEnabled &&
    cloud?.adminEnabled !== false &&
    cloud?.configured === true &&
    (cloud?.userRemaining === undefined || cloud.userRemaining > 0) &&
    (cloud?.globalRemaining === undefined || cloud.globalRemaining > 0)
  ) {
    return {
      code: 'available',
      label: 'AI available',
      detail:
        typeof cloud?.userRemaining === 'number'
          ? `Free Cloud AI ready (${cloud.userRemaining}/${cloud.userDailyLimit} left today)`
          : 'Free Cloud AI ready'
    };
  }

  if (aiState?.localAiEnabled && aiState?.compatibility?.compatible && aiState?.status === 'error') {
    return {
      code: 'unavailable',
      label: 'AI temporarily unavailable',
      detail: aiState?.error || 'Local model could not start; using basic email assistant.'
    };
  }

  if (aiState?.localAiEnabled && aiState?.compatibility?.compatible) {
    return {
      code: 'available',
      label: 'AI available',
      detail: 'Optional local AI enabled; basic email assistant also ready.'
    };
  }

  return {
    code: 'basic',
    label: 'Using basic email assistant',
    detail:
      cloud && cloud.configured === false
        ? 'Cloud AI key not set on server; load optional Local AI or use smart offline templates.'
        : 'Zero-LLM smart templates, grammar cleanup, and deterministic scheduling active.'
  };
}
