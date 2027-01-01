/**
 * Live Geotagged Photo utilities for PARTH – Voice for People.
 *
 * Captures the user's current GPS location (with optional reverse-geocoded
 * address via OpenStreetMap Nominatim), resizes the live camera image for
 * compact local storage, and burns a clean geotag watermark strip directly
 * onto the photo (coordinates, accuracy, address, timestamp).
 */

export const DEFAULT_MAX_PHOTO_WIDTH = 1024;
export const DEFAULT_JPEG_QUALITY = 0.78;
export const GEOLOCATION_TIMEOUT_MS = 10000;
export const GEOCODE_TIMEOUT_MS = 4500;

/**
 * Format latitude/longitude as human-readable cardinal coordinates.
 * Example: (17.718523, 83.208914) -> "17.718523° N, 83.208914° E"
 */
export function formatCoordinates(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return "";
  }
  const latDir = latitude >= 0 ? "N" : "S";
  const lngDir = longitude >= 0 ? "E" : "W";
  return `${Math.abs(latitude).toFixed(6)}° ${latDir}, ${Math.abs(longitude).toFixed(6)}° ${lngDir}`;
}

/**
 * Build a direct Google Maps link for the captured GPS point.
 */
export function buildGoogleMapsUrl(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return "";
  }
  return `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
}

/**
 * Format an ISO or epoch timestamp cleanly for Indian locale.
 */
export function formatGeotagTimestamp(dateInput = Date.now(), language = "en") {
  try {
    const locale = language === "te" ? "te-IN" : "en-IN";
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date(dateInput));
  } catch {
    return new Date(dateInput).toISOString();
  }
}

/**
 * Wrap long text into up to maxLines lines so addresses fit neatly on the photo stamp.
 */
function wrapTextLines(ctx, text, maxWidth, maxLines = 2) {
  const clean = String(text || "").trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Ellipsize last line if overflowed
  const consumedWords = lines.join(" ").split(/\s+/).length;
  if (consumedWords < words.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  return lines;
}

/**
 * Build a concise, readable street/area address from Nominatim reverse-geocode JSON.
 */
export function formatReverseGeocodedAddress(payload) {
  if (!payload || typeof payload !== "object") return null;
  const addr = payload.address || {};
  const parts = [];

  const pushUnique = (value) => {
    const clean = typeof value === "string" ? value.trim() : "";
    if (!clean) return;
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  };

  pushUnique(addr.road || addr.neighbourhood || addr.suburb);
  pushUnique(addr.quarter || addr.residential || addr.hamlet || addr.village);
  pushUnique(addr.city_district || addr.town || addr.city || addr.county);
  pushUnique(addr.state);
  pushUnique(addr.postcode);

  if (parts.length > 0) {
    return parts.slice(0, 4).join(", ");
  }

  return typeof payload.display_name === "string" && payload.display_name.trim()
    ? payload.display_name.split(",").slice(0, 3).map((s) => s.trim()).join(", ")
    : null;
}

/**
 * Request the device's current high-accuracy GPS position.
 * Never throws: resolves with { ok: true, geotag } or { ok: false, errorCode }.
 */
export function captureCurrentLocation({ timeoutMs = GEOLOCATION_TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ ok: false, errorCode: "unsupported" });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        resolve({
          ok: true,
          geotag: {
            latitude,
            longitude,
            accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
            capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
            coordsLabel: formatCoordinates(latitude, longitude),
            mapsUrl: buildGoogleMapsUrl(latitude, longitude),
            address: null,
          },
        });
      },
      (err) => {
        let errorCode = "unavailable";
        if (err?.code === 1) errorCode = "permission_denied";
        else if (err?.code === 3) errorCode = "timeout";
        resolve({ ok: false, errorCode });
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 15000,
      },
    );
  });
}

/**
 * Best-effort reverse geocode from lat/lng to a human-readable address.
 * Returns null cleanly if offline, blocked, or timed out.
 */
export async function reverseGeocode(
  latitude,
  longitude,
  { language = "en", timeoutMs = GEOCODE_TIMEOUT_MS } = {},
) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const langParam = language === "te" ? "te,en" : "en";
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude,
    )}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1&accept-language=${encodeURIComponent(
      langParam,
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    return formatReverseGeocodedAddress(data);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timerId);
  }
}

/**
 * Load an image File/Blob into an HTMLImageElement for canvas stamping.
 */
export function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the selected photo."));
    };
    img.src = url;
  });
}

/**
 * Draw a live video frame or Image onto a resized canvas, burn a clean
 * geotag watermark strip at the bottom, and return a compact JPEG data URL.
 */
export function stampGeotagOnPhoto(
  source,
  {
    geotag = null,
    capturedAt = new Date().toISOString(),
    language = "en",
    maxWidth = DEFAULT_MAX_PHOTO_WIDTH,
    quality = DEFAULT_JPEG_QUALITY,
  } = {},
) {
  const srcWidth = source.videoWidth || source.naturalWidth || source.width;
  const srcHeight = source.videoHeight || source.naturalHeight || source.height;
  if (!srcWidth || !srcHeight) {
    throw new Error("Camera image is not ready yet. Please try again.");
  }

  const scale = srcWidth > maxWidth ? maxWidth / srcWidth : 1;
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.drawImage(source, 0, 0, width, height);

  // Compute responsive watermark typography scaled to photo width
  const padX = Math.max(14, Math.round(width * 0.028));
  const padY = Math.max(12, Math.round(width * 0.022));
  const titleSize = Math.max(12, Math.round(width * 0.021));
  const bodySize = Math.max(11, Math.round(width * 0.019));
  const lineGap = Math.round(bodySize * 1.38);
  const maxTextWidth = width - padX * 2;

  const timestampText = formatGeotagTimestamp(capturedAt, language);
  const headerText = `PARTH – Voice for People  •  ${geotag ? "GEOTAGGED" : "TIMESTAMPED"}`;

  ctx.font = `600 ${bodySize}px "Plus Jakarta Sans", "Noto Sans Telugu", system-ui, sans-serif`;
  const addressLines = geotag?.address
    ? wrapTextLines(ctx, geotag.address, maxTextWidth, 2)
    : [];

  const coordsLine = geotag
    ? `GPS: ${geotag.coordsLabel}${geotag.accuracy ? `  (±${geotag.accuracy} m)` : ""}`
    : "GPS location unavailable";

  const totalTextHeight =
    titleSize +
    6 +
    addressLines.length * lineGap +
    lineGap;
  const barHeight = Math.min(height * 0.36, totalTextHeight + padY * 2);
  const barTop = height - barHeight;

  // Dark translucent gradient band for high contrast on any photo
  const scrim = ctx.createLinearGradient(0, barTop - 18, 0, height);
  scrim.addColorStop(0, "rgba(9, 21, 47, 0)");
  scrim.addColorStop(0.22, "rgba(9, 21, 47, 0.72)");
  scrim.addColorStop(1, "rgba(9, 21, 47, 0.88)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, barTop - 18, width, barHeight + 18);

  // Subtle top highlight rule
  ctx.fillStyle = "rgba(147, 197, 253, 0.45)";
  ctx.fillRect(padX, barTop + 2, width - padX * 2, 1);

  let cursorY = barTop + padY + titleSize * 0.8;

  // Row 1: Brand + timestamp
  ctx.fillStyle = "#93c5fd";
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(headerText, padX, cursorY);

  const timeWidth = ctx.measureText(timestampText).width;
  if (timeWidth + ctx.measureText(headerText).width + 24 < maxTextWidth) {
    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    ctx.font = `600 ${bodySize}px "Plus Jakarta Sans", "Noto Sans Telugu", system-ui, sans-serif`;
    ctx.fillText(timestampText, width - padX - timeWidth, cursorY);
  } else {
    cursorY += lineGap;
    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    ctx.font = `600 ${bodySize}px "Plus Jakarta Sans", "Noto Sans Telugu", system-ui, sans-serif`;
    ctx.fillText(timestampText, padX, cursorY);
  }

  // Row 2+: Resolved address lines (if available)
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 ${bodySize}px "Plus Jakarta Sans", "Noto Sans Telugu", system-ui, sans-serif`;
  for (const line of addressLines) {
    cursorY += lineGap;
    ctx.fillText(line, padX, cursorY);
  }

  // Bottom row: GPS coordinates + accuracy
  cursorY += lineGap;
  ctx.fillStyle = geotag ? "#6ee7b7" : "#fcd34d";
  ctx.font = `600 ${bodySize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(coordsLine, padX, cursorY);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  return {
    dataUrl,
    width,
    height,
    capturedAt,
    geotag: geotag || null,
  };
}
