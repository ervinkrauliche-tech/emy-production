import { createEmyLipSync, observeEmyAudioElement } from './emyLipSync.js';
import { emyApi } from '@/api/emyBackendClient';
import { createEmySpeechPlan, createVoiceABTest } from './emySpeechHumanizer.js';

let activeAudio = null;
let activeLipSyncCleanup = null;
let activeObjectUrl = '';
let activeAbortController = null;
let activeCleanup = null;
let activeNativeUtterance = null;
let activePcmContext = null;
let activePcmGain = null;
let activePcmSources = new Set();
let activeRequestId = 0;

function isVoiceDev() {
  const meta = /** @type {{ env?: { DEV?: boolean } }} */ (import.meta);
  return Boolean(meta.env?.DEV);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const EMY_TYPED_PLAYBACK_RATE = 1;

function pcm16MonoToWavBlob(pcmBytes, sampleRate = 24000) {
  const pcm = pcmBytes instanceof Uint8Array ? pcmBytes : new Uint8Array(pcmBytes || []);
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeAscii = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + pcm.byteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, pcm.byteLength, true);

  return new Blob([header, pcm], { type: 'audio/wav' });
}

function estimateSpeechDurationMs(text = '', speed = 1) {
  const safeText = String(text || '').trim();
  const words = safeText.split(/\s+/).filter(Boolean).length;
  const wordsPerMinute = 150 * clamp(Number(speed) || 1, 0.75, 1.2);
  const sentencePauses = (safeText.match(/[.!?]/g) || []).length * 135;
  const softPauses = (safeText.match(/[,;:]/g) || []).length * 50;

  return Math.max(
    900,
    Math.round((words / wordsPerMinute) * 60000 + sentencePauses + softPauses),
  );
}

function canUseNativeSpeech() {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function getAudioContextClass() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

function canUsePcmStreaming() {
  return Boolean(getAudioContextClass() && typeof ReadableStream !== 'undefined');
}

function cleanupPlaybackOnly() {
  activeLipSyncCleanup?.();
  activeLipSyncCleanup = null;
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio.load?.();
    activeAudio = null;
  }

  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = '';
  }

  if (activeNativeUtterance && canUseNativeSpeech()) {
    activeNativeUtterance.onstart = null;
    activeNativeUtterance.onend = null;
    activeNativeUtterance.onerror = null;
    window.speechSynthesis.cancel();
    activeNativeUtterance = null;
  }

  activePcmSources.forEach((source) => {
    try { source.stop?.(); } catch {}
    try { source.disconnect?.(); } catch {}
  });
  activePcmSources.clear();

  if (activePcmGain) {
    try { activePcmGain.disconnect?.(); } catch {}
    activePcmGain = null;
  }

  if (activePcmContext) {
    const context = activePcmContext;
    activePcmContext = null;
    try { context.close?.().catch?.(() => {}); } catch {}
  }
}

function cleanupActiveAudio() {
  cleanupPlaybackOnly();

  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
}

function buildVoicePayload(voicePlan) {
  if (!voicePlan?.enhanced) {
    return { text: voicePlan?.speechText || '' };
  }

  return {
    text: voicePlan.speechText,
    enhancedVoice: true,
    voiceProfile: voicePlan.voiceProfile,
    voice: voicePlan.voice,
    emotion: voicePlan.emotion,
    instructions: voicePlan.instructions,
    speed: voicePlan.speed,
  };
}

