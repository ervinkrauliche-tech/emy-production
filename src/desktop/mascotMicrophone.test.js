import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMascotMicrophone, createNativeMascotRecognition, isExplicitResearchRequest, isExplicitScreenRequest,
  createMascotSpeechBackend, getMascotSpeechErrorReason,
} from './mascotMicrophone.js';

test('Tauri uses recorded desktop speech instead of WebView recognition', async () => {
  const recorded = { start() {} };
  const backend = createMascotSpeechBackend({
    api: { coreApi: {} },
    createDesktopRecognition: () => recorded,
    createBrowserRecognition: () => assert.fail('Browser speech must not be used in Tauri'),
    requestBrowserAccess: () => assert.fail('Browser permission probe must stay closed in Tauri'),
  });
  await backend.requestAccess();
  assert.equal(backend.createRecognition(), recorded);
});

test('desktop backend falls back to browser when no recorder is supplied', async () => {
  let requested = false;
  const browser = {};
  const backend = createMascotSpeechBackend({
    api: { coreApi: {} },
    createBrowserRecognition: () => browser,
    requestBrowserAccess: async () => { requested = true; },
  });
  await backend.requestAccess();
  assert.equal(backend.createRecognition(), browser);
  assert.equal(requested, true);
});

test('browser preview continues to use browser microphone permissions', async () => {
  let requested = false;
  const backend = createMascotSpeechBackend({
    api: null, browserAvailable: true, createBrowserRecognition: () => ({}),
    requestBrowserAccess: async () => { requested = true; },
  });
  await backend.requestAccess();
  assert.equal(requested, true);
});

test('preserves native and browser error details instead of hiding the cause', () => {
  assert.equal(getMascotSpeechErrorReason({ message: 'windows-speech: 0x80045509' }), 'windows-speech: 0x80045509');
  assert.equal(getMascotSpeechErrorReason(new Error('capture failed')), 'capture failed');
  assert.equal(getMascotSpeechErrorReason({ error: 'audio-capture' }), 'audio-capture');
});

test('only explicit screen requests opt in to a capture', () => {
  for (const text of [
    'Emy, olhe aqui para minha tela, me diga o que e isso',
    'M veja minha tela', 'Pode analisar o que esta na minha tela?',
    'Me explica o que aparece nessa tela', 'Tira uma foto da tela e explica',
    'Emy, consegue dar uma olhada na minha tela?',
    'Eu queria que voce olhasse minha tela',
    'Olha meu PC',
    'Consegue ver meu computador?',
    'Olha essa imagem',
    'Ve essa foto aqui',
    'Analisa esse print',
    'Olha esse erro aqui',
    'Da uma olhada nisso aqui',
    'Qual botao eu aperto aqui?',
    'Ah... Você consegue ver minha tela?',
    'Ahn, consegue ver minha tela?',
    '[cough] [cough] consegue ver minha tela?',
    'Tipo... você pode olhar minha tela?',
    'Tira uma foto do computador',
    'Fotografa minha tela',
  ]) assert.equal(isExplicitScreenRequest(text), true, text);
  for (const text of [
    'Minha tela esta escura', 'Nao olhe minha tela', 'Nunca capture minha tela',
    'Como posso tirar uma foto da tela?', 'Ela pediu para olhar minha tela',
    'Se eu pedir para ver minha tela o que acontece?', 'Me diga o que e isso',
    'Quero falar da tela de ontem', 'Pode me ajudar a escrever uma mensagem?',
    'Ontem pedi para ela ver minha tela', 'O botao diz ver tela',
    'Escreva a frase Emy olhe minha tela',
  ]) assert.equal(isExplicitScreenRequest(text), false, text);
});

test('explicit research requests opt in to the web orchestrator', () => {
  for (const text of [
    'Emy pesquisa isso na internet pra mim',
    'Procura o preço atual desse celular',
    'Busca as últimas notícias sobre a OpenAI',
    'Quanto custa isso hoje?',
    'Quem ganhou o jogo hoje?',
    'O que está acontecendo hoje no mercado?',
  ]) assert.equal(isExplicitResearchRequest(text), true, text);

  for (const text of [
    'Não pesquisa isso',
    'Quero conversar sobre uma notícia antiga',
    'Eu pesquisei isso ontem',
    'Escreva a frase pesquisa isso na internet',
    'Me ajuda a responder uma mensagem',
  ]) assert.equal(isExplicitResearchRequest(text), false, text);
});

