import { SparklesIcon } from "./Icons";

/**
 * Displays the simulated AI assistant response, reference ID,
 * department routing, and priority estimate.
 */
export default function AiResponseCard({
  isProcessing,
  aiResponse,
  copy,
}) {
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
            <p className="card-subtitle">{copy.aiSubtitle}</p>
          </div>
        </div>

        <span className="pill pill-warning">{copy.aiSimulatedPill}</span>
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
            <div className="ai-meta-grid">
              <div className="ai-meta-item">
                {copy.aiRefLabel}
                <strong>{aiResponse.referenceId}</strong>
              </div>
              <div className="ai-meta-item">
                {copy.aiDeptLabel}
                <strong>{aiResponse.department}</strong>
              </div>
              <div className="ai-meta-item">
                {copy.aiPriorityLabel}
                <strong>{aiResponse.priorityLabel}</strong>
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
