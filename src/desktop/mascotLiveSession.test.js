import test from 'node:test';
import assert from 'node:assert/strict';
import { createMascotLiveSession } from './mascotLiveSession.js';

class FakeDataChannel {
  constructor() { this.readyState = 'open'; this.sent = []; FakeDataChannel.last = this; }
  close() { this.readyState = 'closed'; }
  send(payload) { this.sent.push(JSON.parse(payload)); }
  emit(payload) { this.onmessage?.({ data: JSON.stringify(payload) }); }
}

class FakePeerConnection {
  constructor() {
    this.iceGatheringState = 'complete';
    this.localDescription = null;
  }
  addTrack() {}
  createDataChannel() { return new FakeDataChannel(); }
  async createOffer() { return { type: 'offer', sdp: 'offer-sdp' }; }
  async setLocalDescription(value) { this.localDescription = value; }
  async setRemoteDescription(value) { this.remoteDescription = value; }
  close() {}
}

class FakeAudio {
  constructor() { this.muted = false; }
  play() { return Promise.resolve(); }
  pause() {}
}

function createFixture({ blockUserFinal = false } = {}) {
  const userDeltas = [];
  const userFinals = [];
  const assistantDeltas = [];
  const assistantFinals = [];
  const statuses = [];
  const timers = [];
  let offeredSdp = '';
  const controller = createMascotLiveSession({
    createSession: async ({ sdp }) => {
      offeredSdp = sdp;
      return { sdp: `answer-for-${sdp}` };
    },
    getHistory: () => [],
    getInstructions: () => 'teste',
    getVoice: () => 'shimmer',
    onStatus: (value) => statuses.push(value),
    onUserTranscript: (turn) => userDeltas.push(turn),
    onUserFinal: (turn) => { userFinals.push(turn); return blockUserFinal ? false : true; },
    onAssistantTranscript: (turn) => assistantDeltas.push(turn),
    onAssistantFinal: (turn) => assistantFinals.push(turn),
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    RTCPeerConnectionClass: FakePeerConnection,
    AudioClass: FakeAudio,
    createMeter: async () => null,
    setDelay: (fn) => { timers.push(fn); return timers.length; },
    clearDelay: () => {},
  });
  return {
    controller,
    userDeltas,
    userFinals,
    assistantDeltas,
    assistantFinals,
    statuses,
    timers,
    offeredSdp: () => offeredSdp,
  };
}

test('live session keeps transcript deltas inside one persistent user turn', async () => {
  const f = createFixture();
  await f.controller.start();
  assert.ok(f.offeredSdp().endsWith('\r\n'));
  const channel = FakeDataChannel.last;
  channel.emit({ type: 'session.started' });
  channel.emit({ type: 'session.input_transcript.delta', delta: 'Oi ' });
  channel.emit({ type: 'session.input_transcript.delta', delta: 'Emy' });
  assert.equal(f.userDeltas.length, 2);
  assert.equal(f.userDeltas[0].turnId, f.userDeltas[1].turnId);
  assert.equal(f.userDeltas.at(-1).text, 'Oi Emy');
  assert.equal(f.userFinals.length, 0);
  assert.equal(f.statuses.at(-1).status, 'listening');
  await f.controller.stop();
});

test('assistant output closes the user turn without recreating the live connection', async () => {
  const f = createFixture();
  await f.controller.start();
  const channel = FakeDataChannel.last;
  channel.emit({ type: 'session.input_transcript.delta', delta: 'Como você está?' });
  channel.emit({ type: 'session.output_transcript.delta', delta: 'Estou ' });
    channel.emit({ type: 'session.output_transcript.delta', delta: 'bem!' });
  assert.equal(f.userFinals.length, 1);
  assert.equal(f.userFinals[0].text, 'Como você está?');
  assert.equal(f.assistantDeltas.at(-1).text, 'Estou bem!');
  assert.equal(f.controller.getState().enabled, true);
  assert.equal(f.controller.getState().assistantSpeaking, true);
  await f.controller.stop();
});




test('interrupting live output is local and does not send unsupported response.cancel', async () => {
  const f = createFixture();
  await f.controller.start();
  const channel = FakeDataChannel.last;
  channel.emit({ type: 'session.output_transcript.delta', delta: 'Só um segundinho' });
  f.controller.interruptOutput();
  assert.equal(channel.sent.some((event) => event?.type === 'response.cancel'), false);
  assert.equal(f.controller.getState().assistantSpeaking, false);
  await f.controller.stop();
});
