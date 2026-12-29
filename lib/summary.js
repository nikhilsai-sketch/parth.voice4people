/**
 * Shared Bilingual Complaint Summary generator for:
 *  - Vercel Serverless Function (api/summary.js)
 *  - Local development server (server.js)
 *
 * Calls POST https://api.sarvam.ai/v2/chat/completions (zero external packages)
 * to produce two completely separate complaint summary versions:
 *  - english: 100% English (Latin script only)
 *  - telugu:  100% Telugu (Telugu script)
 */

const { sendJson } = require("./sarvam");
const { SARVAM_CHAT_MODEL, stripCodeFences } = require("./analyze");

const SARVAM_CHAT_URL = "https://api.sarvam.ai/v2/chat/completions";
const SUMMARY_TIMEOUT_MS = 28000;
const MAX_JSON_BODY_BYTES = 50 * 1024;

const SYSTEM_PROMPT = `You are a bilingual Telugu-English civic complaint writer for PARTH – Voice for People.

Given structured complaint details (which may be in English, Telugu, or mixed Telugu-English), produce TWO completely separate, accurate summary versions:
1. "english": Written COMPLETELY in clear, natural English (Latin script ONLY — zero Telugu script characters). Transliterate any Telugu street, area, village, city, landmark, or person names into English.
2. "telugu": Written COMPLETELY in clear, natural Telugu (Telugu script ONLY for prose and labels). Transliterate any English street, area, village, city, landmark, or person names into Telugu script.

Rules:
- Do NOT invent missing facts.
- Keep landmark, duration, and citizenName as null if not provided in the input.
- Write "summary" as 2-3 clear, formal, polite sentences summarizing the complaint details for review (do NOT claim it has been officially submitted to government authorities; refer to it as a demo complaint if mentioning status).
- Return ONLY a valid JSON object matching this exact schema:
{
  "english": {
    "summary": "A garbage collection complaint has been prepared for Duvvada Railway Colony, reporting that garbage has not been collected for three days near Main Park. The issue is marked as Medium priority for review before saving this demo complaint.",
    "problem": "Garbage not collected for three days",
    "location": "Duvvada Railway Colony",
    "landmark": "Near Main Park",
    "duration": "3 days",
    "citizenName": "Lakshmi Devi"
  },
  "telugu": {
    "summary": "దువ్వాడ రైల్వే కాలనీలో ప్రధాన పార్క్ దగ్గర మూడు రోజులుగా చెత్త సేకరించలేదని పారిశుధ్యం మరియు చెత్త విభాగంలో ఫిర్యాదు సిద్ధం చేయబడింది. ఈ డెమో ఫిర్యాదును సేవ్ చేసే ముందు వివరాలను సరిచూసుకోండి. దీని ప్రాధాన్యత మధ్యస్థంగా నమోదు చేయబడింది.",
    "problem": "మూడు రోజులుగా చెత్త సేకరించలేదు",
    "location": "దువ్వాడ రైల్వే కాలనీ",
    "landmark": "ప్రధాన పార్క్ దగ్గర",
    "duration": "3 రోజులు",
    "citizenName": "లక్ష్మీ దేవి"
  }
}`;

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

function cleanOptionalString(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
}

function normalizeVersion(version, requiredLabel) {
  if (!version || typeof version !== "object" || Array.isArray(version)) {
    throw new Error(`Summary version '${requiredLabel}' must be an object.`);
  }
  const summary = typeof version.summary === "string" ? version.summary.trim() : "";
  const problem = typeof version.problem === "string" ? version.problem.trim() : "";
  const location = typeof version.location === "string" ? version.location.trim() : "";
  if (!summary || !problem || !location) {
    throw new Error(`Summary version '${requiredLabel}' is missing required text fields.`);
  }
  return {
    summary,
    problem,
    location,
    landmark: cleanOptionalString(version.landmark),
    duration: cleanOptionalString(version.duration),
    citizenName: cleanOptionalString(version.citizenName),
  };
}

/**
 * POST /api/summary
 * Accepts structured complaint draft fields.
 * Returns { english: {...}, telugu: {...}, model }.
 */
async function handleSummary(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, {
      error: "METHOD_NOT_ALLOWED",
      message: "Use POST for /api/summary.",
    });
  }

  const apiKey = (process.env.SARVAM_API_KEY || "").trim();
  if (!apiKey) {
    return sendJson(res, 500, {
      error: "MISSING_API_KEY",
      message: "Server is missing SARVAM_API_KEY for bilingual summary generation.",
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

  const problem = typeof body?.problem === "string" ? body.problem.trim() : "";
  const location = typeof body?.location === "string" ? body.location.trim() : "";
  if (!problem || !location) {
    return sendJson(res, 400, {
      error: "MISSING_FIELDS",
      message: "Problem and location are required to build bilingual summaries.",
    });
  }

  const inputPayload = {
    categoryEn: cleanOptionalString(body.categoryEn) || "Other Civic Issue",
    categoryTe: cleanOptionalString(body.categoryTe) || "ఇతర పౌర సమస్య",
    priorityEn: cleanOptionalString(body.priorityEn) || "Medium",
    priorityTe: cleanOptionalString(body.priorityTe) || "మధ్యస్థం",
    problem: problem.slice(0, 1000),
    location: location.slice(0, 400),
    landmark: cleanOptionalString(body.landmark)?.slice(0, 300) || null,
    duration: cleanOptionalString(body.duration)?.slice(0, 200) || null,
    citizenName: cleanOptionalString(body.citizenName)?.slice(0, 200) || null,
  };

  const payload = {
    model: SARVAM_CHAT_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify(inputPayload) },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
    max_tokens: 1400,
  };

  if (SARVAM_CHAT_MODEL === "sarvam-105b") {
    payload.reasoning_effort = "low";
    payload.max_tokens = 2048;
  }

  try {
    const response = await fetch(SARVAM_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(SUMMARY_TIMEOUT_MS),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return sendJson(res, 502, {
          error: "INVALID_API_KEY",
          message: "Sarvam AI rejected the API key for summary generation.",
        });
      }
      if (response.status === 429) {
        return sendJson(res, 429, {
          error: "RATE_LIMITED",
          message: "Too many summary requests. Please wait a moment and try again.",
        });
      }
      return sendJson(res, 502, {
        error: "SUMMARY_ERROR",
        message: `Sarvam AI returned HTTP ${response.status} while creating summaries.`,
      });
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return sendJson(res, 502, {
        error: "EMPTY_SUMMARY_RESPONSE",
        message: "Sarvam AI returned an empty summary response.",
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(stripCodeFences(content));
    } catch {
      return sendJson(res, 502, {
        error: "INVALID_SUMMARY_JSON",
        message: "Summary response was not valid JSON.",
      });
    }

    const english = normalizeVersion(parsed?.english, "english");
    const telugu = normalizeVersion(parsed?.telugu, "telugu");

    return sendJson(res, 200, {
      english,
      telugu,
      model: SARVAM_CHAT_MODEL,
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return sendJson(res, 504, {
        error: "REQUEST_TIMEOUT",
        message: "Bilingual summary generation timed out.",
      });
    }
    if (err?.message && err.message.includes("Summary version")) {
      return sendJson(res, 502, {
        error: "INVALID_SUMMARY_SCHEMA",
        message: err.message,
      });
    }
    console.error("Error in /api/summary:", err?.message || err);
    return sendJson(res, 502, {
      error: "NETWORK_ERROR",
      message: "Could not generate bilingual summaries right now.",
    });
  }
}

module.exports = {
  handleSummary,
  normalizeVersion,
};