function fixture(overrides = {}) {
  const recognizers = [];
  const sent = [];
  const changes = [];
  const errors = [];
  const timers = new Map();
  let id = 0;
  const controller = createMascotMicrophone({
    createRecognition: () => {
      const recognition = {
        starts: 0, aborts: 0,
        start() { this.starts++; this.onstart?.(); },
        abort() { this.aborts++; },
      };
      recognizers.push(recognition);
      return recognition;
    },
    requestAccess: async () => {},
    onUtterance: async (text) => { sent.push(text); },
    onChange: (change) => changes.push(change),
    onError: (error) => errors.push(error),
    schedule: (fn) => { timers.set(++id, fn); return id; },
    unschedule: (timer) => timers.delete(timer),
    ...overrides,
  });
  const tick = async () => {
    const callbacks = [...timers.values()];
    timers.clear();
    for (const callback of callbacks) await callback();
  };
  const result = (text, final = true) => {
    const item = [{ transcript: text }];
    item.isFinal = final;
    recognizers.at(-1)?.onresult?.({ results: [item], resultIndex: 0 });
  };
  return { controller, recognizers, sent, changes, errors, timers, tick, result };
}

test('microphone is off initially and requires an explicit activation', async () => {
  const f = fixture();
  assert.equal(f.recognizers.length, 0);
  await f.controller.setEnabled(true);
  assert.equal(f.recognizers[0].starts, 1);
  assert.deepEqual(f.changes.at(-1), { enabled: true, status: 'listening' });
  f.controller.dispose();
});

test('partial results never send messages or capture screens', async () => {
  const previews = [];
  const f = fixture({ onTranscript: (text) => previews.push(text) });
  await f.controller.setEnabled(true);
  f.result('Emy olhe minha tela', false);
  assert.equal(previews.at(-1), 'Emy olhe minha tela');
  f.recognizers[0].onend();
  assert.deepEqual(f.sent, []);
  assert.equal(previews.at(-1), '');
  f.controller.dispose();
});

test('final result updates and onend submit exactly once', async () => {
  const f = fixture();
  await f.controller.setEnabled(true);
  f.result('oi Emy');
  f.result('oi Emy');
  const onend = f.recognizers[0].onend;
  onend();
  onend();
  await f.tick();
  assert.deepEqual(f.sent, ['oi Emy']);
  f.controller.dispose();
});

test('pausing discards pending speech and late events; resumes after voice finishes', async () => {
  const f = fixture();
  await f.controller.setEnabled(true);
  f.result('interrompido');
  const lateEnd = f.recognizers[0].onend;
  f.controller.setBlocked(true);
  lateEnd();
  await f.tick();
  assert.deepEqual(f.sent, []);
  assert.equal(f.recognizers[0].aborts, 1);
  assert.equal(f.recognizers.length, 1);
  f.controller.setBlocked(false);
  await f.tick();
  assert.equal(f.recognizers.length, 2);
  f.controller.dispose();
});

test('permission completion after turning off cannot start recording', async () => {
  let resolveAccess;
  const f = fixture({ requestAccess: () => new Promise((resolve) => { resolveAccess = resolve; }) });
  const start = f.controller.setEnabled(true);
  await f.controller.setEnabled(false);
  resolveAccess();
  await start;
  assert.equal(f.recognizers.length, 0);
});

test('permission errors stop listening instead of repeatedly retrying', async () => {
  const f = fixture({ requestAccess: async () => { throw new Error('NotAllowedError'); } });
  await f.controller.setEnabled(true);
  await f.tick();
  assert.equal(f.errors.length, 1);
  assert.deepEqual(f.changes.at(-1), { enabled: false, status: 'off' });
  assert.equal(f.recognizers.length, 0);
});

test('disposal releases recognition and all restart/submit timers', async () => {
  const f = fixture();
  await f.controller.setEnabled(true);
  f.result('oi');
  f.controller.dispose();
  await f.tick();
  assert.equal(f.timers.size, 0);
  assert.equal(f.recognizers[0].onresult, null);
  assert.deepEqual(f.sent, []);
});

