/**
 * PARTH – Voice for People
 * Member 4 Module: Complaint Details & Registration REST API (Node.js + Express)
 *
 * Notice: This backend service handles ONLY complaint validation, storage,
 * reference number generation, and lookup. It does NOT include a frontend,
 * voice recording, or official government submission.
 */

const express = require("express");
const { ALLOWED_STATUSES, DEMO_NOTICE, PORT } = require("./src/config");
const {
  normalizeReferenceId,
  validateNewComplaint,
  validateStatusUpdate,
} = require("./src/validation");
const {
  createComplaint,
  findComplaintById,
  listComplaints,
  updateComplaintStatus,
} = require("./src/storage");
const { formatComplaint } = require("./src/formatter");

const app = express();

// Parse incoming JSON bodies (safety limit: 100 KB)
app.use(express.json({ limit: "100kb" }));

// Allow other teammates' apps (e.g. React on localhost:5173 or AI service) to call this API
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  return next();
});

// Handle invalid JSON bodies cleanly (instead of crashing or showing an HTML stack trace)
app.use((err, _req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      error: "INVALID_JSON",
      message: "Request body contains invalid JSON. Check commas, quotes, and braces.",
    });
  }
  return next(err);
});

/**
 * GET /api/health
 * Quick check to verify this module is running.
 */
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    service: "parth-complaint-service",
    status: "ok",
    allowedStatuses: ALLOWED_STATUSES,
    demoNotice: DEMO_NOTICE,
  });
});

/**
 * POST /api/complaints
 * Registers a new demo complaint from the AI module (or frontend).
 *
 * - Validates category, problem, and location (or street/area/village/city).
 * - If location is missing, returns 422 with `needsMoreInfo: true` and a bilingual
 *   English + Telugu prompt so the AI/voice module can ask the citizen.
 * - Generates a unique reference ID (PARTH-1001, PARTH-1002, ...).
 * - Stores the complaint in data/complaints.json with status "Received (Demo)".
 */
app.post("/api/complaints", (req, res, next) => {
  try {
    const validation = validateNewComplaint(req.body);

    if (!validation.ok) {
      return res.status(validation.statusCode).json({
        success: false,
        error: validation.needsMoreInfo ? "MISSING_LOCATION" : "VALIDATION_ERROR",
        needsMoreInfo: validation.needsMoreInfo,
        missingFields: validation.missingFields || [],
        prompt: validation.prompt || null,
        errors: validation.errors,
      });
    }

    const savedRecord = createComplaint(validation.data);
    const formatted = formatComplaint(savedRecord);

    return res.status(201).json({
      success: true,
      message: "Complaint registered in demo storage (NOT officially submitted).",
      complaint: formatted,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/complaints
 * Lists all saved demo complaints.
 * Optional query filters: ?status=Pending or ?category=Garbage
 */
app.get("/api/complaints", (req, res, next) => {
  try {
    const records = listComplaints({
      status: req.query.status,
      category: req.query.category,
    });

    return res.json({
      success: true,
      count: records.length,
      demoNotice: DEMO_NOTICE,
      complaints: records.map(formatComplaint),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/complaints/:id
 * Looks up a single complaint using its reference number (e.g. PARTH-1001).
 * Lookup is case-insensitive (parth-1001 works too).
 */
app.get("/api/complaints/:id", (req, res, next) => {
  try {
    const referenceId = normalizeReferenceId(req.params.id);
    if (!referenceId) {
      return res.status(400).json({
        success: false,
        error: "INVALID_REFERENCE_ID",
        message: "Invalid reference number format. Expected format like PARTH-1001.",
      });
    }

    const record = findComplaintById(referenceId);
    if (!record) {
      return res.status(404).json({
        success: false,
        error: "COMPLAINT_NOT_FOUND",
        message: `No demo complaint found with reference number ${referenceId}.`,
      });
    }

    return res.json({
      success: true,
      complaint: formatComplaint(record),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/complaints/:id/status
 * Optional helper for teammates/demo admins to change status between
 * "Received (Demo)" and "Pending".
 */
app.patch("/api/complaints/:id/status", (req, res, next) => {
  try {
    const referenceId = normalizeReferenceId(req.params.id);
    if (!referenceId) {
      return res.status(400).json({
        success: false,
        error: "INVALID_REFERENCE_ID",
        message: "Invalid reference number format. Expected format like PARTH-1001.",
      });
    }

    const validation = validateStatusUpdate(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        success: false,
        error: "INVALID_STATUS",
        errors: validation.errors,
      });
    }

    const updated = updateComplaintStatus(referenceId, validation.status);
    if (!updated) {
      return res.status(404).json({
        success: false,
        error: "COMPLAINT_NOT_FOUND",
        message: `No demo complaint found with reference number ${referenceId}.`,
      });
    }

    return res.json({
      success: true,
      message: `Status updated to "${validation.status}".`,
      complaint: formatComplaint(updated),
    });
  } catch (err) {
    return next(err);
  }
});

// Fallback for unknown routes
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: "NOT_FOUND",
    message: "Endpoint not found. Available routes: GET /api/health, POST /api/complaints, GET /api/complaints, GET /api/complaints/:id, PATCH /api/complaints/:id/status",
  });
});

// Global error handler (never leaks stack traces to clients)
app.use((err, _req, res, _next) => {
  console.error("Unexpected server error:", err?.message || err);
  res.status(500).json({
    success: false,
    error: "SERVER_ERROR",
    message: "Something went wrong on the complaint service. Please try again.",
  });
});

app.listen(PORT, () => {
  console.log(`PARTH Complaint Service running at http://localhost:${PORT}`);
  console.log(DEMO_NOTICE);
});
