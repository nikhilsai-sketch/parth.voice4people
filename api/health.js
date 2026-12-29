/**
 * Vercel Serverless Function: GET /api/health
 * Checks whether the backend is live and whether SARVAM_API_KEY is set.
 */
const { handleHealth } = require("../lib/sarvam");

module.exports = function handler(req, res) {
  return handleHealth(req, res);
};
