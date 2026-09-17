import { useEffect, useRef, useState, useCallback } from 'react';
import { emyApi } from '@/api/emyBackendClient';
import {
  createEmySpeechRecognition,
  requestMicrophoneAccess,
  getMicrophoneErrorMessage,
} from '../components/emy/speechRecognition';
import {
  createMascotMicrophone,
  createMascotSpeechBackend,
  getMascotSpeechErrorReason,
} from './mascotMicrophone';
import {
  createRecordedMascotRecognition,
  mascotAudioBlobToBase64,
} from './mascotRecordedRecognition';

async function transcribeMascotRecording(blob, mimeType) {
  const audioBase64 = await mascotAudioBlobToBase64(blob);
  const { data } = await emyApi.functions.invoke('emy-transcribe', {
    audioBase64,
    mimeType,
  });
  const text = String(data?.text || '').trim();
  if (!text) throw new Error(data?.error || 'transcription-empty');
  return text;
}

export function useMascotMicrophone({ api, blocked, onUtterance, onError, onTranscript, onSpeechStart, assistantSpeaking }) {
  const [microphone, setMicrophone] = useState({ enabled: false, status: 'off' });
  const [transcript, setTranscript] = useState('');
  const controller = useRef(null);
  const callbacks = useRef({ onUtterance, onError, onTranscript, onSpeechStart, assistantSpeaking });
  callbacks.current = { onUtterance, onError, onTranscript, onSpeechStart, assistantSpeaking };

  useEffect(() => {
    const backend = createMascotSpeechBackend({
      api,
      createBrowserRecognition: () => createEmySpeechRecognition({ continuous: true, interimResults: true }),
      createDesktopRecognition: () => createRecordedMascotRecognition({
        transcribe: transcribeMascotRecording,
        isAssistantSpeaking: () => typeof callbacks.current.assistantSpeaking === 'function'
          ? Boolean(callbacks.current.assistantSpeaking())
          : Boolean(callbacks.current.assistantSpeaking),
      }),
      requestBrowserAccess: requestMicrophoneAccess,
    });
    const next = createMascotMicrophone({
      ...backend,
      onUtterance: (text) => callbacks.current.onUtterance(text),
      onChange: setMicrophone,
      onSpeechStart: () => callbacks.current.onSpeechStart?.(),
      onTranscript: (text) => {
        setTranscript(text);
        callbacks.current.onTranscript?.(text);
      },
      onError: (error) => {
        const reason = getMascotSpeechErrorReason(error);
        const message = reason.startsWith('speech-finalization-')
          ? 'Não consegui concluir essa fala. Toque no microfone e repita, ou digite a mensagem.'
          : reason === 'network-retries-exhausted'
            ? 'A conexão do microfone não voltou. Toque no microfone para tentar novamente.'
            : reason === 'transcription_failed' || reason === 'transcription_request_failed'
              ? 'Não consegui transformar sua voz em texto. Toque no microfone e tente novamente.'
              : reason === 'speech-unavailable'
                ? 'Reconhecimento de voz indisponível neste navegador. Use o app desktop da Emy.'
                : `${getMicrophoneErrorMessage(error?.name || reason) || 'Não consegui acessar o microfone.'} (${reason.slice(0, 180)})`;
        callbacks.current.onError(message);
      },
    });
    controller.current = next;
    setMicrophone({ enabled: false, status: 'off' });
    return () => { next.dispose(); controller.current = null; };
  }, [api]);

  useEffect(() => { controller.current?.setBlocked(blocked); }, [api, blocked]);

  const enable = useCallback(() => controller.current?.setEnabled(true), []);
  const disable = useCallback(() => controller.current?.setEnabled(false), []);
  const toggle = useCallback((event) => {
    event?.stopPropagation();
    controller.current?.setEnabled(!microphone.enabled);
  }, [microphone.enabled]);

  return { ...microphone, transcript, enable, toggle, disable };
}
