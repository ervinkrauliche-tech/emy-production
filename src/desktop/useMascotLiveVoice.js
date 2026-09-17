import { useCallback, useEffect, useRef, useState } from 'react';
import { emyApi } from '@/api/emyBackendClient';
import { EMY_CANONICAL_PROVIDER_VOICE } from '@/components/emy/emySpeechHumanizer';
import { createMascotLiveSession } from './mascotLiveSession';

function getLiveVoice() {
  return EMY_CANONICAL_PROVIDER_VOICE;
}

async function createLiveSession(payload) {
  try {
    const { data } = await emyApi.functions.invoke('emy-live-session', payload);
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

  const enable = useCallback(async () => {
    if (controllerRef.current) return true;
    const controller = createController();
    controllerRef.current = controller;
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

  useEffect(() => () => {
    const controller = controllerRef.current;
    controllerRef.current = null;
    controller?.dispose?.();
  }, []);

  return {
    ...state,
    transcript,
    assistantTranscript,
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
