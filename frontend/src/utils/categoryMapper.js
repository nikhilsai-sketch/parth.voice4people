/**
 * Shared Category Mapper between:
 *  - complaint_ai / /api/analyze  ("garbage", "roads", "drainage", "water", "streetlights", null)
 *  - frontend / ComplaintForm     ("sanitation_garbage", "roads_footpaths", "drainage_sewage", "water_supply", "streetlights", "")
 */

const AI_TO_FRONTEND_CATEGORY = {
  garbage: "sanitation_garbage",
  roads: "roads_footpaths",
  drainage: "drainage_sewage",
  water: "water_supply",
  streetlights: "streetlights",
};

const FRONTEND_TO_AI_CATEGORY = Object.fromEntries(
  Object.entries(AI_TO_FRONTEND_CATEGORY).map(([ai, fe]) => [fe, ai]),
);

export function aiCategoryToFrontendId(aiCategory) {
  if (!aiCategory || typeof aiCategory !== "string") return "";
  const key = aiCategory.trim().toLowerCase();
  return AI_TO_FRONTEND_CATEGORY[key] || "";
}

export function frontendIdToAiCategory(frontendId) {
  if (!frontendId || typeof frontendId !== "string") return null;
  return FRONTEND_TO_AI_CATEGORY[frontendId.trim()] || null;
}

export function aiPriorityToLabel(priority, language = "en") {
  const key = String(priority || "").trim().toLowerCase();
  const labels = {
    high: { en: "High", te: "అత్యవసరం" },
    normal: { en: "Medium", te: "మధ్యస్థం" },
    medium: { en: "Medium", te: "మధ్యస్థం" },
    low: { en: "Low", te: "సాధారణం" },
  };
  return labels[key]?.[language] || labels[key]?.en || (language === "te" ? "నిర్ధారించబడలేదు" : "Not set");
}
