import { CATEGORIES } from "../data/mockData";
import { ClipboardIcon, CheckCircleIcon } from "./Icons";

/**
 * Simple complaint details form ready to connect to a real backend later.
 */
export default function ComplaintDetails({
  details,
  transcript,
  language,
  submittedInfo,
  isSubmitting,
  onFieldChange,
  onTranscriptChange,
  onSubmit,
  copy,
}) {
  const canSubmit = Boolean(transcript.trim() || details.location.trim());

  return (
    <section className="card" aria-labelledby="details-heading">
      <div className="card-header">
        <div className="card-title-row">
          <span className="icon-badge">
            <ClipboardIcon size={18} />
          </span>
          <div>
            <h2 id="details-heading" className="card-title">
              {copy.detailsTitle}
            </h2>
            <p className="card-subtitle">{copy.detailsSubtitle}</p>
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="detail-category">{copy.fieldCategory}</label>
            <select
              id="detail-category"
              value={details.categoryId}
              onChange={(event) => onFieldChange("categoryId", event.target.value)}
            >
              {CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label[language]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="detail-priority">{copy.fieldPriority}</label>
            <select
              id="detail-priority"
              value={details.priority}
              onChange={(event) => onFieldChange("priority", event.target.value)}
            >
              <option value="High">{copy.priorityHigh}</option>
              <option value="Medium">{copy.priorityMedium}</option>
              <option value="Low">{copy.priorityLow}</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="detail-location">{copy.fieldLocation}</label>
            <input
              id="detail-location"
              type="text"
              value={details.location}
              onChange={(event) => onFieldChange("location", event.target.value)}
              placeholder={copy.fieldLocationPlaceholder}
            />
          </div>

          <div className="field">
            <label htmlFor="detail-ward">{copy.fieldWard}</label>
            <input
              id="detail-ward"
              type="text"
              value={details.ward}
              onChange={(event) => onFieldChange("ward", event.target.value)}
              placeholder={copy.fieldWardPlaceholder}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="detail-summary">{copy.fieldSummary}</label>
            <textarea
              id="detail-summary"
              rows={3}
              value={transcript}
              onChange={(event) => onTranscriptChange(event.target.value)}
              placeholder={copy.fieldSummaryPlaceholder}
            />
          </div>

          <div className="field">
            <label htmlFor="detail-phone">{copy.fieldPhone}</label>
            <input
              id="detail-phone"
              type="tel"
              value={details.phone}
              onChange={(event) => onFieldChange("phone", event.target.value)}
              placeholder={copy.fieldPhonePlaceholder}
            />
          </div>
        </div>

        <div className="form-actions">
          <span className="meta-text">{copy.submitNote}</span>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!canSubmit || isSubmitting}
          >
            {isSubmitting ? <span className="spinner" aria-hidden="true" /> : null}
            {copy.submitBtn}
          </button>
        </div>
      </form>

      {submittedInfo ? (
        <div className="confirm-banner" role="status" aria-live="polite">
          <CheckCircleIcon size={20} />
          <div>
            <strong>{copy.submittedTitle}</strong>
            <p style={{ margin: "0.2rem 0 0" }}>
              {copy.submittedText
                .replace("{id}", submittedInfo.referenceId)
                .replace("{dept}", submittedInfo.department)}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
