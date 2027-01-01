/**
 * Cluster Complaint Management & Priority Scoring Engine
 * for PARTH – Voice for People.
 *
 * Groups similar civic complaints into actionable clusters using:
 *   1. Matching category (e.g. water_supply, sanitation_garbage)
 *   2. Geographic proximity:
 *      - Haversine GPS distance <= 500 m (when geotagged photos exist), OR
 *      - Normalized location token similarity (handles Telugu + English + Ward names)
 *
 * Ranks every cluster with a transparent 0–100 Priority Score combining:
 *   - Category base severity
 *   - Volume of affected citizen reports in the cluster
 *   - Urgency/hazard keywords (English, Telugu & Tenglish)
 *   - Presence of geotagged photo evidence & recency
 */

import { INITIAL_STATUS } from "../data/translations";

export const GPS_CLUSTER_RADIUS_METERS = 500;

export const CLUSTER_STATUSES = ["open", "in_progress", "resolved"];

const CATEGORY_BASE_SEVERITY = {
  public_safety: 35,
  electricity: 30,
  water_supply: 28,
  drainage_sewage: 26,
  roads_footpaths: 20,
  sanitation_garbage: 18,
  streetlights: 15,
  other: 10,
};

const LOCATION_STOP_WORDS = new Set([
  "near",
  "opp",
  "opposite",
  "beside",
  "behind",
  "in",
  "at",
  "of",
  "the",
  "and",
  "by",
  "road",
  "rd",
  "street",
  "st",
  "lane",
  "main",
  "cross",
  "area",
  "colony",
  "nagar",
  "ward",
  "no",
  "దగ్గర",
  "ఎదురుగా",
  "వద్ద",
  "ప్రాంతం",
  "రోడ్డు",
  "వీధి",
  "కాలనీ",
  "నగర్",
  "వార్డు",
]);

const URGENCY_KEYWORDS = [
  "danger",
  "dangerous",
  "hazard",
  "accident",
  "injury",
  "injured",
  "emergency",
  "urgent",
  "critical",
  "severe",
  "live wire",
  "electric shock",
  "shock",
  "spark",
  "fire",
  "burst",
  "flood",
  "flooding",
  "overflow",
  "overflowing",
  "open manhole",
  "manhole",
  "sewage",
  "dirty water",
  "contaminated",
  "hospital",
  "school",
  "children",
  "child",
  "toxic",
  "collapse",
  "collapsed",
  "blocked",
  "no water",
  "leak",
  "leakage",
  "dengue",
  "mosquito",
  "foul smell",
  "smell",
  "dark",
  "unsafe",
  "broken",
  "pramadam",
  "pramadakaram",
  "asalu",
  "prathi",
  "neellu levu",
  "ప్రమాదం",
  "ప్రమాదకరం",
  "అత్యవసరం",
  "షాక్",
  "తీగ",
  "మంట",
  "వరద",
  "పొంగి",
  "మ్యాన్‌హోల్",
  "పాఠశాల",
  "ఆసుపత్రి",
  "పిల్లలు",
  "కలుషిత",
  "దుర్వాసన",
  "దోమలు",
  "నీరు రావడం లేదు",
  "చీకటి",
];

/**
 * Compute great-circle distance (meters) between two GPS points.
 */
export function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return Number.POSITIVE_INFINITY;
  }

  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Tokenize a location string (supports English and Telugu scripts),
 * filtering generic filler words like "near", "road", "ward".
 */
