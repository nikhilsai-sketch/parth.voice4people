/**
 * Automatic Sarvam AI API Key Failover Helper.
 *
 * Reads one or more API keys from environment variables (never hardcoded, never logged):
 *   1. SARVAM_API_KEY              (primary key)
 *   2. SARVAM_API_KEY_2 .. _10     (optional numbered backup keys)
 *   3. SARVAM_API_KEYS             (optional comma-separated list of keys)
 *
 * When a key runs out of credits (HTTP 402, credit/quota error message),
 * hits a rate/quota limit (HTTP 429), or is rejected/disabled (HTTP 401/403),
 * requests automatically retry with the next configured API key.
 */

const CREDIT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
const AUTH_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
const RATE_LIMIT_COOLDOWN_MS = 60 * 1000; // 1 minute

const CREDIT_ERROR_PATTERN =
  /credit|quota|insufficient|balance|exhaust|billing|payment required|subscription.*expired|out of credit|limit exceeded|rate limit/i;

// In-memory cooldown map keyed by the API key string -> epoch ms when it may be retried.
// Only lives in server memory; never persisted, serialized, or logged.
const keyCooldowns = new Map();

function getSarvamApiKeys(env = process.env) {
  const keys = [];
  const seen = new Set();

  const add = (raw) => {
    const clean = typeof raw === "string" ? raw.trim() : "";
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    keys.push(clean);
  };

  add(env.SARVAM_API_KEY);

  for (let i = 2; i <= 10; i += 1) {
    add(env[`SARVAM_API_KEY_${i}`]);
  }

  if (typeof env.SARVAM_API_KEYS === "string" && env.SARVAM_API_KEYS.trim()) {
    for (const part of env.SARVAM_API_KEYS.split(",")) {
      add(part);
    }
  }

  return keys;
}

function clearKeyCooldowns() {
  keyCooldowns.clear();
}

function getOrderedKeys(keys, nowMs = Date.now()) {
  const ready = [];
  const cooling = [];

  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const until = keyCooldowns.get(key) || 0;
    const entry = { key, index: i, cooldownUntil: until };
    if (until <= nowMs) {
      ready.push(entry);
    } else {
      cooling.push(entry);
    }
  }

  // Try healthy keys first; if every key is in cooldown (e.g. credits were topped up),
  // retry the ones whose cooldown expires soonest.
  cooling.sort((a, b) => a.cooldownUntil - b.cooldownUntil);
  return ready.concat(cooling);
}

/**
 * Decide whether an HTTP failure from Sarvam should trigger switching to the next key.
 * Returns null if this error is unrelated to key credits/quota/auth (e.g. bad audio format).
 */
function getFailoverReason(status, rawText = "") {
  if (status === 402) {
    return { reason: "credits_exhausted", cooldownMs: CREDIT_COOLDOWN_MS };
  }
  if (status === 401 || status === 403) {
    return { reason: "auth_rejected", cooldownMs: AUTH_COOLDOWN_MS };
  }
  if (status === 429) {
    return { reason: "rate_or_quota_limit", cooldownMs: RATE_LIMIT_COOLDOWN_MS };
  }
  if (status >= 400 && status < 500 && rawText && CREDIT_ERROR_PATTERN.test(rawText)) {
    return { reason: "credits_or_quota_message", cooldownMs: CREDIT_COOLDOWN_MS };
  }
  return null;
}

/**
 * Execute a Sarvam AI fetch with automatic failover across all configured API keys.
 *
 * @param {string} url - Sarvam endpoint URL.
 * @param {(apiKey: string) => RequestInit} buildOptions - Factory returning fresh fetch options (including fresh FormData/AbortSignal).
 * @param {object} [opts]
 * @param {string} [opts.label] - Short endpoint label for server logs (never logs keys).
 * @param {string[]} [opts.keys] - Optional explicit key list (primarily for unit tests).
 * @returns {Promise<{ response: Response, rawText: string, keyIndex: number, totalKeys: number, switched: boolean, failoverReason: string | null }>}
 */
async function fetchWithSarvamFailover(
  url,
  buildOptions,
  { label = "sarvam", keys = getSarvamApiKeys() } = {},
) {
  if (!keys || keys.length === 0) {
    const err = new Error("No Sarvam API keys configured.");
    err.code = "MISSING_API_KEY";
    throw err;
  }

  const ordered = getOrderedKeys(keys);
  let lastResult = null;
  let lastFailoverReason = null;

  for (let attempt = 0; attempt < ordered.length; attempt += 1) {
    const { key, index } = ordered[attempt];
    const response = await fetch(url, buildOptions(key));
    const rawText = await response.text();

    if (response.ok) {
      // Clear any previous cooldown on a key that just succeeded
      keyCooldowns.delete(key);
      return {
        response,
        rawText,
        keyIndex: index,
        totalKeys: keys.length,
        switched: attempt > 0,
        failoverReason: lastFailoverReason,
      };
    }

    const failover = getFailoverReason(response.status, rawText);
    lastResult = {
      response,
      rawText,
      keyIndex: index,
      totalKeys: keys.length,
      switched: attempt > 0,
      failoverReason: failover?.reason || lastFailoverReason,
    };

    if (!failover) {
      return lastResult;
    }

    keyCooldowns.set(key, Date.now() + failover.cooldownMs);
    lastFailoverReason = failover.reason;

    if (attempt < ordered.length - 1) {
      const nextIndex = ordered[attempt + 1].index;
      console.warn(
        `[${label}] Sarvam API key #${index + 1} failed (${response.status} ${failover.reason}); switching to backup key #${nextIndex + 1} of ${keys.length}.`,
      );
    }
  }

  return lastResult;
}

module.exports = {
  getSarvamApiKeys,
  clearKeyCooldowns,
  getFailoverReason,
  fetchWithSarvamFailover,
};
