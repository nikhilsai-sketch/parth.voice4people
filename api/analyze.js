/**
 * Vercel Serverless Function: POST /api/analyze
 * Extracts structured civic complaint details from Telugu/English text via Sarvam AI (sarvam-105b).
 */
const { handleAnalyze } = require("../lib/analyze");
const { sendJson } = require("../lib/sarvam");

module.exports = async function handler(req, res) {
  try {
    return await handleAnalyze(req, res);
  } catch (err) {
    console.error("Unhandled error in /api/analyze:", err?.message || err);
    if (!res.headersSent) {
      return sendJson(res, 500, {
        error: "SERVER_ERROR",
        message: "Unexpected server error while analyzing complaint.",
      });
    }
  }
};
