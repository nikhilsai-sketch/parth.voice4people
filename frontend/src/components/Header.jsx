import { MicIcon } from "./Icons";
import LanguageSelector from "./LanguageSelector";

/**
 * Top navigation header combining:
 *  - Brand title & tagline ("Your Voice, Your City")
 *  - Unified navigation (Voice Assistant | Register Complaint | My Demo Complaints [count])
 *  - English / తెలుగు language toggle
 */
export default function Header({
  language,
  onLanguageChange,
  activeView,
  onNavigate,
  complaintCount,
  voiceCopy,
  regT,
}) {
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

          <LanguageSelector language={language} onChange={onLanguageChange} />
        </div>
      </div>
    </header>
  );
}
