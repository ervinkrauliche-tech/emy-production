export function createMascotSpeechBackend({ api, createBrowserRecognition, createDesktopRecognition, requestBrowserAccess }) {
  const useDesktopRecognition = Boolean(api && createDesktopRecognition);
  return {
    createRecognition: () => useDesktopRecognition ? createDesktopRecognition() : createBrowserRecognition(),
    // The desktop recorder opens getUserMedia itself. Do not pre-open and close
    // the microphone first, otherwise WebView2 pays the device warm-up twice
    // and the first seconds of speech can be lost.
    requestAccess: async () => {
      if (!useDesktopRecognition) await requestBrowserAccess();
    },
  };
}

export function getMascotSpeechErrorReason(error) {
  if (typeof error === 'string') return error;
  return String(error?.message || error?.error || error?.name || 'unknown-microphone-error');
}

export { isExplicitResearchRequest } from '../utils/emyToolIntent.js';

export function isExplicitScreenRequest(transcript = '') {
  const normalized = String(transcript).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const text = normalized
    .replace(/^(?:(?:\[[^\]]+\])\s*)+/g, '')
    .replace(/^(?:(?:ahn+|ah+|hmm+|hm+|huh+|ei|entao|tipo|bom|bem|pera(?:\s+ai|i)?)[\s,.:;!?-]*)+/g, '')
    .trim();
  // Screen access requires a request that clearly asks Emy to inspect what is visible now.
  if (/\b(nao|nunca|jamais|sem|pare|para de|deixe de|evite|cancel[ae])\b/.test(text)) return false;
  if (/\b(ele|ela|alguem) (disse|pediu|falou)\b|\b(se eu|quando eu|como (eu |posso )?|exemplo|hipoteticamente)\b/.test(text)) return false;

  const screen = '(?:tela|monitor|desktop|computador|pc|imagem|foto|print)';
  const look = '(?:olh(?:a|e|ar|asse)|vej(?:a|e)|ver|ve|observ(?:a|e|ar)|analis(?:a|e|ar)|conf(?:ira|ere|erir)|captur(?:a|e|ar)|fotograf(?:a|e|ar)|mostr(?:a|e|ar))';
  const prefix = '^(?:(?:oi|ola|emy|emi|eme|m|por favor)[, :]*\\s*)*'
    + '(?:(?:voce )?(?:pode|poderia|consegue|conseguiria|tem como) |(?:eu )?(?:quero|queria|preciso|gostaria) (?:que (?:voce )?)?)?';

  const directScreenRequest = new RegExp(`${prefix}${look}\\b[^.!?]{0,95}\\b${screen}\\b`).test(text);
  const takeALookRequest = new RegExp(`${prefix}(?:da|de|dar) uma olhada\\b[^.!?]{0,95}\\b${screen}\\b`).test(text);
  const explainScreenRequest = new RegExp(`${prefix}(?:o que|oque|me (?:explica|explique|diz|diga|mostra|mostre))\\b[^.!?]{0,80}\\b(?:na|nessa|nesta|minha|da minha|do meu) ${screen}\\b`).test(text);
  const captureRequest = new RegExp(`${prefix}(?:tir[ae]|mande|manda|envie|envia)\\b[^.!?]{0,40}\\b(?:print|captura|foto)\\b[^.!?]{0,30}\\b${screen}\\b`).test(text);

  // Natural deictic requests still count as explicit when the user directly tells Emy to look at
  // something currently visible, even if speech recognition omits the word "tela".
  const deicticLookRequest = new RegExp(
    `${prefix}(?:${look}|(?:da|de|dar) uma olhada)\\b[^.!?]{0,55}\\b(?:isso(?: aqui)?|aqui|esse erro|essa mensagem|essa janela|esse botao|essa opcao|o que (?:apareceu|esta aparecendo|ta aparecendo))\\b`,
  ).test(text);
  const uiQuestionRequest = new RegExp(
    `${prefix}(?:onde (?:eu )?(?:clico|aperto)|qual (?:botao|opcao) (?:eu )?(?:clico|aperto|escolho))\\b[^.!?]{0,35}\\b(?:aqui|agora|nessa tela|nesta tela)\\b`,
  ).test(text);

  return directScreenRequest || takeALookRequest || explainScreenRequest || captureRequest
    || deicticLookRequest || uiQuestionRequest;
}

