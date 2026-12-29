/**
 * PARTH – Voice for People (Frontend JavaScript)
 *
 * Notice what is NOT in this file:
 * There is NO Sarvam API key anywhere here!
 * This script records or reads your audio and sends it to OUR backend:
 *   POST /api/transcribe
 * Our backend attaches SARVAM_API_KEY securely and returns the text.
 */

const MAX_DURATION_SECONDS = 30;
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024;

const LANGUAGE_LABELS = {
  "te-IN": "Telugu (తెలుగు)",
  "en-IN": "English",
  "hi-IN": "Hindi",
  "ta-IN": "Tamil",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
};

// State
let selectedLanguage = "unknown"; // "unknown" | "te-IN" | "en-IN"
let selectedAudioFile = null; // File object ready to send to /api/transcribe
let previewObjectUrl = null;
let mediaRecorder = null;
let mediaStream = null;
let recordedChunks = [];
let recordTimerId = null;
let recordSeconds = 0;
let isBusy = false;

// DOM elements
const serverStatusEl = document.getElementById("server-status");
const serverStatusTextEl = document.getElementById("server-status-text");
const setupNoticeEl = document.getElementById("setup-notice");

const langButtons = Array.from(document.querySelectorAll(".lang-btn"));
const recordBtn = document.getElementById("record-btn");
const micIcon = document.getElementById("mic-icon");
const stopIcon = document.getElementById("stop-icon");
const recordLabel = document.getElementById("record-label");
const recordTimer = document.getElementById("record-timer");
const waveform = document.getElementById("waveform");

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("audio-file-input");

const previewBar = document.getElementById("audio-preview-bar");
const audioPreview = document.getElementById("audio-preview");
const audioFileName = document.getElementById("audio-file-name");
const audioFileDetails = document.getElementById("audio-file-details");
const removeAudioBtn = document.getElementById("remove-audio-btn");
const transcribeBtn = document.getElementById("transcribe-btn");
const transcribeBtnText = document.getElementById("transcribe-btn-text");
const transcribeSpinner = transcribeBtn.querySelector(".btn-spinner");

const feedbackBanner = document.getElementById("feedback-banner");
const feedbackTitle = document.getElementById("feedback-title");
const feedbackMessage = document.getElementById("feedback-message");

const resultMeta = document.getElementById("result-meta");
const detectedLanguageEl = document.getElementById("detected-language");
const confidenceChipEl = document.getElementById("confidence-chip");
const transcriptOutput = document.getElementById("transcript-output");
const charCountEl = document.getElementById("char-count");
const clearTextBtn = document.getElementById("clear-text-btn");
const copyTextBtn = document.getElementById("copy-text-btn");

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

function formatSeconds(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function showFeedback(type, title, message) {
  feedbackBanner.className = `banner banner-${type}`;
  feedbackTitle.textContent = title;
  feedbackMessage.textContent = message;
  feedbackBanner.hidden = false;
}

function clearFeedback() {
  feedbackBanner.hidden = true;
}

function setBusy(busy) {
  isBusy = busy;
  transcribeBtn.disabled = busy || !selectedAudioFile;
  removeAudioBtn.disabled = busy;
  recordBtn.disabled = busy;
  fileInput.disabled = busy;
  transcribeSpinner.hidden = !busy;
  transcribeBtnText.textContent = busy
    ? "Converting speech…"
    : "Convert Speech to Text";
}

function updateTranscriptControls() {
  const len = transcriptOutput.value.length;
  charCountEl.textContent = `${len} character${len === 1 ? "" : "s"}`;
  clearTextBtn.disabled = len === 0;
  copyTextBtn.disabled = len === 0;
}

function setSelectedAudio(file, labelName) {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }

  selectedAudioFile = file;
  if (!file) {
    previewBar.hidden = true;
    audioPreview.removeAttribute("src");
    audioFileName.textContent = "";
    audioFileDetails.textContent = "";
    fileInput.value = "";
    transcribeBtn.disabled = true;
    return;
  }

  previewObjectUrl = URL.createObjectURL(file);
  audioPreview.src = previewObjectUrl;
  audioFileName.textContent = labelName || file.name;
  audioFileDetails.textContent = `· ${formatFileSize(file.size)}`;
  previewBar.hidden = false;
  transcribeBtn.disabled = isBusy;
  clearFeedback();
}

function pickSupportedRecorderMimeType() {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function extensionForMime(mimeType) {
  const lower = String(mimeType || "").toLowerCase();
  if (lower.includes("ogg")) return ".ogg";
  if (lower.includes("mp4")) return ".m4a";
  if (lower.includes("wav")) return ".wav";
  return ".webm";
}

function stopMediaStream() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
}

