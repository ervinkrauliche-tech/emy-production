import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmyLipSync, getEmyLipSyncSource, observeEmyAudioElement, selectEmyMouthShape, subscribeEmyLipSync } from './emyLipSync.js';
function fixture() {
  let level = 0;
  let dc = 0;
  const connections = [];
  const source = { connect: (node) => connections.push(node), disconnect() {} };
  const analyser = {
    fftSize: 512, disconnect() {},
    getFloatTimeDomainData(array) {
      array.forEach((_, i) => { array[i] = dc + level * (i % 2 ? 1 : -1); });
    },
  };
  const context = { state: 'running', createAnalyser: () => analyser };
  return { context, source, connections, setLevel: (value) => { level = value; }, setDc: (value) => { dc = value; } };
}
test('silence, low-level noise and invalid samples keep the mouth closed', () => {
  for (const level of [0, 0.003, 0.007, NaN, Infinity]) assert.equal(selectEmyMouthShape(level), 'closed');
});
test('speech opens immediately and a pause closes without a timer', () => {
  assert.equal(selectEmyMouthShape(0.02), 'round');
  assert.equal(selectEmyMouthShape(0.08), 'open');
  assert.equal(selectEmyMouthShape(0, 'open'), 'closed');
  assert.equal(selectEmyMouthShape(0.01, 'closed'), 'closed');
  assert.equal(selectEmyMouthShape(0.01, 'round'), 'round');
});
test('PCM meter follows actual samples and removes DC offset', () => {
  const f = fixture();
  const detach = createEmyLipSync(f.context, f.source);
  try {
    const meter = getEmyLipSyncSource();
    assert.equal(meter.readMouthShape(), 'closed');
    f.setLevel(0.02); assert.equal(meter.readMouthShape(), 'round');
    f.setLevel(0.1); assert.equal(meter.readMouthShape(), 'open');
    f.setLevel(0); f.setDc(0.2); assert.equal(meter.readMouthShape(), 'closed');
  } finally { detach(); }
});
test('suspended context and muted playback close even with nonzero samples', () => {
  const f = fixture(); let audible = true;
  const detach = createEmyLipSync(f.context, f.source, () => audible);
  try {
    f.setLevel(0.1);
    assert.equal(getEmyLipSyncSource().readMouthShape(), 'open');
    audible = false; assert.equal(getEmyLipSyncSource().readMouthShape(), 'closed');
    audible = true; f.context.state = 'suspended';
    assert.equal(getEmyLipSyncSource().readMouthShape(), 'closed');
  } finally { detach(); }
});test('old playback cleanup cannot clear the new source; subscriptions are released', () => {
  const seen = [];
  const unsubscribe = subscribeEmyLipSync((source) => seen.push(source));
  const a = fixture(); const b = fixture();
  const stopA = createEmyLipSync(a.context, a.source);
  const stopB = createEmyLipSync(b.context, b.source);
  const current = getEmyLipSyncSource();
  stopA(); assert.equal(getEmyLipSyncSource(), current);
  stopB(); assert.equal(getEmyLipSyncSource(), null);
  assert.equal(seen.length, 4);
  unsubscribe();
  const stop = createEmyLipSync(a.context, a.source); stop();
  assert.equal(seen.length, 4);
});
function audioFixture({ remote = false, suspended = false } = {}) {
  const f = fixture(); let closed = 0; let attached = 0; let resume;
  const audio = { paused: false, ended: false, muted: false, volume: 1, srcObject: remote ? {} : null };
  class Context {
    constructor() { this.state = suspended ? 'suspended' : 'running'; this.destination = {}; }
    createAnalyser() { return f.context.createAnalyser(); }
    createMediaStreamSource() { attached++; return f.source; }
    createMediaElementSource() { attached++; return f.source; }
    resume() { return new Promise((resolve) => { resume = () => { this.state = 'running'; resolve(); }; }); }
    close() { this.state = 'closed'; closed++; return Promise.resolve(); }
  }
  return { ...f, audio, Context, closed: () => closed, attached: () => attached, resume: () => resume() };
}
test('HTML audio keeps one speaker route and silence respects pause, mute and volume', () => {
  const f = audioFixture(); const stop = observeEmyAudioElement(f.audio, f.Context);
  try {
    assert.equal(f.connections.length, 2);
    f.setLevel(0.1); assert.equal(getEmyLipSyncSource().readMouthShape(), 'open');
    for (const prop of ['paused', 'muted', 'ended']) {
      f.audio[prop] = true; assert.equal(getEmyLipSyncSource().readMouthShape(), 'closed'); f.audio[prop] = false;
    }
    f.audio.volume = 0; assert.equal(getEmyLipSyncSource().readMouthShape(), 'closed');
  } finally { stop(); }
  assert.equal(f.closed(), 1);
});
test('remote stream is observed without duplicate speaker playback', () => {
  const f = audioFixture({ remote: true }); const stop = observeEmyAudioElement(f.audio, f.Context);
  assert.equal(f.connections.length, 1);
  stop(); assert.equal(getEmyLipSyncSource(), null);
});
test('hangup while AudioContext resumes cannot attach a stale source', async () => {
  const f = audioFixture({ suspended: true }); const stop = observeEmyAudioElement(f.audio, f.Context);
  stop(); f.resume(); await Promise.resolve();
  assert.equal(f.attached(), 0); assert.equal(getEmyLipSyncSource(), null);
});
test('unavailable analysis never prevents audio playback', () => {
  assert.doesNotThrow(() => observeEmyAudioElement({}, null)());
  assert.doesNotThrow(() => createEmyLipSync({}, {})());
  assert.equal(getEmyLipSyncSource(), null);
});
import { createMascotLiveSession } from '../../desktop/mascotLiveSession.js';
test('live output observer follows remote tracks, mute and hangup, ignoring late tracks', async () => {
  let peer; let audio; let detached = 0;
  const observed = [];
  class Peer {
    constructor() { peer = this; this.iceGatheringState = 'complete'; }
    addTrack() {}
    createDataChannel() { return { close() {} }; }
    async createOffer() { return { type: 'offer', sdp: 'test-sdp' }; }
    async setLocalDescription(value) { this.localDescription = value; }
    async setRemoteDescription() {}
    close() {}
  }
  class Audio {
    constructor() { audio = this; }
    play() { return Promise.resolve(); }
    pause() {}
  }
  const controller = createMascotLiveSession({
    createSession: async () => ({ sdp: 'test-answer' }),
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    RTCPeerConnectionClass: Peer, AudioClass: Audio, createMeter: async () => null,
    observeOutputAudio: (element) => { observed.push(element.srcObject); return () => { detached++; }; },
  });
  await controller.start();
  const first = {}; const second = {};
  peer.ontrack({ streams: [first] });
  assert.equal(observed[0], first);
  controller.setOutputMuted(true); assert.equal(audio.muted, true);
  controller.setOutputMuted(false); assert.equal(audio.muted, false);
  peer.ontrack({ streams: [second] }); assert.equal(detached, 1);
  await controller.stop(); assert.equal(detached, 2); assert.equal(audio.srcObject, null);
  peer.ontrack({ streams: [first] });
  assert.equal(observed.length, 2);
});
