import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Static contract checks only: these do not execute SQL or substitute for a staging RLS test.
const sql = readFileSync(new URL('../../migrations/20260915000100_emy_memory_v2.sql', import.meta.url), 'utf8');
test('memory migration is additive and does not mutate the legacy table', () => {
  assert.match(sql, /begin;[\s\S]*commit;/);
  assert.doesNotMatch(sql, /(?:drop\s+table|delete\s+from|update|alter\s+table)\s+(?:public\.)?emy_memories\b/i);
  for (const table of ['emy_memory_items', 'emy_learning_events']) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`));
  }
  assert.match(sql, /using \(\(select auth\.uid\(\)\) = user_id\)/);
});
test('learning approval stays owner-bound, locked and inaccessible to anonymous callers', () => {
  assert.match(sql, /security definer set search_path = ''/);
  assert.match(sql, /auth\.uid\(\) = p_user_id/);
  assert.match(sql, /id = p_event_id and user_id = p_user_id for update/);
  assert.match(sql, /v_event\.revision <> p_expected_revision/);
  assert.match(sql, /revoke all on function public\.emy_approve_learning\(uuid, uuid, integer\) from public, anon/);
  assert.match(sql, /with check \(\(select auth\.uid\(\)\) = user_id and status = 'rejected'\)/);
  assert.match(sql, /foreign key \(user_id, memory_id\)[\s\S]*?on delete cascade/);
});
