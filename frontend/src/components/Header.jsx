import { MicIcon } from "./Icons";
import LanguageSelector from "./LanguageSelector";

/**
 * Top navigation header displaying brand title, tagline, demo badge,
 * and the Telugu / English language toggle.
 */
export default function Header({ language, onLanguageChange, copy }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#top" className="brand">
          <div className="brand-mark">
            <MicIcon size={22} />
          </div>
          <div>
            <p className="brand-text-title">
              PARTH <span>– Voice for People</span>
            </p>
            <p className="brand-tagline">{copy.tagline}</p>
          </div>
        </a>

        <div className="header-actions">
          <span className="demo-chip">{copy.demoBadge}</span>
          <LanguageSelector language={language} onChange={onLanguageChange} />
        </div>
      </div>
    </header>
  );
}
