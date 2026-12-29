/**
 * Reusable Telugu / English language selector component.
 */
export default function LanguageSelector({ language, onChange }) {
  return (
    <div className="lang-switch" role="radiogroup" aria-label="Choose language">
      <button
        type="button"
        role="radio"
        aria-checked={language === "en"}
        className={`lang-option ${language === "en" ? "is-active" : ""}`}
        onClick={() => onChange("en")}
      >
        English
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={language === "te"}
        className={`lang-option ${language === "te" ? "is-active" : ""}`}
        onClick={() => onChange("te")}
      >
        <span lang="te">తెలుగు</span>
      </button>
    </div>
  );
}
