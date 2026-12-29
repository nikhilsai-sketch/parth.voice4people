/**
 * Shared Sarvam Saaras v4 handlers for both:
 *  - Local development (server.js)
 *  - Vercel Serverless Functions (api/health.js, api/transcribe.js)
 *
 * Zero external dependencies — uses built-in Node.js 20+ Web Fetch APIs
 * (fetch, FormData, Blob, Response.formData).
 */

const path = require("path");
const { getSarvamApiKeys, fetchWithSarvamFailover } = require("./apiKeys");

// Official Sarvam AI Speech-to-Text REST endpoint & latest recommended model
const SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text";
const SARVAM_MODEL = "saaras:v4";
const SARVAM_MODE = "transcribe";
const SARVAM_TIMEOUT_MS = 28000; // Slightly under Vercel's 30s default function timeout

// Vercel Serverless Functions enforce a 4.5 MB max request body size.
// A 30-second voice clip (WebM/Opus, MP3, M4A, or 16kHz mono WAV) is typically 0.2–1 MB.
const MAX_AUDIO_SIZE_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_SIZE_BYTES = 4.4 * 1024 * 1024;

// Allowed languages for this bilingual Telugu + English civic assistant
const ALLOWED_LANGUAGE_CODES = new Set(["unknown", "te-IN", "en-IN"]);

// Audio MIME types supported by Sarvam's REST Speech-to-Text API
const ALLOWED_MIME_TYPES = new Set([
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/opus",
  "audio/flac",
  "audio/x-flac",
  "audio/webm",
  "audio/amr",
  "audio/x-ms-wma",
  "video/webm", // Some browsers label WebM audio recordings as video/webm
]);

const EXTENSION_TO_MIME = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".flac": "audio/flac",
  ".webm": "audio/webm",
  ".amr": "audio/amr",
  ".wma": "audio/x-ms-wma",
};

const MIME_TO_EXTENSION = {
  "audio/wav": ".wav",
  "audio/wave": ".wav",
  "audio/x-wav": ".wav",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/m4a": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/aac": ".aac",
  "audio/ogg": ".ogg",
  "audio/opus": ".ogg",
  "audio/flac": ".flac",
  "audio/x-flac": ".flac",
  "audio/webm": ".webm",
  "audio/amr": ".amr",
  "audio/x-ms-wma": ".wma",
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

/**
 * Strip parameters such as ";codecs=opus" from MIME types.
 * Example: "audio/webm;codecs=opus" -> "audio/webm"
 */
function normalizeMimeType(rawMime, originalName = "") {
  const baseMime = String(rawMime || "").split(";")[0].trim().toLowerCase();
  if (baseMime === "video/webm") return "audio/webm";
  if (baseMime && baseMime !== "application/octet-stream") return baseMime;
  const ext = path.extname(originalName).toLowerCase();
  return EXTENSION_TO_MIME[ext] || baseMime;
}

function isSupportedAudio(mimeType, fileName) {
  const cleanMime = normalizeMimeType(mimeType, fileName);
  const ext = path.extname(fileName || "").toLowerCase();
  return ALLOWED_MIME_TYPES.has(cleanMime) || Boolean(EXTENSION_TO_MIME[ext]);
}

/**
 * Read the raw HTTP request body into a Buffer while enforcing a max byte limit.
 */
function readRequestBody(req, maxBytes) {
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > maxBytes) {
      const err = new Error(
        "Audio file is too large (max 4 MB for web upload). Please upload a shorter clip (30 seconds or less)."
      );
      err.statusCode = 413;
      err.code = "FILE_TOO_LARGE";
      return Promise.reject(err);
    }
    return Promise.resolve(req.body);
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let aborted = false;

    req.on("data", (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        aborted = true;
        const err = new Error(
          "Audio file is too large (max 4 MB for web upload). Please upload a shorter clip (30 seconds or less)."
        );
        err.statusCode = 413;
        err.code = "FILE_TOO_LARGE";
        req.resume();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });

    req.on("error", (err) => {
      if (!aborted) reject(err);
    });
  });
}

/**
 * Turn Sarvam API error responses into clear, beginner-friendly messages
 * without ever exposing your API key or raw stack traces.
 */
