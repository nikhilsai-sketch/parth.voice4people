/**
 * Features 5–6: Simple JSON File Storage & Unique Reference Number Generator
 *
 * Why JSON file storage?
 * - Zero database setup or cloud accounts needed for a beginner hackathon team.
 * - You can open data/complaints.json directly to inspect saved records.
 * - Survives server restarts.
 * - Later, you can swap ONLY this file for MongoDB, PostgreSQL, or Firebase.
 */

const fs = require("fs");
const path = require("path");
const { DEFAULT_STATUS, REFERENCE_PREFIX, STARTING_NUMBER } = require("./config");

const DEFAULT_DB_FILE = path.join(__dirname, "..", "data", "complaints.json");

function createEmptyDb() {
  return {
    nextCounter: STARTING_NUMBER,
    complaints: [],
  };
}

/**
 * Read the JSON database safely. Creates an empty structure if the file doesn't exist yet.
 */
function readDb(filePath = DEFAULT_DB_FILE) {
  if (!fs.existsSync(filePath)) {
    return createEmptyDb();
  }

  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) {
    return createEmptyDb();
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${filePath}: ${err.message}`);
  }
  const complaints = Array.isArray(parsed.complaints) ? parsed.complaints : [];
  const nextCounter =
    Number.isInteger(parsed.nextCounter) && parsed.nextCounter >= STARTING_NUMBER
      ? parsed.nextCounter
      : STARTING_NUMBER + complaints.length;

  return { nextCounter, complaints };
}

/**
 * Save the JSON database atomically (write to a temp file, then rename)
 * so the file cannot be corrupted if the process stops mid-write.
 */
function writeDb(db, filePath = DEFAULT_DB_FILE) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tempPath, filePath);
}

/**
 * Generate a unique sequential reference number: PARTH-1001, PARTH-1002, ...
 */
function generateNextId(db) {
  const usedIds = new Set(db.complaints.map((item) => item.id));
  let counter = db.nextCounter;
  let candidate = `${REFERENCE_PREFIX}-${counter}`;

  while (usedIds.has(candidate)) {
    counter += 1;
    candidate = `${REFERENCE_PREFIX}-${counter}`;
  }

  db.nextCounter = counter + 1;
  return candidate;
}

/**
 * Create and save a new complaint record.
 */
function createComplaint(data, filePath = DEFAULT_DB_FILE) {
  const db = readDb(filePath);
  const id = generateNextId(db);
  const now = new Date().toISOString();

  const record = {
    id,
    citizenName: data.citizenName, // null when omitted
    category: data.category,
    problem: data.problem,
    location: data.location,
    address: data.address,
    language: data.language,
    status: DEFAULT_STATUS,
    isDemo: true,
    createdAt: now,
    updatedAt: now,
  };

  db.complaints.unshift(record); // Newest complaint first
  writeDb(db, filePath);
  return record;
}

/**
 * List all saved complaints with optional filtering by status or category.
 */
function listComplaints(filters = {}, filePath = DEFAULT_DB_FILE) {
  const db = readDb(filePath);
  return db.complaints.filter((item) => {
    if (
      filters.status &&
      item.status.toLowerCase() !== String(filters.status).trim().toLowerCase()
    ) {
      return false;
    }
    if (
      filters.category &&
      !item.category.toLowerCase().includes(String(filters.category).trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });
}

/**
 * Find one complaint by its unique reference ID (e.g. PARTH-1001).
 */
function findComplaintById(id, filePath = DEFAULT_DB_FILE) {
  const db = readDb(filePath);
  const target = String(id).toUpperCase();
  return db.complaints.find((item) => item.id.toUpperCase() === target) || null;
}

/**
 * Update the status of an existing complaint (e.g. "Received (Demo)" -> "Pending").
 */
function updateComplaintStatus(id, nextStatus, filePath = DEFAULT_DB_FILE) {
  const db = readDb(filePath);
  const target = String(id).toUpperCase();
  const complaint = db.complaints.find((item) => item.id.toUpperCase() === target);
  if (!complaint) return null;

  complaint.status = nextStatus;
  complaint.updatedAt = new Date().toISOString();
  writeDb(db, filePath);
  return complaint;
}

module.exports = {
  DEFAULT_DB_FILE,
  createComplaint,
  listComplaints,
  findComplaintById,
  updateComplaintStatus,
};
