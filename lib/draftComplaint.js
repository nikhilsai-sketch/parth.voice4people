/**
 * Shared Formal Complaint Drafting Skill for:
 *  - Vercel Serverless Function (api/draft-complaint.js)
 *  - Local development server (server.js)
 *
 * Takes all collected complaint inputs (English, Telugu, or Tenglish) and
 * drafts TWO properly formatted formal civic complaint letters:
 *  - english: 100% formal English (Latin script only)
 *  - telugu:  100% formal Telugu (Telugu script)
 */

const { sendJson } = require("./sarvam");
const { getSarvamApiKeys, fetchWithSarvamFailover } = require("./apiKeys");
const { SARVAM_CHAT_MODEL, stripCodeFences } = require("./analyze");

const SARVAM_CHAT_URL = "https://api.sarvam.ai/v2/chat/completions";
const DRAFT_TIMEOUT_MS = 28000;
const MAX_JSON_BODY_BYTES = 50 * 1024;

const SYSTEM_PROMPT = `You are an expert civic complaint letter writer for PARTH – Voice for People in India.

Take ALL provided complaint inputs (which may be written in English, Telugu, or Tenglish) and draft TWO completely separate, properly structured formal civic complaint letters addressed to the appropriate municipal authority:
1. "english": Written COMPLETELY in polite, formal, official English (Latin script ONLY — zero Telugu characters). Transliterate any Telugu street, area, village, city, landmark, or citizen names into English.
2. "telugu": Written COMPLETELY in polite, formal, official Telugu (Telugu script for all prose, headings, and values). Transliterate any English street, area, village, city, landmark, or citizen names into Telugu script.

Rules:
- Use EVERY non-null input accurately (category, department, priority, problem, location, landmark, duration, citizenName, date).
- Do NOT invent missing facts, phone numbers, ward numbers, or addresses.
- If citizenName is null or empty, sign as "A Concerned Citizen" (English) and "ఒక బాధ్యతాయుత పౌరుడు" (Telugu).
- Include 2 short, well-mannered formal paragraphs in "body" separated by a blank line ("\\n\\n"):
  - Paragraph 1: Respectfully state the exact problem, location, nearby landmark (if given), and duration (if given).
  - Paragraph 2: Mention the inconvenience/public impact and politely request prompt inspection and resolution appropriate to the priority level.
- Do NOT claim the complaint has already been submitted to government authorities.
- Return ONLY a valid JSON object matching this exact schema:
{
  "english": {
    "to": "The Sanitation Officer,\\nSanitation Wing,\\nLocal Municipal Office",
    "subject": "Request for Prompt Clearance of Uncollected Garbage at Duvvada Railway Colony",
    "salutation": "Respected Sir/Madam,",
    "body": "I would like to respectfully bring to your attention that garbage has not been collected at Duvvada Railway Colony, near Main Park, for the past three days. The accumulated waste is causing inconvenience and an unhygienic environment for residents in the area.\\n\\nConsidering this as a Medium priority civic concern, I kindly request your department to arrange prompt inspection and garbage clearance at the earliest.",
    "closing": "Thanking you,",
    "signature": "Yours sincerely,\\nLakshmi Devi"
  },
  "telugu": {
    "to": "పారిశుధ్య అధికారి వారికి,\\nపారిశుధ్య విభాగం,\\nస్థానిక మున్సిపల్ కార్యాలయం",
    "subject": "దువ్వాడ రైల్వే కాలనీలో పేరుకుపోయిన చెత్త తొలగింపుపై వినతి",
    "salutation": "గౌరవనీయులైన వారికి,",
    "body": "దువ్వాడ రైల్వే కాలనీలో ప్రధాన పార్క్ దగ్గర గత మూడు రోజులుగా చెత్త సేకరించడం లేదని తమ దృష్టికి గౌరవపూర్వకంగా తీసుకువస్తున్నాను. దీని వల్ల స్థానిక నివాసితులకు తీవ్ర అసౌకర్యం మరియు అపరిశుభ్ర వాతావరణం ఏర్పడుతోంది.\\n\\nఈ సమస్యను మధ్యస్థ ప్రాధాన్యత గల పౌర సమస్యగా పరిగణించి, దయచేసి త్వరగా పరిశీలన జరిపి చెత్త తొలగింపుకు చర్యలు తీసుకోవాలని కోరుతున్నాను.",
    "closing": "ధన్యవాదాలతో,",
    "signature": "ఇట్లు,\\nలక్ష్మీ దేవి"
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

function cleanOptional(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
}

function normalizeLetter(letter, lang, dateLabel, referenceNumber) {
  if (!letter || typeof letter !== "object" || Array.isArray(letter)) {
    throw new Error(`Draft letter '${lang}' must be an object.`);
  }
  const to = cleanOptional(letter.to);
  const subject = cleanOptional(letter.subject);
  const salutation = cleanOptional(letter.salutation);
  const body = cleanOptional(letter.body);
  const closing = cleanOptional(letter.closing);
  const signature = cleanOptional(letter.signature);

  if (!to || !subject || !salutation || !body || !closing || !signature) {
    throw new Error(`Draft letter '${lang}' is missing required sections.`);
  }

  const isTe = lang === "telugu";
  const refLine = referenceNumber
    ? isTe
      ? `డెమో రిఫరెన్స్ నంబర్: ${referenceNumber}`
      : `Demo Reference ID: ${referenceNumber}`
    : null;
  const dateLine = isTe ? `తేదీ: ${dateLabel}` : `Date: ${dateLabel}`;
  const toHeader = isTe ? "కు," : "To,";
  const subjectHeader = isTe ? `విషయం: ${subject}` : `Subject: ${subject}`;
  const demoNote = isTe
    ? "(గమనిక: ఇది PARTH డెమో డ్రాఫ్ట్ మాత్రమే — ప్రభుత్వ అధికారులకు అధికారికంగా పంపబడలేదు.)"
    : "(Note: Draft prepared by PARTH – Demo only, not officially submitted to government authorities.)";

  const fullText = [
    toHeader,
    to,
    "",
    dateLine,
    refLine || "",
    "",
    subjectHeader,
    "",
    salutation,
    "",
    body,
    "",
    closing,
    signature,
    "",
    demoNote,
  ]
    .filter((line, idx, arr) => {
      if (line === "" && (idx === 0 || arr[idx - 1] === "")) return false;
      return true;
    })
    .join("\n")
    .trim();

  return {
    to,
    date: dateLabel,
    referenceNumber: referenceNumber || null,
    subject,
    salutation,
    body,
    closing,
    signature,
    fullText,
  };
}

/**
 * POST /api/draft-complaint
 * Accepts all collected complaint inputs.
 * Returns { english: {...}, telugu: {...}, model }.
 */
async function handleDraftComplaint(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, {
      error: "METHOD_NOT_ALLOWED",
      message: "Use POST for /api/draft-complaint.",
    });
  }

  const apiKeys = getSarvamApiKeys();
  if (apiKeys.length === 0) {
    return sendJson(res, 500, {
      error: "MISSING_API_KEY",
      message: "Server is missing SARVAM_API_KEY for drafting complaints.",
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

  const problem = cleanOptional(body?.problem);
  const location = cleanOptional(body?.location);
  if (!problem || !location) {
    return sendJson(res, 400, {
      error: "MISSING_FIELDS",
      message: "Problem and location are required to sketch a formal complaint.",
    });
  }

  const now = new Date();
  const dateLabelEn =
    cleanOptional(body?.dateLabelEn) ||
    now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const dateLabelTe = cleanOptional(body?.dateLabelTe) || dateLabelEn;
  const referenceNumber = cleanOptional(body?.referenceNumber);

  const inputPayload = {
    categoryEn: cleanOptional(body?.categoryEn) || "Other Civic Issue",
    categoryTe: cleanOptional(body?.categoryTe) || "ఇతర పౌర సమస్య",
    departmentEn: cleanOptional(body?.departmentEn) || "Local Municipal Office",
    departmentTe: cleanOptional(body?.departmentTe) || "స్థానిక మున్సిపల్ కార్యాలయం",
    priorityEn: cleanOptional(body?.priorityEn) || "Medium",
    priorityTe: cleanOptional(body?.priorityTe) || "మధ్యస్థం",
    problem: problem.slice(0, 1200),
    location: location.slice(0, 400),
    landmark: cleanOptional(body?.landmark)?.slice(0, 300) || null,
    duration: cleanOptional(body?.duration)?.slice(0, 200) || null,
    citizenName: cleanOptional(body?.citizenName)?.slice(0, 200) || null,
    date: dateLabelEn,
  };

  const payload = {
    model: SARVAM_CHAT_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify(inputPayload) },
    ],
    response_format: { type: "json_object" },
    temperature: 0.15,
    max_tokens: 1800,
  };

  if (SARVAM_CHAT_MODEL === "sarvam-105b") {
    payload.reasoning_effort = "low";
    payload.max_tokens = 2400;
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
        signal: AbortSignal.timeout(DRAFT_TIMEOUT_MS),
      }),
      { label: "api/draft-complaint", keys: apiKeys },
    );

    if (!response.ok) {
      if (response.status === 402) {
        return sendJson(res, 402, {
          error: "CREDITS_EXHAUSTED",
          message:
            "All configured Sarvam AI API keys have run out of credits while drafting the complaint.",
        });
      }
      if (response.status === 401 || response.status === 403) {
        return sendJson(res, 502, {
          error: "INVALID_API_KEY",
          message: "Sarvam AI rejected the API key while drafting the complaint.",
        });
      }
      if (response.status === 429) {
        return sendJson(res, 429, {
          error: "RATE_LIMITED",
          message: "Too many draft requests. Please wait a moment and try again.",
        });
      }
      return sendJson(res, 502, {
        error: "DRAFT_ERROR",
        message: `Sarvam AI returned HTTP ${response.status} while drafting the complaint.`,
      });
    }

    const data = rawText ? JSON.parse(rawText) : {};
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return sendJson(res, 502, {
        error: "EMPTY_DRAFT_RESPONSE",
        message: "Sarvam AI returned an empty complaint draft.",
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(stripCodeFences(content));
    } catch {
      return sendJson(res, 502, {
        error: "INVALID_DRAFT_JSON",
        message: "Draft response was not valid JSON.",
      });
    }

    const english = normalizeLetter(parsed?.english, "english", dateLabelEn, referenceNumber);
    const telugu = normalizeLetter(parsed?.telugu, "telugu", dateLabelTe, referenceNumber);

    return sendJson(res, 200, {
      english,
      telugu,
      model: SARVAM_CHAT_MODEL,
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return sendJson(res, 504, {
        error: "REQUEST_TIMEOUT",
        message: "Formal complaint drafting timed out.",
      });
    }
    if (err?.message && err.message.includes("Draft letter")) {
      return sendJson(res, 502, {
        error: "INVALID_DRAFT_SCHEMA",
        message: err.message,
      });
    }
    console.error("Error in /api/draft-complaint:", err?.message || err);
    return sendJson(res, 502, {
      error: "NETWORK_ERROR",
      message: "Could not draft formal complaints right now.",
    });
  }
}

module.exports = {
  handleDraftComplaint,
  normalizeLetter,
};
