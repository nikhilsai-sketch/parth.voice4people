import { StopIcon, VolumeIcon } from "./Icons";

/**
 * Displays the complaint summary as two completely separate versions:
 *  1. English Version (100% English labels and content)
 *  2. Telugu Version  (100% Telugu labels and content)
 */
export default function BilingualSummary({
  summary,
  isLoading = false,
  isSpeaking = false,
  speakingVersion = null,
  onSpeakVersion,
  onStopSpeaking,
}) {
  if (isLoading) {
    return (
      <div className="bilingual-summary-loading" role="status">
        <span className="spinner" aria-hidden="true" />
        <span>
          Preparing separate English &amp; Telugu summaries… / ఇంగ్లీష్ &amp; తెలుగు
          సారాంశాలను సిద్ధం చేస్తున్నాము…
        </span>
      </div>
    );
  }

  if (!summary?.english || !summary?.telugu) {
    return null;
  }

  const en = summary.english;
  const te = summary.telugu;
  const isSpeakingEn = isSpeaking && speakingVersion === "en";
  const isSpeakingTe = isSpeaking && speakingVersion === "te";

  return (
    <div className="bilingual-summary-grid">
      {/* Version 1: Completely in English */}
      <article className="summary-version-card" lang="en" aria-label="English Complaint Summary">
        <div className="summary-version-head">
          <span className="summary-version-badge">English Version</span>
          {onSpeakVersion && (
            <button
              id="summary-listen-en-btn"
              type="button"
              className={`summary-listen-btn ${isSpeakingEn ? "is-active" : ""}`}
              onClick={() =>
                isSpeakingEn && onStopSpeaking
                  ? onStopSpeaking()
                  : onSpeakVersion("en", en.summary)
              }
              aria-label={isSpeakingEn ? "Stop English summary" : "Listen to English summary"}
            >
              {isSpeakingEn ? <StopIcon size={12} /> : <VolumeIcon size={13} />}
              <span>{isSpeakingEn ? "Stop" : "Listen"}</span>
            </button>
          )}
        </div>

        <p className="summary-version-paragraph">{en.summary}</p>

        <dl className="summary-version-dl">
          <div>
            <dt>Category</dt>
            <dd>{en.category}</dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>{en.priority}</dd>
          </div>
          <div>
            <dt>Citizen Name</dt>
            <dd>{en.citizenName || "Anonymous"}</dd>
          </div>
          <div className="summary-full">
            <dt>Location</dt>
            <dd>{en.location}</dd>
          </div>
          {en.landmark && (
            <div>
              <dt>Landmark</dt>
              <dd>{en.landmark}</dd>
            </div>
          )}
          {en.duration && (
            <div>
              <dt>Duration</dt>
              <dd>{en.duration}</dd>
            </div>
          )}
          <div className="summary-full">
            <dt>Problem</dt>
            <dd>{en.problem}</dd>
          </div>
        </dl>
      </article>

      {/* Version 2: Completely in Telugu */}
      <article className="summary-version-card" lang="te" aria-label="తెలుగు ఫిర్యాదు సారాంశం">
        <div className="summary-version-head">
          <span className="summary-version-badge">తెలుగు వెర్షన్</span>
          {onSpeakVersion && (
            <button
              id="summary-listen-te-btn"
              type="button"
              className={`summary-listen-btn ${isSpeakingTe ? "is-active" : ""}`}
              onClick={() =>
                isSpeakingTe && onStopSpeaking
                  ? onStopSpeaking()
                  : onSpeakVersion("te", te.summary)
              }
              aria-label={isSpeakingTe ? "తెలుగు సారాంశం ఆపండి" : "తెలుగు సారాంశం వినండి"}
            >
              {isSpeakingTe ? <StopIcon size={12} /> : <VolumeIcon size={13} />}
              <span>{isSpeakingTe ? "ఆపండి" : "వినండి"}</span>
            </button>
          )}
        </div>

        <p className="summary-version-paragraph">{te.summary}</p>

        <dl className="summary-version-dl">
          <div>
            <dt>వర్గం</dt>
            <dd>{te.category}</dd>
          </div>
          <div>
            <dt>ప్రాధాన్యత</dt>
            <dd>{te.priority}</dd>
          </div>
          <div>
            <dt>పౌరుని పేరు</dt>
            <dd>{te.citizenName || "అజ్ఞాతం"}</dd>
          </div>
          <div className="summary-full">
            <dt>ప్రాంతం</dt>
            <dd>{te.location}</dd>
          </div>
          {te.landmark && (
            <div>
              <dt>సమీప గుర్తు</dt>
              <dd>{te.landmark}</dd>
            </div>
          )}
          {te.duration && (
            <div>
              <dt>వ్యవధి</dt>
              <dd>{te.duration}</dd>
            </div>
          )}
          <div className="summary-full">
            <dt>సమస్య</dt>
            <dd>{te.problem}</dd>
          </div>
        </dl>
      </article>
    </div>
  );
}
