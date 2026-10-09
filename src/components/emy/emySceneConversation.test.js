import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmySceneConversationTurns, isEmyCallTranscript } from './emySceneConversation.js';
test('live call never creates reply cards during streaming or after the final transcript', () => {
  for (const streaming of [true, false]) {
    const messages = [
      { id: 'u', role: 'user', content: 'Oi', mobileVoiceCallLive: true },
      { id: 'a', role: 'assistant', content: 'Olá', mode: 'mind', mobileVoiceCallLive: true, mobileVoiceCallStreaming: streaming },
    ];
    const snapshot = JSON.stringify(messages);
    assert.deepEqual(buildEmySceneConversationTurns(messages), []);
    assert.equal(JSON.stringify(messages), snapshot);
  }
});
test('written replies before and after a call keep their original message indexes', () => {
  const messages = [
    { role: 'user', content: 'escrita 1' }, { role: 'assistant', content: 'resposta 1', options: ['ok'] },
    { role: 'user', mobileVoiceCallLive: true }, { role: 'assistant', mobileVoiceCallLive: true },
    { role: 'user', content: 'escrita 2' }, { role: 'assistant', content: 'resposta 2' },
  ];
  const turns = buildEmySceneConversationTurns(messages);
  assert.equal(turns.length, 2);
  assert.equal(turns[0].assistant, messages[1]);
  assert.equal(turns[1].userIndex, 4);
  assert.equal(turns[1].assistantIndex, 5);
});
test('last call transcript cannot replace the last written reply', () => {
  const written = { role: 'assistant', content: 'texto', mode: 'sparks', options: ['resposta'] };
  const turns = buildEmySceneConversationTurns([written, { role: 'assistant', mobileVoiceCallLive: true }]);
  assert.equal(turns.length, 1); assert.equal(turns[0].assistant, written);
});
test('action logs and call metadata are ignored without removing ordinary chat messages', () => {
  assert.ok(isEmyCallTranscript({ voiceCall: true }));
  assert.equal(isEmyCallTranscript({ role: 'assistant', mode: 'mind' }), false);
  const turns = buildEmySceneConversationTurns([{ sparkActionLog: true, role: 'user' }, { role: 'assistant', content: 'normal' }]);
  assert.equal(turns[0].assistantIndex, 1);
});
