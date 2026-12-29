/**
 * Vercel Serverless Function: POST /api/transcribe
 * Receives audio from the browser, attaches SARVAM_API_KEY from Vercel's
 * environment variables, and forwards it securely to Sarvam Saaras v4.
 */
const { handleTranscribe, sendJson } = require("../lib/sarvam");

async function handler(req, res) {
  try {
    return await handleTranscribe(req, res);
  } catch (err) {
    console.error("Unhandled error in /api/transcribe:", err?.message || err);
    if (!res.headersSent) {
      return sendJson(res, 500, {
        error: "SERVER_ERROR",
        message: "Unexpected server error while processing audio.",
      });
    }
  }
}

// Keep raw multipart/form-data untouched so Response.formData() can parse binary audio
handler.config = {
  api: {
    bodyParser: false,
  },
};

module.exports = handler;
