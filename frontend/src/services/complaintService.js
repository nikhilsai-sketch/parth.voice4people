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
    const err = new Error(
      data.message || "Could not convert speech to text. Please try again.",
    );
    err.code = data.error || null;
    err.status = res.status;
    throw err;
  }

  return {
    transcript: (data.transcript || "").trim(),
    languageCode: data.languageCode || null,
    languageProbability: data.languageProbability ?? null,
    model: data.model || "saaras:v4",
  };
}

/**
 * Transcribe multiple sequential <= 25s audio chunks and merge their transcripts
 * and weighted detected language code.
 */
export async function transcribeAudioChunks(chunks, language = "unknown") {
  const transcripts = [];
  const langWeights = new Map();
  let lastError = null;
  let model = "saaras:v4";

  for (const chunk of chunks) {
    try {
      const result = await transcribeAudioFile(chunk, language);
      if (result.model) model = result.model;
      if (result.transcript) {
        transcripts.push(result.transcript);
        if (result.languageCode) {
          const prevWeight = langWeights.get(result.languageCode) || 0;
          langWeights.set(result.languageCode, prevWeight + result.transcript.length);
        }
      }
    } catch (err) {
      if (
        err.code === "INVALID_API_KEY" ||
        err.code === "MISSING_API_KEY" ||
        err.code === "CREDITS_EXHAUSTED" ||
        err.status === 401 ||
        err.status === 402 ||
        err.status === 403 ||
        err.status === 429
      ) {
        throw err;
      }
      lastError = err;
      if (transcripts.length === 0 && chunks.length === 1) {
        throw err;
      }
    }
  }

  if (transcripts.length === 0 && lastError) {
    throw lastError;
  }

  let dominantLanguageCode = null;
  let maxWeight = -1;
  for (const [code, weight] of langWeights.entries()) {
    if (weight > maxWeight) {
      maxWeight = weight;
      dominantLanguageCode = code;
    }
  }

  return {
    transcript: transcripts.join(" ").trim(),
    languageCode: dominantLanguageCode,
    languageProbability: null,
    model,
    chunkCount: chunks.length,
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

function formatDateLabels(dateObj = new Date()) {
  let en = dateObj.toISOString().slice(0, 10);
  let te = en;
  try {
    en = dateObj.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    // Keep ISO fallback
  }
  try {
    te = dateObj.toLocaleDateString("te-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    te = en;
  }
  return { en, te };
}

function composeFullText(letter, isTe) {
  const toHeader = isTe ? "కు," : "To,";
  const dateLine = isTe ? `తేదీ: ${letter.date}` : `Date: ${letter.date}`;
  const refLine = letter.referenceNumber
    ? isTe
      ? `డెమో రిఫరెన్స్ నంబర్: ${letter.referenceNumber}`
      : `Demo Reference ID: ${letter.referenceNumber}`
    : "";
  const subjectHeader = isTe
    ? `విషయం: ${letter.subject}`
    : `Subject: ${letter.subject}`;
  const demoNote = isTe
    ? "(గమనిక: ఇది PARTH డెమో డ్రాఫ్ట్ మాత్రమే — ప్రభుత్వ అధికారులకు అధికారికంగా పంపబడలేదు.)"
    : "(Note: Draft prepared by PARTH – Demo only, not officially submitted to government authorities.)";

  return [
    toHeader,
    letter.to,
    "",
    dateLine,
    refLine,
    "",
    subjectHeader,
    "",
    letter.salutation,
    "",
    letter.body,
    "",
    letter.closing,
    letter.signature,
    "",
    demoNote,
  ]
    .filter((line, idx, arr) => {
      if (line === "" && (idx === 0 || arr[idx - 1] === "")) return false;
      return true;
    })
    .join("\n")
    .trim();
}

export function attachReferenceToDrafts(drafts, referenceNumber) {
  if (!drafts?.english || !drafts?.telugu || !referenceNumber) return drafts;
  const english = { ...drafts.english, referenceNumber };
  english.fullText = composeFullText(english, false);
  const telugu = { ...drafts.telugu, referenceNumber };
  telugu.fullText = composeFullText(telugu, true);
  return { ...drafts, english, telugu };
}

export function buildFallbackComplaintDrafts(draft, referenceNumber = null) {
  const catMeta = CATEGORIES.find((item) => item.id === draft.category);
  const categoryEn = getCategoryLabel(draft.category, "en") || "Other Civic Issue";
  const categoryTe = getCategoryLabel(draft.category, "te") || "ఇతర పౌర సమస్య";
  const deptEn = catMeta?.department?.en || "Local Municipal Office";
  const deptTe = catMeta?.department?.te || "స్థానిక మున్సిపల్ కార్యాలయం";
  const priorityEn = aiPriorityToLabel(draft.priority || "normal", "en");
  const priorityTe = aiPriorityToLabel(draft.priority || "normal", "te");
  const { en: dateEn, te: dateTe } = formatDateLabels();
  const signerEn = draft.citizenName || "A Concerned Citizen";
  const signerTe = draft.citizenName || "ఒక బాధ్యతాయుత పౌరుడు";
  const landmarkEn = draft.landmark ? ` (near ${draft.landmark})` : "";
  const landmarkTe = draft.landmark ? ` (${draft.landmark} సమీపంలో)` : "";
  const durationEn = draft.duration ? ` for the past ${draft.duration}` : "";
  const durationTe = draft.duration ? ` గత ${draft.duration} నుండి` : "";

  const english = {
    to: `The Concerned Officer,\n${deptEn},\nLocal Municipal Office`,
    date: dateEn,
    referenceNumber: referenceNumber || null,
    subject: `Request for Resolution of ${categoryEn} Issue at ${draft.location}`,
    salutation: "Respected Sir/Madam,",
    body: `I would like to respectfully bring to your attention a ${categoryEn.toLowerCase()} issue reported at ${draft.location}${landmarkEn}${durationEn}. Details: ${draft.problem}.\n\nConsidering this as a ${priorityEn} priority civic matter causing inconvenience to residents, I kindly request your department to inspect the location and take appropriate action at the earliest.`,
    closing: "Thanking you,",
    signature: `Yours sincerely,\n${signerEn}`,
  };
  english.fullText = composeFullText(english, false);

  const telugu = {
    to: `సంబంధిత అధికారి వారికి,\n${deptTe},\nస్థానిక మున్సిపల్ కార్యాలయం`,
    date: dateTe,
    referenceNumber: referenceNumber || null,
    subject: `${draft.location} లో ${categoryTe} సమస్య పరిష్కారంపై వినతి`,
    salutation: "గౌరవనీయులైన వారికి,",
    body: `${draft.location}${landmarkTe} ప్రాంతంలో${durationTe} ${categoryTe} సమస్య ఎదురవుతోందని తమ దృష్టికి గౌరవపూర్వకంగా తీసుకువస్తున్నాను. సమస్య వివరాలు: ${draft.problem}.\n\nదీనిని ${priorityTe} ప్రాధాన్యత గల పౌర సమస్యగా పరిగణించి, దయచేసి ఆ ప్రదేశాన్ని పరిశీలించి త్వరగా తగిన చర్యలు తీసుకోవాలని కోరుతున్నాను.`,
    closing: "ధన్యవాదాలతో,",
    signature: `ఇట్లు,\n${signerTe}`,
  };
  telugu.fullText = composeFullText(telugu, true);

  return {
    english,
    telugu,
    source: "fallback",
  };
}

export async function draftFormalComplaints(
  draft,
  { isLiveMode = false, referenceNumber = null } = {},
) {
  const fallback = buildFallbackComplaintDrafts(draft, referenceNumber);
  if (!isLiveMode) return fallback;

  const catMeta = CATEGORIES.find((item) => item.id === draft.category);
  const { en: dateLabelEn, te: dateLabelTe } = formatDateLabels();

  try {
    const res = await fetch("/api/draft-complaint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryEn: getCategoryLabel(draft.category, "en") || "Other Civic Issue",
        categoryTe: getCategoryLabel(draft.category, "te") || "ఇతర పౌర సమస్య",
        departmentEn: catMeta?.department?.en || "Local Municipal Office",
        departmentTe: catMeta?.department?.te || "స్థానిక మున్సిపల్ కార్యాలయం",
        priorityEn: aiPriorityToLabel(draft.priority || "normal", "en"),
        priorityTe: aiPriorityToLabel(draft.priority || "normal", "te"),
        problem: draft.problem || "",
        location: draft.location || "",
        landmark: draft.landmark || null,
        duration: draft.duration || null,
        citizenName: draft.citizenName || null,
        referenceNumber: referenceNumber || null,
        dateLabelEn,
        dateLabelTe,
      }),
    });

    if (!res.ok) return fallback;
    const data = await res.json();
    if (!data?.english?.body || !data?.telugu?.body) return fallback;

    return {
      english: data.english,
      telugu: data.telugu,
      source: "sarvam",
    };
  } catch {
    return fallback;
  }
}
