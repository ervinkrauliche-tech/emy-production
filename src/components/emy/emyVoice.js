import { emyApi } from '@/api/emyBackendClient';

let activeAudio = null;
let activeObjectUrl = '';
let activeAbortController = null;
let activeCleanup = null;
let activeRequestId = 0;

function cleanupActiveAudio() {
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

  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
}

export function stopEmySpeech() {
  activeRequestId += 1;
  cleanupActiveAudio();
}

export async function speakEmy(
  text,
  {
    onAudioReady,
    onStart,
    onEnd,
    onError,
  } = {},
) {
  const safeText = String(text || '').replace(/\s+/g, ' ').trim();

  stopEmySpeech();

  if (!safeText || typeof Audio === 'undefined') {
    onEnd?.();
    return null;
  }

  const requestId = activeRequestId + 1;
  activeRequestId = requestId;
  activeAbortController = new AbortController();

  try {
    const { data } = await emyApi.functions.invoke(
      'emyVoice',
      { text: safeText },
      { signal: activeAbortController.signal },
    );

    if (requestId !== activeRequestId) return null;

    const audioBlob = data?.audioBlob;

    if (!(audioBlob instanceof Blob)) {
      throw new Error('Resposta de voz inválida.');
    }

    activeObjectUrl = URL.createObjectURL(audioBlob);
    activeAudio = new Audio(activeObjectUrl);
    activeAudio.preload = 'auto';
    onAudioReady?.(activeAudio);

    const finish = () => {
      if (requestId !== activeRequestId) return;
      cleanupActiveAudio();
      onEnd?.();
    };

    const fail = (error) => {
      if (requestId !== activeRequestId) return;
      cleanupActiveAudio();
      onError?.(error);
      onEnd?.();
    };

    const handlePlaying = () => {
      if (requestId !== activeRequestId) return;
      if (import.meta.env.DEV) {
        console.log('[emyVoice] audio started');
      }
      onStart?.({
        audioElement: activeAudio,
        durationMs: Number.isFinite(activeAudio?.duration)
          ? activeAudio.duration * 1000
          : 0,
      });
    };

    const handleEnded = () => {
      if (import.meta.env.DEV) {
        console.log('[emyVoice] audio ended');
      }
      finish();
    };

    const handleError = (event) => {
      if (import.meta.env.DEV) {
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
      if (import.meta.env.DEV) {
        console.error('[emyVoice] audio play() failed', playError);
      }
      fail(playError);
      return null;
    }

    return activeAudio;
  } catch (error) {
    if (error?.name === 'AbortError') return null;

    if (import.meta.env.DEV) {
      console.warn('[emy-voice] playback failed', error);
    }

    if (requestId === activeRequestId) {
      cleanupActiveAudio();
      onError?.(error);
      onEnd?.();
    }

    return null;
  }
}