export function createMascotMicrophone({
  createRecognition,
  requestAccess,
  onUtterance,
  onChange,
  onError,
  onTranscript,
  onSpeechStart,
  schedule = setTimeout,
  unschedule = clearTimeout,
  now = Date.now,
}) {
  const silenceMs = 1800;
  const networkRetryDelays = [500, 1000, 2000, 4000, 8000];
  let enabled = false;
  let blocked = false;
  let disposed = false;
  let permissionReady = false;
  let generation = 0;
  let session = null;
  let restartTimer = null;
  let silenceTimer = null;
  let finalizationTimer = null;
  let finalPrefix = '';
  let needsContinuation = false;
  let networkFailures = 0;
  let rapidEnds = 0;
  const join = (...parts) => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  const canListen = () => enabled && permissionReady && !blocked && !disposed;
  const report = (status) => { if (!disposed) onChange?.({ enabled, status }); };
  const clearRestart = () => {
    if (restartTimer !== null) unschedule(restartTimer);
    restartTimer = null;
  };
  const clearSilence = () => {
    if (silenceTimer !== null) unschedule(silenceTimer);
    silenceTimer = null;
  };
  const clearFinalization = () => {
    if (finalizationTimer !== null) unschedule(finalizationTimer);
    finalizationTimer = null;
  };
  const detachSession = ({ abort = true } = {}) => {
    clearFinalization();
    const old = session;
    session = null;
    if (!old) return;
    const recognition = old.recognition;
    recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null;
    recognition.onspeechstart = recognition.onspeechend = null;
    if (abort) {
      try { Promise.resolve(recognition.abort()).catch(() => {}); } catch {}
    }
  };
  const resetTurn = () => {
    clearSilence();
    finalPrefix = '';
    needsContinuation = false;
    onTranscript?.('');
  };
  const stopSession = () => {
    clearRestart();
    detachSession();
    resetTurn();
  };
  const fail = (error) => {
    enabled = false;
    permissionReady = false;
    generation += 1;
    stopSession();
    report('off');
    if (!disposed) onError?.(error);
  };
  const queue = (delay = 160, status = 'starting') => {
    clearRestart();
    if (!canListen()) return;
    report(status);
    const version = generation;
    restartTimer = schedule(() => {
      restartTimer = null;
      if (version === generation && canListen()) start();
    }, delay);
  };
  const submit = () => {
    silenceTimer = null;
    if (!canListen() || needsContinuation || session?.interimText || session?.speechActive) return;
    const text = join(finalPrefix, session?.finalText);
    if (!text) return;
    stopSession();
    queue();
    const version = generation;
    // Listening may resume while the answer is pending so barge-in remains available.
    Promise.resolve().then(() => onUtterance(text)).catch((error) => {
      if (!disposed && generation === version) onError?.(error);
    });
  };
  const armSilence = () => {
    clearSilence();
    if (!canListen() || needsContinuation || session?.interimText || session?.speechActive) return;
    if (join(finalPrefix, session?.finalText)) silenceTimer = schedule(submit, silenceMs);
  };
  // Flush stale interim audio, but submit only a provider-confirmed final result.
  const armFinalization = (current, delay = 6000) => {
    if (session !== current || !canListen() || current.finishing) return;
    clearFinalization();
    if (!current.interimText) return;
    finalizationTimer = schedule(() => {
      finalizationTimer = null;
      if (session !== current || !canListen() || !current.interimText) return;
      current.finishing = true;
      clearSilence();
      report('finalizing');
      finalizationTimer = schedule(() => {
        finalizationTimer = null;
        if (session === current && canListen()) fail(new Error('speech-finalization-timeout'));
      }, 5000);
      // Native recognition has no browser stop(); still bound its missing-final wait.
      if (typeof current.recognition.stop === 'function') {
        try {
          Promise.resolve(current.recognition.stop()).catch(error => recover(current, error));
        } catch (error) { recover(current, error); }
      }
    }, delay);
  };
  const archiveFinal = (current) => {
    finalPrefix = join(finalPrefix, current.finalText);
    if (current.interimText) {
      // Never promote an interrupted interim guess into a submitted message/screenshot request.
      needsContinuation = true;
      clearSilence();
    }
  };
  const recover = (current, error) => {
    if (session !== current || !canListen()) return;
    const reason = getMascotSpeechErrorReason(error).toLowerCase();
    if (reason === 'no-speech') {
      archiveFinal(current);
      detachSession();
      networkFailures = 0;
      if (!finalPrefix) onTranscript?.('');
      queue(250);
      return;
    }
    if (reason === 'network') {
      archiveFinal(current);
      // A disconnection is not evidence that the user finished their sentence.
      needsContinuation = Boolean(finalPrefix) || needsContinuation;
      clearSilence();
      detachSession();
      if (!finalPrefix) onTranscript?.('');
      const delay = networkRetryDelays[networkFailures++];
      if (delay === undefined) {
        fail(new Error('network-retries-exhausted'));
      } else {
        queue(delay, 'reconnecting');
      }
      return;
    }
    if (reason === 'transcription-empty') {
      detachSession();
      resetTurn();
      networkFailures = 0;
      queue(250);
      return;
    }
    if (/(server|timeout|rate|fetch|transcription|network_error)/.test(reason)) {
      // A voice call should recover from brief transcription/backend hiccups
      // without flashing a microphone failure. Escalate only after repeats.
      detachSession();
      resetTurn();
      const retryIndex = Math.min(networkFailures++, networkRetryDelays.length - 1);
      const delay = networkRetryDelays[retryIndex] ?? 8000;
      if (!disposed && networkFailures >= 3) onError?.(error);
      queue(delay, 'reconnecting');
      return;
    }
    // Permission denial and real hardware failures remain fatal until the user retries.
    fail(error);
  };
  const start = () => {
    if (!canListen() || session) return;
    let recognition;
    try { recognition = createRecognition(); } catch (error) { fail(error); return; }
    if (!recognition) { fail(new Error('speech-unavailable')); return; }
    const current = { recognition, finalText: '', interimText: '', speechActive: false, finishing: false, startedAt: now() };
    session = current;
    report('starting');
    recognition.onstart = () => { if (session === current && canListen()) report('listening'); };
    recognition.onspeechstart = () => {
      if (session !== current || !canListen()) return;
      current.speechActive = true;
      clearSilence();
      onSpeechStart?.();
      armFinalization(current);
    };
    recognition.onspeechend = () => {
      if (session !== current || !canListen()) return;
      current.speechActive = false;
      if (current.interimText) armFinalization(current, silenceMs);
      else if (silenceTimer === null) armSilence();
    };
    recognition.onresult = (event) => {
      if (session !== current || !canListen()) return;
      const results = Array.from(event.results || []);
      const nextFinal = join(...results.filter(result => result.isFinal).map(result => result[0]?.transcript));
      const nextInterim = join(...results.filter(result => !result.isFinal).map(result => result[0]?.transcript));
      // Repeated provider events are not additional speech and must not extend the turn.
      if (nextFinal === current.finalText && nextInterim === current.interimText) return;
      current.finalText = nextFinal;
      current.interimText = nextInterim;
      // Continuous speechstart may cover the whole session. A new final segment can
      // arm inactivity without speechend; subsequent words/speechstart cancel it again.
      if (current.finalText && !current.interimText) current.speechActive = false;
      if (current.finalText || current.interimText) {
        networkFailures = 0;
        rapidEnds = 0;
        needsContinuation = false;
      }
      onTranscript?.(join(finalPrefix, current.finalText, current.interimText));
      if (current.interimText) {
        armFinalization(current);
      } else {
        clearFinalization();
        if (current.finalText && current.recognition.submitOnFinal === true) {
          clearSilence();
          silenceTimer = schedule(submit, 0);
        } else {
          armSilence();
        }
      }
    };
    recognition.onerror = (event) => recover(current, event.error || event);
    recognition.onend = () => {
      if (session !== current || !canListen()) return;
      if (current.finishing && current.interimText) {
        fail(new Error('speech-finalization-no-result'));
        return;
      }
      archiveFinal(current);
      detachSession({ abort: false });
      if (!finalPrefix) onTranscript?.('');
      if (!current.finalText && !current.interimText && now() - current.startedAt < 2000) rapidEnds++;
      else rapidEnds = 0;
      // Keep the existing silence deadline; restarting STT must not submit or lose the turn.
      if (silenceTimer === null && !needsContinuation && finalPrefix) armSilence();
      queue(Math.min(2000, 160 * (1 + rapidEnds)));
    };
    try {
      Promise.resolve(recognition.start()).catch((error) => recover(current, error));
    } catch (error) { recover(current, error); }
  };
  return {
    async setEnabled(value) {
      if (disposed || enabled === Boolean(value)) return;
      enabled = Boolean(value);
      const version = ++generation;
      stopSession();
      permissionReady = false;
      networkFailures = 0;
      rapidEnds = 0;
      if (!enabled) { report('off'); return; }
      report('starting');
      try {
        await requestAccess();
        if (disposed || !enabled || generation !== version) return;
        permissionReady = true;
        if (blocked) report('paused');
        else start();
      } catch (error) {
        if (!disposed && generation === version) fail(error);
      }
    },
    setBlocked(value) {
      blocked = Boolean(value);
      if (blocked) { stopSession(); if (enabled) report('paused'); }
      else if (canListen() && !session && restartTimer === null) queue();
    },
    dispose() {
      disposed = true;
      enabled = false;
      generation += 1;
      stopSession();
    },
  };
}

