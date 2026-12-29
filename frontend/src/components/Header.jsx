import { useEffect, useRef, useState } from "react";
import {
  MicIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
  VolumeIcon,
} from "./Icons";

/**
 * Top navigation header combining:
 *  - Brand title & tagline ("Your Voice, Your City")
 *  - Unified navigation (Voice Assistant | Register Complaint | My Demo Complaints [count])
 *  - Read-only Auto-Detect / Detected Language badge
 *  - Top-corner Settings menu (Light / Dark mode, Interface Text, Female / Male voice)
 */
export default function Header({
  uiLanguage = "en",
  onUiLanguageChange,
  detectedLanguage,
  activeView,
  onNavigate,
  complaintCount,
  voiceCopy,
  regT,
  theme = "light",
  onThemeChange,
  voiceGender = "female",
  onVoiceGenderChange,
  onPreviewVoice,
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef(null);

  useEffect(() => {
    if (!settingsOpen) return undefined;

    function handleOutsideClick(event) {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setSettingsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSettingsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [settingsOpen]);

  const isTe = uiLanguage === "te";
  const detectLabel = detectedLanguage
    ? detectedLanguage === "te"
      ? "గుర్తించిన భాష: తెలుగు"
      : detectedLanguage === "tenglish"
        ? "Detected: Tenglish"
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
              {isTe ? "వాయిస్ సహాయకం" : "Voice Assistant"}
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

          <div className="settings-wrapper" ref={settingsRef}>
            <button
              id="settings-menu-btn"
              type="button"
              className={`settings-trigger ${settingsOpen ? "is-open" : ""}`}
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              aria-haspopup="dialog"
              aria-controls="settings-popover"
              aria-label={isTe ? "సెట్టింగ్‌లు" : "Settings"}
              title={isTe ? "సెట్టింగ్‌లు" : "Settings"}
            >
              <SettingsIcon size={17} />
              <span className="settings-trigger-label">
                {isTe ? "సెట్టింగ్‌లు" : "Settings"}
              </span>
            </button>

            {settingsOpen && (
              <div
                id="settings-popover"
                className="settings-popover"
                role="dialog"
                aria-label={isTe ? "యాప్ సెట్టింగ్‌లు" : "App Settings"}
              >
                <div className="settings-section">
                  <span className="settings-label">
                    {isTe ? "థీమ్ (Theme)" : "Appearance"}
                  </span>
                  <div className="settings-segmented" role="group" aria-label="Theme">
                    <button
                      id="theme-light-btn"
                      type="button"
                      className={`settings-option ${theme === "light" ? "is-active" : ""}`}
                      onClick={() => onThemeChange?.("light")}
                      aria-pressed={theme === "light"}
                    >
                      <SunIcon size={14} />
                      <span>{isTe ? "లైట్" : "Light"}</span>
                    </button>
                    <button
                      id="theme-dark-btn"
                      type="button"
                      className={`settings-option ${theme === "dark" ? "is-active" : ""}`}
                      onClick={() => onThemeChange?.("dark")}
                      aria-pressed={theme === "dark"}
                    >
                      <MoonIcon size={14} />
                      <span>{isTe ? "డార్క్" : "Dark"}</span>
                    </button>
                  </div>
                </div>

                <div className="settings-divider" />

                <div className="settings-section">
                  <span className="settings-label">
                    {isTe ? "వెబ్‌సైట్ భాష" : "Interface Text"}
                  </span>
                  <div
                    className="settings-segmented"
                    role="group"
                    aria-label="Interface text language"
                  >
                    <button
                      id="ui-lang-en-btn"
                      type="button"
                      className={`settings-option ${uiLanguage === "en" ? "is-active" : ""}`}
                      onClick={() => onUiLanguageChange?.("en")}
                      aria-pressed={uiLanguage === "en"}
                    >
                      <span>English</span>
                    </button>
                    <button
                      id="ui-lang-te-btn"
                      type="button"
                      className={`settings-option ${uiLanguage === "te" ? "is-active" : ""}`}
                      onClick={() => onUiLanguageChange?.("te")}
                      aria-pressed={uiLanguage === "te"}
                    >
                      <span lang="te">తెలుగు</span>
                    </button>
                  </div>
                </div>

                <div className="settings-divider" />

                <div className="settings-section">
                  <span className="settings-label">
                    {isTe ? "సహాయక వాయిస్" : "Assistant Voice"}
                  </span>
                  <div
                    className="settings-segmented"
                    role="group"
                    aria-label="Assistant voice gender"
                  >
                    <button
                      id="voice-female-btn"
                      type="button"
                      className={`settings-option ${voiceGender === "female" ? "is-active" : ""}`}
                      onClick={() => onVoiceGenderChange?.("female")}
                      aria-pressed={voiceGender === "female"}
                    >
                      <span>{isTe ? "మహిళ (Female)" : "Female"}</span>
                    </button>
                    <button
                      id="voice-male-btn"
                      type="button"
                      className={`settings-option ${voiceGender === "male" ? "is-active" : ""}`}
                      onClick={() => onVoiceGenderChange?.("male")}
                      aria-pressed={voiceGender === "male"}
                    >
                      <span>{isTe ? "పురుషుడు (Male)" : "Male"}</span>
                    </button>
                  </div>
                  {onPreviewVoice && (
                    <button
                      id="settings-preview-voice-btn"
                      type="button"
                      className="settings-preview-btn"
                      onClick={() => onPreviewVoice(voiceGender)}
                    >
                      <VolumeIcon size={14} />
                      <span>
                        {isTe ? "వాయిస్ వినండి (Test)" : "Test Voice"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
