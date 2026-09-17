import { createMascotMicrophone } from './mascotMicrophone.js';
import { sendQuestionThroughMainApp, DESKTOP_MASCOT_SEND_ACK_EVENT, DESKTOP_MASCOT_SEND_RESULT_EVENT } from './desktopMascotEvents.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createMascotVoiceTurnGuard, getMascotSendFailure, isLikelyMascotVoiceEcho, normalizeMascotSpeech } from './mascotVoiceTurn.js';

// Run the actual component callbacks with fake transport/audio. No account,
// microphone, screenshot, network or usage charges are involved in these tests.
const source = readFileSync(new URL('./DesktopMascotApp.jsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('DesktopMascotApp.jsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
function callback(name, scope) {
  let expression;
  const visit = node => {
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === name) expression = node.initializer.arguments[0];
    if (ts.isBinaryExpression(node) && node.left.getText(ast) === name) expression = node.right;
    ts.forEachChild(node, visit);
  };
  visit(ast);
  assert.ok(expression, `Callback ${name} must exist`);
  return vm.runInNewContext(`(${expression.getText(ast)})`, scope);
}
function scene({ voiceActive = true, state = 'passive', voiceFinished = false, fail } = {}) {
  const ui = { state, focus: 0, notices: [], sent: [], screenshots: 0 };
  const guard = createMascotVoiceTurnGuard();
  const request = { id: 'test-request', controller: new AbortController() };
  const scope = {
    state, voiceFinished, api: null, isAuthenticated: true, user: { id: 'test-user' }, messages: [],
    microphone: { enabled: voiceActive }, activeRequestRef: { current: request },
    beginRequest: () => request, getMascotSendFailure,
    sendQuestionThroughMainApp: async () => { if (fail) throw fail; return { answer: 'Oi!' }; },
    setMessages: () => {}, setQuestion: text => { ui.question = text; },
    setAnswer: () => {}, setDisplayedAnswer: () => {}, setVoicePlan: () => {},
    setIsSpeakingAnswer: () => {}, setVoiceFinished: () => {}, setResponseStopped: () => {},
    setError: message => { ui.error = message; }, setMicrophoneError: message => { ui.microphoneError = message; }, setState: next => { ui.state = next; },
    inputRef: { current: { focus: () => { ui.focus++; } } },
    window: { setTimeout: fn => { fn(); return 1; }, clearTimeout: () => {} },
    console: { warn: (...args) => ui.notices.push(args) },
    voiceTurnGuardRef: { current: guard }, isSpeakingAnswer: false,
    voiceMutedRef: { current: false }, answer: 'Minha resposta anterior.',
    answerTimerRef: { current: 0 }, bargeInRef: { current: false },
    voiceUserFadeTimerRef: { current: 0 }, interruptAckActiveRef: { current: false }, interruptionAckPendingRef: { current: false },
    interruptionAckIndexRef: { current: 0 }, displayedAnswer: '',
    setVoiceUserBubble: value => { ui.voiceUserBubble = typeof value === 'function' ? value(ui.voiceUserBubble || '') : value; },
    setVoiceUserBubbleFading: () => {}, setVoiceAssistantBubble: () => {},
    setInterruptAckActive: () => {}, speakEmyQuickAck: () => false, MASCOT_INTERRUPT_ACKS: ['Hm...'],
    stopEmySpeech: () => {}, isLikelyMascotVoiceEcho,
    isExplicitScreenRequest: text => text.includes('tela'),
    sendMascotMessage: async text => { ui.sent.push(text); },
    inspectScreen: async text => { ui.screenshots++; ui.sent.push(text); },
  };
  return { ui, scope, guard };
}

test('voice send failure must not switch into the input mode that blocks listening', async () => {
  const f = scene({ fail: new Error('Failed to fetch') });
  await callback('sendMascotMessage', f.scope)('Segunda pergunta');
  assert.equal(f.ui.state, 'passive');
  assert.equal(f.ui.focus, 0);
  assert.match(f.ui.error, /conexão/i);
});
test('typed send failure keeps a recoverable draft and input focus', async () => {
  const f = scene({ voiceActive: false, fail: new Error('Failed to fetch') });
  await callback('sendMascotMessage', f.scope)('Minha pergunta');
  assert.equal(f.ui.state, 'input'); assert.equal(f.ui.focus, 1);
  assert.equal(f.ui.question, 'Minha pergunta');
});
test('final echo is never sent as a message or an automatic screen request', async () => {
  const f = scene();
  f.guard.startAnswer('Você pediu: Emy olha minha tela agora.');
  f.guard.isEcho('Emy olha minha tela agora');
  f.guard.isEcho(''); // The microphone clears the preview immediately before submit.
  await callback('spokenSubmitRef.current', f.scope)('Emy olha minha tela agora');
  assert.equal(f.ui.sent.length, 0); assert.equal(f.ui.screenshots, 0);
});
test('a normal next turn after playback ended is not misclassified as a barge-in', () => {
  const f = scene({ state: 'answer', voiceFinished: true });
  callback('handleLiveTranscript', f.scope)('Agora tenho outra pergunta.');
  assert.equal(f.ui.state, 'answer');
  assert.equal(f.ui.voiceUserBubble, 'Agora tenho outra pergunta.');
});
test('a real transcript still interrupts while assistant playback is active', () => {
  const f = scene({ state: 'answer', voiceFinished: false });
  callback('handleLiveTranscript', f.scope)('Espera, deixa eu falar.');
  assert.equal(f.ui.state, 'passive');
});
test('a genuine next utterance is submitted normally', async () => {
  const f = scene();
  f.guard.startAnswer('Podemos conversar sobre isso.');
  f.guard.endAnswer();
  await callback('spokenSubmitRef.current', f.scope)('Como funciona a gravidade?');
  assert.deepEqual(f.ui.sent, ['Como funciona a gravidade?']);
});
test('an expired login still requires explicit reauthentication', () => {
  const failure = getMascotSendFailure({ status: 401 }, { voiceActive: true });
  assert.equal(failure.state, 'input'); assert.equal(failure.type, 'auth_expired');
});
test('normalization handles spaces, accents and line breaks', () => {
  assert.equal(normalizeMascotSpeech('  Olá,   Emy!\nTudo bem?'), 'ola emy tudo bem');
});
test('echo protection expires so a user may later repeat the same words deliberately', () => {
  let now = 0;
  const guard = createMascotVoiceTurnGuard({ now: () => now });
  guard.startAnswer('Vamos conversar sobre o seu dia.');
  assert.equal(guard.isEcho('conversar sobre o seu dia'), true);
  guard.endAnswer(); now = 2000;
  assert.equal(guard.isEcho('conversar sobre o seu dia', { final: true }), true);
  now = 12000;
  assert.equal(guard.isEcho('conversar sobre o seu dia', { final: true }), false);
});
test('a spoken interruption is not discarded as echo', () => {
  const guard = createMascotVoiceTurnGuard();
  guard.startAnswer('Espera, vou explicar isso.');
  assert.equal(guard.isEcho('Emy, espera!', { final: true }), false);
});
test('busy main chat and unknown errors have safe, distinguishable notices', () => {
  assert.equal(getMascotSendFailure({ code: 'main_chat_busy' }, { voiceActive: true }).type, 'main_chat_busy');
  const result = getMascotSendFailure(new Error('Bearer secret-value'), { voiceActive: true });
  assert.equal(result.state, 'passive'); assert.ok(!result.message.includes('secret-value'));
});


test('three voice turns survive answer playback, final echo and a transient send error', async () => {
  let clock = 0;
  let nextId = 0;
  const tasks = new Map();
  const recognizers = [];
  const requests = [];
  const statuses = [];
  const guard = createMascotVoiceTurnGuard({ now: () => clock });
  let microphone;
  const dispatch = async text => {
    const f = scene({ fail: requests.length === 1 ? new Error('Failed to fetch') : null });
    requests.push(text);
    await callback('sendMascotMessage', f.scope)(text);
    microphone.setBlocked(f.ui.state === 'input');
  };
  const submit = callback('spokenSubmitRef.current', {
    voiceTurnGuardRef: { current: guard }, isExplicitScreenRequest: () => false,
    sendMascotMessage: dispatch, setVoiceUserBubble: () => {}, setVoiceUserBubbleFading: () => {},
    api: null, interruptionAckPendingRef: { current: false },
  });
  microphone = createMascotMicrophone({
    createRecognition: () => {
      const recognition = { start() { this.onstart?.(); }, abort() {} };
      recognizers.push(recognition); return recognition;
    },
    requestAccess: async () => {}, onUtterance: submit,
    onTranscript: text => guard.isEcho(text), onChange: status => statuses.push(status),
    onError: error => assert.fail(String(error)), now: () => clock,
    schedule: (fn, ms) => { tasks.set(++nextId, { at: clock + ms, fn }); return nextId; },
    unschedule: id => tasks.delete(id),
  });
  const advance = async ms => {
    const target = clock + ms;
    let steps = 0;
    while (tasks.size) {
      const next = [...tasks.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (next[1].at > target) break;
      assert.ok(++steps < 100, 'No restart loop');
      tasks.delete(next[0]); clock = next[1].at; next[1].fn();
      for (let i = 0; i < 8; i++) await Promise.resolve();
    }
    clock = target;
  };
  const say = text => {
    const result = [{ transcript: text }]; result.isFinal = true;
    recognizers.at(-1).onresult?.({ results: [result] });
  };
  try {
    await microphone.setEnabled(true);
    say('Oi Emy'); await advance(2000);
    assert.deepEqual(requests, ['Oi Emy']);
    guard.startAnswer('Vamos conversar sobre o seu dia.');
    say('Vamos conversar sobre o seu dia.'); guard.endAnswer(); await advance(2000);
    assert.equal(requests.length, 1, 'The answer must never send itself');
    say('Como funciona a gravidade?'); await advance(2000);
    assert.equal(requests.length, 2);
    assert.deepEqual(statuses.at(-1), { enabled: true, status: 'listening' });
    say('Agora me explica a lua.'); await advance(2000);
    assert.equal(requests.length, 3);
    assert.deepEqual(statuses.at(-1), { enabled: true, status: 'listening' });
    await microphone.setEnabled(false);
    const sessions = recognizers.length;
    await advance(10000);
    assert.equal(recognizers.length, sessions, 'User off must stay off');
  } finally { microphone.dispose(); }
});

function eventApiWithReply({ accepted = true, result } = {}) {
  const handlers = new Map();
  return { eventApi: {
    listen: async (name, callback) => { handlers.set(name, callback); return () => handlers.delete(name); },
    emit: async (_name, { requestId }) => {
      handlers.get(DESKTOP_MASCOT_SEND_ACK_EVENT)?.({ payload: { requestId, accepted } });
      if (accepted) handlers.get(DESKTOP_MASCOT_SEND_RESULT_EVENT)?.({ payload: { requestId, ...result } });
    },
  } };
}
test('main chat busy retains a specific error code without a duplicate request', async () => {
  await assert.rejects(sendQuestionThroughMainApp(eventApiWithReply({ accepted: false }), 'Oi', null, {
    requestId: 'busy', signal: new AbortController().signal,
  }), { code: 'main_chat_busy' });
});
test('main chat failure retains available status and code for safe classification', async () => {
  await assert.rejects(sendQuestionThroughMainApp(eventApiWithReply({ result: { ok: false, status: 429, errorCode: 'rate_limited', error: 'Too many requests' } }), 'Oi', null, {
    requestId: 'limited', signal: new AbortController().signal,
  }), { code: 'rate_limited', status: 429 });
});

test('screen inspection uses the AbortSignal helper instead of an AbortController method', () => {
  assert.equal(source.includes('request.controller.assertMascotRequestActive'), false);
  assert.match(
    source,
    /const request = beginRequest\(\);\s+const signal = request\.controller\.signal;[\s\S]*?assertMascotRequestActive\(signal\);/,
  );
});
