export function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;

  const runtimeWindow = /** @type {Window & { SpeechRecognition?: any, webkitSpeechRecognition?: any }} */ (window);
  return runtimeWindow.SpeechRecognition || runtimeWindow.webkitSpeechRecognition || null;
}

function isLocalSpeechHost() {
  if (typeof window === 'undefined') return false;

  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

function isNativeAppShell() {
  if (typeof document === 'undefined') return false;

  return document.documentElement.classList.contains('is-capacitor');
}

export function canUseBrowserMicrophone() {
  if (typeof window === 'undefined') return true;

  return window.isSecureContext || isLocalSpeechHost() || isNativeAppShell();
}

export function getMicrophoneErrorMessage(errorName = '') {
  const normalized = String(errorName || '').toLowerCase();

  if (normalized.includes('insecurecontext')) {
    return 'O modo de ligação precisa de uma conexão segura (HTTPS) para acessar o microfone.';
  }

  if (
    normalized.includes('notallowed') ||
    normalized.includes('permission') ||
    normalized.includes('security') ||
    normalized.includes('service-not-allowed')
  ) {
    return 'Permissão de microfone bloqueada. Libere o microfone nas configurações do navegador/app.';
  }

  if (
    normalized.includes('notfound') ||
    normalized.includes('devicesnotfound') ||
    normalized.includes('audio-capture')
  ) {
    return 'Não encontrei um microfone disponível neste dispositivo.';
  }

  if (normalized.includes('notreadable') || normalized.includes('trackstarterror')) {
    return 'Não consegui acessar o microfone. Feche outros apps usando áudio e tente de novo.';
  }

  if (normalized.includes('no-speech')) {
    return 'Não consegui ouvir sua fala. Tente falar mais perto do microfone.';
  }

  if (normalized.includes('network')) {
    return 'Reconhecimento de voz falhou por conexão. Tente novamente.';
  }

  return 'Não consegui usar o microfone agora. Tente novamente.';
}

export async function requestMicrophoneAccess() {
  if (!canUseBrowserMicrophone()) {
    throw new DOMException('insecure microphone context', 'InsecureContextError');
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    return true;
  }

  try {
    if (navigator.permissions?.query) {
      const permission = await navigator.permissions.query({ name: 'microphone' });
      if (permission?.state === 'denied') {
        throw new DOMException('microphone denied', 'NotAllowedError');
      }
    }
  } catch (err) {
    if (err?.name === 'NotAllowedError') throw err;
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
  return true;
}

export function createEmySpeechRecognition({
  lang = 'pt-BR',
  continuous = false,
  interimResults = true,
  maxAlternatives = 1,
} = {}) {
  const SpeechRecognition = getSpeechRecognitionConstructor();

  if (!SpeechRecognition) return null;

  const recognition = new SpeechRecognition();

  recognition.lang = lang;
  recognition.continuous = continuous;
  recognition.interimResults = interimResults;
  recognition.maxAlternatives = maxAlternatives;

  return recognition;
}
