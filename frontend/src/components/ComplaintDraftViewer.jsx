import { useState } from "react";
import { CheckCircleIcon, CopyIcon, PrinterIcon, StopIcon, VolumeIcon } from "./Icons";

function buildSpokenLetter(letter, lang) {
  if (!letter) return "";
  if (lang === "te") {
    return `విషయం: ${letter.subject}. ${letter.body}`;
  }
  return `Subject: ${letter.subject}. ${letter.body}`;
}

function LetterCard({
  version,
  letter,
  isSpeaking,
  onSpeakVersion,
  onStopSpeaking,
}) {
  const [copied, setCopied] = useState(false);
  const isTe = version === "te";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(letter.fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for older browsers / restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = letter.fullText;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  const paragraphs = String(letter.body || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article
      className="draft-letter-card"
      lang={isTe ? "te" : "en"}
      aria-label={isTe ? "తెలుగు అధికారిక ఫిర్యాదు లేఖ" : "Formal English Complaint Letter"}
    >
      <div className="draft-letter-toolbar">
        <span className="draft-version-badge">
          {isTe ? "తెలుగు అధికారిక లేఖ" : "Formal English Letter"}
        </span>

        <div className="draft-toolbar-actions">
          {onSpeakVersion && (
            <button
              id={isTe ? "draft-listen-te-btn" : "draft-listen-en-btn"}
              type="button"
              className={`draft-action-btn ${isSpeaking ? "is-active" : ""}`}
              onClick={() =>
                isSpeaking && onStopSpeaking
                  ? onStopSpeaking()
                  : onSpeakVersion(version, buildSpokenLetter(letter, version))
              }
            >
              {isSpeaking ? <StopIcon size={12} /> : <VolumeIcon size={13} />}
              <span>
                {isSpeaking
                  ? isTe
                    ? "ఆపండి"
                    : "Stop"
                  : isTe
                    ? "వినండి"
                    : "Listen"}
              </span>
            </button>
          )}

          <button
            id={isTe ? "draft-copy-te-btn" : "draft-copy-en-btn"}
            type="button"
            className={`draft-action-btn ${copied ? "is-copied" : ""}`}
            onClick={handleCopy}
          >
            {copied ? <CheckCircleIcon size={13} /> : <CopyIcon size={13} />}
            <span>
              {copied
                ? isTe
                  ? "కాపీ అయింది"
                  : "Copied!"
                : isTe
                  ? "కాపీ"
                  : "Copy"}
            </span>
          </button>

          <button
            type="button"
            className="draft-action-btn"
            onClick={() => window.print()}
            title={isTe ? "ప్రింట్ చేయండి" : "Print / Save as PDF"}
          >
            <PrinterIcon size={13} />
            <span>{isTe ? "ప్రింట్" : "Print"}</span>
          </button>
        </div>
      </div>

      <div className="draft-letter-paper">
        <div className="draft-letter-meta">
          <div className="draft-letter-to">
            <strong>{isTe ? "కు," : "To,"}</strong>
            <p className="draft-preline">{letter.to}</p>
          </div>
          <div className="draft-letter-date">
            <div>
              <strong>{isTe ? "తేదీ:" : "Date:"}</strong> {letter.date}
            </div>
            {letter.referenceNumber && (
              <div>
                <strong>{isTe ? "రిఫరెన్స్:" : "Ref:"}</strong>{" "}
                {letter.referenceNumber}
              </div>
            )}
          </div>
        </div>

        <p className="draft-letter-subject">
          <strong>{isTe ? "విషయం:" : "Subject:"}</strong> {letter.subject}
        </p>

        <p className="draft-letter-salutation">{letter.salutation}</p>

        <div className="draft-letter-body">
          {paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="draft-letter-sign">
          <p>{letter.closing}</p>
          <p className="draft-preline">{letter.signature}</p>
        </div>

        <p className="draft-letter-note">
          {isTe
            ? "గమనిక: ఇది PARTH తయారు చేసిన డెమో డ్రాఫ్ట్ మాత్రమే — ప్రభుత్వ అధికారులకు అధికారికంగా సమర్పించబడలేదు."
            : "Note: This is a demo complaint draft prepared by PARTH — it has not been officially submitted to government authorities."}
        </p>
      </div>
    </article>
  );
}

/**
 * Displays two separate properly formatted formal civic complaint letters:
 *  - English Version (100% formal English)
 *  - Telugu Version  (100% formal Telugu)
 */
export default function ComplaintDraftViewer({
  drafts,
  isLoading = false,
  isSpeaking = false,
  speakingVersion = null,
  onSpeakVersion,
  onStopSpeaking,
}) {
  if (isLoading) {
    return (
      <div className="draft-loading-bar" role="status">
        <span className="spinner" aria-hidden="true" />
        <span>
          Sketching formal English &amp; Telugu complaint letters… / ఇంగ్లీష్ &amp;
          తెలుగు అధికారిక ఫిర్యాదు లేఖలను రూపొందిస్తున్నాము…
        </span>
      </div>
    );
  }

  if (!drafts?.english || !drafts?.telugu) {
    return null;
  }

  return (
    <div className="draft-letters-wrap">
      <LetterCard
        version="en"
        letter={drafts.english}
        isSpeaking={isSpeaking && speakingVersion === "en"}
        onSpeakVersion={onSpeakVersion}
        onStopSpeaking={onStopSpeaking}
      />
      <LetterCard
        version="te"
        letter={drafts.telugu}
        isSpeaking={isSpeaking && speakingVersion === "te"}
        onSpeakVersion={onSpeakVersion}
        onStopSpeaking={onStopSpeaking}
      />
    </div>
  );
}