export function createNativeMascotRecognition(api) {
  const sessionId = `speech_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  let cancelled = false;
  let unlisten = null;
  let unlistenPartial = null;
  let invoked = false;
  let speechStarted = false;
  const recognition = {
    submitOnFinal: true,
    onstart: null, onresult: null, onerror: null, onend: null,
    onspeechstart: null, onspeechend: null,
    async start() {
      try {
        unlisten = await api.eventApi.listen('emy:mascot-speech-started', ({ payload }) => {
          if (!cancelled && payload === sessionId) recognition.onstart?.();
        });
        if (cancelled) return;
        unlistenPartial = await api.eventApi.listen('emy:mascot-speech-partial', ({ payload }) => {
          if (cancelled || payload?.sessionId !== sessionId) return;
          if (!speechStarted) {
            speechStarted = true;
            recognition.onspeechstart?.();
          }
          const result = [{ transcript: payload.text }];
          result.isFinal = false;
          recognition.onresult?.({ results: [result], resultIndex: 0 });
        });
        if (cancelled) return;
        invoked = true;
        const text = await api.coreApi.invoke('recognize_mascot_speech', { sessionId });
        if (cancelled) return;
        if (text) {
          if (!speechStarted) {
            speechStarted = true;
            recognition.onspeechstart?.();
          }
          recognition.onspeechend?.();
          const result = [{ transcript: text }];
          result.isFinal = true;
          recognition.onresult?.({ results: [result], resultIndex: 0 });
        }
        recognition.onend?.();
      } catch (error) {
        if (!cancelled) recognition.onerror?.({ error: getMascotSpeechErrorReason(error) });
      } finally {
        unlisten?.(); unlisten = null;
        unlistenPartial?.(); unlistenPartial = null;
      }
    },
    async abort() {
      cancelled = true;
      unlisten?.();
      unlisten = null;
      unlistenPartial?.();
      unlistenPartial = null;
      if (invoked) await api.coreApi.invoke('stop_mascot_speech', { sessionId }).catch(() => {});
    },
  };
  return recognition;
}