async function playPcmAudioStream(audioStream, {
  sampleRate = 24000,
  knownDurationMs = 0,
  volume = 1,
  requestId,
  voicePlan,
  provider,
  onStart,
  onProgress,
}) {
  const AudioContextClass = getAudioContextClass();
  if (!AudioContextClass || !audioStream?.getReader) {
    throw new Error('PCM streaming indisponivel.');
  }

  const context = new AudioContextClass();
  const gain = context.createGain();
  gain.gain.value = clamp(Number(volume) || 1, 0, 1);
  gain.connect(context.destination);

  activePcmContext = context;
  activePcmGain = gain;
  activeLipSyncCleanup = createEmyLipSync(context, gain, () => requestId === activeRequestId);

  await context.resume?.();

  const reader = audioStream.getReader();
  // GPT-Live uses the canonical Emy cadence regardless of the old per-emotion
  // speed value. Keep streaming text timing anchored to that real delivery.
  const estimatedDurationMs = estimateSpeechDurationMs(voicePlan.speechText, 1);
  let pendingByte = null;
  let firstStartAt = 0;
  let nextStartAt = 0;
  let lastAudibleReceivedAt = 0;
  let lastAudibleEndAt = 0;
  let started = false;
  let streamDone = false;
  let progressTimer = 0;
  let lastReportedProgress = 0;
  let prebufferDuration = 0;
  const prebufferedAudio = [];
  const PCM_PREBUFFER_SECONDS = 0.9;

  const reportProgress = (forceComplete = false) => {
    if (!started || requestId !== activeRequestId) return;

    const scheduledDurationMs = firstStartAt && nextStartAt > firstStartAt
      ? (nextStartAt - firstStartAt) * 1000
      : 0;
    const elapsedMs = Math.max(0, (context.currentTime - firstStartAt) * 1000);

    // Start conservatively with the canonical Live estimate so the text never
    // races ahead. As soon as enough real audio is buffered, blend toward the
    // duration of the actual PCM timeline so the last words do not crawl.
    const liveLookAheadMs = streamDone ? 0 : 480;
    const estimatedTotalDurationMs = Math.max(
      Number(knownDurationMs) || 0,
      estimatedDurationMs,
      elapsedMs + liveLookAheadMs,
      1,
    );
    const bufferedAheadMs = Math.max(0, scheduledDurationMs - elapsedMs);
    const scheduledRatio = estimatedDurationMs > 0
      ? scheduledDurationMs / estimatedDurationMs
      : 0;
    const scheduleConfidence = bufferedAheadMs >= 700
      ? clamp((scheduledRatio - 0.5) / 0.35, 0, 1)
      : 0;
    const scheduledTotalDurationMs = Math.max(
      scheduledDurationMs,
      elapsedMs + liveLookAheadMs,
      1,
    );
    const totalDurationMs = (
      estimatedTotalDurationMs * (1 - scheduleConfidence) +
      scheduledTotalDurationMs * scheduleConfidence
    );
    const rawProgress = forceComplete
      ? 1
      : Math.min(streamDone ? 1 : 0.995, Math.max(0, elapsedMs / totalDurationMs));
    const progress = forceComplete
      ? 1
      : Math.max(lastReportedProgress, rawProgress);

    lastReportedProgress = progress;

    const audibleRemainingMs = lastAudibleEndAt > 0
      ? Math.max(0, (lastAudibleEndAt - context.currentTime) * 1000)
      : null;
    const audibleFinished = Boolean(
      lastAudibleEndAt > 0 &&
      context.currentTime >= lastAudibleEndAt - 0.02 &&
      lastAudibleReceivedAt > 0 &&
      Date.now() - lastAudibleReceivedAt >= 300
    );
    const audibleSettled = Boolean(
      lastAudibleEndAt > 0 &&
      context.currentTime >= lastAudibleEndAt + 0.02 &&
      lastAudibleReceivedAt > 0 &&
      Date.now() - lastAudibleReceivedAt >= 850
    );

    onProgress?.({
      progress,
      elapsedMs,
      totalDurationMs,
      scheduledDurationMs,
      audibleRemainingMs,
      audibleFinished,
      audibleSettled,
      streaming: true,
      provider,
      voicePlan,
    });
  };

  const scheduleAudioBuffer = (audioBuffer) => {
    const source = context.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(gain);
    source.onended = () => activePcmSources.delete(source);
    activePcmSources.add(source);

    const startAt = nextStartAt
      ? Math.max(nextStartAt, context.currentTime + 0.004)
      : context.currentTime + 0.055;

    source.start(startAt);
    if (!firstStartAt) firstStartAt = startAt;
    nextStartAt = startAt + audioBuffer.duration;

    const channel = audioBuffer.getChannelData(0);
    let peak = 0;
    for (let index = 0; index < channel.length; index += 16) {
      peak = Math.max(peak, Math.abs(channel[index]));
      if (peak >= 0.004) break;
    }

    if (peak >= 0.004) {
      lastAudibleReceivedAt = Date.now();
      lastAudibleEndAt = nextStartAt;
    }
  };

  const beginPlayback = () => {
    if (started || !prebufferedAudio.length) return;

    started = true;
    prebufferedAudio.forEach(scheduleAudioBuffer);
    prebufferedAudio.length = 0;
    prebufferDuration = 0;

    onStart?.({
      audioElement: null,
      durationMs: Number(knownDurationMs) > 0 ? Number(knownDurationMs) : estimatedDurationMs,
      fallbackUsed: false,
      streaming: true,
      provider,
      voicePlan,
    });
    progressTimer = window.setInterval(reportProgress, 60);
  };

  let pendingRead = null;

  try {
    while (true) {
      if (!pendingRead) {
        pendingRead = reader.read().then((result) => ({ kind: 'data', result }));
      }

      const readResult = await Promise.race([
        pendingRead,
        new Promise((resolve) => window.setTimeout(() => resolve({ kind: 'tick' }), 350)),
      ]);

      if (requestId !== activeRequestId) {
        try { await reader.cancel(); } catch {}
        return false;
      }

      if (readResult?.kind === 'tick') {
        const audiblePlaybackFinished = (
          started &&
          lastAudibleEndAt > 0 &&
          context.currentTime >= lastAudibleEndAt + 0.12 &&
          lastAudibleReceivedAt > 0 &&
          Date.now() - lastAudibleReceivedAt >= 1200
        );

        if (audiblePlaybackFinished) {
          try { reader.cancel('audible_playback_complete').catch?.(() => {}); } catch {}
          break;
        }
        continue;
      }

      const { done, value } = readResult.result || {};
      pendingRead = null;
      if (done) break;

      let bytes = value instanceof Uint8Array ? value : new Uint8Array(value || []);
      if (!bytes.byteLength) continue;

      if (pendingByte != null) {
        const joined = new Uint8Array(bytes.byteLength + 1);
        joined[0] = pendingByte;
        joined.set(bytes, 1);
        bytes = joined;
        pendingByte = null;
      }

      if (bytes.byteLength % 2 === 1) {
        pendingByte = bytes[bytes.byteLength - 1];
        bytes = bytes.subarray(0, bytes.byteLength - 1);
      }

      const sampleCount = bytes.byteLength / 2;
      if (!sampleCount) continue;

      const audioBuffer = context.createBuffer(1, sampleCount, sampleRate);
      const channel = audioBuffer.getChannelData(0);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

      for (let index = 0; index < sampleCount; index += 1) {
        channel[index] = view.getInt16(index * 2, true) / 32768;
      }

      if (!started) {
        prebufferedAudio.push(audioBuffer);
        prebufferDuration += audioBuffer.duration;

        if (prebufferDuration >= PCM_PREBUFFER_SECONDS) {
          beginPlayback();
        }
      } else {
        scheduleAudioBuffer(audioBuffer);
      }
    }

    if (!started && prebufferedAudio.length) beginPlayback();
    if (!started) throw new Error('Stream de voz terminou sem audio.');

    streamDone = true;
    reportProgress();

    const playbackEndAt = lastAudibleEndAt || nextStartAt;
    const remainingMs = Math.max(0, (playbackEndAt - context.currentTime) * 1000);
    if (remainingMs > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, remainingMs + 20));
    }

    reportProgress(true);
    return requestId === activeRequestId;
  } finally {
    if (progressTimer) window.clearInterval(progressTimer);
    try { reader.releaseLock?.(); } catch {}
  }
}

