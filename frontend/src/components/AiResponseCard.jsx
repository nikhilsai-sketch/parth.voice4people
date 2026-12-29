import { SparklesIcon } from "./Icons";

/**
 * Displays the AI assistant response (live Sarvam 105B when configured,
 * or clearly labeled simulated response in demo mode).
 */
export default function AiResponseCard({
  isProcessing,
  aiResponse,
  copy,
}) {
  const isLive = Boolean(aiResponse?.isLive);

  return (
    <section className="card" aria-labelledby="ai-heading">
      <div className="card-header">
        <div className="card-title-row">
          <span className="icon-badge">
            <SparklesIcon size={18} />
          </span>
          <div>
            <h2 id="ai-heading" className="card-title">
              {copy.aiTitle}
            </h2>
            <p className="card-subtitle">
              {isLive ? "Extracted via Sarvam AI (sarvam-105b)" : copy.aiSubtitle}
            </p>
          </div>
        </div>

        <span className={`pill ${isLive ? "pill-success" : "pill-warning"}`}>
          {isLive ? "Live AI Response" : copy.aiSimulatedPill}
        </span>
      </div>

      <div className="ai-surface" aria-live="polite">
        {isProcessing ? (
          <div className="processing-row">
            <span className="spinner" aria-hidden="true" />
            <span>{copy.aiProcessing}</span>
          </div>
        ) : aiResponse ? (
          <>
            <p className="ai-message">{aiResponse.aiMessage}</p>

            {aiResponse.needsClarification ? (
              <div className="clarify-note" role="note">
                Some details (like location or duration) may be missing — please review and fill them in the registration form below.
              </div>
            ) : null}

            <div className="ai-meta-grid">
              {aiResponse.referenceId ? (
                <div className="ai-meta-item">
                  {copy.aiRefLabel}
                  <strong>{aiResponse.referenceId}</strong>
                </div>
              ) : (
                <div className="ai-meta-item">
                  Location
                  <strong>{aiResponse.suggestedLocation || "Not mentioned"}</strong>
                </div>
              )}
              <div className="ai-meta-item">
                {copy.aiDeptLabel}
                <strong>{aiResponse.department || "General / Review"}</strong>
              </div>
              <div className="ai-meta-item">
                {copy.aiPriorityLabel}
                <strong>{aiResponse.priorityLabel || "—"}</strong>
              </div>
            </div>
          </>
        ) : (
          <p className="ai-empty">{copy.aiEmpty}</p>
        )}
      </div>
    </section>
  );
}
