export const DESKTOP_MASCOT_SEND_EVENT = 'emy:desktop-mascot-send';
export const DESKTOP_MASCOT_SEND_ACK_EVENT = 'emy:desktop-mascot-send-ack';
export const DESKTOP_MASCOT_SEND_RESULT_EVENT = 'emy:desktop-mascot-send-result';
export const DESKTOP_MASCOT_CANCEL_EVENT = 'emy:desktop-mascot-cancel';
export const DESKTOP_MASCOT_VOICE_PREVIEW_EVENT = 'emy:desktop-mascot-voice-preview';
export const DESKTOP_MASCOT_ASSISTANT_REVEAL_EVENT = 'emy:desktop-mascot-assistant-reveal';
export const DESKTOP_MASCOT_LIVE_TURN_EVENT = 'emy:desktop-mascot-live-turn';
export const DESKTOP_MASCOT_PUSH_ASSISTANT_EVENT = 'emy:desktop-mascot-push-assistant';
export const DESKTOP_MASCOT_PUSH_USER_EVENT = 'emy:desktop-mascot-push-user';
export const DESKTOP_MASCOT_MIC_COMMAND_EVENT = 'emy:desktop-mascot-mic-command';
export const DESKTOP_MASCOT_MIC_STATE_EVENT = 'emy:desktop-mascot-mic-state';
export const DESKTOP_MASCOT_MIC_TRANSCRIPT_EVENT = 'emy:desktop-mascot-mic-transcript';
export const DESKTOP_MASCOT_BROADCAST_CHANNEL = 'emy-desktop-mascot-sync-v1';

function waitForMascotEvent(api, eventName, requestId, timeoutMs, signal) {
  let settle;
  let settled = false;
  let unlisten;
  const promise = new Promise((resolve) => { settle = resolve; });
  const finish = (value) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
    unlisten?.();
    settle(value);
  };
  const onAbort = () => finish(null);
  const timer = setTimeout(onAbort, timeoutMs);
  signal.addEventListener('abort', onAbort, { once: true });
  if (signal.aborted) onAbort();

  const ready = settled ? Promise.resolve() : api.eventApi.listen(eventName, (event) => {
    if (event?.payload?.requestId === requestId) finish(event.payload);
  }).then((cleanup) => {
    unlisten = cleanup;
    if (settled) unlisten();
  }).catch(() => finish(null));

  return { promise, ready };
}

export async function sendQuestionThroughMainApp(api, text, imageData, { requestId, signal }) {
  signal.throwIfAborted();
  if (!api?.eventApi?.emit || !api?.eventApi?.listen) return null;

  const waitController = new AbortController();
  const abortWait = () => waitController.abort();
  signal.addEventListener('abort', abortWait, { once: true });
  const ackWait = waitForMascotEvent(api, DESKTOP_MASCOT_SEND_ACK_EVENT, requestId, 1400, waitController.signal);
  const resultWait = waitForMascotEvent(api, DESKTOP_MASCOT_SEND_RESULT_EVENT, requestId, 70000, waitController.signal);

  try {
    await Promise.all([ackWait.ready, resultWait.ready]);
    signal.throwIfAborted();
    await api.eventApi.emit(DESKTOP_MASCOT_SEND_EVENT, {
      requestId, text, imageBase64: imageData?.imageBase64 || '', source: 'desktop_mascot',
    });
    const ack = await ackWait.promise;
    signal.throwIfAborted();
    if (!ack) return null;
    if (!ack.accepted) {
      throw Object.assign(new Error('A Emy ja esta respondendo no chat principal.'), { code: 'main_chat_busy' });
    }

    const result = await resultWait.promise;
    signal.throwIfAborted();
    if (!result) {
      throw Object.assign(new Error('A janela principal nao respondeu.'), { code: 'main_chat_timeout' });
    }
    if (!result.ok) {
      throw Object.assign(new Error(result.error || 'A janela principal nao respondeu.'), {
        code: result.errorCode || 'main_chat_failed',
        status: Number.isInteger(result.status) ? result.status : undefined,
      });
    }
    return result;
  } finally {
    abortWait();
    signal.removeEventListener('abort', abortWait);
  }
}

export const DESKTOP_MASCOT_COMPACT_REPLY_INSTRUCTION =
  'Instrucao do Modo Mascote desktop: responda em ate 2 frases curtas e no maximo 260 caracteres. Se precisar desenvolver mais, convide o usuario a continuar pelo chat principal.';

export function buildDesktopMascotPrompt(text = '', { hasScreen = false } = {}) {
  return [
    String(text || '').trim(),
    'Voce e a Emy, a IA do aplicativo. A voz e apenas uma forma de interagir; nunca se descreva como "so uma voz" ou "apenas uma voz".',
    hasScreen
      ? 'CAPACIDADE VISUAL ATIVA NESTE TURNO: uma captura REAL e atual do monitor do usuario esta anexada como imagem nesta mesma mensagem. Voce recebeu essa imagem e pode analisa-la. Descreva ou responda usando o que estiver realmente visivel. Nao diga que nao consegue ver a tela, que nao recebeu imagem ou que nao tem acesso visual enquanto esta captura estiver anexada. Nao invente alem do que a imagem mostra.'
      : '',
    DESKTOP_MASCOT_COMPACT_REPLY_INSTRUCTION,
  ].filter(Boolean).join('\n\n');
}

export function buildDesktopMascotPersonalization(personalization = {}) {
  return {
    ...(personalization && typeof personalization === 'object' ? personalization : {}),
    responseLength: 'quick',
    avoidLongTexts: true,
  };
}