function startNativeSpeechFallback(voicePlan, requestId, callbacks = {}, reason) {
  if (!canUseNativeSpeech()) return false;

  cleanupPlaybackOnly();

  const utterance = new SpeechSynthesisUtterance(voicePlan.speechText);
  const provider = 'browser_speechSynthesis';
  const durationMs = estimateSpeechDurationMs(voicePlan.speechText, voicePlan.speed);

  utterance.lang = 'pt-BR';
  utterance.rate = clamp(Number(voicePlan.speed) || 1, 0.82, 1.14);
  utterance.pitch = clamp(1 + (Number(voicePlan.pitch) || 0), 0.9, 1.1);
  utterance.volume = clamp(Number(voicePlan.volume ?? 1) || 1, 0, 1);

  activeNativeUtterance = utterance;
  activeCleanup = () => {
    utterance.onstart = null;
    utterance.onend = null;
    utterance.onerror = null;
  };

  utterance.onstart = () => {
    if (requestId !== activeRequestId) return;

    callbacks.onFallback?.({
      reason,
      provider,
      voicePlan,
    });

    callbacks.onStart?.({
      audioElement: null,
      durationMs,
      fallbackUsed: true,
      provider,
      voicePlan,
    });

    if (isVoiceDev()) {
      console.info('[emyVoice] native speech fallback started', {
        emotion: voicePlan.emotion,
        speed: voicePlan.speed,
        voiceProfile: voicePlan.voiceProfile,
        reason: reason?.message || reason?.type || 'unknown',
      });
    }
  };

  utterance.onend = () => {
    if (requestId !== activeRequestId) return;

    cleanupActiveAudio();
    callbacks.onEnd?.({
      fallbackUsed: true,
      provider,
      voicePlan,
    });
  };

  utterance.onerror = (error) => {
    if (requestId !== activeRequestId) return;

    cleanupActiveAudio();
    callbacks.onError?.(error);
    callbacks.onEnd?.({
      fallbackUsed: true,
      provider,
      voicePlan,
    });
  };

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch (error) {
    cleanupPlaybackOnly();
    if (isVoiceDev()) {
      console.warn('[emyVoice] native speech fallback failed', error);
    }
    return false;
  }
}