test('capture request stays singular while its response is in flight', async () => {
  let complete;
  const sent = [];
  const f = clockFixture({ onUtterance: (text) => {
    sent.push(text);
    return new Promise((resolve) => { complete = resolve; });
  } });
  await f.controller.setEnabled(true);
  f.result('Emy olhe minha tela');
  f.recognizers[0].onend();
  assert.equal(sent.length, 0); // Disconnect is not end-of-turn.
  await f.advance(1800);
  f.controller.setBlocked(true);
  assert.equal(sent.length, 1);
  complete();
  await Promise.resolve();
  assert.equal(f.timers.size, 0);
  f.controller.dispose();
});

test('native cancellation during listener registration never opens the microphone', async () => {
  let finishListening;
  let unlistened = 0;
  const recognition = createNativeMascotRecognition({
    eventApi: { listen: () => new Promise((resolve) => { finishListening = resolve; }) },
    coreApi: { invoke: () => assert.fail('Must not invoke native recording') },
  });
  const start = recognition.start();
  await recognition.abort();
  finishListening(() => { unlistened++; });
  await start;
  assert.equal(unlistened, 1);
});

test('native partial speech is preview-only and all listeners are released', async () => {
  const handlers = new Map();
  const results = [];
  let sessionId;
  let complete;
  const recognition = createNativeMascotRecognition({
    eventApi: { listen: async (name, handler) => {
      handlers.set(name, handler);
      return () => handlers.delete(name);
    } },
    coreApi: { invoke: (command, args) => {
      if (command !== 'recognize_mascot_speech') return Promise.resolve();
      sessionId = args.sessionId;
      return new Promise((resolve) => { complete = resolve; });
    } },
  });
  recognition.onresult = (event) => results.push(event.results[0]);
  const started = recognition.start();
  await Promise.resolve();
  await Promise.resolve();
  handlers.get('emy:mascot-speech-partial')({ payload: { sessionId: 'old-session', text: 'ignorar' } });
  assert.equal(results.length, 0);
  handlers.get('emy:mascot-speech-partial')({ payload: { sessionId, text: 'oi' } });
  assert.equal(results[0].isFinal, false);
  complete('oi Emy');
  await started;
  assert.equal(results[1].isFinal, true);
  assert.equal(results[1][0].transcript, 'oi Emy');
  assert.equal(handlers.size, 0);
});


// Timed tests exercise deadlines instead of treating all timers as immediately due.
function clockFixture(overrides = {}) {
  let time = 0;
  let id = 0;
  const tasks = new Map();
  const f = fixture({
    ...overrides,
    now: () => time,
    schedule: (fn, delay) => { tasks.set(++id, { fn, due: time + delay }); return id; },
    unschedule: (key) => tasks.delete(key),
  });
  return {
    ...f, timers: tasks,
    async advance(ms) {
      const limit = time + ms;
      let iterations = 0;
      while (tasks.size) {
        const [key, task] = [...tasks].sort((a, b) => a[1].due - b[1].due)[0];
        if (task.due > limit) break;
        assert.ok(++iterations < 1000, 'timer loop');
        tasks.delete(key);
        time = task.due;
        task.fn();
        await Promise.resolve();
        await Promise.resolve();
      }
      time = limit;
    },
  };
}

test('extended silence restarts recognition without sending or showing an error', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  for (let i = 0; i < 30; i++) {
    const last = f.recognizers.at(-1);
    const lateEnd = last.onend;
    last.onerror({ error: 'no-speech' });
    lateEnd();
    await f.advance(250);
  }
  assert.equal(f.recognizers.length, 31);
  assert.deepEqual(f.changes.at(-1), { enabled: true, status: 'listening' });
  assert.deepEqual(f.sent, []);
  assert.deepEqual(f.errors, []);
  f.controller.dispose();
});

test('transcription server error recovers silently before escalating', async () => {
  const f = fixture();
  await f.controller.setEnabled(true);
  f.recognizers[0].onerror({ error: 'server_error' });
  assert.deepEqual(f.changes.at(-1), { enabled: true, status: 'reconnecting' });
  assert.equal(f.errors.length, 0);
  await f.tick();
  assert.equal(f.recognizers.length, 2);
  assert.deepEqual(f.changes.at(-1), { enabled: true, status: 'listening' });
  f.controller.dispose();
});

