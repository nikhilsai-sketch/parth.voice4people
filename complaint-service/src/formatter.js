/**
 * Features 7–8: Organized Complaint Formatting & Demo Status Display
 *
 * Returns both structured JSON fields (easy for frontend/teammates)
 * AND a human-readable `summaryText` block matching the expected output format:
 *
 *   Complaint ID: PARTH-1001
 *   Category: Garbage collection
 *   Location: Duvvada Railway Colony
 *   Status: Received (Demo)
 */

const { DEMO_NOTICE } = require("./config");

function formatComplaint(record) {
  const citizenDisplay = record.citizenName || "Anonymous";

  const summaryText = [
    `Complaint ID: ${record.id}`,
    `Citizen Name: ${citizenDisplay}`,
    `Category: ${record.category}`,
    `Problem: ${record.problem}`,
    `Location: ${record.location}`,
    `Language: ${record.language}`,
    `Status: ${record.status}`,
  ].join("\n");

  return {
    complaintId: record.id,
    citizenName: record.citizenName,
    category: record.category,
    problem: record.problem,
    location: record.location,
    address: record.address,
    language: record.language,
    status: record.status,
    isDemo: true,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    summaryText,
    demoNotice: DEMO_NOTICE,
  };
}

module.exports = {
  formatComplaint,
};
