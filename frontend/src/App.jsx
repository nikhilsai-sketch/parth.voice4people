import { useEffect, useRef, useState } from "react";
import Header from "./components/Header";
import VoiceRecorder from "./components/VoiceRecorder";
import CategoryGrid from "./components/CategoryGrid";
import TranscriptCard from "./components/TranscriptCard";
import AiResponseCard from "./components/AiResponseCard";
import DemoNotice from "./components/DemoNotice";
import ComplaintForm from "./components/ComplaintForm";
import ConfirmationView from "./components/ConfirmationView";
import ComplaintsDashboard from "./components/ComplaintsDashboard";
import Footer from "./components/Footer";
import { CATEGORIES, UI_COPY } from "./data/mockData";
import {
  formatMessage,
  INITIAL_STATUS,
  TRANSLATIONS,
} from "./data/translations";
import {
  analyzeComplaintText,
  checkBackendHealth,
  simulateVoiceComplaint,
  transcribeAudioFile,
} from "./services/complaintService";
import { aiPriorityToLabel } from "./utils/categoryMapper";
import { generateReferenceNumber } from "./utils/referenceNumber";
import {
  isLocalStorageAvailable,
  loadComplaints,
  loadLanguage,
  saveComplaints,
  saveLanguage,
} from "./utils/storage";

const MAX_AUDIO_SIZE_BYTES = 4 * 1024 * 1024;

