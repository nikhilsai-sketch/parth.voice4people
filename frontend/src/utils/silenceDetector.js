/**
 * Adaptive Voice Activity / Silence Detector for PARTH – Voice for People.
 *
 * Automatically stops live microphone recording if the user does not speak
 * for more than 5 seconds (SILENCE_TIMEOUT_MS).
 *
 * Uses an adaptive noise floor so ceiling fans, AC hum, or light street noise
 * do not keep the microphone stuck open indefinitely.
 */

export const SILENCE_TIMEOUT_MS = 5000;
export const CHECK_INTERVAL_MS = 100;
export const MIN_SPEECH_RMS = 0.018;
export const MAX_ADAPTIVE_THRESHOLD = 0.15;
export const NOISE_CALIBRATION_MS = 500;
export const MAX_CALIBRATION_RMS = 0.04;
export const COUNTDOWN_SHOW_AFTER_MS = 1500;

/**
 * Compute root-mean-square (RMS) energy from float PCM samples (-1..1).
 */
export function computeRmsFromFloat(samples) {
  if (!samples || samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Fallback RMS calculation from 8-bit unsigned time-domain samples (0..255).
 * Useful for older browsers without AnalyserNode.getFloatTimeDomainData.
 */
export function computeRmsFromByte(bytes) {
  if (!bytes || bytes.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    const normalized = (bytes[i] - 128) / 128;
    sumSq += normalized * normalized;
  }
  return Math.sqrt(sumSq / bytes.length);
}

/**
 * Pure, deterministic silence state machine (unit-testable without a browser).
 */
export function createSilenceTracker({
  silenceTimeoutMs = SILENCE_TIMEOUT_MS,
  minSpeechRms = MIN_SPEECH_RMS,
  maxAdaptiveThreshold = MAX_ADAPTIVE_THRESHOLD,
  calibrationMs = NOISE_CALIBRATION_MS,
  maxCalibrationRms = MAX_CALIBRATION_RMS,
  countdownShowAfterMs = COUNTDOWN_SHOW_AFTER_MS,
  startMs = 0,
} = {}) {
  let calibrated = calibrationMs <= 0;
  const calibrationSamples = [];
  let noiseFloor = 0.006;
  let lastActiveMs = startMs;
  let hadSpeech = false;

  function getThreshold() {
    return Math.min(
      maxAdaptiveThreshold,
      Math.max(minSpeechRms, noiseFloor * 2.5 + 0.008),
    );
  }

  return {
    update(rms, nowMs) {
      const elapsedSinceStart = Math.max(0, nowMs - startMs);

      if (!calibrated) {
        calibrationSamples.push(Math.min(rms, maxCalibrationRms));
        if (elapsedSinceStart >= calibrationMs) {
          const sorted = calibrationSamples.slice().sort((a, b) => a - b);
          const idx = Math.floor(sorted.length * 0.35);
          noiseFloor = sorted[idx] ?? 0.006;
          calibrated = true;
        }
      }

      const threshold = getThreshold();
      const isSpeaking = calibrated
        ? rms >= threshold
        : rms >= maxCalibrationRms * 1.5;

      if (isSpeaking) {
        lastActiveMs = nowMs;
        hadSpeech = true;
      } else if (calibrated && rms < threshold * 0.9) {
        // Slowly adapt to gradual room-noise changes without latching onto speech
        noiseFloor = noiseFloor * 0.96 + rms * 0.04;
      }

      const silentMs = Math.max(0, nowMs - lastActiveMs);
      const timedOut = silentMs >= silenceTimeoutMs;
      const remainingSec =
        !isSpeaking && silentMs >= countdownShowAfterMs && !timedOut
          ? Math.max(1, Math.ceil((silenceTimeoutMs - silentMs) / 1000))
          : null;

      return {
        isSpeaking,
        hadSpeech,
        silentMs,
        remainingSec,
        threshold,
        timedOut,
      };
    },
  };
}

/**
 * Start monitoring a live MediaStream for 5 seconds of continuous silence.
 * Returns a stop() cleanup function that can safely be called multiple times.
 */
export function startSilenceDetector(
  stream,
  {
    silenceTimeoutMs = SILENCE_TIMEOUT_MS,
    onSilence,
    onCountdown,
  } = {},
) {
  if (typeof window === "undefined" || !stream) {
    return () => {};
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return () => {};
  }

  let audioCtx = null;
  let source = null;
  let analyser = null;
  let intervalId = null;
  let stopped = false;
  let lastCountdown = null;

  function stop() {
    if (stopped) return;
    stopped = true;
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (lastCountdown !== null) {
      lastCountdown = null;
      onCountdown?.(null);
    }
    try {
      source?.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    try {
      analyser?.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    source = null;
    analyser = null;
    if (audioCtx) {
      try {
        audioCtx.close();
      } catch {
        // Ignore close errors.
      }
      audioCtx = null;
    }
  }

  try {
    audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
      audioCtx.resume().catch(() => {});
    }

    source = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.2;
    source.connect(analyser);

    const hasFloat = typeof analyser.getFloatTimeDomainData === "function";
    const floatBuffer = hasFloat ? new Float32Array(analyser.fftSize) : null;
    const byteBuffer = hasFloat ? null : new Uint8Array(analyser.fftSize);
    const tracker = createSilenceTracker({
      silenceTimeoutMs,
      startMs: Date.now(),
    });

    intervalId = setInterval(() => {
      if (stopped || !analyser) return;

      let rms = 0;
      if (hasFloat) {
        analyser.getFloatTimeDomainData(floatBuffer);
        rms = computeRmsFromFloat(floatBuffer);
      } else {
        analyser.getByteTimeDomainData(byteBuffer);
        rms = computeRmsFromByte(byteBuffer);
      }

      const status = tracker.update(rms, Date.now());

      if (status.remainingSec !== lastCountdown) {
        lastCountdown = status.remainingSec;
        onCountdown?.(status.remainingSec);
      }

      if (status.timedOut) {
        const hadSpeech = status.hadSpeech;
        const silentMs = status.silentMs;
        stop();
        onSilence?.({ hadSpeech, silentMs });
      }
    }, CHECK_INTERVAL_MS);
  } catch {
    // Graceful fallback: never break recording if Web Audio analysis fails
    stop();
  }

  return stop;
}
