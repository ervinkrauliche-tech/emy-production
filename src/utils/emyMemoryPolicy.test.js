import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMemoryRequest, memoryPolicyStorageKey, readMemoryPreferences } from './emyMemoryPolicy.js';
const owner = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
test('automatic memory is available without a pinned Sparks topic', () => {
  const request = buildMemoryRequest({ enabled: true });
  assert.equal(request.memoryPolicy.mode, 'auto'); assert.equal(request.memoryContext, '');
  assert.equal(request.selectedMemory, null); assert.equal(request.memory, '');
});
test('current opt-out overrides a previous pinned refinement', () => {
  const request = buildMemoryRequest({ enabled: false, snapshot: { version: 2, mode: 'pinned', pinnedId: id } });
  assert.equal(request.memoryPolicy.mode, 'off'); assert.equal(request.ignoreMemories, true);
});
test('source reference IDs survive refinement, without a stored text snapshot', () => {
  const request = buildMemoryRequest({ enabled: true, snapshot: { version: 2, mode: 'auto', referenceIds: [id] } });
  assert.deepEqual(request.memoryPolicy.referenceIds, [id]); assert.equal(request.selectedMemoryText, '');
});
test('empty source references stay empty rather than starting a new search', () => {
  assert.deepEqual(buildMemoryRequest({ enabled: true, snapshot: { version: 2, mode: 'auto', referenceIds: [] } }).memoryPolicy.referenceIds, []);
});
test('explicit personalization opt-out overrides automatic mode', () => {
  assert.equal(buildMemoryRequest({ enabled: true, personalization: { useMemoriesWhenUseful: false } }).memoryPolicy.mode, 'off');
});
test('storage is isolated by authenticated account, not a global legacy key', () => {
  const keys = [];
  const storage = { getItem: (key) => { keys.push(key); return JSON.stringify({ enabled: false, learningEnabled: false }); } };
  assert.equal(readMemoryPreferences(owner, storage).enabled, false);
  assert.deepEqual(keys, [memoryPolicyStorageKey(owner)]);
  assert.notEqual(memoryPolicyStorageKey(owner), memoryPolicyStorageKey(id));
  assert.equal(memoryPolicyStorageKey(''), null);
});
test('unreadable settings fail closed instead of reactivating memory', () => {
  const storage = { getItem: () => { throw new Error('Storage unavailable'); } };
  assert.deepEqual(readMemoryPreferences(owner, storage), { enabled: false, learningEnabled: false });
});
test('new accounts do not opt in to learning automatically', () => {
  assert.equal(readMemoryPreferences(owner, { getItem: () => null }).learningEnabled, false);
});
