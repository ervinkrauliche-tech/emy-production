const RECORDING_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm'];

export function chooseMascotRecordingMimeType(MediaRecorderClass = globalThis.MediaRecorder) {
  if (!MediaRecorderClass) return '';
  if (typeof MediaRecorderClass.isTypeSupported !== 'function') return 'audio/webm';
  return RECORDING_MIME_TYPES.find((type) => MediaRecorderClass.isTypeSupported(type)) || '';
}

export async function mascotAudioBlobToBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function createMascotAudioLevelReader(stream, AudioContextClass) {
  if (!AudioContextClass) throw new Error('audio-context-unavailable');
  const context = new AudioContextClass();
  await context.resume?.().catch?.(() => {});
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.18;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    read() {
      analyser.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      return Math.sqrt(energy / samples.length);
    },
    async close() {
      try { source.disconnect(); } catch {}
      try { analyser.disconnect(); } catch {}
    },
  };
}

function getRuntimeAudioContext() {
  return globalThis.AudioContext || globalThis.webkitAudioContext || null;
}

function stopStream(stream) {
  stream?.getTracks?.().forEach((track) => {
    try { track.stop(); } catch {}
  });
}

function normalizeErrorReason(error) {
  return String(error?.code || error?.error || error?.message || error?.name || error || 'recording-failed');
}

