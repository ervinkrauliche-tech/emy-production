import { emyApi } from '@/api/emyBackendClient';
import { createEmySpeechPlan, createVoiceABTest } from './emySpeechHumanizer.js';

let activeAudio = null;
let activeObjectUrl = '';
let activeAbortController = null;
let activeCleanup = null;
let activeNativeUtterance = null;
let activeRequestId = 0;

function isVoiceDev() {
  const meta = /** @type {{ env?: { DEV?: boolean } }} */ (import.meta);
  return Boolean(meta.env?.DEV);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function estimateSpeechDurationMs(text = '', speed = 1) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const wordsPerMinute = 158 * clamp(Number(speed) || 1, 0.75, 1.2);

  return Math.max(900, Math.round((words / wordsPerMinute) * 60000));
}

function canUseNativeSpeech() {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function cleanupPlaybackOnly() {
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

  if (typeof Audio === 'undefined') {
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
    const { data } = await emyApi.functions.invoke(
      'emyVoice',
      buildVoicePayload(voicePlan),
      { signal: activeAbortController.signal },
    );

    if (requestId !== activeRequestId) return null;

    const audioBlob = data?.audioBlob;

    if (!(audioBlob instanceof Blob)) {
      throw new Error('Resposta de voz invalida.');
    }

    activeObjectUrl = URL.createObjectURL(audioBlob);
    activeAudio = new Audio(activeObjectUrl);
    activeAudio.preload = 'auto';
    activeAudio.volume = clamp(Number(voicePlan.volume ?? 1) || 1, 0, 1);
    onAudioReady?.(activeAudio, { voicePlan, provider: data?.provider || voicePlan.provider });

    const finish = () => {
      if (requestId !== activeRequestId) return;
      cleanupActiveAudio();
      onEnd?.({ voicePlan, provider: data?.provider || voicePlan.provider });
    };

    const handlePlaying = () => {
      if (requestId !== activeRequestId) return;
      const durationMs = Number.isFinite(activeAudio?.duration)
        ? activeAudio.duration * 1000
        : 0;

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
