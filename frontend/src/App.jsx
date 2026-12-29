import { useEffect, useRef, useState } from "react";
import Header from "./components/Header";
import GuidedAgent from "./components/GuidedAgent";
import DemoNotice from "./components/DemoNotice";
import ComplaintForm from "./components/ComplaintForm";
import ConfirmationView from "./components/ConfirmationView";
import ComplaintsDashboard from "./components/ComplaintsDashboard";
import Footer from "./components/Footer";
import { CATEGORIES, UI_COPY } from "./data/mockData";
import {
  AGENT_COPY,
  buildMissingFieldQueue,
  getPromptForField,
} from "./data/agentCopy";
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
import { generateReferenceNumber } from "./utils/referenceNumber";
import {
  isLocalStorageAvailable,
  loadComplaints,
  loadLanguage,
  saveComplaints,
  saveLanguage,
} from "./utils/storage";

const MAX_AUDIO_SIZE_BYTES = 4 * 1024 * 1024;

const EMPTY_DRAFT = {
  category: "",
  problem: "",
  location: "",
  landmark: "",
  citizenName: "",
  duration: "",
  priority: "normal",
};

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

function matchCategoryFromText(text) {
  const lower = String(text || "").toLowerCase();
  if (/(garbage|trash|waste|bin|dustbin|sanitation|చెత్త|పారిశుధ్య)/.test(lower)) {
    return "sanitation_garbage";
  }
  if (/(road|pothole|footpath|street damage|రోడ్డు|రోడ్లు|గుంత|ఫుట్)/.test(lower)) {
    return "roads_footpaths";
  }
  if (/(water|pipe|leak|drinking|tanker|నీరు|నీటి|తాగునీ)/.test(lower)) {
    return "water_supply";
  }
  if (/(drain|sewage|gutter|overflow|డ్రైనేజీ|కాలువ|మురుగు)/.test(lower)) {
    return "drainage_sewage";
  }
  if (/(light|lamp|pole|dark|street\s*light|దీప|లైట్|స్తంభం)/.test(lower)) {
    return "streetlights";
  }
  return "";
}

/**
 * Unified PARTH – Voice for People application.
 * Starts with the Guided Conversational Agent:
 *   1. Asks which language the citizen wants to speak (English / Telugu)
 *   2. Collects the complaint (Live Sarvam STT + AI, or Demo Mode fallback)
 *   3. Keeps asking follow-up questions (category, problem, location, landmark,
 *      citizen name, duration) until all required info is obtained
 *   4. Registers directly into My Demo Complaints with a PARTH-YYYY-XXXXXX ID
 */
