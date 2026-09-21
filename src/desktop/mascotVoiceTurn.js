import { classifyEmyError, getSafeChatErrorMessage } from '../utils/emyErrorMessages.js';

export function normalizeMascotSpeech(value = '') {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function isLikelyMascotVoiceEcho(transcript = '', answer = '') {
  const spoken = normalizeMascotSpeech(transcript);
  const currentAnswer = normalizeMascotSpeech(answer);
  if (!spoken || !currentAnswer) return false;
  // Deliberate stop requests must remain available for barge-in.
  if (/^(?:(?:ei )?emy )?(?:para|pare|pera|espera|calma|para de falar|pare de falar|me escuta)$/.test(spoken)) return false;
  if (/^(emy|ei emy)$/.test(spoken)) return false;
  if (spoken.length >= 8 && currentAnswer.includes(spoken)) return true;
  const spokenWords = spoken.split(' ').filter(word => word.length >= 3);
  if (spokenWords.length < 3) return false;
  const answerWords = new Set(currentAnswer.split(' ').filter(word => word.length >= 3));
  return spokenWords.filter(word => answerWords.has(word)).length / spokenWords.length >= 0.72;
}

// Keep echo evidence until STT delivers its final result. submit() clears the
// visual transcript before onUtterance, so an empty preview must not erase it.
export function createMascotVoiceTurnGuard({ now = Date.now, tailMs = 2500, finalMs = 8000 } = {}) {
  let answer = '';
  let audible = false;
  let endedAt = -Infinity;
  let echoCandidate = null;
  return {
    startAnswer(text) {
      answer = String(text || '');
      audible = true;
      endedAt = -Infinity;
      echoCandidate = null;
    },
    endAnswer() {
      if (audible) endedAt = now();
      audible = false;
    },
    isEcho(text, { final = false } = {}) {
      const clean = normalizeMascotSpeech(text);
      if (!clean) return false;
      const inPlaybackWindow = audible || now() - endedAt <= tailMs;
      const pendingEcho = echoCandidate && now() - echoCandidate.at <= finalMs;
      const ignored = Boolean(
        (inPlaybackWindow && isLikelyMascotVoiceEcho(clean, answer)) ||
        (pendingEcho && isLikelyMascotVoiceEcho(clean, echoCandidate.text))
      );
      if (final) echoCandidate = null;
      else echoCandidate = ignored ? { text: clean, at: now() } : null;
      return ignored;
    },
  };
}

/** @param {unknown} error
 * @param {{voiceActive?: boolean, hasImage?: boolean}} [options] */
export function getMascotSendFailure(error, { voiceActive = false, hasImage = false } = {}) {
  const candidate = error && typeof error === 'object' ? error : {};
  const code = 'code' in candidate ? candidate.code : '';
  const rawMessage = String(candidate?.message || error || '').toLowerCase();
  const type = code === 'main_chat_busy' ? 'main_chat_busy'
    : code === 'main_chat_timeout' ? 'timeout'
      : /failed to fetch|fetch failed|networkerror|network_error|connection/.test(rawMessage)
        ? 'network_error'
        : classifyEmyError(error);
  const retryByVoice = voiceActive && type !== 'auth_expired' && type !== 'usage_blocked';
  const message = type === 'main_chat_busy'
    ? 'O chat principal ainda está respondendo. Aguarde terminar e fale novamente.'
    : type === 'usage_blocked'
      ? 'O limite de uso foi atingido. Confira sua conta no app principal.'
      : getSafeChatErrorMessage({ mode: 'mind', errorType: type, hasImage });
  return { type, message, state: retryByVoice ? 'passive' : 'input', focusInput: !retryByVoice };
}