function resetRecorderUI() {
  recordBtn.classList.remove("is-recording");
  recordBtn.setAttribute("aria-label", "Start recording complaint");
  micIcon.hidden = false;
  stopIcon.hidden = true;
  waveform.classList.remove("is-active");
  recordLabel.textContent = "Tap to Record Voice";
  if (recordTimerId) {
    clearInterval(recordTimerId);
    recordTimerId = null;
  }
}

/* --------------------------------------------------------------------------
   Health check on page load
   -------------------------------------------------------------------------- */

async function checkServerHealth() {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data.apiKeyConfigured) {
      serverStatusEl.className = "server-status is-ready";
      serverStatusTextEl.textContent = "Saaras v4 ready";
      setupNoticeEl.hidden = true;
    } else {
      serverStatusEl.className = "server-status is-warning";
      serverStatusTextEl.textContent = "API key needed";
      setupNoticeEl.hidden = false;
    }
  } catch {
    serverStatusEl.className = "server-status is-error";
    serverStatusTextEl.textContent = "Server offline";
    showFeedback(
      "error",
      "Cannot reach the backend server",
      "Make sure your Node.js server is running with npm start and reload this page."
    );
  }
}

/* --------------------------------------------------------------------------
   Language selection
   -------------------------------------------------------------------------- */

langButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedLanguage = btn.dataset.lang;
    langButtons.forEach((other) => {
      const active = other === btn;
      other.classList.toggle("is-active", active);
      other.setAttribute("aria-checked", String(active));
    });
  });
});

/* --------------------------------------------------------------------------
   Voice recording (MediaRecorder API)
   -------------------------------------------------------------------------- */

async function startRecording() {
  clearFeedback();

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showFeedback(
      "error",
      "Microphone recording not supported",
      "Your browser does not support live recording here. Please upload an audio file instead (WAV, MP3, OGG, M4A, or WebM)."
    );
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    const isDenied =
      err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
    showFeedback(
      "error",
      isDenied ? "Microphone permission denied" : "Could not access microphone",
      isDenied
        ? "Please allow microphone access in your browser address bar, or upload an audio file instead."
        : "Check that a working microphone is connected and try again."
    );
    return;
  }

  recordedChunks = [];
  recordSeconds = 0;
  recordTimer.textContent = "00:00";

  const preferredMime = pickSupportedRecorderMimeType();
  try {
    mediaRecorder = preferredMime
      ? new MediaRecorder(mediaStream, { mimeType: preferredMime })
      : new MediaRecorder(mediaStream);
  } catch {
    stopMediaStream();
    showFeedback(
      "error",
      "Recording setup failed",
      "This browser could not start audio recording. Please try uploading an audio file instead."
    );
    return;
  }

  mediaRecorder.addEventListener("dataavailable", (event) => {
    if (event.data && event.data.size > 0) {
      recordedChunks.push(event.data);
    }
  });

  mediaRecorder.addEventListener("stop", () => {
    const mimeType = mediaRecorder.mimeType || preferredMime || "audio/webm";
    const blob = new Blob(recordedChunks, { type: mimeType });
    stopMediaStream();
    resetRecorderUI();

    if (blob.size === 0) {
      showFeedback(
        "error",
        "Recording was empty",
        "No audio was captured. Please check your microphone and record again."
      );
      return;
    }

    const ext = extensionForMime(mimeType);
    const file = new File([blob], `complaint-${Date.now()}${ext}`, {
      type: mimeType,
    });
    setSelectedAudio(file, `Recorded audio (${formatSeconds(recordSeconds)})`);
  });

  mediaRecorder.start();
  recordBtn.classList.add("is-recording");
  recordBtn.setAttribute("aria-label", "Stop recording");
  micIcon.hidden = true;
  stopIcon.hidden = false;
  waveform.classList.add("is-active");
  recordLabel.textContent = "Listening… Tap to Stop";

  recordTimerId = setInterval(() => {
    recordSeconds += 1;
    recordTimer.textContent = formatSeconds(recordSeconds);
    if (recordSeconds >= MAX_DURATION_SECONDS) {
      stopRecording();
    }
  }, 1000);
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
  } else {
    stopMediaStream();
    resetRecorderUI();
  }
}

recordBtn.addEventListener("click", () => {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    stopRecording();
  } else {
    startRecording();
  }
});

