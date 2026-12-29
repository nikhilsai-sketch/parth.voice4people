/**
 * PARTH – Voice for People API & Fallback Service Layer
 *
 * Calls the real Vercel/Node serverless routes when configured:
 *   - GET  /api/health      -> checks if SARVAM_API_KEY is configured on server
 *   - POST /api/transcribe  -> converts audio to Telugu/English text (Sarvam Saaras v4)
 *   - POST /api/analyze     -> extracts structured fields & reply (Sarvam 105B)
 *
 * Falls back cleanly to simulated demo data if the server isn't reachable
 * or SARVAM_API_KEY isn't set yet.
 */

import { CATEGORIES } from "../data/mockData";
import { aiCategoryToFrontendId, aiPriorityToLabel } from "../utils/categoryMapper";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function generateReferenceId() {
  const randomDigits = Math.floor(10000 + Math.random() * 90000);
  return `PARTH-${randomDigits}`;
}

export async function checkBackendHealth() {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) return { reachable: false, apiKeyConfigured: false };
    const data = await res.json();
    return {
      reachable: true,
      apiKeyConfigured: Boolean(data.apiKeyConfigured),
      model: data.model || "saaras:v4",
      chatModel: data.chatModel || "sarvam-105b",
    };
  } catch {
    return { reachable: false, apiKeyConfigured: false };
  }
}

export async function transcribeAudioFile(audioFile, language = "unknown") {
  const formData = new FormData();
  formData.append("audio", audioFile, audioFile.name || "complaint.webm");
  formData.append(
    "language_code",
    language === "te" || language === "te-IN"
      ? "te-IN"
      : language === "en" || language === "en-IN"
        ? "en-IN"
        : "unknown",
  );

  const res = await fetch("/api/transcribe", {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "Could not convert speech to text. Please try again.");
  }

  return {
    transcript: (data.transcript || "").trim(),
    languageCode: data.languageCode || null,
    languageProbability: data.languageProbability ?? null,
    model: data.model || "saaras:v4",
  };
}

export async function analyzeComplaintText(
  complaintText,
  language = "en",
  { languageHint = null } = {},
) {
  const payload = { complaint: complaintText };
  if (languageHint) {
    payload.language_hint = languageHint;
  }

  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "Could not analyze the complaint text right now.");
  }

  const mappedCategoryId = aiCategoryToFrontendId(data.category);
  const matchedCategory = CATEGORIES.find((item) => item.id === mappedCategoryId);
  const labelLang = language === "te" ? "te" : "en";

  return {
    isLive: true,
    categoryId: mappedCategoryId,
    aiCategory: data.category,
    department: matchedCategory ? matchedCategory.department[labelLang] : null,
    priority: data.priority || null,
    priorityLabel: aiPriorityToLabel(data.priority, labelLang),
    aiMessage: data.citizen_response,
    suggestedLocation: data.location || "",
    duration: data.duration || null,
    needsClarification: Boolean(data.needs_clarification),
    detectedLanguage: data.language || null,
    problem: data.problem || complaintText,
    referenceId: null,
  };
}

export async function simulateVoiceComplaint({ categoryId, language }) {
  await wait(700);

  const selected =
    CATEGORIES.find((item) => item.id === categoryId) || CATEGORIES[0];
  const langKey = language === "te" ? "te" : "en";

  return {
    isLive: false,
    transcript: selected.sampleTranscript[langKey],
    aiMessage: selected.sampleAiResponse[langKey],
    categoryId: selected.id,
    aiCategory: selected.id,
    department: selected.department[langKey],
    priority: selected.priority.en,
    priorityLabel: selected.priority[langKey],
    suggestedLocation: selected.sampleLocation[langKey],
    duration: null,
    needsClarification: false,
    suggestedWard: selected.sampleWard,
    referenceId: generateReferenceId(),
  };
}
