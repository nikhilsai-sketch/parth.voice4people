// Top header with brand mark, primary view navigation, and English / Telugu toggle.

export default function Header({
  t,
  language,
  onLanguageChange,
  activeView,
  onNavigate,
  complaintCount,
}) {
  return (
    <header className="site-header">
      <a href="#main-content" className="skip-link visually-hidden">
        {t.skipToContent}
      </a>

      <div className="container header-inner">
        <div className="brand">
          {/* Simple civic voice mark (not a government seal or official emblem) */}
          <div className="brand-mark" aria-hidden="true">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              <path d="M8 9h8" />
              <path d="M8 13h5" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-title">{t.appName}</span>
            <span className="brand-subtitle">{t.appSubtitle}</span>
          </div>
        </div>

        <div className="header-controls">
          <nav className="primary-nav" aria-label={t.navLabel}>
            <button
              id="nav-register-btn"
              type="button"
              className="nav-btn"
              aria-current={activeView === 'form' ? 'page' : undefined}
              onClick={() => onNavigate('form')}
            >
              {t.navRegister}
            </button>
            <button
              id="nav-dashboard-btn"
              type="button"
              className="nav-btn"
              aria-current={activeView === 'dashboard' ? 'page' : undefined}
              onClick={() => onNavigate('dashboard')}
            >
              <span>{t.navDashboard}</span>
              <span className="count-pill" aria-hidden="true">
                {complaintCount}
              </span>
            </button>
          </nav>

          <div
            className="lang-switcher"
            role="group"
            aria-label={t.languageGroupLabel}
          >
            <button
              id="lang-en-btn"
              type="button"
              className="lang-btn"
              lang="en"
              aria-pressed={language === 'en'}
              onClick={() => onLanguageChange('en')}
            >
              English
            </button>
            <button
              id="lang-te-btn"
              type="button"
              className="lang-btn"
              lang="te"
              aria-pressed={language === 'te'}
              onClick={() => onLanguageChange('te')}
            >
              తెలుగు
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
