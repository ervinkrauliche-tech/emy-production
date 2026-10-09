import { useCallback, useEffect, useRef, useState } from 'react';
import { emyApi } from '@/api/emyBackendClient';
import { getSupabaseClient } from '@/api/supabaseClient';
import { EMY_CANONICAL_PROVIDER_VOICE } from '@/components/emy/emySpeechHumanizer';
import { createMascotLiveSession } from './mascotLiveSession';

function getLiveVoice() {
  return EMY_CANONICAL_PROVIDER_VOICE;
}

async function createLiveSession(payload, { signal } = {}) {
  try {
    const { data } = await emyApi.functions.invoke('emy-live-session', payload, {
      signal,
      timeoutMs: 15000,
    });
    if (!data?.sdp) throw new Error(data?.error || 'live_session_failed');
    return data;
  } catch (error) {
    const details = [
      error?.upstreamStatus ? `HTTP ${error.upstreamStatus}` : '',
      error?.upstreamCode || '',
      error?.upstreamParam ? `param=${error.upstreamParam}` : '',
      error?.technicalMessage || error?.message || '',
    ].filter(Boolean).join(' | ');
    const wrapped = new Error(details || 'live_session_failed');
    wrapped.name = 'EmyLiveSessionError';
    wrapped.code = error?.upstreamCode || error?.code || 'live_session_failed';
    wrapped.status = error?.upstreamStatus || error?.status || null;
    throw wrapped;
  }
}