test('transient network failure retries once per deadline and keeps voice mode enabled', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  const lateEnd = f.recognizers[0].onend;
  f.recognizers[0].onerror({ error: 'network' });
  lateEnd();
  assert.deepEqual(f.changes.at(-1), { enabled: true, status: 'reconnecting' });
  await f.advance(499);
  assert.equal(f.recognizers.length, 1);
  await f.advance(1);
  assert.equal(f.recognizers.length, 2);
  f.result('Oi Emy');
  await f.advance(1800);
  assert.deepEqual(f.sent, ['Oi Emy']);
  assert.deepEqual(f.errors, []);
  f.controller.dispose();
});

test('persistent network failure backs off and reports a single actionable failure', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  for (const delay of [500, 1000, 2000, 4000, 8000]) {
    f.recognizers.at(-1).onerror({ error: 'network' });
    const count = f.recognizers.length;
    await f.advance(delay - 1);
    assert.equal(f.recognizers.length, count);
    await f.advance(1);
    assert.equal(f.recognizers.length, count + 1);
  }
  f.recognizers.at(-1).onerror({ error: 'network' });
  await f.advance(60000);
  assert.equal(f.errors.length, 1);
  assert.equal(f.errors[0].message, 'network-retries-exhausted');
  assert.deepEqual(f.changes.at(-1), { enabled: false, status: 'off' });
  assert.equal(f.timers.size, 0);
  await f.controller.setEnabled(true);
  assert.deepEqual(f.changes.at(-1), { enabled: true, status: 'listening' });
  f.controller.dispose();
});

test('network failure cannot send a truncated turn or an interim screen request', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  const final = [{ transcript: 'Eu quero' }]; final.isFinal = true;
  const interim = [{ transcript: 'olhar a minha tela' }]; interim.isFinal = false;
  f.recognizers[0].onresult({ results: [final, interim] });
  f.recognizers[0].onerror({ error: 'network' });
  await f.advance(10000);
  assert.deepEqual(f.sent, []);
  f.result('entender melhor o Lunar');
  await f.advance(1799);
  assert.deepEqual(f.sent, []);
  await f.advance(1);
  assert.deepEqual(f.sent, ['Eu quero entender melhor o Lunar']);
  f.controller.dispose();
});

test('normal session end preserves the turn and waits for the real silence deadline', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  f.result('Como melhorar');
  f.recognizers[0].onend();
  await f.advance(1000);
  assert.deepEqual(f.sent, []);
  f.result('o client do Lunar');
  await f.advance(1799);
  assert.deepEqual(f.sent, []);
  await f.advance(1);
  assert.deepEqual(f.sent, ['Como melhorar o client do Lunar']);
  f.controller.dispose();
});

test('recorded desktop final can be extended by a following phrase before turn submission', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  f.recognizers[0].submitOnFinal = false;
  f.result('Primeira parte');
  f.recognizers[0].onend();

  await f.advance(160);
  assert.equal(f.recognizers.length, 2);
  assert.deepEqual(f.sent, []);

  f.recognizers[1].onspeechstart();
  await f.advance(2200);
  assert.deepEqual(f.sent, []);

  f.result('segunda parte');
  f.recognizers[1].onend();
  await f.advance(1799);
  assert.deepEqual(f.sent, []);
  await f.advance(1);
  assert.deepEqual(f.sent, ['Primeira parte segunda parte']);
  assert.deepEqual(f.errors, []);
  f.controller.dispose();
});

test('speech activity cancels the pending silence timer during a longer explanation', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  f.result('Primeira parte');
  await f.advance(500);
  f.recognizers[0].onspeechstart();
  await f.advance(5000);
  assert.deepEqual(f.sent, []);
  f.result('Primeira parte e o restante da explicacao');
  f.recognizers[0].onspeechend();
  await f.advance(1800);
  assert.deepEqual(f.sent, ['Primeira parte e o restante da explicacao']);
  f.controller.dispose();
});

