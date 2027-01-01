import { useEffect, useRef, useState } from "react";
import {
  captureCurrentLocation,
  formatGeotagTimestamp,
  loadImageFromFile,
  reverseGeocode,
  stampGeotagOnPhoto,
} from "../utils/geotagPhoto";

const PHOTO_COPY = {
  en: {
    sectionLabel: "Live Photo Evidence (Geotagged)",
    optionalTag: "Optional",
    hint: "Take a live photo of the issue. Your current GPS coordinates, address, and timestamp are stamped onto the photo automatically.",
    openCameraBtn: "Take Live Photo",
    fallbackUploadBtn: "Use Camera App",
    switchCameraBtn: "Flip Camera",
    captureBtn: "Capture Photo",
    cancelBtn: "Close Camera",
    capturingBtn: "Geotagging…",
    gpsAcquiring: "Acquiring GPS…",
    gpsLocked: "GPS Locked",
    gpsUnavailable: "GPS unavailable",
    gpsDenied: "Location denied",
    gpsRetry: "Retry GPS",
    cameraDenied:
      "Camera permission was blocked. Allow camera access or tap 'Use Camera App' below.",
    cameraUnsupported:
      "Live camera preview is not supported in this browser. Tap 'Use Camera App' below to take a geotagged photo.",
    addressLabel: "Address",
    coordsLabel: "GPS Coordinates",
    timeLabel: "Captured",
    mapLink: "View on Google Maps",
    useAddressBtn: "Use Address in Location",
    downloadBtn: "Download",
    retakeBtn: "Retake",
    removeBtn: "Remove",
    noGpsNote: "Photo saved with timestamp (enable location permission to embed GPS).",
  },
  te: {
    sectionLabel: "లైవ్ ఫోటో ఆధారం (జియోట్యాగ్)",
    optionalTag: "ఐచ్ఛికం",
    hint: "సమస్య యొక్క లైవ్ ఫోటో తీయండి. మీ ప్రస్తుత GPS కోఆర్డినేట్లు, చిరునామా మరియు సమయం ఫోటోపై ఆటోమేటిక్‌గా జోడించబడతాయి.",
    openCameraBtn: "లైవ్ ఫోటో తీయండి",
    fallbackUploadBtn: "కెమెరా యాప్",
    switchCameraBtn: "కెమెరా మార్చండి",
    captureBtn: "ఫోటో తీయండి",
    cancelBtn: "కెమెరా మూసివేయండి",
    capturingBtn: "జియోట్యాగ్ చేస్తోంది…",
    gpsAcquiring: "GPS సేకరిస్తోంది…",
    gpsLocked: "GPS లాక్ అయింది",
    gpsUnavailable: "GPS అందుబాటులో లేదు",
    gpsDenied: "లొకేషన్ అనుమతి నిరాకరించబడింది",
    gpsRetry: "మళ్లీ ప్రయత్నించండి",
    cameraDenied:
      "కెమెరా అనుమతి నిరాకరించబడింది. అనుమతి ఇవ్వండి లేదా క్రింద 'కెమెరా యాప్' నొక్కండి.",
    cameraUnsupported:
      "ఈ బ్రౌజర్‌లో లైవ్ కెమెరా ప్రివ్యూ అందుబాటులో లేదు. జియోట్యాగ్ ఫోటో తీయడానికి 'కెమెరా యాప్' నొక్కండి.",
    addressLabel: "చిరునామా",
    coordsLabel: "GPS కోఆర్డినేట్లు",
    timeLabel: "తీసిన సమయం",
    mapLink: "Google Maps లో చూడండి",
    useAddressBtn: "చిరునామాను లొకేషన్‌లో వాడండి",
    downloadBtn: "డౌన్‌లోడ్",
    retakeBtn: "మళ్లీ తీయండి",
    removeBtn: "తొలగించండి",
    noGpsNote: "ఫోటో సమయంతో సేవ్ అయింది (GPS కోసం లొకేషన్ అనుమతి ఇవ్వండి).",
  },
};

