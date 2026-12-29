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
import { getCategoryLabel } from "../data/categories";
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

  return {
    isLive: true,
    categoryId: mappedCategoryId,
    aiCategory: data.category,
    department: matchedCategory ? matchedCategory.department[language] : null,
    priority: data.priority || null,
    priorityLabel: aiPriorityToLabel(data.priority, language),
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

export function buildFallbackBilingualSummary(draft) {
  const categoryEn = getCategoryLabel(draft.category, "en") || "Other Civic Issue";
  const categoryTe = getCategoryLabel(draft.category, "te") || "ఇతర పౌర సమస్య";
  const priorityEn = aiPriorityToLabel(draft.priority || "normal", "en");
  const priorityTe = aiPriorityToLabel(draft.priority || "normal", "te");

  const enParts = [
    `A ${categoryEn.toLowerCase()} complaint has been prepared for ${draft.location}`,
    draft.landmark ? `(near ${draft.landmark})` : "",
    draft.duration ? `regarding an issue occurring for ${draft.duration}.` : ".",
    `Reported problem: ${draft.problem}.`,
    `Priority: ${priorityEn}. Please review before saving this demo complaint.`,
  ];

  const teParts = [
    `${draft.location} ప్రాంతంలో`,
    draft.landmark ? `(${draft.landmark} సమీపంలో)` : "",
    draft.duration ? `${draft.duration} నుండి` : "",
    `${categoryTe} విభాగంలో ఫిర్యాదు సిద్ధం చేయబడింది.`,
    `సమస్య: ${draft.problem}.`,
    `ప్రాధాన్యత: ${priorityTe}. ఈ డెమో ఫిర్యాదును సేవ్ చేసే ముందు వివరాలను సరిచూసుకోండి.`,
  ];

  return {
    english: {
      summary: enParts.filter(Boolean).join(" ").replace(/\s+\./g, "."),
      category: categoryEn,
      priority: priorityEn,
      problem: draft.problem || "",
      location: draft.location || "",
      landmark: draft.landmark || null,
      duration: draft.duration || null,
      citizenName: draft.citizenName || null,
    },
    telugu: {
      summary: teParts.filter(Boolean).join(" "),
      category: categoryTe,
      priority: priorityTe,
      problem: draft.problem || "",
      location: draft.location || "",
      landmark: draft.landmark || null,
      duration: draft.duration || null,
      citizenName: draft.citizenName || null,
    },
    source: "fallback",
  };
}

export async function generateBilingualSummary(draft, { isLiveMode = false } = {}) {
  const fallback = buildFallbackBilingualSummary(draft);
  if (!isLiveMode) return fallback;

  try {
    const res = await fetch("/api/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryEn: fallback.english.category,
        categoryTe: fallback.telugu.category,
        priorityEn: fallback.english.priority,
        priorityTe: fallback.telugu.priority,
        problem: draft.problem || "",
        location: draft.location || "",
        landmark: draft.landmark || null,
        duration: draft.duration || null,
        citizenName: draft.citizenName || null,
      }),
    });

    if (!res.ok) return fallback;
    const data = await res.json();
    if (!data?.english?.summary || !data?.telugu?.summary) return fallback;

    return {
      english: {
        ...fallback.english,
        ...data.english,
        category: fallback.english.category,
        priority: fallback.english.priority,
      },
      telugu: {
        ...fallback.telugu,
        ...data.telugu,
        category: fallback.telugu.category,
        priority: fallback.telugu.priority,
      },
      source: "sarvam",
    };
  } catch {
    return fallback;
  }
}