function mapSarvamError(status, payload) {
  const apiMessage =
    payload?.error?.message ||
    payload?.detail ||
    payload?.message ||
    "";

  const lower = String(apiMessage).toLowerCase();

  if (status === 401 || status === 403) {
    return {
      status: 502,
      code: "INVALID_API_KEY",
      message:
        "Sarvam AI rejected the API key. Check that SARVAM_API_KEY is valid and active in your Sarvam dashboard.",
    };
  }

  if (status === 402) {
    return {
      status: 402,
      code: "CREDITS_EXHAUSTED",
      message:
        "All configured Sarvam AI API keys have run out of credits. Add credits or a backup key (SARVAM_API_KEY_2) and try again.",
    };
  }

  if (status === 400) {
    if (lower.includes("duration") || lower.includes("30 second")) {
      return {
        status: 400,
        code: "AUDIO_TOO_LONG",
        message:
          "This audio clip is longer than 30 seconds. Please record or upload a clip of 30 seconds or less.",
      };
    }
    if (
      lower.includes("file type") ||
      lower.includes("format") ||
      lower.includes("read the file")
    ) {
      return {
        status: 400,
        code: "INVALID_AUDIO",
        message:
          "Sarvam AI could not read this audio file. Make sure the recording is not empty or corrupted and try WAV, MP3, or WebM.",
      };
    }
    return {
      status: 400,
      code: "SARVAM_BAD_REQUEST",
      message:
        apiMessage ||
        "The audio request was rejected by Sarvam AI. Please try again with a different clip.",
    };
  }

  if (status === 429) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      message:
        "Too many requests sent to Sarvam AI. Please wait a few seconds and try again.",
    };
  }

  if (status === 503 || status >= 500) {
    return {
      status: 503,
      code: "SERVICE_UNAVAILABLE",
      message:
        "Sarvam AI is temporarily busy or unavailable. Please try again in a moment.",
    };
  }

  return {
    status: 502,
    code: "UPSTREAM_ERROR",
    message: apiMessage || "Could not transcribe audio right now. Please try again.",
  };
}

/**
 * GET /api/health
 * Tells the frontend whether the server is running and whether SARVAM_API_KEY
 * is configured — returns only true/false, NEVER the key itself.
 */
function handleHealth(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, {
      error: "METHOD_NOT_ALLOWED",
      message: "Use GET for /api/health.",
    });
  }

  const apiKeys = getSarvamApiKeys();
  return sendJson(res, 200, {
    status: "ok",
    model: SARVAM_MODEL,
    chatModel:
      (process.env.SARVAM_CHAT_MODEL || "sarvam-105b-conversations").trim() ||
      "sarvam-105b-conversations",
    ttsModel: (process.env.SARVAM_TTS_MODEL || "bulbul:v4-flash").trim() || "bulbul:v4-flash",
    apiKeyConfigured: apiKeys.length > 0,
    apiKeyCount: apiKeys.length,
  });
}

/**
 * POST /api/transcribe
 * Accepts multipart/form-data with:
 *   - audio: the audio file or recorded blob (required, <= 30 seconds, <= 4 MB)
 *   - language_code: "unknown" (auto-detect), "te-IN" (Telugu), or "en-IN" (English)
 */
