/**
 * Shared Sarvam V2 Complaint Understanding handler for:
 *  - Vercel Serverless Function (api/analyze.js)
 *  - Local development server (server.js)
 *
 * Node.js port of complaint_ai/complaint_analyzer.py with zero external packages.
 * Calls POST https://api.sarvam.ai/v2/chat/completions (model: sarvam-105b)
 * with reasoning_effort: null so JSON extraction stays fast, reliable, and
 * does not burn max_tokens on thinking traces.
 */

const { sendJson } = require("./sarvam");
const { getSarvamApiKeys, fetchWithSarvamFailover } = require("./apiKeys");

const SARVAM_CHAT_URL = "https://api.sarvam.ai/v2/chat/completions";
const SARVAM_CHAT_MODEL =
  (process.env.SARVAM_CHAT_MODEL || "sarvam-105b-conversations").trim() ||
  "sarvam-105b-conversations";
const ANALYZE_TIMEOUT_MS = 28000;
const MAX_JSON_BODY_BYTES = 100 * 1024;

const ALLOWED_CATEGORIES = new Set([
  "garbage",
  "roads",
  "drainage",
  "water",
  "streetlights",
]);

const ALLOWED_PRIORITIES = new Set(["low", "normal", "high"]);

const REQUIRED_FIELDS = [
  "language",
  "category",
  "problem",
  "location",
  "duration",
  "priority",
  "citizen_response",
  "needs_clarification",
];

const SYSTEM_PROMPT = `You are PARTH, a polite civic complaint assistant speaking directly to an Indian citizen.

Understand complaints in Telugu, English, and Tenglish (Telugu written in English/Latin letters or mixed Telugu-English).

Allowed categories (exact lowercase string, or null if unclear/unrelated; never use "other"):
"garbage", "roads", "drainage", "water", "streetlights"

Allowed priority (exact lowercase string, or null only when category is null):
"low", "normal", "high"

Rules:
- Do not invent missing facts.
- Use null for missing location and duration.
- If location is null, set "needs_clarification": true and politely ask the citizen for their street, area, village, or city.
- Set "language" to "Telugu" for Telugu script, "Tenglish" for Romanized Telugu / mixed Telugu-English, or "English" for pure English.
- Write "citizen_response" AS PARTH speaking TO the citizen (1-2 polite sentences strictly matching the citizen's language: reply in natural Telugu script if the citizen uses Telugu script, in friendly natural Tenglish using English letters if the citizen uses Tenglish/mixed Telugu-English, and in English if the citizen uses English; never write from the citizen's perspective, never null, never empty, never "N/A").
- Do not claim the complaint was officially registered.
- "needs_clarification" must be a JSON boolean (true or false).
- Return ONLY a valid JSON object matching this exact schema:
{
  "language": "English",
  "category": "garbage",
  "problem": "Garbage not collected for three days",
  "location": "Duvvada Railway Colony",
  "duration": "3 days",
  "priority": "normal",
  "citizen_response": "Thank you for reporting this issue. Please review the details below before saving your demo complaint.",
  "needs_clarification": false
}`;

function stripCodeFences(text) {
  const cleaned = text.trim();
  const match = cleaned.match(/^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i);
  return match ? match[1].trim() : cleaned;
}

function readJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let aborted = false;

    req.on("data", (chunk) => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_JSON_BODY_BYTES) {
        aborted = true;
        const err = new Error("Request body is too large.");
        err.statusCode = 413;
        req.resume();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error("Request body must be valid JSON.");
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on("error", (err) => {
      if (!aborted) reject(err);
    });
  });
}

function validateAnalysisResult(result) {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("AI response must be a JSON object.");
  }

  const missing = REQUIRED_FIELDS.filter((field) => !(field in result));
  if (missing.length > 0) {
    throw new Error(`AI response is missing required field(s): ${missing.join(", ")}`);
  }

  for (const field of ["language", "problem", "citizen_response"]) {
    const value = result[field];
    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`Field '${field}' must be a non-empty string.`);
    }
    result[field] = value.trim();
  }

  if (result.category !== null) {
    if (typeof result.category !== "string") {
      throw new Error("Invalid complaint category type.");
    }
    const cat = result.category.trim().toLowerCase();
    if (cat === "other" || !ALLOWED_CATEGORIES.has(cat)) {
      throw new Error(`Invalid complaint category: ${result.category}`);
    }
    result.category = cat;
  }

  if (result.priority === null) {
    if (result.category !== null) {
      throw new Error("Priority is required when category is provided.");
    }
  } else {
    if (typeof result.priority !== "string") {
      throw new Error("Invalid priority type.");
    }
    const prio = result.priority.trim().toLowerCase();
    if (!ALLOWED_PRIORITIES.has(prio)) {
      throw new Error(`Invalid priority: ${result.priority}`);
    }
    result.priority = prio;
  }

  for (const field of ["location", "duration"]) {
    const value = result[field];
    if (value === null) continue;
    if (typeof value !== "string") {
      throw new Error(`Field '${field}' must be a string or null.`);
    }
    const trimmed = value.trim();
    result[field] = trimmed || null;
  }

  if (typeof result.needs_clarification !== "boolean") {
    throw new Error("Field 'needs_clarification' must be true or false.");
  }

  return result;
}