export default function GeotagPhotoCapture({
  language = "en",
  photo = null,
  currentLocationValue = "",
  onPhotoChange,
  onUseDetectedAddress,
}) {
  const copy = PHOTO_COPY[language === "te" ? "te" : "en"];

  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState("environment");
  const [isCapturing, setIsCapturing] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [gpsStatus, setGpsStatus] = useState("idle"); // 'idle' | 'acquiring' | 'locked' | 'denied' | 'unavailable'
  const [liveGeotag, setLiveGeotag] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const mountedRef = useRef(true);
  const gpsPromiseRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCameraStream();
    };
  }, []);

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function startGpsLookup() {
    setGpsStatus("acquiring");
    const promise = (async () => {
      const result = await captureCurrentLocation();
      if (!result.ok) {
        if (mountedRef.current) {
          setGpsStatus(result.errorCode === "permission_denied" ? "denied" : "unavailable");
          setLiveGeotag(null);
        }
        return null;
      }

      const baseGeotag = result.geotag;
      if (mountedRef.current) {
        setLiveGeotag(baseGeotag);
        setGpsStatus("locked");
      }

      const address = await reverseGeocode(baseGeotag.latitude, baseGeotag.longitude, {
        language,
      });
      const enriched = { ...baseGeotag, address: address || null };
      if (mountedRef.current) {
        setLiveGeotag(enriched);
      }
      return enriched;
    })();

    gpsPromiseRef.current = promise;
    return promise;
  }

  async function openCamera(requestedFacing = facingMode) {
    setCameraError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(copy.cameraUnsupported);
      return;
    }

    stopCameraStream();
    setCameraOpen(true);
    setFacingMode(requestedFacing);
    startGpsLookup();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      stopCameraStream();
      setCameraOpen(false);
      const denied =
        err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
      setCameraError(denied ? copy.cameraDenied : copy.cameraUnsupported);
    }
  }

  function closeCamera() {
    stopCameraStream();
    setCameraOpen(false);
    setIsCapturing(false);
  }

  async function handleFlipCamera() {
    const next = facingMode === "environment" ? "user" : "environment";
    await openCamera(next);
  }

  async function resolveGeotagForSnap() {
    if (liveGeotag?.address) {
      return liveGeotag;
    }
    if (gpsPromiseRef.current) {
      const waited = await Promise.race([
        gpsPromiseRef.current,
        new Promise((resolve) => window.setTimeout(() => resolve(undefined), 3000)),
      ]);
      if (waited) return waited;
    }
    return liveGeotag || null;
  }

  async function handleCaptureFromVideo() {
    if (!videoRef.current || isCapturing) return;
    setIsCapturing(true);
    setCameraError("");

    try {
      const geotag = await resolveGeotagForSnap();
      const capturedAt = new Date().toISOString();
      const stamped = stampGeotagOnPhoto(videoRef.current, {
        geotag,
        capturedAt,
        language,
      });
      closeCamera();
      onPhotoChange?.(stamped);
    } catch (err) {
      setCameraError(err?.message || "Could not capture photo. Please try again.");
      setIsCapturing(false);
    }
  }

  async function handleFallbackFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setCameraError("");
    setIsCapturing(true);

    try {
      const [img, geotag] = await Promise.all([
        loadImageFromFile(file),
        startGpsLookup(),
      ]);
      const capturedAt = new Date().toISOString();
      const stamped = stampGeotagOnPhoto(img, {
        geotag,
        capturedAt,
        language,
      });
      onPhotoChange?.(stamped);
    } catch (err) {
      setCameraError(err?.message || "Could not process photo. Please try again.");
    } finally {
      if (mountedRef.current) {
        setIsCapturing(false);
      }
    }
  }

  function handleDownloadPhoto() {
    if (!photo?.dataUrl) return;
    const link = document.createElement("a");
    link.href = photo.dataUrl;
    link.download = `parth-geotag-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const showUseAddressBtn =
    Boolean(photo?.geotag?.address) &&
    currentLocationValue.trim().toLowerCase() !== photo.geotag.address.trim().toLowerCase();

  return (
    <div className="form-field geotag-field">
      <div className="field-label">
        <span>{copy.sectionLabel}</span>
        <span className="field-tag field-tag--optional">{copy.optionalTag}</span>
      </div>
      <p className="field-hint">{copy.hint}</p>

      {/* Hidden camera-capture file input for mobile fallback */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={handleFallbackFileChange}
      />

      {/* Initial Trigger Buttons (when neither viewfinder nor photo preview is active) */}
      {!cameraOpen && !photo && (
        <div className="geotag-trigger-row">
          <button
            id="geotag-open-camera-btn"
            type="button"
            className="btn btn-outline geotag-primary-trigger"
            onClick={() => openCamera("environment")}
            disabled={isCapturing}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span>{isCapturing ? copy.capturingBtn : copy.openCameraBtn}</span>
          </button>

          <button
            id="geotag-fallback-btn"
            type="button"
            className="btn btn--secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isCapturing}
          >
            {copy.fallbackUploadBtn}
          </button>
        </div>
      )}

      {/* Live Camera Viewfinder */}
      {cameraOpen && (
        <div className="geotag-camera-card">
          <div className="geotag-viewport">
            <video
              ref={videoRef}
              className="geotag-video"
              autoPlay
              playsInline
              muted
            />

            <div className={`geotag-gps-pill is-${gpsStatus}`} role="status" aria-live="polite">
              <span className="geotag-gps-dot" aria-hidden="true" />
              <span>
                {gpsStatus === "locked" && liveGeotag
                  ? `${copy.gpsLocked}${liveGeotag.accuracy ? ` • ±${liveGeotag.accuracy} m` : ""}`
                  : gpsStatus === "denied"
                    ? copy.gpsDenied
                    : gpsStatus === "unavailable"
                      ? copy.gpsUnavailable
                      : copy.gpsAcquiring}
              </span>
              {(gpsStatus === "denied" || gpsStatus === "unavailable") && (
                <button
                  type="button"
                  className="geotag-gps-retry"
                  onClick={startGpsLookup}
                >
                  {copy.gpsRetry}
                </button>
              )}
            </div>

            {liveGeotag && (
              <div className="geotag-live-coords">
                {liveGeotag.address && (
                  <span className="geotag-live-addr">{liveGeotag.address}</span>
                )}
                <span className="geotag-live-latlng">{liveGeotag.coordsLabel}</span>
              </div>
            )}
          </div>

          <div className="geotag-camera-controls">
            <button
              id="geotag-capture-btn"
              type="button"
              className="btn btn--primary"
              onClick={handleCaptureFromVideo}
              disabled={isCapturing}
            >
              {isCapturing ? copy.capturingBtn : copy.captureBtn}
            </button>
            <button
              id="geotag-flip-btn"
              type="button"
              className="btn btn--secondary btn-sm"
              onClick={handleFlipCamera}
              disabled={isCapturing}
            >
              {copy.switchCameraBtn}
            </button>
            <button
              id="geotag-cancel-btn"
              type="button"
              className="btn btn-outline btn-sm"
              onClick={closeCamera}
              disabled={isCapturing}
            >
              {copy.cancelBtn}
            </button>
          </div>
        </div>
      )}

      {/* Error Notice */}
      {cameraError && (
        <p className="field-error" role="alert" style={{ marginTop: "0.5rem" }}>
          <span className="field-error-icon" aria-hidden="true">
            ⚠
          </span>
          <span>{cameraError}</span>
        </p>
      )}

      {/* Captured Geotagged Photo Preview */}
      {photo && !cameraOpen && (
        <div className="geotag-preview-card">
          <img
            src={photo.dataUrl}
            alt={
              photo.geotag
                ? `Geotagged civic issue photo captured at ${photo.geotag.coordsLabel}`
                : "Timestamped civic issue photo"
            }
            className="geotag-preview-img"
          />

          <div className="geotag-meta">
            {photo.geotag ? (
              <>
                {photo.geotag.address && (
                  <p className="geotag-meta-row">
                    <strong>{copy.addressLabel}:</strong> {photo.geotag.address}
                  </p>
                )}
                <p className="geotag-meta-row">
                  <strong>{copy.coordsLabel}:</strong>{" "}
                  <code>{photo.geotag.coordsLabel}</code>
                  {photo.geotag.accuracy ? ` (±${photo.geotag.accuracy} m)` : ""}
                </p>
                <p className="geotag-meta-row">
                  <strong>{copy.timeLabel}:</strong>{" "}
                  {formatGeotagTimestamp(photo.capturedAt, language)}
                </p>
                {photo.geotag.mapsUrl && (
                  <a
                    href={photo.geotag.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="geotag-map-link"
                  >
                    📍 {copy.mapLink}
                  </a>
                )}
              </>
            ) : (
              <>
                <p className="geotag-meta-row">{copy.noGpsNote}</p>
                <p className="geotag-meta-row">
                  <strong>{copy.timeLabel}:</strong>{" "}
                  {formatGeotagTimestamp(photo.capturedAt, language)}
                </p>
              </>
            )}
          </div>

          <div className="geotag-preview-actions">
            {showUseAddressBtn && onUseDetectedAddress && (
              <button
                id="geotag-use-address-btn"
                type="button"
                className="btn btn--primary btn-sm"
                onClick={() => onUseDetectedAddress(photo.geotag.address)}
              >
                {copy.useAddressBtn}
              </button>
            )}
            <button
              id="geotag-download-btn"
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleDownloadPhoto}
            >
              {copy.downloadBtn}
            </button>
            <button
              id="geotag-retake-btn"
              type="button"
              className="btn btn--secondary btn-sm"
              onClick={() => openCamera(facingMode)}
            >
              {copy.retakeBtn}
            </button>
            <button
              id="geotag-remove-btn"
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onPhotoChange?.(null)}
            >
              {copy.removeBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
