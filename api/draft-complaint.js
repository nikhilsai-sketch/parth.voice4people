const { handleDraftComplaint } = require("../lib/draftComplaint");

module.exports = async function handler(req, res) {
  return handleDraftComplaint(req, res);
};
