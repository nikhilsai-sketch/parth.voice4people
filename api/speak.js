/**
 * Vercel Serverless Function: POST /api/speak
 * Converts PARTH assistant text (Telugu or English) into natural speech via Sarvam Bulbul v4 Flash.
 */
const { handleSpeak } = require("../lib/tts");
const { sendJson } = require("../lib/sarvam");

module.exports = async function handler(req, res) {
  try {
    return await handleSpeak(req, res);
  } catch (err) {
    console.error("Unhandled error in /api/speak:", err?.message || err);
    if (!res.headersSent) {
      return sendJson(res, 500, {
        error: "SERVER_ERROR",
        message: "Unexpected server error while generating speech.",
      });
    }
  }
};