/* --------------------------------------------------------------------------
   Audio file upload & client-side validation
   -------------------------------------------------------------------------- */

function handleIncomingFile(file) {
  if (!file) return;
  clearFeedback();

  if (file.size === 0) {
    showFeedback(
      "error",
      "Empty audio file",
      "The selected file is 0 bytes. Please choose a valid audio recording."
    );
    return;
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    showFeedback(
      "error",
      "File is too large",
      "Please upload an audio file smaller than 4 MB (and 30 seconds or shorter)."
    );
    return;
  }

  setSelectedAudio(file, file.name);
}

fileInput.addEventListener("change", () => {
  handleIncomingFile(fileInput.files?.[0]);
});

audioPreview.addEventListener("loadedmetadata", () => {
  if (Number.isFinite(audioPreview.duration) && audioPreview.duration > 0) {
    const rounded = Math.ceil(audioPreview.duration);
    audioFileDetails.textContent = `· ${formatSeconds(rounded)} · ${formatFileSize(
      selectedAudioFile.size
    )}`;
    if (audioPreview.duration > MAX_DURATION_SECONDS + 0.5) {
      showFeedback(
        "warning",
        "Clip may exceed 30 seconds",
        "Sarvam Saaras REST API supports up to 30 seconds per request. Trim the clip or record a shorter message."
      );
    }
  }
});

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("is-dragover");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("is-dragover");
});

dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("is-dragover");
  const droppedFile = event.dataTransfer?.files?.[0];
  handleIncomingFile(droppedFile);
});

removeAudioBtn.addEventListener("click", () => {
  setSelectedAudio(null);
  recordTimer.textContent = "00:00";
  clearFeedback();
});

/* --------------------------------------------------------------------------
   Send audio to our backend (/api/transcribe)
   -------------------------------------------------------------------------- */

transcribeBtn.addEventListener("click", async () => {
  if (!selectedAudioFile || isBusy) return;

  clearFeedback();
  setBusy(true);

  try {
    const formData = new FormData();
    formData.append("audio", selectedAudioFile, selectedAudioFile.name);
    formData.append("language_code", selectedLanguage);

    const response = await fetch("/api/transcribe", {
      method: "POST",
      body: formData,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      showFeedback(
        "error",
        "Transcription failed",
        data.message || "Something went wrong while converting your speech. Please try again."
      );
      return;
    }

    const transcript = (data.transcript || "").trim();
    if (!transcript) {
      showFeedback(
        "warning",
        "No speech detected",
        "Sarvam Saaras did not detect clear speech in this clip. Try speaking closer to the microphone."
      );
      return;
    }

    transcriptOutput.value = transcript;
    updateTranscriptControls();

    // Show detected language & optional confidence score
    if (data.languageCode) {
      const label = LANGUAGE_LABELS[data.languageCode] || data.languageCode;
      detectedLanguageEl.textContent = `Detected: ${label}`;
      resultMeta.hidden = false;
    } else {
      resultMeta.hidden = true;
    }

    if (typeof data.languageProbability === "number") {
      const pct = Math.round(data.languageProbability * 100);
      confidenceChipEl.textContent = `${pct}% confidence`;
      confidenceChipEl.hidden = false;
    } else {
      confidenceChipEl.hidden = true;
    }

    showFeedback(
      "success",
      "Speech converted to text",
      "Review or edit your complaint text below before copying or submitting it."
    );
    transcriptOutput.focus();
  } catch {
    showFeedback(
      "error",
      "Network error",
      "Could not connect to the server. Make sure it is still running and try again."
    );
  } finally {
    setBusy(false);
  }
});

/* --------------------------------------------------------------------------
   Transcript editing & actions
   -------------------------------------------------------------------------- */

transcriptOutput.addEventListener("input", updateTranscriptControls);

clearTextBtn.addEventListener("click", () => {
  transcriptOutput.value = "";
  resultMeta.hidden = true;
  updateTranscriptControls();
  clearFeedback();
});

copyTextBtn.addEventListener("click", async () => {
  const text = transcriptOutput.value;
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    const originalLabel = copyTextBtn.textContent;
    copyTextBtn.textContent = "Copied!";
    setTimeout(() => {
      copyTextBtn.textContent = originalLabel;
    }, 1800);
  } catch {
    transcriptOutput.select();
    showFeedback(
      "warning",
      "Copy blocked by browser",
      "Your text has been selected. Press Ctrl+C (or Cmd+C) to copy it."
    );
  }
});

// Initialize on page load
updateTranscriptControls();
checkServerHealth();