export default function App() {
  const [language, setLanguage] = useState(() => loadLanguage());
  const [activeView, setActiveView] = useState("voice"); // 'voice' | 'form' | 'confirmation' | 'dashboard'
  const [isLiveMode, setIsLiveMode] = useState(false);

  // Guided Agent state
  const msgIdRef = useRef(2);
  const [phase, setPhase] = useState("ask_language"); // 'ask_language' | 'ask_complaint' | 'follow_up' | 'complete'
  const [messages, setMessages] = useState(() => [
    { id: 1, role: "agent", text: AGENT_COPY.en.welcomeMessage },
  ]);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [pendingFields, setPendingFields] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState("");

  // MediaRecorder refs
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);

  // Registration & Dashboard state (LocalStorage persistence)
  const [formDraft, setFormDraft] = useState(null);
  const [complaints, setComplaints] = useState(() => loadComplaints());
  const [latestComplaint, setLatestComplaint] = useState(null);
  const [storageAvailable, setStorageAvailable] = useState(() =>
    isLocalStorageAvailable(),
  );
  const [announcement, setAnnouncement] = useState("");

  const voiceCopy = UI_COPY[language];
  const regT = TRANSLATIONS[language];
  const agentCopy = AGENT_COPY[language];
  const currentField = phase === "follow_up" ? pendingFields[0] || null : null;

  // Check whether backend APIs + SARVAM_API_KEY are configured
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

  function appendMessages(newItems) {
    setMessages((prev) => [
      ...prev,
      ...newItems.map((item) => ({
        id: msgIdRef.current++,
        role: item.role,
        text: item.text,
      })),
    ]);
  }

  function advanceQueue(remainingQueue, activeLang = language) {
    if (remainingQueue.length === 0) {
      setPendingFields([]);
      setPhase("complete");
      appendMessages([
        { role: "agent", text: (AGENT_COPY[activeLang] || AGENT_COPY.en).summaryIntro },
      ]);
      return;
    }
    setPendingFields(remainingQueue);
    setPhase("follow_up");
    appendMessages([
      { role: "agent", text: getPromptForField(remainingQueue[0], activeLang) },
    ]);
  }

  function handleLanguageChange(nextLanguage) {
    setLanguage(nextLanguage);
    saveLanguage(nextLanguage);
  }

  function handleNavigate(nextView) {
    setActiveView(nextView);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  // Step 1: User selects language in the agent greeting
  function handleAgentSelectLanguage(nextLanguage) {
    setLanguage(nextLanguage);
    saveLanguage(nextLanguage);
    setVoiceError("");
    const nextCopy = AGENT_COPY[nextLanguage];
    appendMessages([
      { role: "user", text: nextLanguage === "te" ? "తెలుగు (Telugu)" : "English" },
      { role: "agent", text: nextCopy.askComplaint },
    ]);
    setPhase("ask_complaint");
  }

  // Step 2: Process initial complaint text (typed, transcribed from live audio, or demo)
  async function handleInitialComplaint(text, demoResult = null) {
    const cleanText = String(text || "").trim();
    if (!cleanText) return;

    setVoiceError("");
    appendMessages([{ role: "user", text: cleanText }]);
    setIsProcessing(true);

    try {
      let nextDraft = {
        ...EMPTY_DRAFT,
        problem: cleanText,
        category: matchCategoryFromText(cleanText),
      };
      let aiReply = null;

      if (demoResult) {
        nextDraft = {
          ...EMPTY_DRAFT,
          category: demoResult.categoryId || "",
          problem: demoResult.transcript || cleanText,
          // Leave location/landmark/name/duration empty in Demo Mode if we want to showcase follow-up questions
          location: "",
          landmark: "",
          citizenName: "",
          duration: "",
          priority: demoResult.priority || "normal",
        };
        aiReply = demoResult.aiMessage;
      } else if (isLiveMode) {
        try {
          const analysis = await analyzeComplaintText(cleanText, language);
          nextDraft = {
            ...EMPTY_DRAFT,
            category: analysis.categoryId || matchCategoryFromText(cleanText),
            problem: analysis.problem || cleanText,
            location: analysis.suggestedLocation || "",
            duration: analysis.duration || "",
            priority: analysis.priority || "normal",
          };
          aiReply = analysis.aiMessage;
        } catch (err) {
          setVoiceError(
            `We saved your text, but AI analysis failed: ${err.message}. I will ask a few quick questions instead.`,
          );
        }
      }

      setDraft(nextDraft);
      const queue = buildMissingFieldQueue(nextDraft);

      if (aiReply) {
        appendMessages([{ role: "agent", text: aiReply }]);
      }

      advanceQueue(queue, language);
    } finally {
      setIsProcessing(false);
    }
  }

  // Step 3: Process follow-up answers and keep asking until required info is valid
  function handleFollowUpAnswer(text) {
    const value = String(text || "").trim();
    const field = pendingFields[0];
    if (!field || !value) return;

    setVoiceError("");
    appendMessages([{ role: "user", text: value }]);

    // Validate required fields before advancing!
    if (field === "category") {
      const matched = matchCategoryFromText(value);
      if (!matched) {
        appendMessages([{ role: "agent", text: agentCopy.askCategory }]);
        return;
      }
      setDraft((prev) => ({ ...prev, category: matched }));
      advanceQueue(pendingFields.slice(1));
      return;
    }

    if (field === "problem" && value.length < 10) {
      appendMessages([{ role: "agent", text: agentCopy.askProblemRetry }]);
      return;
    }

    if (field === "location" && value.length < 3) {
      appendMessages([{ role: "agent", text: agentCopy.askLocationRetry }]);
      return;
    }

    setDraft((prev) => ({ ...prev, [field]: value }));
    advanceQueue(pendingFields.slice(1));
  }

  function handleAgentSubmitText(text) {
    if (phase === "ask_complaint") {
      handleInitialComplaint(text);
    } else if (phase === "follow_up") {
      handleFollowUpAnswer(text);
    }
  }

  function handleAgentSelectCategory(categoryId) {
    const cat = CATEGORIES.find((item) => item.id === categoryId);
    const label = cat ? cat.label[language] : categoryId;
    appendMessages([{ role: "user", text: label }]);
    setDraft((prev) => ({ ...prev, category: categoryId }));
    advanceQueue(pendingFields.slice(1));
  }

  function handleAgentSkipField() {
    const field = pendingFields[0];
    if (!field) return;
    const label =
      field === "citizenName" ? agentCopy.anonymousText : agentCopy.skippedText;
    appendMessages([{ role: "user", text: label }]);
    advanceQueue(pendingFields.slice(1));
  }

  async function processLiveAudio(audioFile) {
    setVoiceError("");
    setIsProcessing(true);

    try {
      const stt = await transcribeAudioFile(audioFile, language);
      if (!stt.transcript) {
        setVoiceError(
          "No clear speech was detected. Please try speaking closer to the microphone or type your reply.",
        );
        return;
      }

      if (phase === "ask_complaint") {
        await handleInitialComplaint(stt.transcript);
      } else if (phase === "follow_up") {
        handleFollowUpAnswer(stt.transcript);
      }
    } catch (sttErr) {
      setVoiceError(sttErr.message || "Could not convert speech to text.");
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleStartRecording() {
    setVoiceError("");
    setSeconds(0);

    if (!isLiveMode) {
      setIsRecording(true);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setVoiceError(
        "Microphone recording is not supported in this browser. Please type your answer or use 'Upload Audio'.",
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
        const file = new File([blob], `reply-${Date.now()}${ext}`, {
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
          ? "Microphone permission was denied. Allow mic access, type your answer, or use 'Upload Audio'."
          : "Could not access microphone. Please type your answer or use 'Upload Audio'.",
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

    // Demo Mode fallback when SARVAM_API_KEY isn't configured
    if (phase === "ask_complaint") {
      setIsProcessing(true);
      try {
        const demo = await simulateVoiceComplaint({
          categoryId: "sanitation_garbage",
          language,
        });
        await handleInitialComplaint(demo.transcript, demo);
      } finally {
        setIsProcessing(false);
      }
    } else if (phase === "follow_up") {
      const demoAnswers = {
        location:
          language === "te"
            ? "దువ్వాడ రైల్వే కాలనీ"
            : "Duvvada Railway Colony",
        landmark:
          language === "te"
            ? "ప్రధాన పార్క్ దగ్గర"
            : "Near Main Park",
        citizenName: language === "te" ? "లక్ష్మీ దేవి" : "Lakshmi Devi",
        duration: language === "te" ? "3 రోజులు" : "3 days",
        category: "sanitation_garbage",
        problem:
          language === "te"
            ? "మూడు రోజులుగా చెత్త సేకరించలేదు"
            : "Garbage not collected for three days",
      };
      const sample = demoAnswers[currentField] || "Duvvada";
      handleFollowUpAnswer(sample);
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
    processLiveAudio(file);
  }

  function handleRestartAgent() {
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
    setDraft(EMPTY_DRAFT);
    setPendingFields([]);
    setPhase("ask_language");
    msgIdRef.current = 2;
    setMessages([{ id: 1, role: "agent", text: AGENT_COPY.en.welcomeMessage }]);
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

  function handleAgentRegisterNow() {
    const extras = [];
    if (draft.duration) {
      extras.push({
        id: "duration",
        questionEn: "How long has this problem been happening?",
        questionTe: "ఈ సమస్య ఎప్పటి నుండి ఉంది?",
        answer: draft.duration,
      });
    }

    handleRegisterComplaint({
      citizenName: draft.citizenName || "",
      location: draft.location,
      landmark: draft.landmark || "",
      category: draft.category,
      description: draft.problem,
      followUpAnswers: extras,
      language,
    });
  }

  function handleAgentEditForm() {
    setFormDraft({
      citizenName: draft.citizenName || "",
      location: draft.location || "",
      landmark: draft.landmark || "",
      category: draft.category || "",
      description: draft.problem || "",
    });
    handleNavigate("form");
  }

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
        <section className="hero hero--compact">
          <div className="container hero-inner">
            <h1>{voiceCopy.brandTitle}</h1>
            <p className="hero-tagline">Your Voice, Your City</p>
            <p className="hero-desc">{voiceCopy.heroDesc}</p>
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
          <div className="container--narrow stack">
            <GuidedAgent
              language={language}
              phase={phase}
              currentField={currentField}
              messages={messages}
              draft={draft}
              isLiveMode={isLiveMode}
              isRecording={isRecording}
              isProcessing={isProcessing}
              seconds={seconds}
              errorMessage={voiceError}
              onSelectLanguage={handleAgentSelectLanguage}
              onSubmitText={handleAgentSubmitText}
              onSelectCategory={handleAgentSelectCategory}
              onSkipField={handleAgentSkipField}
              onStartRecording={handleStartRecording}
              onStopRecording={handleStopRecording}
              onUploadAudio={handleAudioFileSelected}
              onRegisterNow={handleAgentRegisterNow}
              onEditForm={handleAgentEditForm}
              onRestart={handleRestartAgent}
            />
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
