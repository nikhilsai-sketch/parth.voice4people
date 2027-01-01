import { useMemo, useState } from "react";
import { getCategoryLabel } from "../data/categories";
import { buildComplaintClusters } from "../utils/complaintClustering";

const CLUSTER_COPY = {
  en: {
    kpiComplaints: "Total Reports",
    kpiClusters: "Active Clusters",
    kpiUrgent: "Critical / High",
    kpiResolved: "Resolved",
    filterAll: "All Priorities",
    tierLabels: {
      critical: "Critical",
      high: "High",
      medium: "Medium",
      low: "Low",
    },
    statusLabels: {
      open: "Open",
      in_progress: "In Progress",
      resolved: "Resolved",
    },
    allStatuses: "All Statuses",
    scoreSuffix: "/ 100",
    reportOne: "1 report",
    reportMany: "{count} reports",
    gpsGrouped: "Grouped by GPS (≤500 m)",
    areaGrouped: "Grouped by area",
    statusSelectLabel: "Cluster status",
    viewGrouped: "View grouped complaints ({count})",
    mapLink: "View on Google Maps",
    latestLabel: "Latest update",
    anonymous: "Anonymous citizen",
    noMatchTitle: "No clusters match this filter",
    noMatchBody: "Try selecting a different priority tier or status filter.",
    clearFilters: "Clear Filters",
    reasons: {
      multi_report: "{count} citizens affected",
      urgent_terms: "Urgent: {terms}",
      geotag_proof: "Geotagged photo",
      photo_proof: "Photo attached",
      ai_urgent: "High AI priority",
    },
    loadDemoBtn: "Load Sample Clusters (Demo)",
    clearDemoNote: "Clusters auto-group matching issues in the same area or within 500 m GPS distance.",
  },
  te: {
    kpiComplaints: "మొత్తం ఫిర్యాదులు",
    kpiClusters: "చురుకైన క్లస్టర్లు",
    kpiUrgent: "అత్యవసరం / అధికం",
    kpiResolved: "పరిష్కారమైనవి",
    filterAll: "అన్ని ప్రాధాన్యతలు",
    tierLabels: {
      critical: "క్లిష్టమైనది",
      high: "అధికం",
      medium: "మధ్యస్థం",
      low: "సాధారణం",
    },
    statusLabels: {
      open: "తెరిచి ఉంది",
      in_progress: "పరిశీలనలో",
      resolved: "పరిష్కారమైంది",
    },
    allStatuses: "అన్ని స్థితులు",
    scoreSuffix: "/ 100",
    reportOne: "1 ఫిర్యాదు",
    reportMany: "{count} ఫిర్యాదులు",
    gpsGrouped: "GPS ద్వారా సమూహం (≤500 మీ)",
    areaGrouped: "ప్రాంతం ఆధారంగా సమూహం",
    statusSelectLabel: "క్లస్టర్ స్థితి",
    viewGrouped: "సమూహ ఫిర్యాదులు చూడండి ({count})",
    mapLink: "Google Maps లో చూడండి",
    latestLabel: "తాజా అప్‌డేట్",
    anonymous: "పేరు పేర్కొనని పౌరుడు",
    noMatchTitle: "ఈ ఫిల్టర్‌కు క్లస్టర్లు లేవు",
    noMatchBody: "మరొక ప్రాధాన్యత లేదా స్థితి ఫిల్టర్‌ను ఎంచుకోండి.",
    clearFilters: "ఫిల్టర్లు తొలగించండి",
    reasons: {
      multi_report: "{count} మంది పౌరులు ప్రభావితం",
      urgent_terms: "అత్యవసరం: {terms}",
      geotag_proof: "జియోట్యాగ్ ఫోటో",
      photo_proof: "ఫోటో జతచేయబడింది",
      ai_urgent: "అధిక AI ప్రాధాన్యత",
    },
    loadDemoBtn: "నమూనా క్లస్టర్లు లోడ్ చేయండి (డెమో)",
    clearDemoNote: "ఒకే ప్రాంతంలో లేదా 500 మీ GPS పరిధిలోని ఫిర్యాదులు ఆటోమేటిక్‌గా సమూహమవుతాయి.",
  },
};

