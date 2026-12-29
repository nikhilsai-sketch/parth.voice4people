import { useState } from "react";
import { TranscriptIcon, CopyIcon } from "./Icons";

/**
 * Displays the citizen's recognized speech as editable text.
 */
export default function TranscriptCard({
  transcript,
  onTranscriptChange,
  copy,
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!transcript) return;
    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be blocked in some browsers; ignore gracefully
    }
  }

  return (
    <section className="card" aria-labelledby="transcript-heading">
      <div className="card-header">
        <div className="card-title-row">
          <span className="icon-badge">
            <TranscriptIcon size={18} />
          </span>
          <div>
            <h2 id="transcript-heading" className="card-title">
              {copy.transcriptTitle}
            </h2>
            <p className="card-subtitle">{copy.transcriptSubtitle}</p>
          </div>
        </div>

        <span className="pill">{copy.detectedLabel}</span>
      </div>

      <label htmlFor="recognized-speech" className="sr-only">
        {copy.transcriptTitle}
      </label>
      <textarea
        id="recognized-speech"
        className="transcript-box"
        value={transcript}
        onChange={(event) => onTranscriptChange(event.target.value)}
        placeholder={copy.transcriptPlaceholder}
      />

      <div className="card-footer-row">
        <span className="meta-text">
          {transcript.length} {copy.charsSuffix}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={handleCopy}
          disabled={!transcript}
        >
          <CopyIcon size={14} />
          {copied ? copy.copiedBtn : copy.copyBtn}
        </button>
      </div>
    </section>
  );
}
