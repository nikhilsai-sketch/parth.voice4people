/**
 * Shared configuration constants for Member 4's Complaint Details & Registration module.
 * Keeping rules in one place makes it easy for teammates to see what values are accepted.
 */

const PORT = Number(process.env.PORT) || 4000;

// Allowed status labels (clearly marked as demo — NOT official government submissions)
const DEFAULT_STATUS = "Received (Demo)";
const ALLOWED_STATUSES = ["Received (Demo)", "Pending"];

// Supported languages for bilingual Telugu & English civic complaints
// (includes BCP-47 codes from Sarvam STT and code-mixed labels from complaint_ai)
const ALLOWED_LANGUAGES = [
  "English",
  "Telugu",
  "en",
  "te",
  "en-IN",
  "te-IN",
  "Telugu-English",
  "English-Telugu",
  "Mixed",
];

// Standard reference number prefix and starting number (first ID => PARTH-1001)
const REFERENCE_PREFIX = "PARTH";
const STARTING_NUMBER = 1001;

// Safety limits for text inputs
const MAX_PROBLEM_LENGTH = 1000;
const MAX_FIELD_LENGTH = 200;

// Honest disclaimer returned with every complaint response
const DEMO_NOTICE =
  "Demo only: This complaint is stored locally for the PARTH hackathon prototype. It has NOT been officially submitted to any government authority.";

module.exports = {
  PORT,
  DEFAULT_STATUS,
  ALLOWED_STATUSES,
  ALLOWED_LANGUAGES,
  REFERENCE_PREFIX,
  STARTING_NUMBER,
  MAX_PROBLEM_LENGTH,
  MAX_FIELD_LENGTH,
  DEMO_NOTICE,
};
