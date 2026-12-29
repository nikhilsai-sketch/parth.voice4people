/**
 * Voice Output Service (Sarvam Bulbul v4 Flash + Browser SpeechSynthesis Fallback)
 *
 * - In Live Mode: calls POST /api/speak for natural Indian English & Telugu voices.
 * - Caches audio in memory so replaying or repeating prompts is instant and free.
 * - If /api/speak fails (or in Demo Mode), smoothly falls back to browser speechSynthesis.
 * - Always cancels previous playback before starting new speech (no overlapping voices).
 */

let currentAudio = null;
let currentCancel = null;
const audioCache = new Map();

function stopBrowserSpeech() {
  try {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore browser speech cancellation errors
  }
}

export function stopSpeaking() {
  if (currentAudio) {
    try {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Ignore audio pause errors
    }
    currentAudio = null;
  }
  stopBrowserSpeech();
  if (currentCancel) {
    const cancelFn = currentCancel;
    currentCancel = null;
    cancelFn();
  }
}

function playBase64Audio(base64, mimeType = "audio/mpeg") {
  return new Promise((resolve) => {
    const audio = new Audio(`data:${mimeType};base64,${base64}`);
    currentAudio = audio;
    let settled = false;

    const finish = (completed, cancelled = false) => {
      if (settled) return;
      settled = true;
      if (currentAudio === audio) currentAudio = null;
      if (currentCancel === onCancel) currentCancel = null;
      resolve({ completed, cancelled });
    };

    const onCancel = () => finish(false, true);
    currentCancel = onCancel;

    audio.onended = () => finish(true, false);
    audio.onerror = () => finish(false, false);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => finish(false, false));
    }
  });
}

function pickBrowserVoice(voices, language, voiceGender) {
  const isTeLike = language === "te" || language === "tenglish";
  const prefix = isTeLike ? "te" : "en-IN";
  const langVoices = voices.filter(
    (v) => v.lang && v.lang.toLowerCase().startsWith(prefix.toLowerCase()),
  );
  const pool =
    langVoices.length > 0
      ? langVoices
      : voices.filter(
          (v) => !isTeLike || language === "tenglish"
            ? v.lang && v.lang.toLowerCase().startsWith("en")
            : false,
        );
  if (pool.length === 0) return null;

  const maleHint = /\b(male|ravi|prabhat|david|mark|george|daniel|alex|mohan|kiran)\b/i;
  const femaleHint = /\b(female|heera|neerja|zira|susan|hazel|samantha|veena|priya|ananya)\b/i;
  const hint = voiceGender === "male" ? maleHint : femaleHint;
  return pool.find((v) => hint.test(v.name || "")) || pool[0];
}

function speakWithBrowser(text, language = "en", voiceGender = "female") {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      resolve({ completed: false, cancelled: false });
      return;
    }

    let settled = false;
    const finish = (completed, cancelled = false) => {
      if (settled) return;
      settled = true;
      if (currentCancel === onCancel) currentCancel = null;
      resolve({ completed, cancelled });
    };
    const onCancel = () => finish(false, true);
    currentCancel = onCancel;

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang =
        language === "te" || language === "tenglish" ? "te-IN" : "en-IN";
      utterance.rate = 0.96;

      const voices = window.speechSynthesis.getVoices() || [];
      const match = pickBrowserVoice(voices, language, voiceGender);
      if (match) utterance.voice = match;

      utterance.onend = () => finish(true, false);
      utterance.onerror = () => finish(false, false);

      window.speechSynthesis.speak(utterance);
    } catch {
      finish(false, false);
    }
  });
}

/**
 * Speak text aloud in Telugu or English using the selected voice gender.
 * Returns { completed: boolean, cancelled: boolean, source: 'sarvam' | 'browser' | 'none' }.
 */
export async function speakText(
  text,
  language = "en",
  { useLiveApi = false, voiceGender = "female" } = {},
) {
  const cleanText = String(text || "").trim();
  if (!cleanText) {
    return { completed: false, cancelled: false, source: "none" };
  }

  const gender = voiceGender === "male" ? "male" : "female";
  stopSpeaking();

  let cancelled = false;
  const token = () => {
    cancelled = true;
  };
  currentCancel = token;

  if (useLiveApi) {
    const cacheKey = `${language}:${gender}:${cleanText}`;
    let cached = audioCache.get(cacheKey);

    if (!cached) {
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: cleanText, language, gender }),
        });

        if (cancelled) {
          return { completed: false, cancelled: true, source: "sarvam" };
        }

        if (res.ok) {
          const data = await res.json();
          if (data.audioBase64) {
            cached = {
              base64: data.audioBase64,
              mimeType: data.mimeType || "audio/mpeg",
            };
            audioCache.set(cacheKey, cached);
          }
        }
      } catch {
        // Fall through to browser speechSynthesis
      }
    }

    if (cancelled) {
      return { completed: false, cancelled: true, source: "sarvam" };
    }

    if (cached) {
      const result = await playBase64Audio(cached.base64, cached.mimeType);
      return { ...result, source: "sarvam" };
    }
  }

  if (cancelled) {
    return { completed: false, cancelled: true, source: "none" };
  }

  const result = await speakWithBrowser(cleanText, language, gender);
  return { ...result, source: result.completed ? "browser" : "none" };
}
