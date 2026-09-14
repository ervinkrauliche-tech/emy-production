export const DESKTOP_MASCOT_SEND_EVENT = 'emy:desktop-mascot-send';
export const DESKTOP_MASCOT_SEND_ACK_EVENT = 'emy:desktop-mascot-send-ack';
export const DESKTOP_MASCOT_SEND_RESULT_EVENT = 'emy:desktop-mascot-send-result';
export const DESKTOP_MASCOT_CANCEL_EVENT = 'emy:desktop-mascot-cancel';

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
    if (!ack.accepted) throw new Error('A Emy ja esta respondendo no chat principal.');

    const result = await resultWait.promise;
    signal.throwIfAborted();
    if (!result?.ok) throw new Error(result?.error || 'A janela principal nao respondeu.');
    return result;
  } finally {
    abortWait();
    signal.removeEventListener('abort', abortWait);
  }
}

export const DESKTOP_MASCOT_COMPACT_REPLY_INSTRUCTION =
  'Instrucao do Modo Mascote desktop: responda curto, em ate 2 frases ou cerca de 420 caracteres. Se precisar desenvolver mais, convide o usuario a continuar pelo chat principal.';

export function buildDesktopMascotPrompt(text = '', { hasScreen = false } = {}) {
  return [
    String(text || '').trim(),
    hasScreen ? 'A captura atual da tela do usuario foi anexada como imagem.' : '',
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
