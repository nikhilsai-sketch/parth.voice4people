import { useEffect, useRef } from 'react';
import { getCategoryLabel } from '../data/categories';
import { INITIAL_STATUS } from '../data/translations';
import ComplaintDraftViewer from './ComplaintDraftViewer';

function formatRegistrationDate(isoString, language) {
  try {
    const locale = language === 'te' ? 'te-IN' : 'en-IN';
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export default function ConfirmationView({
  t,
  language,
  complaint,
  onRegisterAnother,
  onViewDashboard,
  onSpeakConfirmation,
  onSpeakDraftVersion,
  onStopSpeaking,
  speakingMsgId = null,
  isSpeaking = false,
}) {
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [complaint]);

  if (!complaint) {
    return null;
  }

  return (
    <section className="container--narrow" aria-labelledby="confirm-heading">
      <div className="surface-card">
        <div className="confirmation-hero">
          <span className="status-badge">
            <span aria-hidden="true">ℹ</span>
            <span>{t.statusDisplay}</span>
          </span>
          {onSpeakConfirmation && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onSpeakConfirmation}
            >
              {isSpeaking
                ? language === 'te'
                  ? 'చదువుతోంది… (ఆపండి)'
                  : 'Speaking… (Stop)'
                : language === 'te'
                  ? '🔊 నిర్ధారణ వినండి'
                  : '🔊 Read Confirmation Aloud'}
            </button>
          )}
          {language === 'te' && (
            <span className="status-code-subtext" lang="en">
              {INITIAL_STATUS}
            </span>
          )}

          <h1 id="confirm-heading" ref={headingRef} className="page-title" tabIndex={-1}>
            {t.confirmHeading}
          </h1>
          <p className="page-subtitle">{t.confirmSubtitle}</p>

          <div className="ref-box">
            <span className="ref-label">{t.refLabel}</span>
            <span className="ref-number" id="confirmation-ref-number">
              {complaint.referenceNumber}
            </span>
          </div>
        </div>

        <dl className="details-list">
          {complaint.citizenName && (
            <div className="details-row">
              <dt>{t.citizenNameField}</dt>
              <dd>{complaint.citizenName}</dd>
            </div>
          )}

          <div className="details-row">
            <dt>{t.locationField}</dt>
            <dd>{complaint.location}</dd>
          </div>

          {complaint.landmark && (
            <div className="details-row">
              <dt>{t.landmarkField}</dt>
              <dd>{complaint.landmark}</dd>
            </div>
          )}

          <div className="details-row">
            <dt>{t.categoryField}</dt>
            <dd>{getCategoryLabel(complaint.category, language)}</dd>
          </div>

          <div className="details-row">
            <dt>{t.descriptionField}</dt>
            <dd>{complaint.description}</dd>
          </div>

          {Array.isArray(complaint.followUpAnswers) && complaint.followUpAnswers.length > 0 && (
            <div className="details-row">
              <dt>{t.followUpDetailsField}</dt>
              <dd>
                <ul className="followup-summary-list">
                  {complaint.followUpAnswers.map((item) => (
                    <li key={item.id}>
                      <strong>{language === 'te' ? item.questionTe : item.questionEn}</strong>
                      <br />
                      <span>{item.answer}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}

          {complaint.photo?.dataUrl && (
            <div className="details-row details-row--photo">
              <dt>
                {language === 'te' ? 'లైవ్ ఫోటో (జియోట్యాగ్)' : 'Live Photo (Geotagged)'}
              </dt>
              <dd className="confirm-photo-cell">
                <img
                  src={complaint.photo.dataUrl}
                  alt={
                    complaint.photo.geotag?.coordsLabel
                      ? `Geotagged photo at ${complaint.photo.geotag.coordsLabel}`
                      : 'Complaint evidence photo'
                  }
                  className="confirm-photo-img"
                />
                {complaint.photo.geotag && (
                  <div className="confirm-photo-meta">
                    {complaint.photo.geotag.address && (
                      <span>{complaint.photo.geotag.address}</span>
                    )}
                    <code>{complaint.photo.geotag.coordsLabel}</code>
                    {complaint.photo.geotag.mapsUrl && (
                      <a
                        href={complaint.photo.geotag.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="geotag-map-link"
                      >
                        📍 {language === 'te' ? 'Google Maps లో చూడండి' : 'View on Google Maps'}
                      </a>
                    )}
                  </div>
                )}
              </dd>
            </div>
          )}

          <div className="details-row">
            <dt>{t.registeredDateLabel}</dt>
            <dd>{formatRegistrationDate(complaint.registeredAt, language)}</dd>
          </div>

          <div className="details-row">
            <dt>{t.statusLabel}</dt>
            <dd>
              <strong>{t.statusDisplay}</strong>
              {language === 'te' && (
                <span className="status-code-subtext" lang="en">
                  {INITIAL_STATUS}
                </span>
              )}
            </dd>
          </div>
        </dl>

        {complaint.complaintDrafts && (
          <div className="draft-section-block" style={{ marginTop: '1.75rem' }}>
            <h2 className="draft-section-heading draft-section-heading--lg">
              {language === 'te'
                ? 'అధికారిక ఫిర్యాదు లేఖలు (ఇంగ్లీష్ & తెలుగు)'
                : 'Formal Complaint Letters (English & Telugu)'}
            </h2>
            <ComplaintDraftViewer
              drafts={complaint.complaintDrafts}
              isSpeaking={isSpeaking}
              speakingVersion={
                speakingMsgId === 'draft-en'
                  ? 'en'
                  : speakingMsgId === 'draft-te'
                    ? 'te'
                    : null
              }
              onSpeakVersion={onSpeakDraftVersion}
              onStopSpeaking={onStopSpeaking}
            />
          </div>
        )}

        <div className="demo-notice" style={{ marginTop: '1.75rem', marginBottom: 0 }} role="note">
          <svg
            className="demo-notice-icon"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <div>
            <strong className="demo-notice-title">{t.confirmNoticeTitle}</strong>
            <p>{t.confirmNoticeBody}</p>
          </div>
        </div>

        <div className="button-row">
          <button
            id="confirm-register-another-btn"
            type="button"
            className="btn btn--primary"
            onClick={onRegisterAnother}
          >
            {t.registerAnotherBtn}
          </button>
          <button
            id="confirm-view-dashboard-btn"
            type="button"
            className="btn btn--secondary"
            onClick={onViewDashboard}
          >
            {t.viewDashboardBtn}
          </button>
        </div>
      </div>
    </section>
  );
}
