/**
 * Client-side audio chunking helper for PARTH – Voice for People.
 *
 * Why this exists:
 *  - Citizens can record or upload complaints of ANY length (no 30-second cap in the UI).
 *  - Sarvam AI's synchronous REST Speech-to-Text endpoint accepts up to 30 seconds per request,
 *    and Vercel Serverless Functions enforce a 4.5 MB request body limit.
 *  - For short clips (<= 27s and <= 4 MB), audio is sent directly with zero extra processing.
 *  - For longer clips, this utility decodes the audio in the browser, downsamples to 16 kHz mono,
 *    splits cleanly at quiet pauses inside 20–25s windows, and encodes compact 16-bit PCM WAV
 *    chunks (~0.78 MB per 25s) so every chunk transcribes reliably.
 */

export const TARGET_SAMPLE_RATE = 16000;
export const MAX_DIRECT_DURATION_SEC = 27;
export const CHUNK_TARGET_SEC = 25;
export const MIN_CHUNK_SEC = 10;
export const SILENCE_SEARCH_WINDOW_SEC = 5;
export const MAX_UPLOAD_FILE_SIZE_BYTES = 4 * 1024 * 1024;
export const MAX_RAW_AUDIO_SIZE_BYTES = 50 * 1024 * 1024;

/**
 * Downmix an AudioBuffer to a single mono Float32Array.
 */
function mixToMono(audioBuffer) {
  const { numberOfChannels, length } = audioBuffer;
  if (numberOfChannels === 1) {
    return audioBuffer.getChannelData(0);
  }

  const mono = new Float32Array(length);
  for (let ch = 0; ch < numberOfChannels; ch += 1) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      mono[i] += channelData[i];
    }
  }

  const scale = 1 / numberOfChannels;
  for (let i = 0; i < length; i += 1) {
    mono[i] *= scale;
  }
  return mono;
}

/**
 * Resample mono PCM samples to the target sample rate.
 * Uses box-averaging when downsampling to reduce aliasing without external libraries.
 */
export function resampleMono(samples, fromRate, toRate = TARGET_SAMPLE_RATE) {
  if (!samples || samples.length === 0 || fromRate === toRate) {
    return samples;
  }

  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(outputLength);

  if (fromRate > toRate) {
    for (let i = 0; i < outputLength; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(samples.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
      let sum = 0;
      for (let j = start; j < end; j += 1) {
        sum += samples[j];
      }
      result[i] = sum / (end - start);
    }
    return result;
  }

  // Linear interpolation for rare upsampling cases (e.g. 8 kHz telephony audio -> 16 kHz)
  for (let i = 0; i < outputLength; i += 1) {
    const srcPos = i * ratio;
    const left = Math.floor(srcPos);
    const right = Math.min(samples.length - 1, left + 1);
    const frac = srcPos - left;
    result[i] = samples[left] * (1 - frac) + samples[right] * frac;
  }
  return result;
}

/**
 * Find the quietest 50 ms frame inside [targetEnd - searchWindow, targetEnd]
 * so long recordings split at natural pauses instead of mid-word.
 */
export function findQuietSplitPoint(
  samples,
  startSample,
  targetEndSample,
  sampleRate = TARGET_SAMPLE_RATE,
  searchWindowSec = SILENCE_SEARCH_WINDOW_SEC,
) {
  const minEnd = Math.min(
    targetEndSample,
    startSample + Math.round(MIN_CHUNK_SEC * sampleRate),
  );
  const windowStart = Math.max(
    minEnd,
    targetEndSample - Math.round(searchWindowSec * sampleRate),
  );
  const frameSize = Math.max(1, Math.round(sampleRate * 0.05)); // 50 ms frames

  if (targetEndSample - windowStart < frameSize * 2) {
    return targetEndSample;
  }

  let quietestEnergy = Number.POSITIVE_INFINITY;
  let quietestCenter = targetEndSample;

  for (let pos = windowStart; pos + frameSize <= targetEndSample; pos += frameSize) {
    let energy = 0;
    for (let i = pos; i < pos + frameSize; i += 1) {
      const s = samples[i];
      energy += s * s;
    }
    if (energy < quietestEnergy) {
      quietestEnergy = energy;
      quietestCenter = pos + Math.floor(frameSize / 2);
    }
  }

  return quietestCenter;
}

/**
 * Encode mono Float32 PCM samples (-1..1) into a 16-bit little-endian WAV ArrayBuffer.
 */
export function encodeWav16BitMono(samples, sampleRate = TARGET_SAMPLE_RATE) {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeString = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM header size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono channel
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate = sampleRate * channels * bytesPerSample
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

/**
 * Split mono PCM samples into silence-aware WAV ArrayBuffer chunks <= CHUNK_TARGET_SEC.
 */
export function splitPcmIntoChunks(
  samples,
  sampleRate = TARGET_SAMPLE_RATE,
  chunkTargetSec = CHUNK_TARGET_SEC,
) {
  const totalSamples = samples.length;
  const maxChunkSamples = Math.round(chunkTargetSec * sampleRate);
  const chunks = [];
  let start = 0;

  while (start < totalSamples) {
    const remaining = totalSamples - start;
    if (remaining <= maxChunkSamples) {
      chunks.push(encodeWav16BitMono(samples.subarray(start, totalSamples), sampleRate));
      break;
    }

    const targetEnd = start + maxChunkSamples;
    const splitEnd = findQuietSplitPoint(samples, start, targetEnd, sampleRate);
    chunks.push(encodeWav16BitMono(samples.subarray(start, splitEnd), sampleRate));
    start = splitEnd;
  }

  return chunks;
}

/**
 * Decode an audio File/Blob in the browser and split it into <= 25s 16 kHz mono WAV File chunks
 * when it exceeds Sarvam REST API's duration limit or Vercel's 4 MB upload limit.
 */
export async function splitAudioIntoChunks(audioFile, { forceSplit = false } = {}) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error(
      "Your browser cannot split long audio clips automatically. Please use a modern browser or record in shorter parts.",
    );
  }

  const audioCtx = new AudioCtx();
  try {
    const rawBuffer = await audioFile.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(rawBuffer.slice(0));

    if (
      !forceSplit &&
      decoded.duration <= MAX_DIRECT_DURATION_SEC &&
      audioFile.size <= MAX_UPLOAD_FILE_SIZE_BYTES
    ) {
      return [audioFile];
    }

    const mono = mixToMono(decoded);
    const resampled = resampleMono(mono, decoded.sampleRate, TARGET_SAMPLE_RATE);
    const wavBuffers = splitPcmIntoChunks(resampled, TARGET_SAMPLE_RATE, CHUNK_TARGET_SEC);

    const timestamp = Date.now();
    return wavBuffers.map(
      (wavBuffer, index) =>
        new File([wavBuffer], `segment-${timestamp}-${index + 1}.wav`, {
          type: "audio/wav",
        }),
    );
  } finally {
    try {
      await audioCtx.close();
    } catch {
      // Ignore close errors in browsers that auto-close contexts.
    }
  }
}
