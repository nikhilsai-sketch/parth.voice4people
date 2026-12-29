/**
 * Features 1–4: Input Validation & Missing Location Handling
 *
 * Accepts structured complaint JSON from the AI module, for example:
 *   {
 *     "category": "Garbage collection",
 *     "problem": "Garbage not collected for three days",
 *     "location": "Duvvada Railway Colony",
 *     "language": "Telugu",
 *     "citizenName": "Lakshmi" // optional
 *   }
 *
 * Or structured address fields instead of a single `location` string:
 *   {
 *     "street": "4th Lane",
 *     "area": "Duvvada Railway Colony",
 *     "village": "",
 *     "city": "Visakhapatnam"
 *   }
 */

const {
  ALLOWED_LANGUAGES,
  ALLOWED_STATUSES,
  MAX_FIELD_LENGTH,
  MAX_PROBLEM_LENGTH,
} = require("./config");

function cleanText(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function normalizeLanguage(raw) {
  const value = cleanText(raw);
  if (!value) return "English";
  const lower = value.toLowerCase();
  if (lower === "te" || lower === "te-in" || lower === "telugu") return "Telugu";
  if (lower === "en" || lower === "en-in" || lower === "english") return "English";
  if (lower === "telugu-english" || lower === "english-telugu" || lower === "mixed") {
    return "Telugu-English";
  }
  return value;
}

/**
 * Combine individual address fields (street, area, village, city) into one readable
 * location string, or use the provided `location` string directly.
 */
function buildLocation(payload) {
  const directLocation = cleanText(payload.location);
  const street = cleanText(payload.street);
  const area = cleanText(payload.area);
  const village = cleanText(payload.village);
  const city = cleanText(payload.city);

  const parts = [street, area, village, city].filter(Boolean);

  if (directLocation) {
    return {
      location: directLocation,
      address: {
        street: street || null,
        area: area || null,
        village: village || null,
        city: city || null,
      },
    };
  }

  return {
    location: parts.join(", "),
    address: {
      street: street || null,
      area: area || null,
      village: village || null,
      city: city || null,
    },
  };
}

/**
 * Validate incoming complaint JSON from the AI module or frontend.
 *
 * Returns one of:
 *   - { ok: true, data: { ...normalized fields... } }
 *   - { ok: false, statusCode: 422, needsMoreInfo: true, missingFields: ['location'], prompt: {...}, errors: [...] }
 *   - { ok: false, statusCode: 400, needsMoreInfo: false, errors: [...] }
 */
function validateNewComplaint(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {
      ok: false,
      statusCode: 400,
      needsMoreInfo: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const category = cleanText(payload.category);
  const problem = cleanText(payload.problem);
  const citizenName = cleanText(payload.citizenName || payload.citizen_name || payload.name);
  const languageRaw = cleanText(payload.language || payload.language_code);
  const { location, address } = buildLocation(payload);

  const errors = [];
  const missingFields = [];

  if (!category) {
    missingFields.push("category");
    errors.push("Category is required (for example: Garbage collection, Roads, Water shortage).");
  } else if (category.length > MAX_FIELD_LENGTH) {
    errors.push(`Category must be ${MAX_FIELD_LENGTH} characters or less.`);
  }

  if (!problem) {
    missingFields.push("problem");
    errors.push("Problem description is required.");
  } else if (problem.length < 5) {
    errors.push("Problem description must be at least 5 characters long.");
  } else if (problem.length > MAX_PROBLEM_LENGTH) {
    errors.push(`Problem description must be ${MAX_PROBLEM_LENGTH} characters or less.`);
  }

  if (citizenName && citizenName.length > MAX_FIELD_LENGTH) {
    errors.push(`Citizen name must be ${MAX_FIELD_LENGTH} characters or less.`);
  }

  if (languageRaw && !ALLOWED_LANGUAGES.some((l) => l.toLowerCase() === languageRaw.toLowerCase())) {
    errors.push("Language must be English, Telugu, en, or te.");
  }

  // Feature 3: If location is missing, return a helpful bilingual prompt so the
  // AI/voice module can ask the citizen for street, area, village, or city.
  if (!location) {
    missingFields.push("location");
    errors.push("Location is required. Provide `location` or at least one of `street`, `area`, `village`, or `city`.");
  } else if (location.length < 3) {
    errors.push("Location must be at least 3 characters long.");
  } else if (location.length > MAX_FIELD_LENGTH) {
    errors.push(`Location must be ${MAX_FIELD_LENGTH} characters or less.`);
  }

  if (errors.length > 0) {
    const onlyOrIncludesLocation = missingFields.includes("location");
    return {
      ok: false,
      statusCode: onlyOrIncludesLocation ? 422 : 400,
      needsMoreInfo: onlyOrIncludesLocation,
      missingFields,
      prompt: onlyOrIncludesLocation
        ? {
            en: "Please provide the street, area, village, or city where this problem is happening.",
            te: "దయచేసి ఈ సమస్య ఉన్న వీధి, ప్రాంతం, గ్రామం లేదా నగరం పేరును తెలియజేయండి.",
          }
        : null,
      errors,
    };
  }

  return {
    ok: true,
    data: {
      citizenName: citizenName || null, // Optional field
      category,
      problem,
      location,
      address,
      language: normalizeLanguage(languageRaw),
    },
  };
}

/**
 * Validate a status update payload for PATCH /api/complaints/:id/status.
 */
function validateStatusUpdate(payload) {
  const status = cleanText(payload?.status);
  if (!status || !ALLOWED_STATUSES.includes(status)) {
    return {
      ok: false,
      errors: [`Status must be one of: ${ALLOWED_STATUSES.join(", ")}.`],
    };
  }
  return { ok: true, status };
}

/**
 * Validate a reference ID format like PARTH-1001 (case-insensitive).
 */
function normalizeReferenceId(rawId) {
  const id = cleanText(rawId).toUpperCase();
  if (!/^PARTH-\d{4,}$/.test(id)) {
    return null;
  }
  return id;
}

module.exports = {
  validateNewComplaint,
  validateStatusUpdate,
  normalizeReferenceId,
};