function pickRecorderMimeType() {
  if (typeof window === "undefined" || !window.MediaRecorder?.isTypeSupported) {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  return candidates.find((type) => window.MediaRecorder.isTypeSupported(type)) || "";
}

function extensionForMime(mimeType) {
  const lower = String(mimeType || "").toLowerCase();
  if (lower.includes("ogg")) return ".ogg";
  if (lower.includes("mp4")) return ".m4a";
  if (lower.includes("wav")) return ".wav";
  return ".webm";
}

/**
 * Unified PARTH – Voice for People application:
 *   - Automatically detects if /api/health has SARVAM_API_KEY configured.
 *   - Live mode: real MediaRecorder / audio upload -> /api/transcribe -> /api/analyze.
 *   - Demo mode: smooth simulated speech & AI response fallback when no key is set.
 *   - Passes extracted text, category, and location into ComplaintForm & Dashboard.
 */
export default function App() {
  const [language, setLanguage] = useState(() => loadLanguage());
  const [activeView, setActiveView] = useState("voice"); // 'voice' | 'form' | 'confirmation' | 'dashboard'
  const [isLiveMode, setIsLiveMode] = useState(false);

  // Voice Assistant state
  const [selectedCategory, setSelectedCategory] = useState("roads_footpaths");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [aiResponse, setAiResponse] = useState(null);

  // MediaRecorder refs
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);

  // Registration & Dashboard state (LocalStorage demo persistence)
  const [formDraft, setFormDraft] = useState(null);
  const [complaints, setComplaints] = useState(() => loadComplaints());
  const [latestComplaint, setLatestComplaint] = useState(null);
  const [storageAvailable, setStorageAvailable] = useState(() =>
    isLocalStorageAvailable(),
  );
  const [announcement, setAnnouncement] = useState("");

  const voiceCopy = UI_COPY[language];
  const regT = TRANSLATIONS[language];

  // Check whether backend APIs + SARVAM_API_KEY are live
  useEffect(() => {
    let active = true;
    checkBackendHealth().then((health) => {
      if (active) {
        setIsLiveMode(health.reachable && health.apiKeyConfigured);
      }
    });
    return () => {
      active = false;
      stopStreamTracks();
    };
  }, []);

  // Keep <html lang> and browser tab <title> synced
  useEffect(() => {
    document.documentElement.lang = language;
    const titles = {
      voice:
        language === "te"
          ? "వాయిస్ సహాయకం | PARTH – ప్రజల గొంతుక"
          : "PARTH – Voice for People | Your Voice, Your City",
      form: regT.pageTitles.form,
      confirmation: regT.pageTitles.confirmation,
      dashboard: regT.pageTitles.dashboard,
    };
    document.title = titles[activeView] || titles.voice;
  }, [language, activeView, regT]);

  // Live recording timer
  useEffect(() => {
    if (!isRecording) return undefined;

    const timerId = setInterval(() => {
      setSeconds((prev) => (prev < 30 ? prev + 1 : 30));
    }, 1000);

    return () => clearInterval(timerId);
  }, [isRecording]);

  // Auto-stop at 30 seconds (React StrictMode-safe)
  useEffect(() => {
    if (isRecording && seconds >= 30) {
      handleStopRecording();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, seconds]);

  function stopStreamTracks() {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }

  function handleLanguageChange(nextLanguage) {
    setLanguage(nextLanguage);
    saveLanguage(nextLanguage);

    if (aiResponse) {
      const cat =
        CATEGORIES.find((item) => item.id === aiResponse.categoryId) || null;
      if (aiResponse.isLive) {
        setAiResponse((prev) => ({
          ...prev,
          department: cat ? cat.department[nextLanguage] : null,
          priorityLabel: aiPriorityToLabel(prev.priority, nextLanguage),
        }));
      } else if (cat) {
        setAiResponse((prev) => ({
          ...prev,
          aiMessage: cat.sampleAiResponse[nextLanguage],
          department: cat.department[nextLanguage],
          priorityLabel: cat.priority[nextLanguage],
        }));
      }
    }
  }

  function handleNavigate(nextView) {
    setActiveView(nextView);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function handleSelectCategory(categoryId) {
    setSelectedCategory(categoryId);
  }

  async function processLiveAudio(audioFile) {
    setVoiceError("");
    setIsProcessing(true);

    try {
      const stt = await transcribeAudioFile(audioFile, language);
      if (!stt.transcript) {
        setVoiceError(
          "No clear speech was detected in this recording. Please try speaking closer to the microphone.",
        );
        return;
      }

      setTranscript(stt.transcript);

      // Call Sarvam 105B analyzer (keep transcript even if analysis fails)
      try {
        const analysis = await analyzeComplaintText(stt.transcript, language);
        setAiResponse(analysis);
        if (analysis.categoryId) {
          setSelectedCategory(analysis.categoryId);
        }
      } catch (analyzeErr) {
        setVoiceError(
          `Speech recognized, but AI analysis failed: ${analyzeErr.message}`,
        );
      }
    } catch (sttErr) {
      setVoiceError(sttErr.message || "Could not process audio right now.");
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleStartRecording() {
    setVoiceError("");
    setAiResponse(null);
    setTranscript("");
    setSeconds(0);

    // Demo mode when SARVAM_API_KEY isn't configured yet
    if (!isLiveMode) {
      setIsRecording(true);
      return;
    }

    // Live mode: use browser MediaRecorder
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setVoiceError(
        "Microphone recording is not supported in this browser. Please use 'Upload Audio' instead.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      });

      recorder.addEventListener("stop", () => {
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        stopStreamTracks();
        mediaRecorderRef.current = null;

        if (blob.size === 0) {
          setVoiceError("Recording was empty. Please try again.");
          return;
        }
        if (blob.size > MAX_AUDIO_SIZE_BYTES) {
          setVoiceError("Recording exceeded 4 MB. Please record a shorter clip (≤ 30s).");
          return;
        }

        const ext = extensionForMime(finalMime);
        const file = new File([blob], `complaint-${Date.now()}${ext}`, {
          type: finalMime,
        });
        processLiveAudio(file);
      });

      recorder.start();
      setIsRecording(true);
    } catch (err) {
      stopStreamTracks();
      const isDenied =
        err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
      setVoiceError(
        isDenied
          ? "Microphone permission was denied. Allow mic access in your browser or use 'Upload Audio'."
          : "Could not access microphone. Check your device or use 'Upload Audio'.",
      );
    }
  }

  async function handleStopRecording() {
    if (!isRecording) return;
    setIsRecording(false);

    if (isLiveMode && mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
      return;
    }

    // Simulated fallback in Demo Mode
    setIsProcessing(true);
    try {
      const result = await simulateVoiceComplaint({
        categoryId: selectedCategory,
        language,
      });
      setTranscript(result.transcript);
      setAiResponse(result);
    } finally {
      setIsProcessing(false);
    }
  }

  function handleAudioFileSelected(file) {
    if (!file) return;
    setVoiceError("");
    if (file.size === 0) {
      setVoiceError("The selected audio file is empty (0 bytes).");
      return;
    }
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setVoiceError("Audio file is too large (max 4 MB for Vercel upload).");
      return;
    }
    setAiResponse(null);
    setTranscript("");
    processLiveAudio(file);
  }

  function handleResetVoice() {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    stopStreamTracks();
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    setIsRecording(false);
    setIsProcessing(false);
    setSeconds(0);
    setVoiceError("");
    setTranscript("");
    setAiResponse(null);
  }

  function handleContinueToForm() {
    const fallbackCat =
      CATEGORIES.find((item) => item.id === selectedCategory) || null;
    const categoryId = aiResponse
      ? aiResponse.categoryId || ""
      : fallbackCat?.id || "";

    setFormDraft({
      citizenName: "",
      location: aiResponse?.suggestedLocation || "",
      landmark: "",
      category: categoryId,
      description: transcript.trim(),
    });
    handleNavigate("form");
  }

  function handleRegisterComplaint(formData) {
    const referenceNumber = generateReferenceNumber(complaints);

    const newComplaint = {
      referenceNumber,
      citizenName: formData.citizenName,
      location: formData.location,
      landmark: formData.landmark,
      category: formData.category,
      description: formData.description,
      followUpAnswers: formData.followUpAnswers,
      language: formData.language,
      registeredAt: new Date().toISOString(),
      status: INITIAL_STATUS,
      isDemo: true,
    };

    const updatedComplaints = [newComplaint, ...complaints];
    const saved = saveComplaints(updatedComplaints);

    setStorageAvailable(saved);
    setComplaints(updatedComplaints);
    setLatestComplaint(newComplaint);
    setFormDraft(null);
    setActiveView("confirmation");
    setAnnouncement(
      formatMessage(regT.submittingAnnouncement, { ref: referenceNumber }),
    );
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  const hasVoiceData = Boolean(transcript || aiResponse);

  return (
    <div id="top" className="app-shell">
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        activeView={activeView}
        onNavigate={handleNavigate}
        complaintCount={complaints.length}
        voiceCopy={voiceCopy}
        regT={regT}
      />

      {activeView === "voice" && (
        <section className="hero">
          <div className="container hero-inner">
            <h1>{voiceCopy.brandTitle}</h1>
            <p className="hero-tagline">Your Voice, Your City</p>
            <p className="hero-desc">{voiceCopy.heroDesc}</p>
            <span className={`mode-pill ${isLiveMode ? "is-live" : ""}`}>
              {isLiveMode
                ? "Live Mode · Sarvam Saaras v4 + Sarvam 105B connected"
                : "Demo Mode · Add SARVAM_API_KEY in Vercel for live voice"}
            </span>
          </div>
        </section>
      )}

      <main
        id="main-content"
        className={
          activeView === "voice" ? "main-content" : "main-content main-content--flat"
        }
      >
        {activeView === "voice" && (
          <div className="container stack">
            <VoiceRecorder
              isRecording={isRecording}
              isProcessing={isProcessing}
              isLiveMode={isLiveMode}
              seconds={seconds}
              hasData={hasVoiceData}
              errorMessage={voiceError}
              onStart={handleStartRecording}
              onStop={handleStopRecording}
              onReset={handleResetVoice}
              onFileSelected={handleAudioFileSelected}
              copy={voiceCopy}
            />

            <CategoryGrid
              selectedCategory={selectedCategory}
              onSelectCategory={handleSelectCategory}
              language={language}
              copy={voiceCopy}
            />

            <div className="two-col-grid">
              <TranscriptCard
                transcript={transcript}
                onTranscriptChange={setTranscript}
                copy={voiceCopy}
              />
              <AiResponseCard
                isProcessing={isProcessing}
                aiResponse={aiResponse}
                copy={voiceCopy}
              />
            </div>

            <section className="card cta-card">
              <div>
                <h2 className="card-title">
                  {language === "te"
                    ? "మీ ఫిర్యాదును నమోదు చేయడానికి సిద్ధంగా ఉన్నారా?"
                    : "Ready to Register Your Complaint?"}
                </h2>
                <p className="card-subtitle">
                  {language === "te"
                    ? "మీ మాటలు, వర్గం మరియు ప్రాంతం ఆటోమేటిక్‌గా నమోదు ఫారంలో నింపబడతాయి."
                    : "Your recognized text, mapped category, and extracted location carry over to the registration form."}
                </p>
              </div>
              <button
                id="continue-to-form-btn"
                type="button"
                className="btn btn-primary"
                onClick={handleContinueToForm}
              >
                {language === "te"
                  ? "నమోదు ఫారంకు కొనసాగండి →"
                  : "Continue to Complaint Registration →"}
              </button>
            </section>
          </div>
        )}

        {activeView !== "voice" && (
          <div
            className={
              activeView === "dashboard" ? "container" : "container--narrow"
            }
          >
            <DemoNotice
              title={regT.demoBannerTitle}
              body={regT.demoBannerBody}
            />
          </div>
        )}

        {activeView === "form" && (
          <ComplaintForm
            t={regT}
            language={language}
            initialValues={formDraft}
            onRegisterComplaint={handleRegisterComplaint}
          />
        )}

        {activeView === "confirmation" && (
          <ConfirmationView
            t={regT}
            language={language}
            complaint={latestComplaint}
            onRegisterAnother={() => {
              setFormDraft(null);
              handleNavigate("form");
            }}
            onViewDashboard={() => handleNavigate("dashboard")}
          />
        )}

        {activeView === "dashboard" && (
          <ComplaintsDashboard
            t={regT}
            language={language}
            complaints={complaints}
            storageAvailable={storageAvailable}
            onStartNewComplaint={() => {
              setFormDraft(null);
              handleNavigate("form");
            }}
          />
        )}
      </main>

      <Footer copy={voiceCopy} />

      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
