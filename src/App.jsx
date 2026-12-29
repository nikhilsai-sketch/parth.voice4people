import { useEffect, useState } from 'react';
import Header from './components/Header';
import DemoNotice from './components/DemoNotice';
import ComplaintForm from './components/ComplaintForm';
import ConfirmationView from './components/ConfirmationView';
import ComplaintsDashboard from './components/ComplaintsDashboard';
import { formatMessage, INITIAL_STATUS, TRANSLATIONS } from './data/translations';
import { generateReferenceNumber } from './utils/referenceNumber';
import {
  isLocalStorageAvailable,
  loadComplaints,
  loadLanguage,
  saveComplaints,
  saveLanguage,
} from './utils/storage';

export default function App() {
  const [language, setLanguage] = useState(() => loadLanguage());
  const [activeView, setActiveView] = useState('form'); // 'form' | 'confirmation' | 'dashboard'
  const [complaints, setComplaints] = useState(() => loadComplaints());
  const [latestComplaint, setLatestComplaint] = useState(null);
  const [storageAvailable, setStorageAvailable] = useState(() => isLocalStorageAvailable());
  const [announcement, setAnnouncement] = useState('');

  const t = TRANSLATIONS[language];

  // Keep <html lang> and browser tab <title> synced with the active language and view.
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.pageTitles[activeView] || t.pageTitles.form;
  }, [language, activeView, t]);

  function handleLanguageChange(nextLanguage) {
    setLanguage(nextLanguage);
    saveLanguage(nextLanguage);
  }

  function handleNavigate(nextView) {
    setActiveView(nextView);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleRegisterComplaint(formData) {
    const referenceNumber = generateReferenceNumber(complaints);

    // Structured demo complaint object stored in LocalStorage.
    const newComplaint = {
      referenceNumber,
      citizenName: formData.citizenName,
      location: formData.location,
      landmark: formData.landmark,
      category: formData.category,
      description: formData.description,
      followUpAnswers: formData.followUpAnswers,
      language: formData.language,
      registeredAt: new Date().toISOString(),
      status: INITIAL_STATUS,
      isDemo: true,
    };

    const updatedComplaints = [newComplaint, ...complaints];
    const saved = saveComplaints(updatedComplaints);

    setStorageAvailable(saved || isLocalStorageAvailable());
    setComplaints(updatedComplaints);
    setLatestComplaint(newComplaint);
    setActiveView('confirmation');
    setAnnouncement(formatMessage(t.submittingAnnouncement, { ref: referenceNumber }));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  return (
    <div className="app-shell">
      <Header
        t={t}
        language={language}
        onLanguageChange={handleLanguageChange}
        activeView={activeView}
        onNavigate={handleNavigate}
        complaintCount={complaints.length}
      />

      <main id="main-content" className="main-content">
        <div className={activeView === 'dashboard' ? 'container' : 'container--narrow'}>
          <DemoNotice title={t.demoBannerTitle} body={t.demoBannerBody} />
        </div>

        {activeView === 'form' && (
          <ComplaintForm
            t={t}
            language={language}
            onRegisterComplaint={handleRegisterComplaint}
          />
        )}

        {activeView === 'confirmation' && (
          <ConfirmationView
            t={t}
            language={language}
            complaint={latestComplaint}
            onRegisterAnother={() => handleNavigate('form')}
            onViewDashboard={() => handleNavigate('dashboard')}
          />
        )}

        {activeView === 'dashboard' && (
          <ComplaintsDashboard
            t={t}
            language={language}
            complaints={complaints}
            storageAvailable={storageAvailable}
            onStartNewComplaint={() => handleNavigate('form')}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="container">
          <p>{t.footerText}</p>
        </div>
      </footer>

      {/* Single polite live region for dynamic status announcements */}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