export function stopEmySpeech() {
  activeRequestId += 1;
  cleanupActiveAudio();
}

export function speakEmyQuickAck(text, { onStart, onEnd, onError } = {}) {
  const phrase = String(text || '').trim();
  if (!phrase) return false;

  void speakEmy(phrase, {
    mode: 'mind',
    context: 'mascot',
    allowNativeFallback: false,
    onStart,
    onEnd,
    onError,
  }).catch((error) => {
    onError?.(error);
    onEnd?.();
  });

  return true;
}

/**
 * @param {string} text
 * @param {{
 *   onAudioReady?: (audioElement: HTMLAudioElement, metadata?: any) => void,
 *   onStart?: (metadata?: any) => void,
 *   onProgress?: (metadata?: any) => void,
 *   onEnd?: (metadata?: any) => void,
 *   onError?: (error: any) => void,
 *   onFallback?: (metadata?: any) => void,
 *   onVoicePlan?: (voicePlan: any) => void,
 *   enhancedVoiceEnabled?: boolean | string,
 *   voiceProfile?: string,
 *   voiceSettings?: Record<string, any>,
 *   emotion?: string,
 *   mode?: string,
 *   context?: string,
 *   allowNativeFallback?: boolean,
 * }} [options]
 * @returns {Promise<HTMLAudioElement | null>}
 */
