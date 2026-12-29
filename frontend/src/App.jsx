import { useEffect, useState } from "react";
import Header from "./components/Header";
import VoiceRecorder from "./components/VoiceRecorder";
import CategoryGrid from "./components/CategoryGrid";
import TranscriptCard from "./components/TranscriptCard";
import AiResponseCard from "./components/AiResponseCard";
import ComplaintDetails from "./components/ComplaintDetails";
import Footer from "./components/Footer";
import { CATEGORIES, UI_COPY } from "./data/mockData";
import {
  simulateVoiceComplaint,
  simulateSubmitComplaint,
} from "./services/complaintService";

const INITIAL_DETAILS = {
  categoryId: "roads",
  location: "",
  ward: "",
  priority: "High",
  phone: "",
};

/**
 * Main application component for PARTH – Voice for People.
 *
 * Notice how cleanly state flows:
 *   1. User picks English or Telugu.
 *   2. User selects a civic issue category (Roads, Garbage, Water, Drainage, Streetlights).
 *   3. User clicks "Speak Your Complaint" -> recording animation + live timer.
 *   4. User clicks "Stop Recording" -> calls `simulateVoiceComplaint()` (ready to swap
 *      with Sarvam Speech-to-Text API later).
 *   5. Recognized text, AI response, and Complaint Details appear for review & submit.
 */
export default function App() {
  const [language, setLanguage] = useState("en");
  const [selectedCategory, setSelectedCategory] = useState("roads");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const [transcript, setTranscript] = useState("");
  const [aiResponse, setAiResponse] = useState(null);
  const [details, setDetails] = useState(INITIAL_DETAILS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState(null);

  const copy = UI_COPY[language];

  // Live timer while recording is active
  useEffect(() => {
    if (!isRecording) return undefined;

    const timerId = setInterval(() => {
      setSeconds((prev) => (prev < 30 ? prev + 1 : 30));
    }, 1000);

    return () => clearInterval(timerId);
  }, [isRecording]);

  // Automatically stop once the 30-second limit is reached (StrictMode-safe)
  useEffect(() => {
    if (isRecording && seconds >= 30) {
      handleStopRecording();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, seconds]);

  function handleLanguageChange(nextLang) {
    setLanguage(nextLang);
    // Refresh simulated AI metadata if a simulated response is currently shown
    if (aiResponse) {
      const cat =
        CATEGORIES.find((item) => item.id === aiResponse.categoryId) ||
        CATEGORIES[0];
      setAiResponse((prev) => ({
        ...prev,
        aiMessage: cat.sampleAiResponse[nextLang],
        department: cat.department[nextLang],
        priorityLabel: cat.priority[nextLang],
      }));
    }
  }

  function handleSelectCategory(categoryId) {
    setSelectedCategory(categoryId);
    const cat = CATEGORIES.find((item) => item.id === categoryId);
    if (cat) {
      setDetails((prev) => ({
        ...prev,
        categoryId: cat.id,
        priority: cat.priority.en,
      }));
    }
    setSubmittedInfo(null);
  }

  function handleStartRecording() {
    setSubmittedInfo(null);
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
      setDetails((prev) => ({
        ...prev,
        categoryId: result.categoryId,
        priority: result.priority,
        location: prev.location || result.suggestedLocation,
        ward: prev.ward || result.suggestedWard,
      }));
    } finally {
      setIsProcessing(false);
    }
  }

  function handleReset() {
    setIsRecording(false);
    setIsProcessing(false);
    setSeconds(0);
    setTranscript("");
    setAiResponse(null);
    setSubmittedInfo(null);
    setDetails({
      ...INITIAL_DETAILS,
      categoryId: selectedCategory,
    });
  }

  function handleFieldChange(field, value) {
    setDetails((prev) => ({ ...prev, [field]: value }));
    if (field === "categoryId") {
      setSelectedCategory(value);
    }
    setSubmittedInfo(null);
  }

  async function handleSubmitComplaint(event) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const cat =
        CATEGORIES.find((item) => item.id === details.categoryId) ||
        CATEGORIES[0];
      const result = await simulateSubmitComplaint({
        ...details,
        summary: transcript,
        language,
        referenceId: aiResponse?.referenceId,
      });
      setSubmittedInfo({
        referenceId: result.referenceId,
        department: cat.department[language],
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasData = Boolean(transcript || aiResponse || submittedInfo);

  return (
    <div id="top" className="app-shell">
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        copy={copy}
      />

      <section className="hero">
        <div className="container hero-inner">
          <h1>{copy.brandTitle}</h1>
          <p className="hero-tagline">Your Voice, Your City</p>
          <p className="hero-desc">{copy.heroDesc}</p>
        </div>
      </section>

      <main className="main-content">
        <div className="container stack">
          <VoiceRecorder
            isRecording={isRecording}
            isProcessing={isProcessing}
            seconds={seconds}
            hasData={hasData}
            onStart={handleStartRecording}
            onStop={handleStopRecording}
            onReset={handleReset}
            copy={copy}
          />

          <CategoryGrid
            selectedCategory={selectedCategory}
            onSelectCategory={handleSelectCategory}
            language={language}
            copy={copy}
          />

          <div className="two-col-grid">
            <TranscriptCard
              transcript={transcript}
              onTranscriptChange={setTranscript}
              copy={copy}
            />
            <AiResponseCard
              isProcessing={isProcessing}
              aiResponse={aiResponse}
              copy={copy}
            />
          </div>

          <ComplaintDetails
            details={details}
            transcript={transcript}
            language={language}
            submittedInfo={submittedInfo}
            isSubmitting={isSubmitting}
            onFieldChange={handleFieldChange}
            onTranscriptChange={setTranscript}
            onSubmit={handleSubmitComplaint}
            copy={copy}
          />
        </div>
      </main>

      <Footer copy={copy} />
    </div>
  );
}
