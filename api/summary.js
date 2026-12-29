const { handleSummary } = require("../lib/summary");

module.exports = async function handler(req, res) {
  return handleSummary(req, res);
};
