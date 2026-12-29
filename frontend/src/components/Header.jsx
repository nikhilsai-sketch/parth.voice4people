import { MicIcon } from "./Icons";

/**
 * Top navigation header combining:
 *  - Brand title & tagline ("Your Voice, Your City")
 *  - Unified navigation (Voice Assistant | Register Complaint | My Demo Complaints [count])
 *  - Read-only Auto-Detect / Detected Language badge (no manual selection needed)
 */
export default function Header({
  language,
  detectedLanguage,
  activeView,
  onNavigate,
  complaintCount,
  voiceCopy,
  regT,
}) {
  const detectLabel = detectedLanguage
    ? detectedLanguage === "te"
      ? "గుర్తించిన భాష: తెలుగు"
      : "Detected: English"
    : "Auto-Detect • ఆటో";

  return (
    <header className="site-header">
      <a href="#main-content" className="skip-link visually-hidden">
        {regT.skipToContent}
      </a>

      <div className="container header-inner">
        <button
          type="button"
          className="brand brand-btn"
          onClick={() => onNavigate("voice")}
        >
          <span className="brand-mark">
            <MicIcon size={22} />
          </span>
          <span className="brand-copy">
            <span className="brand-text-title">
              PARTH <span>– Voice for People</span>
            </span>
            <span className="brand-tagline">{voiceCopy.tagline}</span>
          </span>
        </button>

        <div className="header-actions">
          <nav className="primary-nav" aria-label={regT.navLabel}>
            <button
              id="nav-voice-btn"
              type="button"
              className="nav-tab"
              aria-current={activeView === "voice" ? "page" : undefined}
              onClick={() => onNavigate("voice")}
            >
              {language === "te" ? "వాయిస్ సహాయకం" : "Voice Assistant"}
            </button>
            <button
              id="nav-register-btn"
              type="button"
              className="nav-tab"
              aria-current={activeView === "form" ? "page" : undefined}
              onClick={() => onNavigate("form")}
            >
              {regT.navRegister}
            </button>
            <button
              id="nav-dashboard-btn"
              type="button"
              className="nav-tab"
              aria-current={activeView === "dashboard" ? "page" : undefined}
              onClick={() => onNavigate("dashboard")}
            >
              <span>{regT.navDashboard}</span>
              <span className="count-pill" aria-hidden="true">
                {complaintCount}
              </span>
            </button>
          </nav>

          <span
            className={`lang-detect-pill ${detectedLanguage ? "is-detected" : ""}`}
            aria-live="polite"
            title="Language is automatically detected from your speech or text"
          >
            <span className="lang-detect-dot" aria-hidden="true" />
            <span>{detectLabel}</span>
          </span>
        </div>
      </div>
    </header>
  );
}