function formatDate(iso, language) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat(language === "te" ? "te-IN" : "en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function ClusterDashboard({
  language = "en",
  complaints = [],
  clusterStates = {},
  onClusterStatusChange,
  onLoadSampleClusters,
}) {
  const copy = CLUSTER_COPY[language === "te" ? "te" : "en"];
  const [tierFilter, setTierFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const allClusters = useMemo(
    () => buildComplaintClusters(complaints, clusterStates),
    [complaints, clusterStates],
  );

  const visibleClusters = useMemo(
    () =>
      allClusters.filter((cluster) => {
        if (tierFilter !== "all" && cluster.priorityTier !== tierFilter) return false;
        if (statusFilter !== "all" && cluster.status !== statusFilter) return false;
        return true;
      }),
    [allClusters, tierFilter, statusFilter],
  );

  const stats = useMemo(() => {
    const active = allClusters.filter((c) => c.status !== "resolved");
    const urgent = active.filter(
      (c) => c.priorityTier === "critical" || c.priorityTier === "high",
    );
    const resolved = allClusters.filter((c) => c.status === "resolved");
    return {
      totalComplaints: complaints.length,
      activeClusters: active.length,
      urgentClusters: urgent.length,
      resolvedClusters: resolved.length,
    };
  }, [allClusters, complaints.length]);

  function renderReasonLabel(reason) {
    if (reason.key === "multi_report") {
      return copy.reasons.multi_report.replace("{count}", reason.count);
    }
    if (reason.key === "urgent_terms") {
      return copy.reasons.urgent_terms.replace("{terms}", reason.terms.join(", "));
    }
    return copy.reasons[reason.key] || "";
  }

  return (
    <div className="cluster-dashboard">
      {/* KPI Summary Strip */}
      <div className="cluster-kpi-grid" aria-label="Cluster summary metrics">
        <div className="cluster-kpi-card">
          <span className="cluster-kpi-label">{copy.kpiComplaints}</span>
          <strong className="cluster-kpi-value">{stats.totalComplaints}</strong>
        </div>
        <div className="cluster-kpi-card">
          <span className="cluster-kpi-label">{copy.kpiClusters}</span>
          <strong className="cluster-kpi-value">{stats.activeClusters}</strong>
        </div>
        <div className="cluster-kpi-card is-urgent">
          <span className="cluster-kpi-label">{copy.kpiUrgent}</span>
          <strong className="cluster-kpi-value">{stats.urgentClusters}</strong>
        </div>
        <div className="cluster-kpi-card is-resolved">
          <span className="cluster-kpi-label">{copy.kpiResolved}</span>
          <strong className="cluster-kpi-value">{stats.resolvedClusters}</strong>
        </div>
      </div>

      {/* Filters + Explainer */}
      <div className="cluster-controls">
        <div className="cluster-tier-filters" role="group" aria-label="Priority filter">
          {["all", "critical", "high", "medium", "low"].map((tier) => (
            <button
              key={tier}
              id={`cluster-filter-${tier}`}
              type="button"
              className={`cluster-filter-btn ${tierFilter === tier ? "is-active" : ""} ${
                tier !== "all" ? `tier-${tier}` : ""
              }`}
              onClick={() => setTierFilter(tier)}
              aria-pressed={tierFilter === tier}
            >
              {tier === "all" ? copy.filterAll : copy.tierLabels[tier]}
            </button>
          ))}
        </div>

        <div className="cluster-right-controls">
          <label htmlFor="cluster-status-filter" className="visually-hidden">
            {copy.statusSelectLabel}
          </label>
          <select
            id="cluster-status-filter"
            className="field-select cluster-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">{copy.allStatuses}</option>
            <option value="open">{copy.statusLabels.open}</option>
            <option value="in_progress">{copy.statusLabels.in_progress}</option>
            <option value="resolved">{copy.statusLabels.resolved}</option>
          </select>

          {onLoadSampleClusters && (
            <button
              id="cluster-load-sample-btn"
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onLoadSampleClusters}
            >
              {copy.loadDemoBtn}
            </button>
          )}
        </div>
      </div>

      <p className="cluster-helper-note">{copy.clearDemoNote}</p>

      {/* Ranked Cluster List */}
      {visibleClusters.length === 0 ? (
        <div className="empty-state">
          <h2>{copy.noMatchTitle}</h2>
          <p>{copy.noMatchBody}</p>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              setTierFilter("all");
              setStatusFilter("all");
            }}
          >
            {copy.clearFilters}
          </button>
        </div>
      ) : (
        <ol className="cluster-list" role="list">
          {visibleClusters.map((cluster) => (
            <li key={cluster.key} className="cluster-list-item">
              <article
                className={`cluster-card tier-${cluster.priorityTier} ${
                  cluster.status === "resolved" ? "is-resolved" : ""
                }`}
              >
                <div className="cluster-card-top">
                  <div className="cluster-card-badges">
                    <span className="cluster-rank-badge" aria-label={`Priority rank ${cluster.rank}`}>
                      #{cluster.rank}
                    </span>
                    <span className={`cluster-priority-badge tier-${cluster.priorityTier}`}>
                      {copy.tierLabels[cluster.priorityTier]} • {cluster.priorityScore}
                      <span className="cluster-score-max"> {copy.scoreSuffix}</span>
                    </span>
                    <span className="cluster-count-chip">
                      {cluster.reportCount === 1
                        ? copy.reportOne
                        : copy.reportMany.replace("{count}", cluster.reportCount)}
                    </span>
                  </div>

                  <div className="cluster-status-wrap">
                    <label htmlFor={`status-${cluster.key}`} className="visually-hidden">
                      {copy.statusSelectLabel}
                    </label>
                    <select
                      id={`status-${cluster.key}`}
                      className={`cluster-status-select is-${cluster.status}`}
                      value={cluster.status}
                      onChange={(e) => onClusterStatusChange?.(cluster.key, e.target.value)}
                    >
                      <option value="open">{copy.statusLabels.open}</option>
                      <option value="in_progress">{copy.statusLabels.in_progress}</option>
                      <option value="resolved">{copy.statusLabels.resolved}</option>
                    </select>
                  </div>
                </div>

                <div className="cluster-card-main">
                  <div className="cluster-card-info">
                    <div className="cluster-card-title-row">
                      <h2 className="cluster-card-title">
                        {getCategoryLabel(cluster.category, language)}
                      </h2>
                      <span className="cluster-group-tag">
                        {cluster.groupedByGps ? copy.gpsGrouped : copy.areaGrouped}
                      </span>
                    </div>

                    <p className="cluster-location">
                      <strong>{cluster.locationLabel}</strong>
                      {cluster.landmark ? ` • ${cluster.landmark}` : ""}
                    </p>

                    <p className="cluster-snippet">{cluster.sampleDescription}</p>

                    {cluster.reasons.length > 0 && (
                      <div className="cluster-reasons">
                        {cluster.reasons.map((reason, idx) => (
                          <span key={idx} className="cluster-reason-chip">
                            {renderReasonLabel(reason)}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="cluster-meta-row">
                      <span>
                        {copy.latestLabel}: {formatDate(cluster.latestAt, language)}
                      </span>
                      {cluster.coordsLabel && <code>{cluster.coordsLabel}</code>}
                      {cluster.mapsUrl && (
                        <a
                          href={cluster.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="geotag-map-link"
                        >
                          📍 {copy.mapLink}
                        </a>
                      )}
                    </div>
                  </div>

                  {cluster.featuredPhoto?.dataUrl && (
                    <img
                      src={cluster.featuredPhoto.dataUrl}
                      alt={`Evidence photo for ${cluster.locationLabel}`}
                      className="cluster-thumb-img"
                      loading="lazy"
                    />
                  )}
                </div>

                <details className="card-extra-details cluster-expand">
                  <summary>
                    {copy.viewGrouped.replace("{count}", cluster.reportCount)}
                  </summary>
                  <ul className="cluster-member-list">
                    {cluster.complaints.map((item) => (
                      <li key={item.referenceNumber} className="cluster-member-item">
                        <div className="cluster-member-head">
                          <strong>{item.referenceNumber}</strong>
                          <span>
                            {item.citizenName || copy.anonymous} •{" "}
                            {formatDate(item.registeredAt, language)}
                          </span>
                        </div>
                        <p className="cluster-member-desc">{item.description}</p>
                        {item.photo?.geotag?.mapsUrl && (
                          <a
                            href={item.photo.geotag.mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="geotag-map-link"
                          >
                            📍 {item.photo.geotag.coordsLabel}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
