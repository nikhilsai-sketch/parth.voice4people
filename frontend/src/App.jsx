import { useEffect, useState } from "react";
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
import { simulateVoiceComplaint } from "./services/complaintService";
import { generateReferenceNumber } from "./utils/referenceNumber";
import {
  isLocalStorageAvailable,
  loadComplaints,
  loadLanguage,
  saveComplaints,
  saveLanguage,
} from "./utils/storage";

/**
 * Unified PARTH – Voice for People application combining:
 *   1. Voice Assistant (blue & white bilingual voice demo — Sarvam-ready service layer)
 *   2. Complaint Registration Form (validation, smart follow-up questions, EN/TE)
 *   3. Confirmation & Reference Number (PARTH-YYYY-XXXXXX)
 *   4. My Demo Complaints Dashboard (LocalStorage persistence with safety checks)
 */
export default function App() {
  const [language, setLanguage] = useState(() => loadLanguage());
  const [activeView, setActiveView] = useState("voice"); // 'voice' | 'form' | 'confirmation' | 'dashboard'

  // Voice Assistant state
  const [selectedCategory, setSelectedCategory] = useState("roads_footpaths");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [aiResponse, setAiResponse] = useState(null);

  // Registration & Dashboard state (LocalStorage demo)
  const [formDraft, setFormDraft] = useState(null);
  const [complaints, setComplaints] = useState(() => loadComplaints());
  const [latestComplaint, setLatestComplaint] = useState(null);
  const [storageAvailable, setStorageAvailable] = useState(() =>
    isLocalStorageAvailable(),
  );
  const [announcement, setAnnouncement] = useState("");

  const voiceCopy = UI_COPY[language];
  const regT = TRANSLATIONS[language];

  // Keep <html lang> and browser tab <title> synced with active language and view.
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

  function handleLanguageChange(nextLanguage) {
    setLanguage(nextLanguage);
    saveLanguage(nextLanguage);

    if (aiResponse) {
      const cat =
        CATEGORIES.find((item) => item.id === aiResponse.categoryId) ||
        CATEGORIES[0];
      setAiResponse((prev) => ({
        ...prev,
        aiMessage: cat.sampleAiResponse[nextLanguage],
        department: cat.department[nextLanguage],
        priorityLabel: cat.priority[nextLanguage],
      }));
    }
  }

  function handleNavigate(nextView) {
    setActiveView(nextView);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function handleSelectCategory(categoryId) {
    setSelectedCategory(categoryId);
  }

  function handleStartRecording() {
    setAiResponse(null);
    setTranscript("");
    setSeconds(0);
    setIsRecording(true);
  }

  async function handleStopRecording() {
    if (!isRecording) return;
    setIsRecording(false);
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

  function handleResetVoice() {
    setIsRecording(false);
    setIsProcessing(false);
    setSeconds(0);
    setTranscript("");
    setAiResponse(null);
  }

  // Carry voice transcript, suggested location & category straight into the registration form.
  function handleContinueToForm() {
    const cat =
      CATEGORIES.find((item) => item.id === selectedCategory) || CATEGORIES[0];
    setFormDraft({
      citizenName: "",
      location: aiResponse?.suggestedLocation || "",
      landmark: "",
      category: cat.id,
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
              seconds={seconds}
              hasData={hasVoiceData}
              onStart={handleStartRecording}
              onStop={handleStopRecording}
              onReset={handleResetVoice}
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
                    : "Your recognized text, selected category, and suggested location will carry over to the registration form."}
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

      {/* Single polite live region for screen-reader status announcements */}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
