import { observeEmyAudioElement } from '../components/emy/emyLipSync.js';
import { OpenAILiveWebRTC } from 'openai/live/webrtc';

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
  RTCPeerConnectionClass = null,
  createWebRTCTransport = () => new OpenAILiveWebRTC(),
  AudioClass = globalThis.Audio,
  createMeter = createAudioMeter,
  observeOutputAudio = observeEmyAudioElement,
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
  let liveTransport = null;
  let liveAudioSender = null;
  let livePreparePromise = null;
  let unsubscribeLiveEvents = null;
  let unsubscribeConnectionEvents = null;
  let remoteAudio = null;
  let detachOutputLipSync = null;
  let playbackClosing = false;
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
    // A prepared-but-not-activated call must stay silent until the user
    // explicitly turns the microphone/call on.
    remoteAudio.muted = Boolean(!enabled || outputMutedByUser || outputMutedForBargeIn);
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
      report(enabled ? 'listening' : 'ready');
      return;
    }
    if (type === LIVE_INPUT_DELTA) {
      if (enabled) handleUserDelta(event?.delta);
      return;
    }
    if (type === LIVE_OUTPUT_DELTA) {
      if (enabled) handleAssistantDelta(event?.delta);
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
      // Echo cancellation already removes most of Emy's speaker output. Keep a
      // modest extra threshold during playback so a normal user voice can barge in
      // quickly instead of requiring a loud phrase.
      const activeThreshold = assistantSpeaking ? Math.max(0.015, threshold * 1.2) : threshold;
      const framesNeeded = assistantSpeaking ? 2 : 2;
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

  const normalizeLiveAnswerSdp = (value) => {
    const rawAnswer = String(value || '');
    if (!rawAnswer.trim()) throw new Error('live_sdp_answer_missing');
    return rawAnswer
      .replace(/\\r\\n/g, '\n')
      .replace(/\\n/g, '\n')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\n/g, '\r\n')
      .replace(/(?:\r\n)*$/, '\r\n');
  };

  const ensureRemoteAudio = () => {
    if (remoteAudio) return;
    remoteAudio = new AudioClass();
    remoteAudio.autoplay = true;
    remoteAudio.playsInline = true;
    remoteAudio.muted = true;
    try { void remoteAudio.play?.().catch?.(() => {}); } catch {}
    syncRemoteMute();
  };

  const attachRemoteTrack = (event) => {
    if (disposed || playbackClosing || !pc) return;
    ensureRemoteAudio();
    const [remoteStream] = event?.streams || [];
    if (remoteStream) {
      detachOutputLipSync?.();
      remoteAudio.srcObject = remoteStream;
      detachOutputLipSync = observeOutputAudio(remoteAudio);
    }
    remoteAudio.play?.().catch?.(() => {});
  };

  const prepareLiveTransport = async (microphoneStream = null) => {
    playbackClosing = false;
    if (disposed) throw new Error('live_voice_disposed');
    if (RTCPeerConnectionClass) return false;
    if (liveTransport?.state === 'connected' && pc && liveAudioSender) return true;
    if (livePreparePromise) return livePreparePromise;
    if (typeof createWebRTCTransport !== 'function') throw new Error('live_voice_unavailable');

    livePreparePromise = (async () => {
      report(enabled ? 'connecting' : 'preparing');
      ensureRemoteAudio();

      liveTransport = createWebRTCTransport();
      pc = liveTransport?.peerConnection || null;
      if (!pc) throw new Error('live_webrtc_transport_unavailable');
      if (typeof pc.addTransceiver !== 'function') throw new Error('live_webrtc_transceiver_unavailable');

      pc.addEventListener?.('track', attachRemoteTrack);
      const transceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
      liveAudioSender = transceiver?.sender || null;
      if (!liveAudioSender?.replaceTrack) throw new Error('live_webrtc_sender_unavailable');

      const [microphoneTrack] = microphoneStream?.getAudioTracks?.() || [];
      if (microphoneTrack) {
        if (microphoneTrack.readyState === 'ended') {
          throw new Error('live_microphone_track_ended');
        }
        microphoneTrack.enabled = true;
        await liveAudioSender.replaceTrack(microphoneTrack);
      }

      unsubscribeLiveEvents = liveTransport.onEvent(handleServerEvent);
      unsubscribeConnectionEvents = liveTransport.onConnectionEvent((event) => {
        if (disposed) return;
        if (event?.type === 'closed' && event.reason !== 'local') {
          if (enabled) {
            report('reconnecting');
            onError?.(new Error('live_connection_closed:' + (event.reason || 'unknown')));
          } else {
            report('off');
          }
        } else if (event?.type === 'error' && event?.fatal && enabled) {
          onError?.(event.error || new Error('live_webrtc_error'));
        }
      });

      await liveTransport.connect({
        timeoutMs: 15000,
        exchangeSdp: async (offer, { signal }) => {
          const result = await createSession({
            sdp: offer,
            voice: getVoice(),
            instructions: getInstructions(),
            history: getHistory(),
          }, { signal });
          return normalizeLiveAnswerSdp(result?.sdp);
        },
      });

      if (disposed) throw new Error('live_voice_disposed');
      report(enabled ? 'listening' : 'ready');
      syncRemoteMute();
      return true;
    })();

    try {
      return await livePreparePromise;
    } catch (error) {
      try { unsubscribeLiveEvents?.(); } catch {}
      try { unsubscribeConnectionEvents?.(); } catch {}
      unsubscribeLiveEvents = null;
      unsubscribeConnectionEvents = null;
      try { liveTransport?.close?.(); } catch {}
      liveTransport = null;
      liveAudioSender = null;
      pc = null;
      if (!enabled) report('off');
      throw error;
    } finally {
      livePreparePromise = null;
    }
  };

  const close = async ({ silent = false } = {}) => {
    playbackClosing = true;
    enabled = false;
    syncRemoteMute();
    detachOutputLipSync?.();
    detachOutputLipSync = null;
    clearAssistantFinalize();
    await stopMeter();

    try { unsubscribeLiveEvents?.(); } catch {}
    try { unsubscribeConnectionEvents?.(); } catch {}
    unsubscribeLiveEvents = null;
    unsubscribeConnectionEvents = null;

    if (liveTransport) {
      try { liveTransport.close(); } catch {}
      liveTransport = null;
      liveAudioSender = null;
      pc = null;
      dataChannel = null;
    } else {
      try { dataChannel?.close?.(); } catch {}
      dataChannel = null;
      try { pc?.close?.(); } catch {}
      pc = null;
    }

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
    playbackClosing = false;
    const useInjectedPeer = Boolean(RTCPeerConnectionClass);
    if (!mediaDevices?.getUserMedia || typeof createSession !== 'function') {
      throw new Error('live_voice_unavailable');
    }

    try {
      enabled = true;
      report('starting');
      ensureRemoteAudio();
      syncRemoteMute();
      // Keep playback and capture in the original user gesture on mobile.
      try { void remoteAudio?.play?.().catch?.(() => {}); } catch {}

      stream = await mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      if (!enabled || disposed) { stopStream(stream); return; }

      ensureRemoteAudio();

      if (useInjectedPeer) {
        // Dependency-injected manual path retained for deterministic unit tests.
        pc = new RTCPeerConnectionClass();
        pc.ontrack = attachRemoteTrack;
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
        await pc.setRemoteDescription({
          type: 'answer',
          sdp: normalizeLiveAnswerSdp(result?.sdp),
        });
      } else {
        const [track] = stream.getAudioTracks?.() || [];
        if (!track || track.readyState === 'ended') {
          throw new Error('live_microphone_track_missing');
        }
        track.enabled = true;

        // Mobile reaches connect only after a live microphone track exists.
        await prepareLiveTransport(stream);
        if (!enabled || disposed) return;
        if (!liveAudioSender) throw new Error('live_webrtc_sender_unavailable');

        // Desktop prewarm can already have a connected sender.
        if (liveAudioSender.track !== track) {
          await liveAudioSender.replaceTrack(track);
        }
      }

      if (!enabled || disposed) return;
      syncRemoteMute();
      await startMeter();
      if (status !== 'speaking') report('listening');
    } catch (error) {
      await close({ silent: true });
      onError?.(error);
      throw error;
    }
  };

  return {
    prepare: prepareLiveTransport,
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
