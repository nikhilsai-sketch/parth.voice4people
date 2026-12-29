/**
 * Feature-by-feature automated test script for Member 4's module.
 * Tests validation, missing-location prompts, address combining, storage,
 * unique PARTH-1001 ID generation, formatting, lookup, and status updates
 * using a temporary JSON file (never pollutes data/complaints.json).
 *
 * Run with: npm test  (or node test-module.js)
 */

const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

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

const tempDbPath = path.join(os.tmpdir(), `parth-test-${Date.now()}.json`);

try {
  // Feature 1 & 2: Accept structured AI complaint (optional citizenName omitted)
  const exampleValidation = validateNewComplaint({
    category: "Garbage collection",
    problem: "Garbage not collected for three days",
    location: "Duvvada Railway Colony",
    language: "Telugu",
  });
  assert.strictEqual(exampleValidation.ok, true);
  assert.strictEqual(exampleValidation.data.citizenName, null);
  assert.strictEqual(exampleValidation.data.language, "Telugu");

  // Feature 3: Ask for missing location with bilingual EN + TE prompt
  const missingLoc = validateNewComplaint({
    category: "Garbage collection",
    problem: "Garbage not collected for three days",
    language: "Telugu",
  });
  assert.strictEqual(missingLoc.ok, false);
  assert.strictEqual(missingLoc.statusCode, 422);
  assert.strictEqual(missingLoc.needsMoreInfo, true);
  assert.ok(missingLoc.missingFields.includes("location"));
  assert.ok(missingLoc.prompt.en && missingLoc.prompt.te);

  // Feature 4: Collect street, area, village, or city individually
  const structuredAddr = validateNewComplaint({
    citizenName: "Lakshmi Devi",
    category: "Water shortage",
    problem: "No drinking water since morning",
    street: "4th Lane",
    area: "Gandhi Nagar",
    city: "Visakhapatnam",
    language: "en",
  });
  assert.strictEqual(structuredAddr.ok, true);
  assert.strictEqual(
    structuredAddr.data.location,
    "4th Lane, Gandhi Nagar, Visakhapatnam"
  );
  assert.strictEqual(structuredAddr.data.citizenName, "Lakshmi Devi");
  assert.strictEqual(structuredAddr.data.language, "English");

  // Validation error checks
  assert.strictEqual(validateNewComplaint({}).ok, false);
  assert.strictEqual(
    validateNewComplaint({
      category: "Roads",
      problem: "bad",
      location: "MG Road",
    }).ok,
    false
  );
  assert.strictEqual(normalizeReferenceId("parth-1001"), "PARTH-1001");
  assert.strictEqual(normalizeReferenceId("invalid-id"), null);

  // Feature 5 & 6: Store complaint & generate unique ID starting at PARTH-1001
  const first = createComplaint(exampleValidation.data, tempDbPath);
  const second = createComplaint(structuredAddr.data, tempDbPath);
  assert.strictEqual(first.id, "PARTH-1001");
  assert.strictEqual(second.id, "PARTH-1002");
  assert.strictEqual(first.status, "Received (Demo)");

  // Feature 7 & 8: Organized formatted display matching expected output
  const formatted = formatComplaint(first);
  assert.strictEqual(formatted.complaintId, "PARTH-1001");
  assert.strictEqual(formatted.category, "Garbage collection");
  assert.strictEqual(formatted.location, "Duvvada Railway Colony");
  assert.strictEqual(formatted.status, "Received (Demo)");
  assert.ok(formatted.summaryText.includes("Complaint ID: PARTH-1001"));
  assert.ok(formatted.summaryText.includes("Status: Received (Demo)"));
  assert.ok(formatted.demoNotice.includes("NOT been officially submitted"));

  // Feature 9: Lookup by reference number (case-insensitive) + list + filter + status update
  const found = findComplaintById("parth-1001", tempDbPath);
  assert.ok(found && found.id === "PARTH-1001");
  assert.strictEqual(findComplaintById("PARTH-9999", tempDbPath), null);

  assert.strictEqual(listComplaints({}, tempDbPath).length, 2);
  assert.strictEqual(
    listComplaints({ category: "garbage" }, tempDbPath).length,
    1
  );

  const statusCheck = validateStatusUpdate({ status: "Pending" });
  assert.strictEqual(statusCheck.ok, true);
  assert.strictEqual(validateStatusUpdate({ status: "Closed" }).ok, false);

  const updated = updateComplaintStatus("PARTH-1001", "Pending", tempDbPath);
  assert.strictEqual(updated.status, "Pending");
  assert.strictEqual(
    listComplaints({ status: "Pending" }, tempDbPath).length,
    1
  );

  const teIn = validateNewComplaint({
    category: "Garbage collection",
    problem: "Garbage piling up near park",
    location: "Duvvada",
    language: "te-IN",
  });
  assert.strictEqual(teIn.ok, true);
  assert.strictEqual(teIn.data.language, "Telugu");

  const mixed = validateNewComplaint({
    category: "Roads",
    problem: "Road lo pedda pothole undi",
    location: "MG Road",
    language: "Telugu-English",
  });
  assert.strictEqual(mixed.ok, true);
  assert.strictEqual(mixed.data.language, "Telugu-English");

  // Corrupt JSON error message
  const badJsonPath = path.join(os.tmpdir(), `parth-corrupt-${Date.now()}.json`);
  try {
    fs.writeFileSync(badJsonPath, "{ bad json", "utf8");
    assert.throws(
      () => listComplaints({}, badJsonPath),
      /Invalid JSON in /
    );
  } finally {
    if (fs.existsSync(badJsonPath)) fs.unlinkSync(badJsonPath);
  }

  console.log("ALL_COMPLAINT_SERVICE_TESTS_PASSED");
  console.log("\nExample formatted output:\n");
  console.log(formatted.summaryText);
} finally {
  if (fs.existsSync(tempDbPath)) {
    fs.unlinkSync(tempDbPath);
  }
}
