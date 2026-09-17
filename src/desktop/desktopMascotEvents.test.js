import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DESKTOP_MASCOT_SEND_ACK_EVENT,
  DESKTOP_MASCOT_SEND_RESULT_EVENT,
  buildDesktopMascotPrompt,
  sendQuestionThroughMainApp,
} from './desktopMascotEvents.js';

test('screen prompt keeps Emy identity and explicitly enables vision', () => {
  const prompt = buildDesktopMascotPrompt('Olha meu PC', { hasScreen: true });
  assert.match(prompt, /Voce e a Emy, a IA do aplicativo/i);
  assert.match(prompt, /CAPACIDADE VISUAL ATIVA NESTE TURNO/i);
  assert.match(prompt, /captura REAL e atual/i);
  assert.doesNotMatch(prompt, /voce e so uma voz|voce e apenas uma voz/i);
});

function mockEvents(onSend) {
  const listeners = new Map();
  const deliver = (name, payload) => listeners.get(name)?.({ payload });
  const api = { eventApi: {
    listen: async (name, callback) => {
      await Promise.resolve();
      listeners.set(name, callback);
      return () => listeners.delete(name);
    },
    emit: async (name, payload) => onSend?.(payload, deliver),
  } };
  return { api, listeners };
}

test('registers both listeners before sending and cleans them after a result', async () => {
  const { api, listeners } = mockEvents(({ requestId }, deliver) => {
    assert.equal(listeners.size, 2);
    deliver(DESKTOP_MASCOT_SEND_ACK_EVENT, { requestId, accepted: true });
    deliver(DESKTOP_MASCOT_SEND_RESULT_EVENT, { requestId, ok: true, answer: 'Oi' });
  });
  const result = await sendQuestionThroughMainApp(api, 'Oi', null, {
    requestId: 'one', signal: new AbortController().signal,
  });
  assert.equal(result.answer, 'Oi');
  assert.equal(listeners.size, 0);
});

test('cancelling an accepted request immediately releases the result listener', async () => {
  const controller = new AbortController();
  const { api, listeners } = mockEvents(({ requestId }, deliver) => {
    deliver(DESKTOP_MASCOT_SEND_ACK_EVENT, { requestId, accepted: true });
    setTimeout(() => controller.abort(), 0);
  });
  await assert.rejects(sendQuestionThroughMainApp(api, 'Oi', null, {
    requestId: 'two', signal: controller.signal,
  }), { name: 'AbortError' });
  assert.equal(listeners.size, 0);
});

test('a busy main chat rejects instead of falling back to a duplicate request', async () => {
  const { api, listeners } = mockEvents(({ requestId }, deliver) => {
    deliver(DESKTOP_MASCOT_SEND_ACK_EVENT, { requestId, accepted: false });
  });
  await assert.rejects(sendQuestionThroughMainApp(api, 'Oi', null, {
    requestId: 'three', signal: new AbortController().signal,
  }), /ja esta respondendo/);
  assert.equal(listeners.size, 0);
});

test('a cancelled request is never sent', async () => {
  const controller = new AbortController();
  controller.abort();
  const { api, listeners } = mockEvents(() => assert.fail('Request must not be sent'));
  await assert.rejects(sendQuestionThroughMainApp(api, 'Oi', null, {
    requestId: 'four', signal: controller.signal,
  }), { name: 'AbortError' });
  assert.equal(listeners.size, 0);
});

test('transport errors clean pending listeners', async () => {
  const { api, listeners } = mockEvents(() => { throw new Error('disconnected'); });
  await assert.rejects(sendQuestionThroughMainApp(api, 'Oi', null, {
    requestId: 'five', signal: new AbortController().signal,
  }), /disconnected/);
  assert.equal(listeners.size, 0);
});
