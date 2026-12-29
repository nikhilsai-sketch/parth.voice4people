/**
 * Shared Sarvam Bulbul Text-to-Speech handler for:
 *  - Vercel Serverless Function (api/speak.js)
 *  - Local development server (server.js)
 *
 * Calls POST https://api.sarvam.ai/text-to-speech with zero external packages.
 * Returns compact base64 MP3 audio ready for browser Audio() playback.
 */

const { sendJson } = require("./sarvam");
const { getSarvamApiKeys, fetchWithSarvamFailover } = require("./apiKeys");

const SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech";
const SARVAM_TTS_MODEL = (process.env.SARVAM_TTS_MODEL || "bulbul:v4-flash").trim() || "bulbul:v4-flash";
const SPEAKER_EN_FEMALE = (process.env.SARVAM_TTS_SPEAKER_EN_FEMALE || process.env.SARVAM_TTS_SPEAKER_EN || "simran_en_customer").trim() || "simran_en_customer";
const SPEAKER_EN_MALE = (process.env.SARVAM_TTS_SPEAKER_EN_MALE || "dev_en_conversational").trim() || "dev_en_conversational";
const SPEAKER_TE_FEMALE = (process.env.SARVAM_TTS_SPEAKER_TE_FEMALE || process.env.SARVAM_TTS_SPEAKER_TE || "bindu_te_customer").trim() || "bindu_te_customer";
const SPEAKER_TE_MALE = (process.env.SARVAM_TTS_SPEAKER_TE_MALE || "srinath_te_customer").trim() || "srinath_te_customer";
const TTS_TIMEOUT_MS = 25000;
const MAX_TEXT_LENGTH = 2500;
const MAX_JSON_BODY_BYTES = 50 * 1024;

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

function normalizeLanguageCode(raw) {
  const value = String(raw || "").trim().toLowerCase();
  if (
    value === "te" ||
    value === "te-in" ||
    value === "telugu" ||
    value === "tenglish" ||
    value === "te-en" ||
    value === "telugu-english"
  ) {
    return "te-IN";
  }
  return "en-IN";
}

function normalizeVoiceGender(raw) {
  return String(raw || "").trim().toLowerCase() === "male" ? "male" : "female";
}

function pickSpeaker(languageCode, model, voiceGender = "female") {
  if (model === "bulbul:v3") {
    return voiceGender === "male" ? "shubh" : "ishita";
  }
  if (languageCode === "te-IN") {
    return voiceGender === "male" ? SPEAKER_TE_MALE : SPEAKER_TE_FEMALE;
  }
  return voiceGender === "male" ? SPEAKER_EN_MALE : SPEAKER_EN_FEMALE;
}

/**
 * POST /api/speak
 * Accepts JSON: { text: "string", language?: "en" | "te" | "en-IN" | "te-IN", gender?: "female" | "male" }
 * Returns JSON: { audioBase64, mimeType, model, speaker, voiceGender, languageCode }
 */
async function handleSpeak(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, {
      error: "METHOD_NOT_ALLOWED",
      message: "Use POST for /api/speak.",
    });
  }

  const apiKeys = getSarvamApiKeys();
  if (apiKeys.length === 0) {
    return sendJson(res, 500, {
      error: "MISSING_API_KEY",
      message: "Server is missing SARVAM_API_KEY for Text-to-Speech.",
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

  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) {
    return sendJson(res, 400, {
      error: "MISSING_TEXT",
      message: "Text is required to generate speech.",
    });
  }

  const clippedText = text.slice(0, MAX_TEXT_LENGTH);
  const languageCode = normalizeLanguageCode(body.language_code || body.language);
  const voiceGender = normalizeVoiceGender(body.gender || body.voiceGender);
  const speaker = pickSpeaker(languageCode, SARVAM_TTS_MODEL, voiceGender);

  try {
    const { response, rawText } = await fetchWithSarvamFailover(
      SARVAM_TTS_URL,
      (apiKey) => ({
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: clippedText,
          language_code: languageCode,
          model: SARVAM_TTS_MODEL,
          speaker,
          output_audio_codec: "mp3",
          speech_sample_rate: 22050,
        }),
        signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
      }),
      { label: "api/speak", keys: apiKeys },
    );

    if (!response.ok) {
      if (response.status === 402) {
        return sendJson(res, 402, {
          error: "CREDITS_EXHAUSTED",
          message:
            "All configured Sarvam AI API keys have run out of credits for Text-to-Speech.",
        });
      }
      if (response.status === 401 || response.status === 403) {
        return sendJson(res, 502, {
          error: "INVALID_API_KEY",
          message: "Sarvam AI rejected the API key for Text-to-Speech.",
        });
      }
      if (response.status === 429) {
        return sendJson(res, 429, {
          error: "RATE_LIMITED",
          message: "Too many TTS requests. Please try again in a moment.",
        });
      }
      return sendJson(res, 502, {
        error: "TTS_ERROR",
        message: `Sarvam TTS returned HTTP ${response.status}. ${String(rawText || "").slice(0, 140)}`.trim(),
      });
    }

    const data = rawText ? JSON.parse(rawText) : {};
    const audioBase64 = data?.audios?.[0];
    if (typeof audioBase64 !== "string" || !audioBase64) {
      return sendJson(res, 502, {
        error: "EMPTY_TTS_AUDIO",
        message: "Sarvam TTS did not return audio data.",
      });
    }

    return sendJson(res, 200, {
      audioBase64,
      mimeType: "audio/mpeg",
      model: SARVAM_TTS_MODEL,
      speaker,
      voiceGender,
      languageCode,
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return sendJson(res, 504, {
        error: "REQUEST_TIMEOUT",
        message: "Voice generation timed out.",
      });
    }
    console.error("Error in /api/speak:", err?.message || err);
    return sendJson(res, 502, {
      error: "NETWORK_ERROR",
      message: "Could not reach Sarvam Text-to-Speech right now.",
    });
  }
}

module.exports = {
  SARVAM_TTS_MODEL,
  SPEAKER_EN_FEMALE,
  SPEAKER_EN_MALE,
  SPEAKER_TE_FEMALE,
  SPEAKER_TE_MALE,
  handleSpeak,
};