export function createRecordedMascotRecognition({
  transcribe,
  mediaDevices = globalThis.navigator?.mediaDevices,
  MediaRecorderClass = globalThis.MediaRecorder,
  AudioContextClass = getRuntimeAudioContext(),
  createLevelReader = createMascotAudioLevelReader,
  createPreviewRecognition = null,
  isAssistantSpeaking = () => false,
  transcribeOnManualStop = false,
  now = Date.now,
  schedule = globalThis.setInterval,
  unschedule = globalThis.clearInterval,
  setDelay = globalThis.setTimeout,
  clearDelay = globalThis.clearTimeout,
} = {}) {
  let stream = null;
  let recorder = null;
  let meter = null;
  let timer = null;
  let chunks = [];
  let startedAt = 0;
  let speechStartedAt = 0;
  let lastVoiceAt = 0;
  let noiseFloor = 0.006;
  let voiceFrames = 0;
  let speechStarted = false;
  let finalizing = false;
  let aborted = false;
  let previewInFlight = false;
  let previewPromise = Promise.resolve();
  let lastPreviewAt = 0;
  let lastPreviewText = '';
  let previewRecognition = null;
  let previewRestartTimer = null;
  let previewFinalPrefix = '';
  let previewSessionFinal = '';
  let fastPreviewAvailable = false;
  let manualStopRequested = false;

  const joinPreviewText = (...parts) => parts
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  const clearPreviewRestart = () => {
    if (previewRestartTimer !== null) clearDelay?.(previewRestartTimer);
    previewRestartTimer = null;
  };

  const stopFastPreview = () => {
    clearPreviewRestart();
    const current = previewRecognition;
    previewRecognition = null;
    if (!current) return;
    current.onstart = current.onresult = current.onerror = current.onend = null;
    try { current.abort?.(); } catch {}
  };

  const emitFastPreview = (text) => {
    const nextText = joinPreviewText(text);
    if (!nextText || nextText === lastPreviewText || aborted || finalizing) return;
    lastPreviewText = nextText;
    const result = [{ transcript: nextText }];
    result.isFinal = false;
    recognition.onresult?.({ results: [result], resultIndex: 0 });
  };

  const startFastPreview = () => {
    if (aborted || finalizing || previewRecognition || typeof createPreviewRecognition !== 'function') return;
    let current;
    try {
      current = createPreviewRecognition();
    } catch {
      fastPreviewAvailable = false;
      return;
    }
    if (!current) {
      fastPreviewAvailable = false;
      return;
    }

    previewRecognition = current;
    previewSessionFinal = '';
    fastPreviewAvailable = true;

    current.onresult = (event) => {
      if (previewRecognition !== current || aborted || finalizing) return;
      let finalText = '';
      let interimText = '';
      for (const item of Array.from(event?.results || [])) {
        const spoken = String(item?.[0]?.transcript || '').trim();
        if (!spoken) continue;
        if (item.isFinal) finalText = joinPreviewText(finalText, spoken);
        else interimText = joinPreviewText(interimText, spoken);
      }
      previewSessionFinal = finalText;
      emitFastPreview(joinPreviewText(previewFinalPrefix, finalText, interimText));
    };

    current.onerror = () => {
      if (previewRecognition !== current) return;
      previewRecognition = null;
      fastPreviewAvailable = false;
      if (!aborted && !finalizing) {
        clearPreviewRestart();
        previewRestartTimer = setDelay?.(() => {
          previewRestartTimer = null;
          startFastPreview();
        }, 180) ?? null;
      }
    };

    current.onend = () => {
      if (previewRecognition !== current) return;
      previewRecognition = null;
      if (previewSessionFinal) {
        previewFinalPrefix = joinPreviewText(previewFinalPrefix, previewSessionFinal);
      }
      previewSessionFinal = '';
      if (!aborted && !finalizing) {
        clearPreviewRestart();
        previewRestartTimer = setDelay?.(() => {
          previewRestartTimer = null;
          startFastPreview();
        }, 120) ?? null;
      }
    };

    try {
      current.start();
    } catch {
      previewRecognition = null;
      fastPreviewAvailable = false;
    }
  };

  const recognition = {
    // A recorded segment is only part of the current user turn. Let the
    // microphone controller keep the final text pending so a following phrase
    // can be appended before the real end-of-turn silence deadline.
    submitOnFinal: false,
    onstart: null,
    onresult: null,
    onerror: null,
    onend: null,
    onspeechstart: null,
    onspeechend: null,

    async start() {
      if (aborted) return;
      if (!mediaDevices?.getUserMedia || !MediaRecorderClass || typeof transcribe !== 'function') {
        recognition.onerror?.({ error: 'audio-capture' });
        return;
      }
      try {
        stream = await mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        if (aborted) { stopStream(stream); return; }

        const mimeType = chooseMascotRecordingMimeType(MediaRecorderClass);
        recorder = new MediaRecorderClass(stream, mimeType ? { mimeType } : undefined);
        const recordingType = recorder?.mimeType || mimeType || 'audio/webm';
        chunks = [];
        const emitInterimPreview = async () => {
          if (previewInFlight || aborted || finalizing || !speechStarted || chunks.length === 0) return;
          previewInFlight = true;
          const previewChunks = [...chunks];
          try {
            const previewBlob = new Blob(previewChunks, { type: recordingType });
            const text = String(await transcribe(previewBlob, recordingType) || '').trim();
            if (!aborted && !finalizing && text && text !== lastPreviewText) {
              lastPreviewText = text;
              const result = [{ transcript: text }];
              result.isFinal = false;
              recognition.onresult?.({ results: [result], resultIndex: 0 });
            }
          } catch {
            // Partial transcription is best-effort; the final pass remains authoritative.
          } finally {
            previewInFlight = false;
          }
        };
        recorder.ondataavailable = (event) => {
          if (!event?.data?.size) return;
          chunks.push(event.data);
          // Keep a generous pre-roll while the level meter warms up so speech that
          // starts immediately after the click is not discarded.
          if (!speechStarted && chunks.length > 16) chunks.splice(0, chunks.length - 16);
        };
        recorder.onerror = (event) => {
          if (!aborted) recognition.onerror?.({ error: normalizeErrorReason(event?.error || event) });
        };

        recorder.onstop = async () => {
          if (timer !== null) { unschedule(timer); timer = null; }
          stopFastPreview();
          await meter?.close?.();
          meter = null;
          stopStream(stream);
          stream = null;
          if (aborted) return;
          await previewPromise.catch(() => {});
          if (aborted) return;
          const shouldTranscribe = speechStarted || (manualStopRequested && transcribeOnManualStop);
          if (!shouldTranscribe || chunks.length === 0) {
            recognition.onend?.();
            return;
          }

          try {
            const type = recordingType;
            const blob = new Blob(chunks, { type });
            chunks = [];
            let finalText = '';
            let finalError = null;
            for (let attempt = 0; attempt < 2; attempt += 1) {
              try {
                finalText = String(await transcribe(blob, type) || '').trim();
                finalError = null;
                break;
              } catch (error) {
                finalError = error;
                if (attempt === 0) {
                  await new Promise((resolve) => globalThis.setTimeout?.(resolve, 350) ?? resolve());
                }
              }
            }
            if (finalError) throw finalError;
            if (aborted) return;
            if (finalText) {
              const result = [{ transcript: finalText }];
              result.isFinal = true;
              recognition.onresult?.({ results: [result], resultIndex: 0 });
            }
            recognition.onend?.();
          } catch (error) {
            if (aborted) return;
            const fallbackText = lastPreviewText || joinPreviewText(previewFinalPrefix, previewSessionFinal);
            if (fallbackText) {
              const result = [{ transcript: fallbackText }];
              result.isFinal = true;
              recognition.onresult?.({ results: [result], resultIndex: 0 });
              recognition.onend?.();
            } else {
              recognition.onerror?.({ error: normalizeErrorReason(error) });
            }
          }
        };

        recorder.start(250);
        startedAt = now();
        speechStartedAt = 0;
        lastVoiceAt = 0;
        voiceFrames = 0;
        speechStarted = false;
        finalizing = false;
        previewInFlight = false;
        previewPromise = Promise.resolve();
        lastPreviewAt = 0;
        lastPreviewText = '';
        manualStopRequested = false;
        previewFinalPrefix = '';
        previewSessionFinal = '';
        fastPreviewAvailable = false;
        recognition.onstart?.();
        startFastPreview();

        // Recording is already active while the analyser initializes. This is
        // important on WebView2 because AudioContext startup can lag behind the
        // microphone device itself.
        meter = await createLevelReader(stream, AudioContextClass);
        if (aborted) {
          await meter?.close?.();
          stopStream(stream);
          return;
        }

        timer = schedule(() => {
          if (aborted || finalizing || !meter) return;
          const current = now();
          const level = meter.read();
          const elapsed = current - startedAt;

          const assistantTalking = !speechStarted && isAssistantSpeaking?.() === true;
          const calibrationCeiling = Math.max(0.012, noiseFloor * 2.0);
          if (!speechStarted && elapsed < 700 && !assistantTalking && level < calibrationCeiling) {
            noiseFloor = Math.max(0.0025, noiseFloor * 0.84 + level * 0.16);
          }
          const threshold = Math.max(0.0065, noiseFloor * 2.0);
          const activeThreshold = assistantTalking ? Math.max(0.035, threshold * 1.6) : threshold;
          const framesNeeded = assistantTalking ? 4 : 2;
          if (level >= activeThreshold) {
            voiceFrames += 1;
            if (voiceFrames >= framesNeeded) {
              lastVoiceAt = current;
              if (!speechStarted) {
                speechStarted = true;
                speechStartedAt = current;
                recognition.onspeechstart?.();
              }
            }
          } else {
            voiceFrames = 0;
          }
          if (
            !fastPreviewAvailable &&
            speechStarted &&
            chunks.length > 0 &&
            !previewInFlight &&
            current - lastPreviewAt >= 500
          ) {
            lastPreviewAt = current;
            previewPromise = emitInterimPreview();
            void previewPromise;
          }
          const stopForSilence = speechStarted && lastVoiceAt > 0 && current - lastVoiceAt >= 2500;
          const stopForLimit = speechStarted && speechStartedAt > 0 && current - speechStartedAt >= 60000;

          if (stopForSilence || stopForLimit) {
            finalizing = true;
            if (speechStarted) recognition.onspeechend?.();
            try {
              if (recorder?.state === 'recording') recorder.stop();
              else recognition.onend?.();
            } catch (error) {
              recognition.onerror?.({ error: normalizeErrorReason(error) });
            }
          }
        }, 80);
      } catch (error) {
        if (!aborted) recognition.onerror?.({ error: normalizeErrorReason(error) });
      }
    },

    stop() {
      if (aborted || finalizing) return;
      manualStopRequested = true;
      finalizing = true;
      if (speechStarted) recognition.onspeechend?.();
      try {
        if (recorder?.state === 'recording') recorder.stop();
        else recognition.onend?.();
      } catch (error) {
        recognition.onerror?.({ error: normalizeErrorReason(error) });
      }
    },
    async abort() {
      aborted = true;
      stopFastPreview();
      if (timer !== null) {
        unschedule(timer);
        timer = null;
      }
      try {
        if (recorder?.state === 'recording') recorder.stop();
      } catch {}
      try { await meter?.close?.(); } catch {}
      meter = null;
      stopStream(stream);
      stream = null;
      chunks = [];
    },
  };

  return recognition;
}
