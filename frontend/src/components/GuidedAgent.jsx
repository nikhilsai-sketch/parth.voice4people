import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "../data/mockData";
import { AGENT_COPY, OPTIONAL_FIELDS } from "../data/agentCopy";
import { getCategoryLabel } from "../data/categories";
import { aiPriorityToLabel } from "../utils/categoryMapper";
import ComplaintDraftViewer from "./ComplaintDraftViewer";
import {
  CategoryIcon,
  CheckCircleIcon,
  MicIcon,
  ResetIcon,
  StopIcon,
  VolumeIcon,
  VolumeOffIcon,
} from "./Icons";

function formatTimer(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

/**
 * Guided auto-detecting bilingual conversational agent for PARTH – Voice for People.
 *
 * Flow:
 *   1. ask_complaint -> Listens (mic / upload) or accepts typed complaint in English, Telugu, or Tenglish
 *   2. follow_up     -> Asks for missing category, problem, location, landmark, name, duration
 *                       in the detected language until all required details are obtained
 *   3. complete      -> Shows summary + drafted formal English & Telugu complaint letters
 */
export default function GuidedAgent({
  language,
  uiLanguage = "en",
  detectedLanguage = null,
  phase,
  currentField,
  messages,
  draft,
  complaintDrafts = null,
  isDraftingComplaints = false,
  isLiveMode,
  isRecording,
  isProcessing,
  seconds,
  silenceCountdown = null,
  errorMessage,
  voiceEnabled = true,
  autoListen = true,
  isSpeaking = false,
  speakingMsgId = null,
  onToggleVoice,
  onToggleAutoListen,
  onStopSpeaking,
  onSpeakMessage,
  onSpeakDraftVersion,
  onHearWelcome,
  onSubmitText,
  onSelectCategory,
  onSkipField,
  onStartRecording,
  onStopRecording,
  onUploadAudio,
  onRegisterNow,
  onEditForm,
  onRestart,
}) {
  const [inputText, setInputText] = useState("");
  const threadEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const copy = AGENT_COPY[uiLanguage] || AGENT_COPY.en;

  // Scroll smoothly to the newest message whenever the conversation updates
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, phase, isProcessing, isRecording]);

  function handleSend(event) {
    event.preventDefault();
    if (isProcessing || isRecording) return;
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setInputText("");
    onSubmitText(trimmed);
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (file && onUploadAudio) {
      onUploadAudio(file);
    }
    event.target.value = "";
  }

  const activeStepIndex =
    phase === "ask_complaint" ? 0 : phase === "follow_up" ? 1 : 2;

  const isOptionalField =
    phase === "follow_up" && OPTIONAL_FIELDS.has(currentField);

  const placeholderKey =
    phase === "ask_complaint" ? "complaint" : currentField || "default";
  const placeholder =
    copy.inputPlaceholder[placeholderKey] || copy.inputPlaceholder.default;

  const stepLabels = [
    copy.steps.complaint,
    copy.steps.details,
    copy.steps.review,
  ];

  const showComposer =
    phase === "ask_complaint" || phase === "follow_up" || phase === "complete";
  const allowTextSubmit = phase === "ask_complaint" || phase === "follow_up";
  const showStartGreetingCta =
    phase === "ask_complaint" && messages.length === 1;

  return (
    <section className="card agent-shell" aria-label="PARTH Guided Voice Assistant">
      {/* Top Bar: Progress Stepper + Voice Toggles + Mode Pill + Restart */}
      <div className="agent-topbar">
        <ol className="agent-stepper" aria-label="Conversation progress">
          {stepLabels.map((label, idx) => {
            const stateClass =
              idx < activeStepIndex
                ? "is-done"
                : idx === activeStepIndex
                  ? "is-active"
                  : "";
            return (
              <li key={label} className={`agent-step ${stateClass}`}>
                <span className="agent-step-dot" aria-hidden="true">
                  {idx < activeStepIndex ? "✓" : idx + 1}
                </span>
                <span className="agent-step-label">{label}</span>
              </li>
            );
          })}
        </ol>

        <div className="agent-topbar-actions">
          {onToggleVoice && (
            <button
              id="agent-voice-toggle"
              type="button"
              className={`agent-voice-toggle ${voiceEnabled ? "is-on" : ""}`}
              onClick={onToggleVoice}
              aria-pressed={voiceEnabled}
            >
              {voiceEnabled ? <VolumeIcon size={14} /> : <VolumeOffIcon size={14} />}
              <span>{voiceEnabled ? copy.voiceOnLabel : copy.voiceOffLabel}</span>
            </button>
          )}
          {onToggleAutoListen && (
            <button
              id="agent-autolisten-toggle"
              type="button"
              className={`agent-voice-toggle ${autoListen ? "is-on" : ""}`}
              onClick={onToggleAutoListen}
              aria-pressed={autoListen}
            >
              <MicIcon size={13} />
              <span>
                {autoListen ? copy.autoListenOnLabel : copy.autoListenOffLabel}
              </span>
            </button>
          )}
          {isSpeaking && onStopSpeaking && (
            <button
              id="agent-stop-speaking-btn"
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onStopSpeaking}
            >
              <StopIcon size={12} />
              {copy.stopSpeakingBtn}
            </button>
          )}
          <span
            className={`lang-detect-pill ${detectedLanguage ? "is-detected" : ""}`}
            aria-live="polite"
          >
            <span className="lang-detect-dot" aria-hidden="true" />
            <span>
              {detectedLanguage ? copy.detectedLangBadge : copy.autoDetectBadge}
            </span>
          </span>
          <span className={`pill ${isLiveMode ? "pill-success" : "pill-warning"}`}>
            {isLiveMode ? copy.liveAiBadge : copy.demoBadge}
          </span>
          {messages.length > 1 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setInputText("");
                onRestart();
              }}
              disabled={isProcessing}
            >
              <ResetIcon size={14} />
              {copy.restartBtn}
            </button>
          )}
        </div>
      </div>

      {/* Conversation Thread */}
      <div className="agent-thread" role="log" aria-live="polite">
        {messages.map((msg) => {
          const isAgent = msg.role === "agent";
          const isMsgSpeaking = isAgent && isSpeaking && speakingMsgId === msg.id;
          return (
            <div
              key={msg.id}
              className={`chat-row ${isAgent ? "is-agent" : "is-user"}`}
            >
              {isAgent && (
                <span className="chat-avatar" aria-hidden="true">
                  <MicIcon size={16} />
                </span>
              )}
              <div
                className={`chat-bubble ${isAgent ? "is-agent" : "is-user"} ${isMsgSpeaking ? "is-speaking" : ""}`}
              >
                <div className="chat-bubble-head">
                  <span className="chat-sender">
                    {isAgent ? copy.agentLabel : copy.youLabel}
                  </span>
                  {isAgent && onSpeakMessage && (
                    <button
                      type="button"
                      className={`agent-replay-btn ${isMsgSpeaking ? "is-active" : ""}`}
                      onClick={() =>
                        isMsgSpeaking && onStopSpeaking
                          ? onStopSpeaking()
                          : onSpeakMessage(msg)
                      }
                      aria-label={
                        isMsgSpeaking ? copy.stopSpeakingBtn : copy.replayLabel
                      }
                      title={isMsgSpeaking ? copy.stopSpeakingBtn : copy.replayLabel}
                    >
                      {isMsgSpeaking ? (
                        <StopIcon size={11} />
                      ) : (
                        <VolumeIcon size={13} />
                      )}
                    </button>
                  )}
                </div>
                <p className="chat-text">{msg.text}</p>
              </div>
            </div>
          );
        })}

        {/* Initial Greeting Voice CTA (unlocks browser audio + hands-free listening) */}
        {showStartGreetingCta && (
          <div className="agent-step1-actions">
            {onHearWelcome && (
              <button
                id="agent-hear-welcome-btn"
                type="button"
                className="btn btn-outline btn-sm"
                onClick={isSpeaking && onStopSpeaking ? onStopSpeaking : onHearWelcome}
                disabled={isRecording || isProcessing}
              >
                {isSpeaking ? <StopIcon size={13} /> : <VolumeIcon size={15} />}
                {isSpeaking ? copy.stopSpeakingBtn : copy.hearWelcomeBtn}
              </button>
            )}
            <button
              id="agent-speak-start-btn"
              type="button"
              className={`btn btn-sm ${isRecording ? "btn-danger" : "btn-primary"}`}
              onClick={isRecording ? onStopRecording : onStartRecording}
              disabled={isProcessing}
            >
              {isRecording ? <StopIcon size={13} /> : <MicIcon size={15} />}
              {isRecording ? copy.stopBtn : copy.micLabel}
            </button>
          </div>
        )}

        {/* Quick Category Picker when AI couldn't determine category */}
        {phase === "follow_up" && currentField === "category" && !isProcessing && (
          <div className="agent-category-pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="agent-cat-btn"
                onClick={() => onSelectCategory(cat.id)}
              >
                <CategoryIcon categoryId={cat.id} size={18} />
                <span>{cat.label[uiLanguage] || cat.label.en}</span>
              </button>
            ))}
          </div>
        )}

        {/* Processing / Thinking Indicator */}
        {isProcessing && (
          <div className="chat-row is-agent">
            <span className="chat-avatar" aria-hidden="true">
              <MicIcon size={16} />
            </span>
            <div className="chat-bubble is-agent">
              <div className="processing-row">
                <span className="spinner" aria-hidden="true" />
                <span>{copy.processingLabel}</span>
              </div>
            </div>
          </div>
        )}

        {/* Speaking Status Strip */}
        {isSpeaking && !isRecording && (
          <div className="agent-speaking-bar" role="status">
            <span className="speak-dot" aria-hidden="true" />
            <span>{copy.speakingLabel}</span>
            {onStopSpeaking && (
              <button
                type="button"
                className="agent-speaking-stop"
                onClick={onStopSpeaking}
              >
                {copy.stopSpeakingBtn}
              </button>
            )}
          </div>
        )}

        {/* Final Step: Organized Complaint Summary Card */}
        {phase === "complete" && (
          <div className="agent-summary-card">
            <div className="agent-summary-head">
              <CheckCircleIcon size={20} />
              <h3>
                {uiLanguage === "te"
                  ? "ఫిర్యాదు సారాంశం (డెమో)"
                  : "Complaint Summary (Demo)"}
              </h3>
            </div>

            <dl className="agent-summary-grid">
              <div>
                <dt>{copy.summaryLabels.language}</dt>
                <dd>
                  {language === "te"
                    ? "తెలుగు (Telugu)"
                    : language === "tenglish"
                      ? "Tenglish"
                      : "English"}
                </dd>
              </div>
              <div>
                <dt>{copy.summaryLabels.category}</dt>
                <dd>{getCategoryLabel(draft.category, uiLanguage === "te" ? "te" : "en")}</dd>
              </div>
              <div>
                <dt>{copy.summaryLabels.priority}</dt>
                <dd>{aiPriorityToLabel(draft.priority || "normal", uiLanguage === "te" ? "te" : "en")}</dd>
              </div>
              <div>
                <dt>{copy.summaryLabels.citizenName}</dt>
                <dd>{draft.citizenName || copy.anonymousText}</dd>
              </div>
              <div className="summary-full">
                <dt>{copy.summaryLabels.location}</dt>
                <dd>{draft.location}</dd>
              </div>
              {draft.landmark && (
                <div>
                  <dt>{copy.summaryLabels.landmark}</dt>
                  <dd>{draft.landmark}</dd>
                </div>
              )}
              {draft.duration && (
                <div>
                  <dt>{copy.summaryLabels.duration}</dt>
                  <dd>{draft.duration}</dd>
                </div>
              )}
              <div className="summary-full">
                <dt>{copy.summaryLabels.problem}</dt>
                <dd>{draft.problem}</dd>
              </div>
            </dl>

            <div className="draft-section-block">
              <h4 className="draft-section-heading">
                {uiLanguage === "te"
                  ? "అధికారిక ఫిర్యాదు లేఖలు (ఇంగ్లీష్ & తెలుగు)"
                  : "Drafted Formal Complaints (English & Telugu)"}
              </h4>
              <ComplaintDraftViewer
                drafts={complaintDrafts}
                isLoading={isDraftingComplaints}
                isSpeaking={isSpeaking}
                speakingVersion={
                  speakingMsgId === "draft-en"
                    ? "en"
                    : speakingMsgId === "draft-te"
                      ? "te"
                      : null
                }
                onSpeakVersion={onSpeakDraftVersion}
                onStopSpeaking={onStopSpeaking}
              />
            </div>

            <p className="agent-voice-hint">{copy.voiceRegisterHint}</p>

            <div className="agent-summary-actions">
              <button
                id="agent-register-btn"
                type="button"
                className="btn btn-primary"
                onClick={onRegisterNow}
                disabled={isDraftingComplaints}
              >
                {copy.registerBtn}
              </button>
              <button
                id="agent-edit-form-btn"
                type="button"
                className="btn btn-outline"
                onClick={onEditForm}
              >
                {copy.editFormBtn}
              </button>
            </div>
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="inline-error-banner agent-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* Pinned Live Recording Status (always visible while recording) */}
      {isRecording && (
        <div className="agent-live-status" role="status" aria-live="polite">
          <span className="rec-dot" aria-hidden="true" />
          <span className="rec-badge">
            {uiLanguage === "te" ? "లైవ్" : "LIVE"}
          </span>
          <span className="agent-live-label">{copy.listeningLabel}</span>
          <div className="waveform waveform--compact is-active" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <span className="live-timer is-recording">
            {formatTimer(seconds)}
          </span>
          {silenceCountdown !== null && (
            <span className="silence-countdown">
              {uiLanguage === "te"
                ? `${silenceCountdown}సె లో ఆగుతుంది`
                : `Auto-stop in ${silenceCountdown}s`}
            </span>
          )}
        </div>
      )}

      {/* Composer Bar: Prominent Mic + Upload (live) + Text Input / Voice Hint + Send / Skip */}
      {showComposer && (
        <form className="agent-composer" onSubmit={handleSend}>
          <div className={`agent-mic-wrap ${isRecording ? "is-recording" : ""}`}>
            <span className="agent-mic-ring" aria-hidden="true" />
            <button
              id="agent-mic-btn"
              type="button"
              className={`agent-mic-btn ${isRecording ? "is-recording" : ""}`}
              onClick={isRecording ? onStopRecording : onStartRecording}
              disabled={isProcessing}
              aria-label={isRecording ? copy.stopBtn : copy.micLabel}
              title={isRecording ? copy.stopBtn : copy.micLabel}
            >
              {isRecording ? <StopIcon size={24} /> : <MicIcon size={28} />}
            </button>
          </div>

          {allowTextSubmit ? (
            <input
              type="text"
              className="agent-text-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={isRecording ? copy.listeningLabel : placeholder}
              disabled={isRecording || isProcessing}
              aria-label={placeholder}
            />
          ) : (
            <span className="agent-composer-hint">
              {isRecording ? copy.listeningLabel : copy.voiceRegisterHint}
            </span>
          )}

          <div className="agent-composer-btns">
            {allowTextSubmit && isLiveMode && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.wav,.mp3,.ogg,.opus,.m4a,.mp4,.aac,.flac,.webm"
                  className="sr-only"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isRecording || isProcessing}
                >
                  {copy.uploadBtn}
                </button>
              </>
            )}

            {isOptionalField && (
              <button
                id="agent-skip-btn"
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setInputText("");
                  onSkipField();
                }}
                disabled={isRecording || isProcessing}
              >
                {currentField === "citizenName" ? copy.skipNameBtn : copy.skipBtn}
              </button>
            )}

            {isRecording ? (
              <button
                id="agent-stop-btn"
                type="button"
                className="btn btn-danger btn-sm"
                onClick={onStopRecording}
              >
                <StopIcon size={14} />
                {copy.stopBtn}
              </button>
            ) : (
              allowTextSubmit && (
                <button
                  id="agent-send-btn"
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={isProcessing || !inputText.trim()}
                >
                  {copy.sendBtn}
                </button>
              )
            )}
          </div>
        </form>
      )}
    </section>
  );
}