export function useMascotLiveVoice({
  messages,
  instructions = '',
  prewarm = true,
  onUserSpeechStart,
  onUserSpeechEnd,
  onUserTranscript,
  onUserFinal,
  onAssistantTranscript,
  onAssistantFinal,
  onBargeIn,
  onError,
  onUnavailable,
} = {}) {
  const [state, setState] = useState({ enabled: false, status: 'off' });
  const [transcript, setTranscript] = useState('');
  const [assistantTranscript, setAssistantTranscript] = useState('');
  const controllerRef = useRef(null);
  const messagesRef = useRef(messages || []);
  const instructionsRef = useRef(instructions);
  const callbacksRef = useRef({
    onUserSpeechStart,
    onUserSpeechEnd,
    onUserTranscript,
    onUserFinal,
    onAssistantTranscript,
    onAssistantFinal,
    onBargeIn,
    onError,
    onUnavailable,
  });

  messagesRef.current = messages || [];
  instructionsRef.current = instructions;
  callbacksRef.current = {
    onUserSpeechStart,
    onUserSpeechEnd,
    onUserTranscript,
    onUserFinal,
    onAssistantTranscript,
    onAssistantFinal,
    onBargeIn,
    onError,
    onUnavailable,
  };

  const buildHistory = () => messagesRef.current
    .filter((message) => message?.role === 'user' || message?.role === 'assistant')
    .slice(-12)
    .map((message) => ({ role: message.role, content: String(message.content || '') }));

  const createController = useCallback(() => createMascotLiveSession({
    createSession: createLiveSession,
    getHistory: buildHistory,
    getInstructions: () => instructionsRef.current,
    getVoice: getLiveVoice,
    onStatus: setState,
    onUserSpeechStart: (event) => callbacksRef.current.onUserSpeechStart?.(event),
    onUserSpeechEnd: (event) => callbacksRef.current.onUserSpeechEnd?.(event),
    onUserTranscript: (event) => {
      setTranscript(event.text || '');
      callbacksRef.current.onUserTranscript?.(event);
    },
    onUserFinal: (event) => {
      setTranscript(event.text || '');
      return callbacksRef.current.onUserFinal?.(event);
    },
    onAssistantTranscript: (event) => {
      setAssistantTranscript(event.text || '');
      callbacksRef.current.onAssistantTranscript?.(event);
    },
    onAssistantFinal: (event) => {
      setAssistantTranscript(event.text || '');
      callbacksRef.current.onAssistantFinal?.(event);
    },
    onBargeIn: (event) => callbacksRef.current.onBargeIn?.(event),
    onError: (error) => callbacksRef.current.onError?.(error),
  }), []);

  const prepare = useCallback(async () => {
    let controller = controllerRef.current;
    if (!controller) {
      controller = createController();
      controllerRef.current = controller;
    }
    try {
      await controller.prepare?.();
      return true;
    } catch {
      // Background prewarm is best-effort. enable() retries and owns user-facing fallback.
      return false;
    }
  }, [createController]);

  const enable = useCallback(async () => {
    let controller = controllerRef.current;
    if (!controller) {
      controller = createController();
      controllerRef.current = controller;
    }
    setTranscript('');
    setAssistantTranscript('');
    try {
      await controller.start();
      return true;
    } catch (error) {
      controllerRef.current = null;
      setState({ enabled: false, status: 'off' });
      callbacksRef.current.onUnavailable?.(error);
      return false;
    }
  }, [createController]);

  const disable = useCallback(async () => {
    const controller = controllerRef.current;
    controllerRef.current = null;
    if (controller) await controller.stop().catch(() => {});
    setState({ enabled: false, status: 'off' });
    setTranscript('');
    setAssistantTranscript('');
  }, []);

  const toggle = useCallback(async (event) => {
    event?.stopPropagation?.();
    if (state.enabled) await disable();
    else await enable();
  }, [disable, enable, state.enabled]);

  const setInputMuted = useCallback((value) => {
    controllerRef.current?.setInputMuted?.(value);
  }, []);
  const setOutputMuted = useCallback((value) => {
    controllerRef.current?.setOutputMuted(value);
  }, []);
  const interruptOutput = useCallback(() => {
    controllerRef.current?.interruptOutput?.();
  }, []);

  useEffect(() => {
    let controller = controllerRef.current;
    if (!controller) {
      controller = createController();
      controllerRef.current = controller;
    }

    if (!prewarm) {
      return () => {
        const current = controllerRef.current;
        controllerRef.current = null;
        current?.dispose?.();
      };
    }

    let disposed = false;
    let retryTimer = null;

    const warm = async () => {
      if (disposed || controllerRef.current !== controller) return;
      try {
        const ready = await controller.prepare?.();
        if (ready && retryTimer !== null) {
          globalThis.clearInterval(retryTimer);
          retryTimer = null;
        }
      } catch {
        // Auth can still be hydrating when the hidden mascot WebView mounts.
        // Retry below and again as soon as the window becomes visible/focused.
      }
    };

    const onVisible = () => {
      if (!globalThis.document || !globalThis.document.hidden) void warm();
    };

    let authSubscription = null;
    try {
      const supabase = getSupabaseClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (data?.session) void warm();
      }).catch(() => {});
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session) void warm();
      });
      authSubscription = data?.subscription || null;
    } catch {
      // Fall through to the generic retry path below.
    }

    void warm();
    retryTimer = globalThis.setInterval(() => { void warm(); }, 2000);
    globalThis.addEventListener?.('focus', onVisible);
    globalThis.document?.addEventListener?.('visibilitychange', onVisible);

    return () => {
      disposed = true;
      if (retryTimer !== null) globalThis.clearInterval(retryTimer);
      try { authSubscription?.unsubscribe?.(); } catch {}
      globalThis.removeEventListener?.('focus', onVisible);
      globalThis.document?.removeEventListener?.('visibilitychange', onVisible);
      const current = controllerRef.current;
      controllerRef.current = null;
      current?.dispose?.();
    };
  }, [createController, prewarm]);

  return {
    ...state,
    transcript,
    assistantTranscript,
    prepare,
    enable,
    disable,
    toggle,
    setInputMuted,
    setOutputMuted,
    interruptOutput,
    isLive: true,
  };
}

export default useMascotLiveVoice;
