import { useEffect, useRef, useState } from 'react';
import { getCategoryLabel } from '../data/categories';
import { formatMessage, INITIAL_STATUS } from '../data/translations';
import ClusterDashboard from './ClusterDashboard';

function formatCardDate(isoString, language) {
  try {
    const locale = language === 'te' ? 'te-IN' : 'en-IN';
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export default function ComplaintsDashboard({
  t,
  language,
  complaints,
  clusterStates = {},
  onClusterStatusChange,
  onLoadSampleClusters,
  storageAvailable,
  onStartNewComplaint,
}) {
  const headingRef = useRef(null);
  const [lookupQuery, setLookupQuery] = useState('');
  const [viewMode, setViewMode] = useState('clusters'); // 'clusters' | 'list'

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const normalizedQuery = lookupQuery.trim().toUpperCase();
  const visibleComplaints = normalizedQuery
    ? complaints.filter((item) =>
        item.referenceNumber.toUpperCase().includes(normalizedQuery),
      )
    : complaints;

  const countText =
    complaints.length === 0
      ? t.dashboardCountZero
      : complaints.length === 1
        ? t.dashboardCountOne
        : formatMessage(t.dashboardCountMany, { count: complaints.length });

  return (
    <section className="container" aria-labelledby="dashboard-heading">
      <div className="page-header">
        <h1 id="dashboard-heading" ref={headingRef} className="page-title" tabIndex={-1}>
          {t.dashboardHeading}
        </h1>
        <p className="page-subtitle">{t.dashboardSubtitle}</p>
      </div>

      {!storageAvailable && (
        <div className="demo-notice" role="alert">
          <p>{t.storageWarning}</p>
        </div>
      )}

      <div className="dashboard-toolbar">
        <div className="dashboard-toolbar-left">
          <div className="dashboard-view-switch" role="tablist" aria-label="Dashboard view">
            <button
              id="dashboard-tab-clusters"
              type="button"
              role="tab"
              aria-selected={viewMode === 'clusters'}
              className={`dashboard-view-btn ${viewMode === 'clusters' ? 'is-active' : ''}`}
              onClick={() => setViewMode('clusters')}
            >
              {language === 'te' ? 'ప్రాధాన్యత క్లస్టర్లు' : 'Priority Clusters'}
            </button>
            <button
              id="dashboard-tab-list"
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              className={`dashboard-view-btn ${viewMode === 'list' ? 'is-active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              {language === 'te' ? 'అన్ని ఫిర్యాదులు' : 'All Complaints'}
            </button>
          </div>
          <p className="dashboard-count">{countText}</p>
        </div>

        <div className="toolbar-actions">
          {viewMode === 'list' && (
            <div className="lookup-bar">
              <label htmlFor="ref-lookup-input" className="visually-hidden">
                {language === 'te'
                  ? 'రిఫరెన్స్ నంబర్ ద్వారా వెతకండి'
                  : 'Search by reference number'}
              </label>
              <input
                id="ref-lookup-input"
                type="search"
                className="field-input lookup-input"
                placeholder={
                  language === 'te'
                    ? 'ఉదా: PARTH-2026-...'
                    : 'Track by ID (e.g. PARTH-2026-...)'
                }
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
              />
              {lookupQuery && (
                <button
                  type="button"
                  className="btn btn--secondary btn-sm"
                  onClick={() => setLookupQuery('')}
                >
                  {language === 'te' ? 'క్లియర్' : 'Clear'}
                </button>
              )}
            </div>
          )}
          <button
            id="dashboard-new-complaint-btn"
            type="button"
            className="btn btn--primary"
            onClick={onStartNewComplaint}
          >
            {t.newComplaintBtn}
          </button>
        </div>
      </div>

      {complaints.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <line x1="9" y1="15" x2="15" y2="15" />
            </svg>
          </div>
          <h2>{t.emptyTitle}</h2>
          <p>{t.emptyBody}</p>
          <div className="empty-state-actions">
            <button
              id="empty-new-complaint-btn"
              type="button"
              className="btn btn--primary"
              onClick={onStartNewComplaint}
            >
              {t.newComplaintBtn}
            </button>
            {onLoadSampleClusters && (
              <button
                id="empty-load-sample-clusters-btn"
                type="button"
                className="btn btn-outline"
                onClick={onLoadSampleClusters}
              >
                {language === 'te'
                  ? 'నమూనా క్లస్టర్లు లోడ్ చేయండి (డెమో)'
                  : 'Load Sample Clusters (Demo)'}
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'clusters' ? (
        <ClusterDashboard
          language={language}
          complaints={complaints}
          clusterStates={clusterStates}
          onClusterStatusChange={onClusterStatusChange}
          onLoadSampleClusters={onLoadSampleClusters}
        />
      ) : visibleComplaints.length === 0 ? (
        <div className="empty-state">
          <h2>
            {language === 'te'
              ? 'ఈ రిఫరెన్స్ నంబర్ దొరకలేదు'
              : 'No matching complaint found'}
          </h2>
          <p>
            {language === 'te'
              ? `"${lookupQuery}" తో సరిపోయే డెమో ఫిర్యాదు ఈ బ్రౌజర్‌లో లేదు.`
              : `No saved demo complaint matches "${lookupQuery}" in this browser.`}
          </p>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setLookupQuery('')}
          >
            {language === 'te' ? 'అన్నీ చూడండి' : 'Show All Complaints'}
          </button>
        </div>
      ) : (
        <ul className="complaints-grid" role="list">
          {visibleComplaints.map((item) => {
            const hasFollowUps =
              Array.isArray(item.followUpAnswers) && item.followUpAnswers.length > 0;

            return (
              <li key={item.referenceNumber} className="complaint-card-item">
                <article className="complaint-card">
                  <header className="complaint-card-header">
                    <h2 className="complaint-card-ref">{item.referenceNumber}</h2>
                    <div>
                      <span className="status-badge">
                        <span aria-hidden="true">ℹ</span>
                        <span>{t.statusDisplay}</span>
                      </span>
                      {language === 'te' && (
                        <span className="status-code-subtext" lang="en">
                          {INITIAL_STATUS}
                        </span>
                      )}
                    </div>
                  </header>

                  <dl className="complaint-card-details">
                    <div>
                      <dt>{t.categoryField}</dt>
                      <dd>{getCategoryLabel(item.category, language)}</dd>
                    </div>

                    <div>
                      <dt>{t.locationField}</dt>
                      <dd>{item.location}</dd>
                    </div>

                    {item.landmark && (
                      <div>
                        <dt>{t.landmarkField}</dt>
                        <dd>{item.landmark}</dd>
                      </div>
                    )}

                    {item.citizenName && (
                      <div>
                        <dt>{t.citizenNameField}</dt>
                        <dd>{item.citizenName}</dd>
                      </div>
                    )}

                    <div>
                      <dt>{t.descriptionField}</dt>
                      <dd>{item.description}</dd>
                    </div>
                  </dl>

                  {item.photo?.dataUrl && (
                    <div className="dashboard-photo-block">
                      <img
                        src={item.photo.dataUrl}
                        alt={
                          item.photo.geotag?.coordsLabel
                            ? `Geotagged photo at ${item.photo.geotag.coordsLabel}`
                            : 'Complaint evidence photo'
                        }
                        className="dashboard-photo-img"
                        loading="lazy"
                      />
                      {item.photo.geotag && (
                        <div className="dashboard-photo-meta">
                          <code>{item.photo.geotag.coordsLabel}</code>
                          {item.photo.geotag.mapsUrl && (
                            <a
                              href={item.photo.geotag.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="geotag-map-link"
                            >
                              📍 {language === 'te' ? 'మ్యాప్' : 'Map'}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {hasFollowUps && (
                    <details className="card-extra-details">
                      <summary>
                        {formatMessage(t.cardShowExtraDetails, {
                          count: item.followUpAnswers.length,
                        })}
                      </summary>
                      <ul className="followup-summary-list">
                        {item.followUpAnswers.map((extra) => (
                          <li key={extra.id}>
                            <strong>{language === 'te' ? extra.questionTe : extra.questionEn}</strong>
                            <br />
                            <span>{extra.answer}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <footer className="complaint-card-footer">
                    {t.cardRegisteredPrefix}: {formatCardDate(item.registeredAt, language)}
                  </footer>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
