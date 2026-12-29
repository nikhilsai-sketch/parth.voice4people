import { useRef } from "react";
import { MicIcon, StopIcon, ResetIcon } from "./Icons";

function formatTimer(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

/**
 * Centered large microphone button with visual recording animation,
 * live timer, animated waveform, Stop Recording, Reset, and optional
 * audio file upload for live transcription.
 */
export default function VoiceRecorder({
  isRecording,
  isProcessing,
  isLiveMode,
  seconds,
  hasData,
  errorMessage,
  onStart,
  onStop,
  onReset,
  onFileSelected,
  copy,
}) {
  const fileInputRef = useRef(null);

  let statusText = copy.voiceStatusIdle;
  if (isRecording) statusText = copy.voiceStatusRecording;
  else if (isProcessing) statusText = copy.voiceStatusProcessing;
  else if (hasData) statusText = copy.voiceStatusDone;

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (file && onFileSelected) {
      onFileSelected(file);
    }
    event.target.value = "";
  }

  return (
    <section className="card voice-card" aria-label="Voice Complaint Recorder">
      <p
        className={`voice-status-text ${isRecording ? "is-recording" : ""}`}
        role="status"
        aria-live="polite"
      >
        {statusText}
      </p>

      <div className="mic-center">
        <div className={`mic-btn-wrap ${isRecording ? "is-recording" : ""}`}>
          <span className="mic-pulse-ring" aria-hidden="true" />
          <span className="mic-pulse-ring outer" aria-hidden="true" />

          <button
            type="button"
            className={`mic-main-btn ${isRecording ? "is-recording" : ""}`}
            onClick={isRecording ? onStop : onStart}
            disabled={isProcessing}
            aria-label={isRecording ? copy.stopBtn : copy.micLabel}
          >
            {isRecording ? <StopIcon size={34} /> : <MicIcon size={40} />}
          </button>
        </div>

        <div>
          <p className="mic-label">{copy.micLabel}</p>
          <p className="mic-hint">
            {isRecording ? copy.micSubRecording : isLiveMode ? "Tap to record real audio (max 30 seconds)" : copy.micSub}
          </p>
        </div>

        <div className="recording-live">
          <span className={`live-timer ${isRecording ? "is-recording" : ""}`}>
            {formatTimer(seconds)} / 00:30
          </span>
          <div className={`waveform ${isRecording ? "is-active" : ""}`} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>

      <div className="recorder-controls">
        <button
          type="button"
          className="btn btn-danger"
          onClick={onStop}
          disabled={!isRecording}
        >
          <StopIcon size={16} />
          {copy.stopBtn}
        </button>

        {isLiveMode && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.ogg,.opus,.m4a,.mp4,.aac,.flac,.webm"
              className="sr-only"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="btn btn-outline"
              disabled={isRecording || isProcessing}
              onClick={() => fileInputRef.current?.click()}
            >
              Upload Audio (≤ 4 MB)
            </button>
          </>
        )}

        <button
          type="button"
          className="btn btn-outline"
          onClick={onReset}
          disabled={isProcessing || (!isRecording && !hasData && seconds === 0 && !errorMessage)}
        >
          <ResetIcon size={16} />
          {copy.clearBtn}
        </button>
      </div>

      {errorMessage ? (
        <div className="inline-error-banner" role="alert">
          {errorMessage}
        </div>
      ) : null}
    </section>
  );
}