export function normalizeLocationTokens(location = "", landmark = "") {
  const combined = `${location} ${landmark}`
    .toLowerCase()
    .replace(/[,.;:!?/\\()[\]{}"'`]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!combined) return [];

  const rawTokens = combined.split(" ").filter((t) => t.length >= 2);
  const meaningful = rawTokens.filter((t) => !LOCATION_STOP_WORDS.has(t));
  return [...new Set(meaningful.length > 0 ? meaningful : rawTokens)];
}

/**
 * Check whether two complaints refer to the same local area.
 */
export function areLocationsSameArea(a, b, radiusMeters = GPS_CLUSTER_RADIUS_METERS) {
  const geoA = a?.photo?.geotag;
  const geoB = b?.photo?.geotag;

  if (
    geoA &&
    geoB &&
    Number.isFinite(geoA.latitude) &&
    Number.isFinite(geoA.longitude) &&
    Number.isFinite(geoB.latitude) &&
    Number.isFinite(geoB.longitude)
  ) {
    const dist = haversineDistanceMeters(
      geoA.latitude,
      geoA.longitude,
      geoB.latitude,
      geoB.longitude,
    );
    if (dist <= radiusMeters) {
      return { matched: true, method: "gps", distanceMeters: Math.round(dist) };
    }
  }

  const locA = String(a?.location || "").trim().toLowerCase();
  const locB = String(b?.location || "").trim().toLowerCase();
  if (locA && locB && (locA === locB || locA.includes(locB) || locB.includes(locA))) {
    return { matched: true, method: "location", distanceMeters: null };
  }

  const tokensA = normalizeLocationTokens(a?.location, a?.landmark);
  const tokensB = normalizeLocationTokens(b?.location, b?.landmark);
  if (tokensA.length === 0 || tokensB.length === 0) {
    return { matched: false, method: null, distanceMeters: null };
  }

  const setB = new Set(tokensB);
  const overlap = tokensA.filter((t) => setB.has(t)).length;
  const union = new Set([...tokensA, ...tokensB]).size;
  const jaccard = union > 0 ? overlap / union : 0;

  if (overlap >= 2 || jaccard >= 0.45) {
    return { matched: true, method: "location", distanceMeters: null };
  }

  return { matched: false, method: null, distanceMeters: null };
}

/**
 * Find distinct urgency/hazard keywords across all complaints in a cluster.
 */
export function detectUrgencyKeywords(complaints) {
  const joined = complaints
    .map((c) => `${c?.description || ""} ${c?.location || ""}`.toLowerCase())
    .join(" ");

  const hits = [];
  for (const kw of URGENCY_KEYWORDS) {
    if (joined.includes(kw)) {
      hits.push(kw);
    }
    if (hits.length >= 4) break;
  }
  return hits;
}

/**
 * Calculate a deterministic 0–100 priority score and tier for a cluster.
 */
export function scoreClusterPriority(complaints, category, nowMs = Date.now()) {
  const baseScore = CATEGORY_BASE_SEVERITY[category] ?? CATEGORY_BASE_SEVERITY.other;
  const count = complaints.length;

  // Volume boost: +12 per additional citizen reporting the same issue (capped at 35)
  const volumeScore = Math.min(35, Math.max(0, count - 1) * 12);

  // Urgency keywords boost (capped at 20)
  const urgencyHits = detectUrgencyKeywords(complaints);
  const urgencyScore = Math.min(20, urgencyHits.length * 7);

  // Manual/AI high-priority tag boost
  const hasHighFlag = complaints.some(
    (c) => String(c?.priority || "").toLowerCase() === "high",
  );
  const aiBoost = hasHighFlag ? 8 : 0;

  // Evidence + recency boost (max 10)
  const hasGeotagPhoto = complaints.some((c) => Boolean(c?.photo?.dataUrl && c?.photo?.geotag));
  const hasAnyPhoto = complaints.some((c) => Boolean(c?.photo?.dataUrl));
  const evidenceScore = hasGeotagPhoto ? 6 : hasAnyPhoto ? 3 : 0;

  const latestTs = complaints.reduce((max, c) => {
    const t = Date.parse(c?.registeredAt || "");
    return Number.isFinite(t) && t > max ? t : max;
  }, 0);
  const isRecent = latestTs > 0 && nowMs - latestTs <= 48 * 60 * 60 * 1000;
  const recencyScore = isRecent ? 4 : 0;

  const priorityScore = Math.min(
    100,
    Math.round(baseScore + volumeScore + urgencyScore + aiBoost + evidenceScore + recencyScore),
  );

  let priorityTier = "low";
  if (priorityScore >= 70) priorityTier = "critical";
  else if (priorityScore >= 50) priorityTier = "high";
  else if (priorityScore >= 30) priorityTier = "medium";

  const reasons = [];
  if (count >= 2) {
    reasons.push({ key: "multi_report", count });
  }
  if (urgencyHits.length > 0) {
    reasons.push({ key: "urgent_terms", terms: urgencyHits.slice(0, 2) });
  }
  if (hasGeotagPhoto) {
    reasons.push({ key: "geotag_proof" });
  } else if (hasAnyPhoto) {
    reasons.push({ key: "photo_proof" });
  }
  if (hasHighFlag) {
    reasons.push({ key: "ai_urgent" });
  }

  return {
    priorityScore,
    priorityTier,
    reasons,
    urgencyHits,
    hasGeotagPhoto,
  };
}

/**
 * Build a stable cluster key from category and canonicalized area slug so
 * saved cluster statuses persist across page reloads.
 */
function buildClusterKey(category, primaryLocation, gpsAnchor) {
  const tokens = normalizeLocationTokens(primaryLocation).slice(0, 3);
  if (tokens.length > 0) {
    return `${category}::${tokens.sort().join("-")}`;
  }
  if (gpsAnchor) {
    return `${category}::gps-${gpsAnchor.latitude.toFixed(3)}-${gpsAnchor.longitude.toFixed(3)}`;
  }
  return `${category}::unknown`;
}

/**
 * Cluster an array of individual complaints and return them sorted by priority order.
 */
export function buildComplaintClusters(
  complaints,
  clusterStates = {},
  { nowMs = Date.now(), radiusMeters = GPS_CLUSTER_RADIUS_METERS } = {},
) {
  if (!Array.isArray(complaints) || complaints.length === 0) {
    return [];
  }

  const groups = [];

  for (const complaint of complaints) {
    const category = complaint?.category || "other";
    let matchedGroup = null;
    let matchedByGps = false;

    for (const group of groups) {
      if (group.category !== category) continue;

      const match = group.complaints.reduce(
        (found, member) => {
          if (found.matched) return found;
          return areLocationsSameArea(complaint, member, radiusMeters);
        },
        { matched: false, method: null, distanceMeters: null },
      );

      if (match.matched) {
        matchedGroup = group;
        matchedByGps = match.method === "gps";
        break;
      }
    }

    if (matchedGroup) {
      matchedGroup.complaints.push(complaint);
      if (matchedByGps) matchedGroup.groupedByGps = true;
    } else {
      groups.push({
        category,
        complaints: [complaint],
        groupedByGps: false,
      });
    }
  }

  const clusters = groups.map((group) => {
    // Sort complaints inside each cluster newest-first
    const sortedItems = group.complaints
      .slice()
      .sort((a, b) => Date.parse(b.registeredAt || 0) - Date.parse(a.registeredAt || 0));

    const latest = sortedItems[0];
    const photoItem = sortedItems.find((c) => c?.photo?.dataUrl) || null;
    const gpsItem = sortedItems.find((c) => c?.photo?.geotag) || null;
    const clusterKey = buildClusterKey(
      group.category,
      latest?.location || "",
      gpsItem?.photo?.geotag || null,
    );

    const scoring = scoreClusterPriority(sortedItems, group.category, nowMs);
    const savedState = clusterStates?.[clusterKey];
    const status = CLUSTER_STATUSES.includes(savedState) ? savedState : "open";

    return {
      key: clusterKey,
      category: group.category,
      locationLabel: latest?.location || "Unspecified Area",
      landmark: sortedItems.find((c) => c?.landmark)?.landmark || "",
      complaints: sortedItems,
      reportCount: sortedItems.length,
      groupedByGps: group.groupedByGps,
      status,
      latestAt: latest?.registeredAt || null,
      sampleDescription: latest?.description || "",
      featuredPhoto: photoItem?.photo || null,
      mapsUrl: gpsItem?.photo?.geotag?.mapsUrl || null,
      coordsLabel: gpsItem?.photo?.geotag?.coordsLabel || null,
      ...scoring,
    };
  });

  // Sort strictly by Priority Order:
  //   1. Active (open / in_progress) before resolved
  //   2. Highest priorityScore first
  //   3. Most citizen reports first
  //   4. Most recent timestamp first
  clusters.sort((a, b) => {
    const aResolved = a.status === "resolved" ? 1 : 0;
    const bResolved = b.status === "resolved" ? 1 : 0;
    if (aResolved !== bResolved) return aResolved - bResolved;
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    if (b.reportCount !== a.reportCount) return b.reportCount - a.reportCount;
    return Date.parse(b.latestAt || 0) - Date.parse(a.latestAt || 0);
  });

  return clusters.map((cluster, idx) => ({
    ...cluster,
    rank: idx + 1,
  }));
}

/**
 * Create realistic sample complaints (clearly marked isDemo: true) so evaluators
 * can immediately test automatic clustering and priority ranking with one click.
 */
export function createSampleClusterComplaints(nowMs = Date.now()) {
  const hoursAgo = (h) => new Date(nowMs - h * 60 * 60 * 1000).toISOString();
  const year = new Date(nowMs).getFullYear();

  return [
    {
      referenceNumber: `PARTH-${year}-DEMO01`,
      citizenName: "Lakshmi Devi",
      location: "Duvvada Railway Colony, Ward 14",
      landmark: "Near Main Water Tank",
      category: "water_supply",
      description:
        "Major drinking water pipeline burst near the school gate. Clean water is flooding the road and causing no water supply to homes.",
      followUpAnswers: [],
      priority: "high",
      language: "en",
      registeredAt: hoursAgo(2),
      status: INITIAL_STATUS,
      isDemo: true,
    },
    {
      referenceNumber: `PARTH-${year}-DEMO02`,
      citizenName: "Srinivas Rao",
      location: "Duvvada Railway Colony",
      landmark: "Opp. Government School",
      category: "water_supply",
      description:
        "Urgent water leakage from broken main pipe since morning. Water supply stopped in our street and children cannot cross safely.",
      followUpAnswers: [],
      priority: "high",
      language: "en",
      registeredAt: hoursAgo(4),
      status: INITIAL_STATUS,
      isDemo: true,
    },
    {
      referenceNumber: `PARTH-${year}-DEMO03`,
      citizenName: "Padmavathi",
      location: "Duvvada Railway Colony, Main Road",
      landmark: "Near Main Water Tank",
      category: "water_supply",
      description:
        "మా కాలనీలో తాగునీటి పైప్ పగిలిపోయి రోడ్డు మొత్తం వరదలా మారింది. రెండు రోజులుగా ఇళ్లకు నీరు రావడం లేదు.",
      followUpAnswers: [],
      priority: "high",
      language: "te",
      registeredAt: hoursAgo(6),
      status: INITIAL_STATUS,
      isDemo: true,
    },
    {
      referenceNumber: `PARTH-${year}-DEMO04`,
      citizenName: "Ramesh Babu",
      location: "Gandhi Nagar, Ward 12",
      landmark: "Near Rythu Bazaar",
      category: "sanitation_garbage",
      description:
        "Garbage has not been collected for 4 days causing severe foul smell and mosquito breeding near the market.",
      followUpAnswers: [],
      priority: "normal",
      language: "en",
      registeredAt: hoursAgo(10),
      status: INITIAL_STATUS,
      isDemo: true,
    },
    {
      referenceNumber: `PARTH-${year}-DEMO05`,
      citizenName: "",
      location: "Gandhi Nagar Market Area",
      landmark: "Rythu Bazaar Gate",
      category: "sanitation_garbage",
      description:
        "Overflowing garbage bins creating dengue risk and foul smell for nearby shopkeepers and residents.",
      followUpAnswers: [],
      priority: "normal",
      language: "en",
      registeredAt: hoursAgo(14),
      status: INITIAL_STATUS,
      isDemo: true,
    },
    {
      referenceNumber: `PARTH-${year}-DEMO06`,
      citizenName: "Anil Kumar",
      location: "MVP Colony, Sector 5",
      landmark: "Near Community Park",
      category: "streetlights",
      description: "Two streetlights near the park walking track are not working since last week.",
      followUpAnswers: [],
      priority: "low",
      language: "en",
      registeredAt: hoursAgo(30),
      status: INITIAL_STATUS,
      isDemo: true,
    },
  ];
}
