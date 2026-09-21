import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecordedMascotRecognition } from './mascotRecordedRecognition.js';

class FakeRecorder {
  static isTypeSupported() { return true; }
  constructor() {
    this.state = 'inactive';
    this.mimeType = 'audio/webm;codecs=opus';
    this.stopCount = 0;
    FakeRecorder.last = this;
  }
  start() { this.state = 'recording'; }
  stop() {
    this.stopCount += 1;
    this.state = 'inactive';
  }
}

function makeStream() {
  return { getTracks: () => [{ stop() {} }] };
}

function makeRecognition({
  readLevel,
  isAssistantSpeaking = () => false,
  transcribe = async () => '',
  transcribeOnManualStop = false,
  createPreviewRecognition = null,
}) {
  let time = 0;
  let interval = null;
  const recognition = createRecordedMascotRecognition({
    transcribe,
    mediaDevices: { getUserMedia: async () => makeStream() },
    MediaRecorderClass: FakeRecorder,
    AudioContextClass: class {},
    createLevelReader: async () => ({ read: readLevel, close: async () => {} }),
    createPreviewRecognition,
    isAssistantSpeaking,
    transcribeOnManualStop,
    now: () => time,
    schedule: (fn) => { interval = fn; return 1; },
    unschedule: () => { interval = null; },
    setDelay: (fn) => { fn(); return 1; },
    clearDelay: () => {},
  });
  return {
    recognition,
    recorder: () => FakeRecorder.last,
    tick(ms) {
      time += ms;
      interval?.();
    },
  };
}

test('fast preview updates the transcript before remote transcription finishes', async () => {
  let preview;
  let transcribeCalls = 0;
  const results = [];
  const f = makeRecognition({
    readLevel: () => 0.2,
    transcribe: async () => { transcribeCalls += 1; return ''; },
    createPreviewRecognition: () => {
      preview = { start() {}, abort() {} };
      return preview;
    },
  });
  f.recognition.onresult = (event) => {
    const item = event.results[0];
    results.push({ text: item[0].transcript, final: Boolean(item.isFinal) });
  };

  await f.recognition.start();
  const partial = [{ transcript: 'oi amiga estou falando' }];
  partial.isFinal = false;
  preview.onresult?.({ results: [partial], resultIndex: 0 });

  assert.deepEqual(results, [{ text: 'oi amiga estou falando', final: false }]);
  assert.equal(transcribeCalls, 0);
  await f.recognition.abort();
});

test('server transcription failure promotes the fast preview instead of losing speech', async () => {
  let preview;
  let level = 0.2;
  const results = [];
  const errors = [];
  const f = makeRecognition({
    readLevel: () => level,
    transcribe: async () => { throw new Error('server_error'); },
    createPreviewRecognition: () => {
      preview = { start() {}, abort() {} };
      return preview;
    },
  });
  f.recognition.onresult = (event) => {
    const item = event.results[0];
    results.push({ text: item[0].transcript, final: Boolean(item.isFinal) });
  };
  f.recognition.onerror = (event) => errors.push(event.error);

  await f.recognition.start();
  f.recorder().ondataavailable?.({ data: new Blob(['audio'], { type: 'audio/webm' }) });
  f.tick(80);
  f.tick(80);

  const partial = [{ transcript: 'mensagem recuperada' }];
  partial.isFinal = false;
  preview.onresult?.({ results: [partial], resultIndex: 0 });

  level = 0.001;
  f.tick(2600);
  await f.recorder().onstop?.();

  assert.deepEqual(results, [
    { text: 'mensagem recuperada', final: false },
    { text: 'mensagem recuperada', final: true },
  ]);
  assert.deepEqual(errors, []);
  await f.recognition.abort();
});

test('idle voice mode stays open beyond ten seconds without error', async () => {
  const errors = [];
  let ended = 0;
  const f = makeRecognition({ readLevel: () => 0.001 });
  f.recognition.onerror = (event) => errors.push(event.error);
  f.recognition.onend = () => { ended += 1; };
  await f.recognition.start();
  for (let i = 0; i < 200; i += 1) f.tick(80);
  assert.equal(f.recorder().stopCount, 0);
  assert.equal(ended, 0);
  assert.deepEqual(errors, []);
  await f.recognition.abort();
});

test('one second pause does not submit but two and a half seconds closes the turn', async () => {
  let level = 0.2;
  const f = makeRecognition({ readLevel: () => level });
  await f.recognition.start();

  f.tick(80);
  f.tick(80);
  level = 0.001;

  f.tick(1000);
  assert.equal(f.recorder().stopCount, 0);

  f.tick(1400);
  assert.equal(f.recorder().stopCount, 0);

  f.tick(101);
  assert.equal(f.recorder().stopCount, 1);
  await f.recognition.abort();
});

test('preview and final transcription use their own text values without reference errors', async () => {
  let level = 0.2;
  let calls = 0;
  const results = [];
  const f = makeRecognition({
    readLevel: () => level,
    transcribe: async () => (++calls === 1 ? 'prévia parcial' : 'mensagem final'),
  });
  f.recognition.onresult = (event) => {
    const item = event.results[0];
    results.push({ text: item[0].transcript, final: Boolean(item.isFinal) });
  };
  await f.recognition.start();
  f.recorder().ondataavailable?.({ data: new Blob(['audio'], { type: 'audio/webm' }) });
  f.tick(80);
  f.tick(80);
  f.tick(2000);
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
  level = 0.001;
  f.tick(2600);
  await f.recorder().onstop?.();
  assert.deepEqual(results, [
    { text: 'prévia parcial', final: false },
    { text: 'mensagem final', final: true },
  ]);
  await f.recognition.abort();
});


test('speech started immediately after clicking mic is not learned as background noise', async () => {
  let speechStarts = 0;
  const f = makeRecognition({ readLevel: () => 0.08 });
  f.recognition.onspeechstart = () => { speechStarts += 1; };
  await f.recognition.start();
  f.tick(80);
  f.tick(80);
  assert.equal(speechStarts, 1);
  await f.recognition.abort();
});

test('manual stop transcribes recorded audio even when VAD missed the voice', async () => {
  const results = [];
  const f = makeRecognition({
    readLevel: () => 0.001,
    transcribeOnManualStop: true,
    transcribe: async () => 'fala recuperada',
  });
  f.recognition.onresult = (event) => results.push(event.results[0][0].transcript);
  await f.recognition.start();
  f.recorder().ondataavailable?.({ data: new Blob(['audio'], { type: 'audio/webm' }) });
  f.recognition.stop();
  await f.recorder().onstop?.();
  assert.deepEqual(results, ['fala recuperada']);
  await f.recognition.abort();
});

test('assistant playback needs a stronger sustained voice signal before barge-in', async () => {
  let level = 0.025;
  let speechStarts = 0;
  const f = makeRecognition({ readLevel: () => level, isAssistantSpeaking: () => true });
  f.recognition.onspeechstart = () => { speechStarts += 1; };
  await f.recognition.start();

  for (let i = 0; i < 8; i += 1) f.tick(80);
  assert.equal(speechStarts, 0);

  level = 0.08;
  for (let i = 0; i < 4; i += 1) f.tick(80);
  assert.equal(speechStarts, 1);
  await f.recognition.abort();
});