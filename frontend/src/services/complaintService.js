/**
 * Complaint & Voice Service Layer (Ready for Future API Integration)
 *
 * Right now, all functions return SIMULATED data so you can build and demo
 * the React UI without calling Sarvam AI APIs.
 *
 * Later, when your teammate finishes the Sarvam voice backend, replace the body
 * of `transcribeAudio()` with a real `fetch("/api/transcribe", ...)` call.
 */

import { CATEGORIES } from "../data/mockData";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function generateReferenceId() {
  const randomDigits = Math.floor(10000 + Math.random() * 90000);
  return `PARTH-${randomDigits}`;
}

/**
 * Simulated Speech-to-Text + AI categorization.
 *
 * Future integration example:
 *   const formData = new FormData();
 *   formData.append("audio", audioBlob);
 *   formData.append("language_code", language === "te" ? "te-IN" : "en-IN");
 *   const res = await fetch("/api/transcribe", { method: "POST", body: formData });
 *   return res.json();
 */
export async function simulateVoiceComplaint({ categoryId, language }) {
  await wait(850);

  const selected =
    CATEGORIES.find((item) => item.id === categoryId) || CATEGORIES[0];

  const langKey = language === "te" ? "te" : "en";

  return {
    transcript: selected.sampleTranscript[langKey],
    aiMessage: selected.sampleAiResponse[langKey],
    categoryId: selected.id,
    department: selected.department[langKey],
    priority: selected.priority.en, // "High" | "Medium"
    priorityLabel: selected.priority[langKey],
    suggestedLocation: selected.sampleLocation[langKey],
    suggestedWard: selected.sampleWard,
    referenceId: generateReferenceId(),
  };
}

/**
 * Simulated Complaint Submission.
 *
 * Future integration example:
 *   const res = await fetch("/api/complaints", {
 *     method: "POST",
 *     headers: { "Content-Type": "application/json" },
 *     body: JSON.stringify(complaintDetails),
 *   });
 *   return res.json();
 */
export async function simulateSubmitComplaint(complaintDetails) {
  await wait(400);
  return {
    success: true,
    referenceId: complaintDetails.referenceId || generateReferenceId(),
    submittedAt: new Date().toISOString(),
  };
}
