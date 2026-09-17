import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from './emyMemoryStore.ts';
const owner = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
const foreign = '33333333-3333-4333-8333-333333333333';
const record = { id, user_id: owner, content: 'Prefiro respostas curtas.', kind: 'preference', scope: 'user', scope_id: '', modes: ['mind'], status: 'active', revision: 1 };
const auto = { version: 2, mode: 'auto', learningEnabled: true };
function database(responder) {
  const queries = [];
  class Query {
    constructor(table, rpc = null) { this.table = table; this.rpc = rpc; this.calls = []; queries.push(this); }
    then(resolve, reject) { return Promise.resolve().then(() => responder(this)).then(resolve, reject); }
  }
  for (const method of ['select', 'eq', 'order', 'limit', 'in', 'upsert', 'update', 'delete', 'single', 'maybeSingle', 'abortSignal']) {
    Query.prototype[method] = function (...args) { this.calls.push([method, ...args]); return this; };
  }
  return { queries, from: (table) => new Query(table), rpc: (name, args) => new Query(name, args) };
}
const has = (query, name, key, value) => query.calls.some((call) => call[0] === name && call[1] === key && call[2] === value);
test('off policy never queries the database', async () => {
  const db = database(() => { throw new Error('Unexpected query'); });
  assert.equal((await createMemoryStore(db).context(owner, {})).status, 'off');
  assert.equal(db.queries.length, 0);
});
test('database outage returns an empty unavailable context, not a broken response', async () => {
  const db = database(() => ({ error: { message: 'offline' } }));
  const context = await createMemoryStore(db).context(owner, { mode: 'mind', memoryPolicy: auto });
  assert.equal(context.status, 'unavailable'); assert.equal(context.items.length, 0);
});
test('a deleted pinned memory is not recovered from client text', async () => {
  const db = database(() => ({ data: [] }));
  const context = await createMemoryStore(db).context(owner, { mode: 'mind', selectedMemoryText: 'old text', memoryPolicy: { ...auto, mode: 'pinned', pinnedId: id } });
  assert.equal(context.status, 'not_found'); assert.deepEqual(context.items, []);
});
test('repository enforces owner filters and discards unexpected foreign rows', async () => {
  const db = database(() => ({ data: [record, { ...record, user_id: foreign }] }));
  assert.equal((await createMemoryStore(db).list(owner)).length, 1);
  assert.ok(has(db.queries[0], 'eq', 'user_id', owner));
});
test('a failed write cannot produce a saved record', async () => {
  const db = database(() => ({ error: { message: 'write failed' } }));
  await assert.rejects(createMemoryStore(db).create(owner, record), (error) => error.message === 'write failed');
});
test('create deduplicates without accepting a client-provided owner or source', async () => {
  const db = database((query) => ({ data: query.calls.some((call) => call[0] === 'upsert') ? null : record }));
  const saved = await createMemoryStore(db).create(owner, { ...record, user_id: foreign, source: 'learning' });
  assert.equal(saved.id, id);
  const payload = db.queries[0].calls.find((call) => call[0] === 'upsert')[1];
  assert.equal(payload.user_id, owner); assert.equal(payload.source, 'manual');
});
test('editing checks revision and cannot silently overwrite a concurrent edit', async () => {
  const db = database(() => ({ data: record }));
  await assert.rejects(createMemoryStore(db).update(owner, id, { content: 'New preference' }, 9), /mudou/);
  assert.equal(db.queries.length, 1);
});
test('hard delete always specifies both owner and item', async () => {
  const db = database(() => ({ data: [{ id }] }));
  await createMemoryStore(db).remove(owner, id);
  assert.ok(has(db.queries[0], 'eq', 'user_id', owner));
  assert.ok(has(db.queries[0], 'eq', 'id', id));
  assert.ok(db.queries[0].calls.some((call) => call[0] === 'delete'));
});
test('learning remains pending and records the user quote, not a model guess', async () => {
  const db = database((query) => ({ data: query.table === 'emy_memory_items' ? null : { ...record, status: 'pending' } }));
  const body = { mode: 'mind', message: record.content, memoryPolicy: auto, requestId: id };
  await createMemoryStore(db).proposeLearning(owner, body, 'mind-listen');
  const payload = db.queries[1].calls.find((call) => call[0] === 'upsert')[1];
  assert.equal(payload.status, 'pending'); assert.equal(payload.source_excerpt, body.message);
  assert.equal(payload.user_id, owner); assert.deepEqual(payload.modes, ['mind']);
});
test('approval uses the atomic RPC with owner and expected revision', async () => {
  const db = database(() => ({ data: { memory: record } }));
  const saved = await createMemoryStore(db).approveLearning(owner, id, 1);
  assert.equal(saved.id, id); assert.equal(db.queries[0].table, 'emy_approve_learning');
  assert.deepEqual(db.queries[0].rpc, { p_user_id: owner, p_event_id: id, p_expected_revision: 1 });
});

test('explicit person pin establishes a missing context but cannot override another person', async () => {
  const personRecord = { ...record, scope: 'person', scope_id: 'person-ana' };
  const db = database(() => ({ data: [personRecord] }));
  const body = { mode: 'mind', memoryPolicy: { ...auto, mode: 'pinned', pinnedId: id } };
  assert.equal((await createMemoryStore(db).context(owner, body)).items.length, 1);
  assert.equal((await createMemoryStore(db).context(owner, { ...body, personId: 'person-bea' })).items.length, 0);
});
