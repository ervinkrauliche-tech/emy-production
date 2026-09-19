const LIVE_INPUT_DELTA = 'session.input_transcript.delta';
const LIVE_OUTPUT_DELTA = 'session.output_transcript.delta';
const LIVE_STARTED = 'session.started';
const LIVE_CLOSED = 'session.closed';
const LIVE_ERROR = 'error';

function joinDelta(current = '', delta = '') {
  return `${String(current || '')}${String(delta || '')}`.replace(/\s+/g, ' ').trimStart();
}

function stopStream(stream) {
  stream?.getTracks?.().forEach((track) => {
    try { track.stop(); } catch {}
  });
}

function waitForIceGatheringComplete(pc, timeoutMs = 1800) {
  if (!pc || pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      pc.removeEventListener?.('icegatheringstatechange', onChange);
      resolve();
    };
    const onChange = () => { if (pc.iceGatheringState === 'complete') finish(); };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener?.('icegatheringstatechange', onChange);
  });
}

async function createAudioMeter(stream, AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext) {
  if (!AudioContextClass) return null;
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
      try { await context.close?.(); } catch {}
    },
  };
}

function makeId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function createMascotLiveSession({
  createSession,
  getHistory = () => [],
  getInstructions = () => '',
  getVoice = () => 'shimmer',
  onStatus,
  onUserSpeechStart,
  onUserSpeechEnd,
  onUserTranscript,
  onUserFinal,
  onAssistantTranscript,
  onAssistantFinal,
  onBargeIn,
  onError,
  mediaDevices = globalThis.navigator?.mediaDevices,
  RTCPeerConnectionClass = globalThis.RTCPeerConnection,
  AudioClass = globalThis.Audio,
  createMeter = createAudioMeter,
  now = Date.now,
  schedule = globalThis.setInterval,
  unschedule = globalThis.clearInterval,
  setDelay = globalThis.setTimeout,
  clearDelay = globalThis.clearTimeout,
} = {}) {
  let enabled = false;
  let status = 'off';
  let pc = null;
  let stream = null;
  let dataChannel = null;
  let remoteAudio = null;
  let meter = null;
  let meterTimer = null;
  let assistantFinalizeTimer = null;
  let userTurnId = '';
  let assistantTurnId = '';
  let userText = '';
  let assistantText = '';
  let userSpeaking = false;
  let assistantSpeaking = false;
  let lastVoiceAt = 0;
  let voiceFrames = 0;
  let noiseFloor = 0.006;
  let outputMutedByUser = false;
  let outputMutedForBargeIn = false;
  let disposed = false;

  const report = (next) => {
    status = next;
    onStatus?.({ enabled, status });
  };

  const clearAssistantFinalize = () => {
    if (assistantFinalizeTimer != null) clearDelay(assistantFinalizeTimer);
    assistantFinalizeTimer = null;
  };

  const syncRemoteMute = () => {
    if (!remoteAudio) return;
    remoteAudio.muted = Boolean(outputMutedByUser || outputMutedForBargeIn);
  };

  const finalizeUser = () => {
    const text = String(userText || '').trim();
    if (!text) return;
    onUserFinal?.({ turnId: userTurnId || makeId('live_user'), text });
  };

  const finalizeAssistant = ({ interrupted = false } = {}) => {
    clearAssistantFinalize();
    const text = String(assistantText || '').trim();
    if (text) {
      onAssistantFinal?.({
        turnId: assistantTurnId || makeId('live_assistant'),
        text,
        interrupted,
      });
    }
    assistantSpeaking = false;
    assistantText = '';
    assistantTurnId = '';
    if (!disposed && enabled) report('listening');
  };

  const armAssistantFinalize = () => {
    clearAssistantFinalize();
    assistantFinalizeTimer = setDelay(() => {
      assistantFinalizeTimer = null;
      finalizeAssistant();
    }, 1800);
  };

  const beginUserTurn = () => {
    if (!userTurnId) userTurnId = makeId('live_user');
    if (assistantSpeaking) {
      outputMutedForBargeIn = true;
      syncRemoteMute();
      onBargeIn?.({ assistantTurnId, assistantText });
      finalizeAssistant({ interrupted: true });
    }
    onUserSpeechStart?.({ turnId: userTurnId });
  };

  const handleUserDelta = (delta) => {
    const cleanDelta = String(delta || '');
    if (!cleanDelta) return;
    if (!userTurnId) beginUserTurn();
    userText = joinDelta(userText, cleanDelta);
    onUserTranscript?.({ turnId: userTurnId, text: userText, delta: cleanDelta });
  };

  const beginAssistantTurn = () => {
    finalizeUser();
    assistantTurnId = makeId('live_assistant');
    assistantText = '';
    assistantSpeaking = true;
    userText = '';
    userTurnId = '';
    outputMutedForBargeIn = false;
    syncRemoteMute();
    report('speaking');
  };

  const handleAssistantDelta = (delta) => {
    const cleanDelta = String(delta || '');
    if (!cleanDelta) return;
    if (!assistantSpeaking) beginAssistantTurn();
    assistantText = joinDelta(assistantText, cleanDelta);
    onAssistantTranscript?.({ turnId: assistantTurnId, text: assistantText, delta: cleanDelta });
    armAssistantFinalize();
  };

  const handleServerEvent = (event) => {
    const type = String(event?.type || '');
    if (type === LIVE_STARTED || type === 'session.updated') {
      report('listening');
      return;
    }
    if (type === LIVE_INPUT_DELTA) {
      handleUserDelta(event?.delta);
      return;
    }
    if (type === LIVE_OUTPUT_DELTA) {
      handleAssistantDelta(event?.delta);
      return;
    }
    if (type === LIVE_CLOSED) {
      report('off');
      return;
    }
    if (type === LIVE_ERROR) {
      const message = String(event?.error?.message || event?.error?.code || 'live_error');
      onError?.(new Error(message));
    }
  };

  const handleDataMessage = (message) => {
    try {
      const event = JSON.parse(String(message?.data || ''));
      handleServerEvent(event);
    } catch (error) {
      onError?.(error);
    }
  };

  const stopMeter = async () => {
    if (meterTimer != null) unschedule(meterTimer);
    meterTimer = null;
    try { await meter?.close?.(); } catch {}
    meter = null;
  };

  const startMeter = async () => {
    meter = await createMeter(stream).catch(() => null);
    if (!meter) return;
    let startedAt = now();
    meterTimer = schedule(() => {
      if (!enabled || disposed || !meter) return;
      const current = now();
      const level = meter.read();
      if (!userSpeaking && !assistantSpeaking && current - startedAt < 800) {
        noiseFloor = Math.max(0.0025, noiseFloor * 0.84 + level * 0.16);
      }
      const threshold = Math.max(0.0065, noiseFloor * 2.0);
      const activeThreshold = assistantSpeaking ? Math.max(0.032, threshold * 2.0) : threshold;
      const framesNeeded = assistantSpeaking ? 4 : 2;
      if (level >= activeThreshold) {
        voiceFrames += 1;
        lastVoiceAt = current;
        if (!userSpeaking && voiceFrames >= framesNeeded) {
          userSpeaking = true;
          beginUserTurn();
        }
      } else {
        voiceFrames = 0;
      }
      if (userSpeaking && lastVoiceAt > 0 && current - lastVoiceAt >= 1200) {
        userSpeaking = false;
        onUserSpeechEnd?.({ turnId: userTurnId, text: userText });
      }
    }, 60);
  };

  const close = async ({ silent = false } = {}) => {
    enabled = false;
    clearAssistantFinalize();
    await stopMeter();
    try { dataChannel?.close?.(); } catch {}
    dataChannel = null;
    try { pc?.close?.(); } catch {}
    pc = null;
    stopStream(stream);
    stream = null;
    if (remoteAudio) {
      try { remoteAudio.pause?.(); } catch {}
      remoteAudio.srcObject = null;
    }
    remoteAudio = null;
    userSpeaking = false;
    assistantSpeaking = false;
    userText = '';
    assistantText = '';
    userTurnId = '';
    assistantTurnId = '';
    outputMutedForBargeIn = false;
    if (!silent) report('off');
  };

  const start = async () => {
    if (disposed || enabled) return;
    if (!mediaDevices?.getUserMedia || !RTCPeerConnectionClass || typeof createSession !== 'function') {
      throw new Error('live_voice_unavailable');
    }
    enabled = true;
    report('connecting');

    try {
      stream = await mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      if (!enabled || disposed) { stopStream(stream); return; }

      pc = new RTCPeerConnectionClass();
      remoteAudio = new AudioClass();
      remoteAudio.autoplay = true;
      remoteAudio.playsInline = true;
      // Prime the audio element while the call is still inside the user's tap
      // gesture. iOS/Android browsers may otherwise block the later WebRTC
      // remote stream playback even though autoplay is set.
      remoteAudio.muted = true;
      try { await remoteAudio.play?.(); } catch {}
      remoteAudio.muted = false;
      syncRemoteMute();
      pc.ontrack = (event) => {
        const [remoteStream] = event.streams || [];
        if (remoteStream) remoteAudio.srcObject = remoteStream;
        remoteAudio.play?.().catch?.(() => {});
      };

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      dataChannel = pc.createDataChannel('oai-events');
      dataChannel.onmessage = handleDataMessage;
      dataChannel.onerror = () => onError?.(new Error('live_data_channel_error'));
      dataChannel.onclose = () => { if (enabled && !disposed) report('reconnecting'); };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGatheringComplete(pc);
      const rawLocalSdp = String(pc.localDescription?.sdp || offer?.sdp || '');
      if (!rawLocalSdp.trim()) throw new Error('live_sdp_offer_missing');
      const localSdp = rawLocalSdp.replace(/\r?\n/g, '\r\n').replace(/(?:\r\n)*$/, '\r\n');

      const result = await createSession({
        sdp: localSdp,
        voice: getVoice(),
        instructions: getInstructions(),
        history: getHistory(),
      });
      if (!enabled || disposed) return;
      const rawAnswerSdp = String(result?.sdp || '');
      if (!rawAnswerSdp.trim()) throw new Error('live_sdp_answer_missing');
      const answerSdp = rawAnswerSdp.replace(/\r?\n/g, '\r\n').replace(/(?:\r\n)*$/, '\r\n');
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
      await startMeter();
      report('starting');
    } catch (error) {
      await close({ silent: true });
      onError?.(error);
      throw error;
    }
  };

  return {
    start,
    stop: () => close(),
    setInputMuted(value) {
      const muted = Boolean(value);
      stream?.getAudioTracks?.().forEach((track) => { track.enabled = !muted; });
      if (muted) {
        userSpeaking = false;
        voiceFrames = 0;
      }
    },
    setOutputMuted(value) {
      outputMutedByUser = Boolean(value);
      syncRemoteMute();
    },
    interruptOutput() {
      if (!assistantSpeaking) return;
      outputMutedForBargeIn = true;
      syncRemoteMute();
      finalizeAssistant({ interrupted: true });
    },
    getState() {
      return { enabled, status, userText, assistantText, userSpeaking, assistantSpeaking };
    },
    dispose() {
      disposed = true;
      return close({ silent: true });
    },
  };
}

export const MASCOT_LIVE_EVENT_TYPES = Object.freeze({
  INPUT_DELTA: LIVE_INPUT_DELTA,
  OUTPUT_DELTA: LIVE_OUTPUT_DELTA,
  STARTED: LIVE_STARTED,
  CLOSED: LIVE_CLOSED,
});
