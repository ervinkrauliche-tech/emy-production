import test from 'node:test';
import assert from 'node:assert/strict';
import { extractMemoryCommand, normalizeMemoryPolicy, selectMemoryItems, buildMemoryPrompt, extractPreferenceLearning, validateMemoryInput } from './emyMemory.ts';
import { selectEmySkills } from './emySkills.ts';
const owner = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
const other = '33333333-3333-4333-8333-333333333333';
const auto = { version: 2, mode: 'auto', pinnedId: null, learningEnabled: true };
const body = { mode: 'mind', message: 'Prefiro respostas curtas.', memoryPolicy: auto };
const item = { id, user_id: owner, content: 'Prefiro respostas curtas.', kind: 'preference', scope: 'user', scope_id: '', modes: ['mind'], status: 'active' };
for (const message of ['Não salve na memória que prefiro respostas curtas.', 'Ela disse: salve na memória que gosta de cinema.', '"Salve na memória que gosto de café"', '> guarde na memória isto', 'Pode explicar o comando salve na memória?', 'Não quero que você memorize isso.']) {
  test(`does not save quoted or negated command: ${message}`, () => assert.equal(extractMemoryCommand({ message }), null));
}
for (const message of ['Salve na memória que gosto de café.', 'Emy, por favor guarde na memória: gosto de café.', 'Lembre-se de que gosto de café.']) {
  test(`recognizes a direct save: ${message}`, () => assert.equal(extractMemoryCommand({ message })?.text, 'gosto de café.'));
}
test('ambiguous command asks for detail instead of storing a pronoun', () => assert.equal(extractMemoryCommand({ message: 'Memorize isso' })?.text, ''));
test('a memoryText field cannot substitute for the current message', () => assert.equal(extractMemoryCommand({ message: 'Oi', memoryText: 'salve na memória café' }), null));
for (const override of [{ ignoreMemories: true }, { useMemories: false }, { memoryEnabled: false }, { memoryMode: 'none' }, { personalization: { useMemoriesWhenUseful: false } }]) {
  test(`explicit opt out wins: ${JSON.stringify(override)}`, () => assert.equal(normalizeMemoryPolicy({ ...body, ...override, selectedMemoryText: 'old memory' }).mode, 'off'));
}
test('unsupported versions and text-only selections fail closed', () => {
  assert.equal(normalizeMemoryPolicy({ memoryPolicy: { version: 99, mode: 'auto' } }).mode, 'off');
  assert.equal(normalizeMemoryPolicy({ memoryMode: 'single', selectedMemory: 'gosto de café' }).mode, 'off');
});
for (const invalid of [{ user_id: other }, { modes: ['sparks'] }, { status: 'archived' }, { expires_at: '2020-01-01' }, { scope: 'conversation', scope_id: 'other-conversation' }, { scope: 'person', scope_id: 'other-person' }]) {
  test(`isolates memory by owner/state/context: ${JSON.stringify(invalid)}`, () => assert.deepEqual(selectMemoryItems([{ ...item, ...invalid }], owner, body), []));
}
test('empty reference snapshot does not run a new search', () => assert.deepEqual(selectMemoryItems([item], owner, { ...body, memoryPolicy: { ...auto, referenceIds: [] } }), []));
test('unrelated facts are not retrieved', () => assert.deepEqual(selectMemoryItems([{ ...item, kind: 'fact', content: 'Visitei Curitiba em janeiro.' }], owner, body), []));
test('pinned ID never bypasses ownership', () => assert.deepEqual(selectMemoryItems([{ ...item, user_id: other }], owner, { ...body, memoryPolicy: { ...auto, mode: 'pinned', pinnedId: id } }), []));
test('without-context actions do not revive an old conversation topic', () => assert.deepEqual(selectMemoryItems([{ ...item, kind: 'fact' }], owner, { ...body, withoutContext: true }), []));
test('preferences adjust help rather than forcing two Sparks options', () => {
  const prompt = buildMemoryPrompt(selectMemoryItems([item], owner, body), auto);
  assert.ok(prompt.includes('Preferencias ajustam'));
  assert.ok(!prompt.includes('pelo menos duas options'));
});
test('learning requires explicit opt-in and mode remains local', () => {
  assert.equal(extractPreferenceLearning({ ...body, memoryPolicy: { ...auto, learningEnabled: false } }), null);
  assert.deepEqual(extractPreferenceLearning(body)?.modes, ['mind']);
  assert.equal(extractPreferenceLearning(body)?.source_excerpt, body.message);
});
for (const message of ['Ela disse: prefiro respostas curtas.', 'Prefiro respostas curtas, mas não salve isso.', 'Acho que ela está brava.', '"Prefiro respostas curtas"']) {
  test(`does not learn guesses/quotes/opt-outs: ${message}`, () => assert.equal(extractPreferenceLearning({ ...body, message }), null));
}
test('input validation rejects arbitrary kinds, empty modes and overlong data', () => {
  for (const changes of [{ kind: 'soul' }, { modes: [] }, { content: 'x'.repeat(1601) }, { scope: 'person', scope_id: '' }]) assert.throws(() => validateMemoryInput({ ...item, ...changes }));
});
test('skills follow mode and preserve refinement purpose', () => {
  assert.equal(selectEmySkills({ mode: 'sparks', action: 'refine_sparks_option' })[0].id, 'sparks-refine');
  assert.equal(selectEmySkills({ mode: 'mind' })[0].id, 'mind-listen');
});
