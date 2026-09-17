import test from 'node:test';
import assert from 'node:assert/strict';
import { followMascotAudio } from './mascotAudioReveal.js';
import { createEmySpeechPlan } from '../components/emy/emySpeechHumanizer.js';

function setup(audio, options = {}) {
  const tasks = new Map();
  const updates = [];
  let nextId = 0;
  const dispose = followMascotAudio({
    audio,
    text: 'Oi! Estou aqui para conversar com voce.',
    onText: (text) => updates.push(text),
    schedule: (callback) => { tasks.set(++nextId, callback); return nextId; },
    unschedule: (id) => tasks.delete(id),
    ...options,
  });
  return {
    updates, tasks, dispose,
    tick() {
      const callbacks = [...tasks.values()];
      tasks.clear();
      callbacks.forEach((callback) => callback());
    },
  };
}

test('text waits for playback and does not advance while audio buffers', () => {
  const audio = { currentTime: 0, duration: 8, ended: false };
  const run = setup(audio);
  for (let index = 0; index < 100; index += 1) run.tick();
  assert.deepEqual(run.updates, []);
  audio.currentTime = 2;
  run.tick();
  const partial = run.updates.at(-1);
  assert.ok(partial.length > 0 && partial.length < 38);
  for (let index = 0; index < 100; index += 1) run.tick();
  assert.equal(run.updates.at(-1), partial);
  assert.equal(run.updates.length, 1);
  run.dispose();
});

test('a delayed timer catches up to the audio clock without accumulating drift', () => {
  const audio = { currentTime: 1, duration: 8, ended: false };
  const run = setup(audio);
  assert.deepEqual(run.updates, []);
  audio.currentTime = 6;
  run.tick();
  assert.ok(run.updates.at(-1).length > 10);
  audio.currentTime = 8;
  audio.ended = true;
  run.tick();
  assert.equal(run.updates.at(-1), 'Oi! Estou aqui para conversar com voce.');
  assert.equal(run.tasks.size, 0);
});

test('playing event with an advanced media clock does not jump words before audible voice', () => {
  const audio = { currentTime: 0.42, duration: 8, ended: false };
  const run = setup(audio);
  assert.deepEqual(run.updates, []);
  audio.currentTime = 0.46;
  run.tick();
  const first = run.updates.at(-1) || '';
  assert.ok(first.length <= 2, `first visual chunk was too large: ${first}`);
  run.dispose();
});

test('unknown duration waits for metadata instead of racing ahead', () => {
  const audio = { currentTime: 0.2, duration: NaN, ended: false };
  const run = setup(audio);
  run.tick();
  assert.deepEqual(run.updates, []);
  audio.duration = 8;
  audio.currentTime = 0.6;
  run.tick();
  assert.ok(run.updates.length > 0);
  run.dispose();
});

test('stopping playback cancels pending text updates', () => {
  const audio = { currentTime: 1, duration: 8, ended: false };
  const run = setup(audio);
  const queued = [...run.tasks.values()];
  const count = run.updates.length;
  run.dispose();
  audio.currentTime = 7;
  queued.forEach((callback) => callback());
  assert.equal(run.updates.length, count);
  assert.equal(run.tasks.size, 0);
});

test('muted audio still drives text, and reduced motion reveals the whole response', () => {
  const audio = { currentTime: 2, duration: 8, ended: false, muted: true };
  const run = setup(audio);
  audio.currentTime = 3;
  run.tick();
  assert.ok(run.updates.at(-1).length > 0);
  run.dispose();
  const reduced = setup(audio, { reducedMotion: true });
  assert.equal(reduced.updates.at(-1), 'Oi! Estou aqui para conversar com voce.');
  assert.equal(reduced.tasks.size, 0);
});

test('mascot, scene and voice call share the same canonical Emy delivery', () => {
  const text = 'Claro! Entendo como voce se sente. Vamos explorar isso juntos.';
  const mascot = createEmySpeechPlan(text, { context: 'mascot', enhancedVoiceEnabled: true });
  const scene = createEmySpeechPlan(text, { context: 'scene', enhancedVoiceEnabled: true });
  const voiceCall = createEmySpeechPlan(text, {
    context: 'voice-call',
    voiceProfile: 'emy-soft',
    enhancedVoiceEnabled: true,
  });

  for (const plan of [mascot, scene, voiceCall]) {
    assert.equal(plan.speechText, text);
    assert.equal(plan.voice, 'marin');
    assert.equal(plan.voiceProfile, 'emy-natural');
    assert.equal(plan.enhanced, true);
    assert.ok(plan.instructions.includes('voz feminina jovem-adulta'));
  }
});
