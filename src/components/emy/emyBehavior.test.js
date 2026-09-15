import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmyBehavior, normalizeEmySparksIntro, getEmyIdlePhase, getEmyReadingGraceMs, resolveEmyPerformance, resolveEmyGazeIntent } from './emyBehavior.js';
import { PoseController, GazeController, resolveEmyReactionState } from './emyReactionControllers.js';
const plan = (extra = {}) => ({ version: 1, intent: 'explain', emotion: 'affectionate', pose: 'explaining', gazeTarget: 'user', intensity: 0.5, holdMs: 2600, serious: false, ...extra });
test('missing or unsupported behavior keeps legacy compatibility', () => {
  for (const value of [null, undefined, [], 'pose', { version: 2 }]) assert.equal(normalizeEmyBehavior(value), null);
});
test('behavior projects only allowed fields and never controls options or modes', () => {
  const value = normalizeEmyBehavior(plan({ options: ['bad'], resolvedMode: 'sparks', style: {}, command: 'ignored' }));
  assert.deepEqual(Object.keys(value).sort(), ['version', 'intent', 'emotion', 'pose', 'gazeTarget', 'intensity', 'holdMs', 'serious'].sort());
});
test('invalid numbers and invented assets get safe defaults', () => {
  const value = normalizeEmyBehavior(plan({ holdMs: Infinity, intensity: 'high', pose: 'missing.png', gazeTarget: 'javascript' }));
  assert.equal(value.holdMs, 2600); assert.equal(value.intensity, 0.5);
  assert.equal(value.pose, 'default'); assert.equal(value.gazeTarget, 'user');
  assert.equal(normalizeEmyBehavior(plan({ holdMs: -1, intensity: 20 })).holdMs, 600);
  assert.equal(normalizeEmyBehavior(plan({ holdMs: 90000, intensity: 20 })).intensity, 1);
});
test('serious delivery suppresses irony and celebration', () => {
  const value = normalizeEmyBehavior(plan({ serious: true, intent: 'tease', emotion: 'teasing', pose: 'idea', gazeTarget: 'rightPanel' }));
  assert.equal(value.intent, 'reassure'); assert.equal(value.emotion, 'serious');
  assert.equal(value.pose, 'default'); assert.equal(value.gazeTarget, 'user');
  assert.equal(resolveEmyReactionState({ emotion: value.emotion }).visualState, 'serious');
});
test('natural Sparks commentary survives while lists and raw JSON do not', () => {
  assert.equal(normalizeEmySparksIntro('Aham... agora vamos deixar isso natural.'), 'Aham... agora vamos deixar isso natural.');
  for (const text of ['{"options":[]}', '1. Primeira mensagem\n2. Segunda mensagem', '- Mensagem copiada', '```json']) assert.equal(normalizeEmySparksIntro(text), '');
});
test('explicit pose wins emotion mapping, but not processing or local rest', () => {
  assert.equal(PoseController({ emotion: 'happy', behaviorPose: 'explaining' }), 'explaining');
  assert.equal(PoseController({ emotion: 'happy', behaviorPose: 'default' }), 'default');
  assert.equal(PoseController({ thinking: true, behaviorPose: 'waving' }), 'thinking');
  assert.equal(PoseController({ bored: true, behaviorPose: 'idea' }), 'bored');
  assert.equal(PoseController({ emotion: 'happy' }), 'idea');
});
test('eye contact is an active normalized neutral gaze, not a screen coordinate', () => {
  assert.deepEqual(GazeController({ target: 'user', viewportWidth: 1920 }), { target: 'user', active: true, normalized: true, x: 0, y: 0, intensity: 1 });
  assert.equal(GazeController({ target: 'center' }).active, false);
  assert.equal(GazeController({ target: 'rightPanel' }).active, true);
});
test('manual tracking and existing UI gaze outrank conversational gaze', () => {
  assert.equal(resolveEmyGazeIntent({ manualTracking: true, uiTarget: 'image' }), 'center');
  assert.equal(resolveEmyGazeIntent({ performance: plan(), uiTarget: 'rightPanel' }), 'rightPanel');
  assert.equal(resolveEmyGazeIntent({ resting: true }), 'center');
  assert.equal(resolveEmyGazeIntent(), 'user');
});
test('performance works without audio and returns gaze to the user', () => {
  const behavior = plan({ gazeTarget: 'rightPanel' });
  assert.equal(resolveEmyPerformance({ behavior }).pose, 'explaining');
  assert.equal(resolveEmyPerformance({ behavior, elapsedMs: 1200 }).gazeTarget, 'user');
});
test('expired gesture releases its pose and unsupported assets fall back safely', () => {
  const behavior = plan();
  assert.equal(resolveEmyPerformance({ behavior, elapsedMs: 2600 }), null);
  const speaking = resolveEmyPerformance({ behavior, elapsedMs: 2600, presenting: true });
  assert.equal(speaking.pose, 'default'); assert.equal(speaking.emotion, 'affectionate');
  assert.equal(resolveEmyPerformance({ behavior, availablePoses: { default: {} } }).pose, 'default');
});
for (const [elapsed, phase] of [[0, 'normal'], [24999, 'normal'], [25000, 'bored'], [119999, 'bored'], [120000, 'lazy'], [240000, 'recovered'], [86400000, 'recovered']]) {
  test(`inactivity ${elapsed}ms -> ${phase}`, () => assert.equal(getEmyIdlePhase(elapsed), phase));
}
test('invalid clocks do not trigger boredom', () => {
  assert.equal(getEmyIdlePhase(NaN), 'normal'); assert.equal(getEmyIdlePhase(-1), 'normal');
});
test('long answers receive bounded reading grace', () => {
  assert.equal(getEmyReadingGraceMs('Oi, como voce esta?'), 0);
  assert.ok(getEmyReadingGraceMs('palavra '.repeat(100)) > 0);
  assert.equal(getEmyReadingGraceMs('palavra '.repeat(10000)), 30000);
});
test('serious warmth cannot activate the old celebration symbol', () => {
  for (const emotion of ['affectionate', 'shy', 'happy', 'teasing']) {
    const value = normalizeEmyBehavior(plan({ emotion, serious: true }));
    assert.notEqual(resolveEmyReactionState({ emotion: value.emotion }).visualState, 'idea');
  }
});
test('manual poses remain available after a directed reaction expires', () => {
  const expired = resolveEmyPerformance({ behavior: plan(), elapsedMs: 2600 });
  assert.equal(PoseController({ behaviorPose: expired?.pose || '', manualPose: 'waving' }), 'waving');
});