/**
 * POST /api/analyze
 * Accepts JSON: { complaint: "string", language?: "en" | "te" }
 * Returns structured complaint JSON matching complaint_ai/complaint_analyzer.py.
 */
async function handleAnalyze(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, {
      error: "METHOD_NOT_ALLOWED",
      message: "Use POST for /api/analyze.",
    });
  }

  const apiKeys = getSarvamApiKeys();
  if (apiKeys.length === 0) {
    return sendJson(res, 500, {
      error: "MISSING_API_KEY",
      message:
        "Server is missing SARVAM_API_KEY. Add it in Vercel Environment Variables (or local .env) and redeploy/restart.",
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, {
      error: "INVALID_JSON",
      message: err.message || "Invalid JSON request body.",
    });
  }

  const complaint = typeof body?.complaint === "string" ? body.complaint.trim() : "";
  if (!complaint) {
    return sendJson(res, 400, {
      error: "MISSING_COMPLAINT",
      message: "Complaint text cannot be empty.",
    });
  }

  if (complaint.length > 2000) {
    return sendJson(res, 400, {
      error: "COMPLAINT_TOO_LONG",
      message: "Please keep the complaint text under 2000 characters.",
    });
  }

  const rawHint = String(body?.language_hint || body?.language || "").trim().toLowerCase();
  const normalizedHint =
    rawHint === "tenglish" ||
    rawHint === "te-en" ||
    rawHint === "telugu-english" ||
    rawHint === "english-telugu" ||
    rawHint === "mixed"
      ? "Tenglish (reply in natural Tenglish using English letters)"
      : rawHint === "te" || rawHint === "te-in" || rawHint === "telugu"
        ? "Telugu"
        : rawHint === "en" || rawHint === "en-in" || rawHint === "english"
          ? "English"
          : null;

  const userContent = normalizedHint
    ? `[Auto-detected spoken language: ${normalizedHint}]\n${complaint}`
    : complaint;

  const payload = {
    model: SARVAM_CHAT_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
    max_tokens: 1000,
  };

  // sarvam-105b-conversations runs with reasoning off by design (recommended).
  // If someone explicitly selects sarvam-105b, keep low reasoning + larger token budget.
  if (SARVAM_CHAT_MODEL === "sarvam-105b") {
    payload.reasoning_effort = "low";
    payload.max_tokens = 2048;
  }

  try {
    const { response, rawText } = await fetchWithSarvamFailover(
      SARVAM_CHAT_URL,
      (apiKey) => ({
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(ANALYZE_TIMEOUT_MS),
      }),
      { label: "api/analyze", keys: apiKeys },
    );

    if (!response.ok) {
      if (response.status === 402) {
        return sendJson(res, 402, {
          error: "CREDITS_EXHAUSTED",
          message:
            "All configured Sarvam AI API keys have run out of credits. Add credits or a backup key (SARVAM_API_KEY_2).",
        });
      }
      if (response.status === 401 || response.status === 403) {
        return sendJson(res, 502, {
          error: "INVALID_API_KEY",
          message:
            "Sarvam AI rejected the API key. Check that SARVAM_API_KEY is valid and active.",
        });
      }
      if (response.status === 404) {
        return sendJson(res, 502, {
          error: "INVALID_MODEL",
          message: `Sarvam AI model '${SARVAM_CHAT_MODEL}' was not found. Check SARVAM_CHAT_MODEL.`,
        });
      }
      if (response.status === 429) {
        return sendJson(res, 429, {
          error: "RATE_LIMITED",
          message: "Too many requests sent to Sarvam AI. Please wait a few seconds and try again.",
        });
      }
      if (response.status === 503 || response.status >= 500) {
        return sendJson(res, 503, {
          error: "SERVICE_UNAVAILABLE",
          message: "Sarvam AI is temporarily busy. Please try again in a moment.",
        });
      }
      return sendJson(res, 502, {
        error: "UPSTREAM_ERROR",
        message: `Sarvam AI returned HTTP ${response.status}.`,
      });
    }

    const data = rawText ? JSON.parse(rawText) : {};
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return sendJson(res, 502, {
        error: "EMPTY_AI_RESPONSE",
        message: "Sarvam AI returned an empty response. Please try again.",
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(stripCodeFences(content));
    } catch {
      return sendJson(res, 502, {
        error: "INVALID_AI_JSON",
        message: "AI response was not valid JSON. Please try again.",
      });
    }

    const validated = validateAnalysisResult(parsed);
    return sendJson(res, 200, {
      ...validated,
      model: SARVAM_CHAT_MODEL,
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return sendJson(res, 504, {
        error: "REQUEST_TIMEOUT",
        message: "AI analysis timed out. Please try again.",
      });
    }
    if (err?.message && (err.message.includes("AI response") || err.message.includes("Field ") || err.message.includes("Invalid ") || err.message.includes("Priority"))) {
      return sendJson(res, 502, {
        error: "INVALID_AI_SCHEMA",
        message: err.message,
      });
    }
    console.error("Error in /api/analyze:", err?.message || err);
    return sendJson(res, 502, {
      error: "NETWORK_ERROR",
      message: "Could not reach Sarvam AI right now. Please try again.",
    });
  }
}

module.exports = {
  SARVAM_CHAT_MODEL,
  validateAnalysisResult,
  stripCodeFences,
  handleAnalyze,
};