async function handleTranscribe(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, {
      error: "METHOD_NOT_ALLOWED",
      message: "Use POST for /api/transcribe.",
    });
  }

  const contentType = req.headers["content-type"] || "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return sendJson(res, 400, {
      error: "INVALID_CONTENT_TYPE",
      message: "Request must be multipart/form-data containing an audio file.",
    });
  }

  // 1. Read & parse the incoming multipart form
  let formData;
  try {
    const rawBody = await readRequestBody(req, MAX_REQUEST_SIZE_BYTES);
    formData = await new Response(rawBody, {
      headers: { "content-type": contentType },
    }).formData();
  } catch (err) {
    if (err.code === "FILE_TOO_LARGE") {
      return sendJson(res, 413, {
        error: "FILE_TOO_LARGE",
        message: err.message,
      });
    }
    return sendJson(res, 400, {
      error: "UPLOAD_ERROR",
      message: "Could not read the uploaded audio form data. Please try again.",
    });
  }

  // 2. Ensure at least one secret API key is configured on the server
  const apiKeys = getSarvamApiKeys();
  if (apiKeys.length === 0) {
    return sendJson(res, 500, {
      error: "MISSING_API_KEY",
      message:
        "Server is missing SARVAM_API_KEY. Add it in Vercel Environment Variables (or your local .env file) and redeploy/restart.",
    });
  }

  // 3. Validate the uploaded audio file
  const audioFile = formData.get("audio");
  if (!audioFile || typeof audioFile === "string" || typeof audioFile.arrayBuffer !== "function") {
    return sendJson(res, 400, {
      error: "MISSING_AUDIO",
      message: "No audio was received. Please record your voice or choose an audio file first.",
    });
  }

  if (audioFile.size === 0) {
    return sendJson(res, 400, {
      error: "EMPTY_AUDIO",
      message: "The audio file is empty (0 bytes). Please record or select a valid clip.",
    });
  }

  if (audioFile.size > MAX_AUDIO_SIZE_BYTES) {
    return sendJson(res, 413, {
      error: "FILE_TOO_LARGE",
      message:
        "Audio file is too large (max 4 MB). Please upload a shorter or compressed clip (30 seconds or less).",
    });
  }

  const originalName = audioFile.name || "complaint-audio.webm";
  if (!isSupportedAudio(audioFile.type, originalName)) {
    return sendJson(res, 400, {
      error: "UNSUPPORTED_FORMAT",
      message:
        "Unsupported audio format. Please record in the browser or upload WAV, MP3, OGG, M4A, AAC, FLAC, or WebM.",
    });
  }

  // 4. Validate the requested language code against our allowlist
  const requestedLang = String(formData.get("language_code") || "unknown").trim();
  if (!ALLOWED_LANGUAGE_CODES.has(requestedLang)) {
    return sendJson(res, 400, {
      error: "INVALID_LANGUAGE",
      message: "Invalid language selection. Choose Auto-detect, Telugu (te-IN), or English (en-IN).",
    });
  }

  // 5. Build the multipart/form-data payload expected by Sarvam Saaras v4
  const cleanMime = normalizeMimeType(audioFile.type, originalName);
  const originalExt = path.extname(originalName).toLowerCase();
  const ext = originalExt || MIME_TO_EXTENSION[cleanMime] || ".webm";
  const safeFilename = originalExt ? path.basename(originalName) : `complaint-audio${ext}`;

  const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
  const audioBlobType = cleanMime || "audio/webm";

  // 6. Send the audio securely to Sarvam AI (auto-switches to backup keys if credits run out)
  try {
    const { response, rawText } = await fetchWithSarvamFailover(
      SARVAM_STT_URL,
      (apiKey) => {
        const sarvamForm = new FormData();
        sarvamForm.append(
          "file",
          new Blob([audioBuffer], { type: audioBlobType }),
          safeFilename
        );
        sarvamForm.append("model", SARVAM_MODEL);
        sarvamForm.append("mode", SARVAM_MODE);
        sarvamForm.append("language_code", requestedLang);
        return {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
          body: sarvamForm,
          signal: AbortSignal.timeout(SARVAM_TIMEOUT_MS),
        };
      },
      { label: "api/transcribe", keys: apiKeys }
    );

    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = { message: rawText };
    }

    if (!response.ok) {
      const mapped = mapSarvamError(response.status, data);
      return sendJson(res, mapped.status, {
        error: mapped.code,
        message: mapped.message,
      });
    }

    // 7. Return recognized text and language metadata to the website
    return sendJson(res, 200, {
      transcript: typeof data.transcript === "string" ? data.transcript : "",
      languageCode: data.language_code || null,
      languageProbability:
        typeof data.language_probability === "number"
          ? data.language_probability
          : null,
      requestId: data.request_id || null,
      model: SARVAM_MODEL,
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return sendJson(res, 504, {
        error: "REQUEST_TIMEOUT",
        message:
          "Transcription took too long and timed out. Please try again with a shorter or clearer recording.",
      });
    }

    console.error("Error contacting Sarvam AI:", err?.message || err);
    return sendJson(res, 502, {
      error: "NETWORK_ERROR",
      message:
        "Could not reach Sarvam AI right now. Check your internet connection and try again.",
    });
  }
}

module.exports = {
  SARVAM_MODEL,
  MAX_AUDIO_SIZE_BYTES,
  sendJson,
  handleHealth,
  handleTranscribe,
};