export async function speakEmy(
  text,
  {
    onAudioReady,
    onStart,
    onProgress,
    onEnd,
    onError,
    onFallback,
    onVoicePlan,
    enhancedVoiceEnabled,
    voiceProfile,
    voiceSettings,
    emotion,
    mode,
    context,
    allowNativeFallback = false,
  } = {},
) {
  const voicePlan = createEmySpeechPlan(text, {
    enhancedVoiceEnabled,
    voiceProfile,
    voiceSettings,
    emotion,
    mode,
    context,
  });
  const safeText = voicePlan.speechText;

  onVoicePlan?.(voicePlan);
  stopEmySpeech();

  if (!safeText) {
    onEnd?.({ voicePlan });
    return null;
  }

  const requestId = activeRequestId + 1;
  activeRequestId = requestId;

  if (typeof Audio === 'undefined' && !canUsePcmStreaming()) {
    if (allowNativeFallback && startNativeSpeechFallback(voicePlan, requestId, {
      onStart,
      onEnd,
      onError,
      onFallback,
    }, new Error('Audio API unavailable'))) {
      return null;
    }

    onEnd?.({ voicePlan });
    return null;
  }

  activeAbortController = new AbortController();

  const fail = (error) => {
    if (requestId !== activeRequestId) return false;

    if (allowNativeFallback && startNativeSpeechFallback(voicePlan, requestId, {
      onStart,
      onEnd,
      onError,
      onFallback,
    }, error)) {
      return true;
    }

    cleanupActiveAudio();
    onError?.(error);
    onEnd?.({ voicePlan });
    return false;
  };

  try {
    const getNow = () => (
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()
    );
    const requestStartedAt = getNow();
    const streamAudio = canUsePcmStreaming();
    const voicePayload = buildVoicePayload(voicePlan);
    const payload = streamAudio ? { ...voicePayload, stream: true } : voicePayload;

    let voiceResult = null;
    let voiceFailure = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (
        requestId !== activeRequestId ||
        activeAbortController?.signal?.aborted
      ) {
        return null;
      }

      try {
        voiceResult = await emyApi.functions.invoke(
          'emyVoice',
          payload,
          { signal: activeAbortController.signal },
        );
        voiceFailure = null;
        break;
      } catch (error) {
        voiceFailure = error;
        if (
          attempt > 0 ||
          error?.name === 'AbortError' ||
          activeAbortController?.signal?.aborted
        ) {
          break;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 180));
      }
    }

    if (voiceFailure) throw voiceFailure;
    const { data } = voiceResult || {};

    if (requestId !== activeRequestId) return null;

    if (streamAudio && data?.audioStream?.getReader) {
      const provider = data?.provider || voicePlan.provider;
      try {
        const completed = await playPcmAudioStream(data.audioStream, {
          sampleRate: Number(data?.sampleRate) || 24000,
          knownDurationMs: Number(data?.durationMs) || 0,
          volume: voicePlan.volume,
          requestId,
          voicePlan,
          provider,
          onStart,
          onProgress,
        });

        if (!completed || requestId !== activeRequestId) return null;
        cleanupActiveAudio();
        onEnd?.({ voicePlan, provider, streaming: true });
        return null;
      } catch (streamError) {
        if (
          streamError?.name === 'AbortError' ||
          requestId !== activeRequestId ||
          activeAbortController?.signal?.aborted
        ) {
          return null;
        }
        fail(streamError);
        return null;
      }
    }

    let audioBlob = data?.audioBlob;

    if (streamAudio && data?.pcmBytes instanceof Uint8Array && data.pcmBytes.byteLength) {
      audioBlob = pcm16MonoToWavBlob(
        data.pcmBytes,
        Number(data?.sampleRate) || 24000,
      );
    }

    if (!(audioBlob instanceof Blob)) {
      throw new Error('Resposta de voz invalida.');
    }

    activeObjectUrl = URL.createObjectURL(audioBlob);
    activeAudio = new Audio(activeObjectUrl);
    activeAudio.preload = 'auto';
    activeLipSyncCleanup = observeEmyAudioElement(activeAudio);
    activeAudio.volume = clamp(Number(voicePlan.volume ?? 1) || 1, 0, 1);
    activeAudio.playbackRate = EMY_TYPED_PLAYBACK_RATE;
    if ('preservesPitch' in activeAudio) activeAudio.preservesPitch = true;
    if ('webkitPreservesPitch' in activeAudio) activeAudio.webkitPreservesPitch = true;
    onAudioReady?.(activeAudio, { voicePlan, provider: data?.provider || voicePlan.provider });

    let playbackProgressTimer = 0;

    const finish = () => {
      if (requestId !== activeRequestId) return;
      cleanupActiveAudio();
      onEnd?.({ voicePlan, provider: data?.provider || voicePlan.provider });
    };

    const reportMediaProgress = (forceComplete = false) => {
      if (requestId !== activeRequestId || !activeAudio) return;
      const mediaDuration = Number(activeAudio.duration);
      const mediaCurrentTime = Number(activeAudio.currentTime);
      if (!Number.isFinite(mediaDuration) || mediaDuration <= 0) return;

      const progress = forceComplete
        ? 1
        : Math.max(0, Math.min(0.999, mediaCurrentTime / mediaDuration));
      const rate = Math.max(0.1, Number(activeAudio.playbackRate) || 1);

      onProgress?.({
        progress,
        elapsedMs: (Math.max(0, mediaCurrentTime) / rate) * 1000,
        totalDurationMs: (mediaDuration / rate) * 1000,
        streaming: false,
        provider: data?.provider || voicePlan.provider,
        voicePlan,
      });
    };

    const handlePlaying = () => {
      if (requestId !== activeRequestId) return;
      const rate = Math.max(0.1, Number(activeAudio?.playbackRate) || 1);
      const durationMs = Number.isFinite(activeAudio?.duration)
        ? (activeAudio.duration / rate) * 1000
        : 0;

      if (!playbackProgressTimer) {
        playbackProgressTimer = window.setInterval(reportMediaProgress, 100);
      }
      reportMediaProgress(false);

      if (isVoiceDev()) {
        const latencyMs = Math.round(getNow() - requestStartedAt);
        console.info('[emyVoice] audio started', {
          emotion: voicePlan.emotion,
          speed: voicePlan.speed,
          voiceProfile: voicePlan.voiceProfile,
          provider: data?.provider || voicePlan.provider,
          fallbackUsed: false,
          durationMs: Math.round(durationMs),
          latencyMs,
          speechText: voicePlan.speechText,
        });
      }

      onStart?.({
        audioElement: activeAudio,
        durationMs,
        fallbackUsed: false,
        provider: data?.provider || voicePlan.provider,
        voicePlan,
      });
    };

    const handleEnded = () => {
      reportMediaProgress(true);
      if (playbackProgressTimer) {
        window.clearInterval(playbackProgressTimer);
        playbackProgressTimer = 0;
      }

      if (isVoiceDev()) {
        console.info('[emyVoice] audio ended', {
          emotion: voicePlan.emotion,
          speed: voicePlan.speed,
          voiceProfile: voicePlan.voiceProfile,
        });
      }
      finish();
    };

    const handleError = (event) => {
      if (isVoiceDev()) {
        console.error('[emyVoice] audio error', event);
      }
      fail(event);
    };

    activeAudio.addEventListener('playing', handlePlaying);
    activeAudio.addEventListener('ended', handleEnded);
    activeAudio.addEventListener('pause', finish);
    activeAudio.addEventListener('error', handleError);
    activeCleanup = () => {
      if (playbackProgressTimer) {
        window.clearInterval(playbackProgressTimer);
        playbackProgressTimer = 0;
      }
      activeAudio?.removeEventListener('playing', handlePlaying);
      activeAudio?.removeEventListener('ended', handleEnded);
      activeAudio?.removeEventListener('pause', finish);
      activeAudio?.removeEventListener('error', handleError);
    };

    try {
      await activeAudio.play();
    } catch (playError) {
      if (isVoiceDev()) {
        console.error('[emyVoice] audio play() failed', playError);
      }
      fail(playError);
      return null;
    }

    return activeAudio;
  } catch (error) {
    if (error?.name === 'AbortError') return null;

    if (isVoiceDev()) {
      console.warn('[emy-voice] playback failed', error);
    }

    if (requestId === activeRequestId) {
      fail(error);
    }

    return null;
  }
}

if (isVoiceDev() && typeof window !== 'undefined') {
  const previewWindow = /** @type {Window & typeof globalThis & { __emyVoicePreview?: any }} */ (window);

  previewWindow.__emyVoicePreview = {
    plan: createVoiceABTest,
    old: (text, options = {}) => speakEmy(text, { ...options, enhancedVoiceEnabled: false }),
    enhanced: (text, options = {}) => speakEmy(text, { ...options, enhancedVoiceEnabled: true }),
  };
}