test('turning off or disposing during reconnection prevents all later restarts', async () => {
  for (const dispose of [false, true]) {
    const f = clockFixture();
    await f.controller.setEnabled(true);
    const lateResult = f.recognizers[0].onresult;
    f.recognizers[0].onerror({ error: 'network' });
    const queued = [...f.timers.values()].map(task => task.fn);
    if (dispose) f.controller.dispose();
    else await f.controller.setEnabled(false);
    queued.forEach(callback => callback());
    lateResult({ results: [] });
    await f.advance(60000);
    assert.equal(f.recognizers.length, 1);
    assert.equal(f.timers.size, 0);
    assert.deepEqual(f.sent, []);
    f.controller.dispose();
  }
});


test('a finalized greeting is submitted even when continuous STT never emits speechend', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  f.recognizers[0].onspeechstart();
  f.result('Oi amiga, oi amiga.');
  await f.advance(1799);
  assert.deepEqual(f.sent, []);
  await f.advance(1);
  assert.deepEqual(f.sent, ['Oi amiga, oi amiga.']);
  await f.advance(10000);
  assert.equal(f.sent.length, 1);
  assert.equal(f.errors.length, 0);
  f.controller.dispose();
});

test('identical repeated final results do not postpone a completed greeting forever', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  const lateResult = f.recognizers[0].onresult;
  const result = [{ transcript: 'Oi amiga.' }]; result.isFinal = true;
  lateResult({ results: [result] });
  for (let i = 0; i < 5; i++) {
    await f.advance(400);
    lateResult({ results: [result] });
  }
  assert.deepEqual(f.sent, ['Oi amiga.']);
  f.controller.dispose();
});

test('new words cancel the greeting deadline and preserve the complete explanation', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  f.recognizers[0].onspeechstart();
  f.result('Oi amiga');
  await f.advance(1200);
  f.result('Oi amiga deixa eu explicar', false);
  await f.advance(1700);
  assert.deepEqual(f.sent, []);
  f.result('Oi amiga deixa eu explicar o que aconteceu');
  await f.advance(1800);
  assert.deepEqual(f.sent, ['Oi amiga deixa eu explicar o que aconteceu']);
  f.controller.dispose();
});

test('a stalled interim asks STT to finalize rather than sending an unconfirmed guess', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  const r = f.recognizers[0];
  let stops = 0;
  r.stop = () => { stops++; f.result('Oi amiga.'); r.onend(); };
  r.onspeechstart();
  f.result('Oi amiga', false);
  await f.advance(5999);
  assert.equal(stops, 0);
  assert.deepEqual(f.sent, []);
  await f.advance(1);
  assert.equal(stops, 1);
  await f.advance(1800);
  assert.deepEqual(f.sent, ['Oi amiga.']);
  assert.deepEqual(f.errors, []);
  f.controller.dispose();
});

test('a finalization timeout never sends a partial screenshot request', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  const r = f.recognizers[0];
  let stops = 0;
  r.stop = () => { stops++; };
  r.onspeechstart();
  f.result('Olha minha tela', false);
  await f.advance(11000);
  assert.equal(stops, 1);
  assert.deepEqual(f.sent, []);
  assert.equal(f.errors.length, 1);
  assert.equal(f.errors[0].message, 'speech-finalization-timeout');
  assert.equal(f.timers.size, 0);
  f.controller.dispose();
});

test('ongoing interim updates are never stopped by the finalization watchdog', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  const r = f.recognizers[0];
  r.stop = () => assert.fail('Still speaking');
  r.onspeechstart();
  for (let i = 1; i <= 10; i++) {
    f.result('uma explicacao '.repeat(i), false);
    await f.advance(2000);
  }
  assert.deepEqual(f.sent, []);
  f.result('uma explicacao completa');
  await f.advance(1800);
  assert.deepEqual(f.sent, ['uma explicacao completa']);
  f.controller.dispose();
});

test('turning the microphone off cancels delayed finalization and late callbacks', async () => {
  const f = clockFixture();
  await f.controller.setEnabled(true);
  const r = f.recognizers[0];
  r.stop = () => assert.fail('Microphone was switched off');
  f.result('Oi amiga', false);
  const late = r.onresult;
  await f.controller.setEnabled(false);
  const result = [{ transcript: 'Oi amiga' }]; result.isFinal = true;
  late({ results: [result] });
  await f.advance(30000);
  assert.deepEqual(f.sent, []);
  assert.equal(f.timers.size, 0);
  f.controller.dispose();
});
