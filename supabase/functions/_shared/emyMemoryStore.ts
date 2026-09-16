import { MEMORY_TABLE, LEARNING_TABLE, asRecord, memoryText, isMemoryId, validateMemoryInput, normalizeMemoryItem, normalizeMemoryPolicy, selectMemoryItems, extractPreferenceLearning } from './emyMemory.ts';
import type { MemoryInput, MemoryContext, MemoryItem } from './emyMemory.ts';
// Structural boundary keeps the same repository usable with Supabase and offline test doubles.
export type MemoryDatabase = { from: (table: string) => any; rpc: (name: string, args: Record<string, unknown>) => any };
function requireId(value: unknown, label = 'Identificação'): string {
  if (!isMemoryId(value)) throw new Error(`${label} inválida para a memória.`);
  return value;
}
async function run(query: any, timeoutMs = 6000) {
  const result = await (typeof query.abortSignal === 'function' ? query.abortSignal(AbortSignal.timeout(timeoutMs)) : query);
  if (result.error) throw result.error;
  return result.data;
}
export async function memoryFingerprint(input: MemoryInput): Promise<string> {
  const canonical = [input.kind, input.scope, input.scope_id, [...input.modes].sort().join(','), input.content].join('|');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
export function createMemoryStore(db: MemoryDatabase) {
  const own = (table: string, userId: string) => db.from(table).select('*').eq('user_id', requireId(userId, 'Usuário'));
  async function get(userId: string, id: string): Promise<MemoryItem> {
    const item = normalizeMemoryItem(await run(own(MEMORY_TABLE, userId).eq('id', requireId(id)).single()));
    if (!item || item.user_id !== userId) throw new Error('Memória não encontrada.');
    return item;
  }
  async function list(userId: string, includeArchived = false): Promise<MemoryItem[]> {
    let query = own(MEMORY_TABLE, userId).order('updated_at', { ascending: false }).limit(500);
    if (!includeArchived) query = query.eq('status', 'active');
    const data = await run(query);
    return (Array.isArray(data) ? data : []).map(normalizeMemoryItem)
      .filter((item): item is MemoryItem => Boolean(item && item.user_id === userId));
  }
  async function create(userId: string, value: unknown, source = 'manual', sourceRef: string | null = null) {
    requireId(userId, 'Usuário');
    const input = validateMemoryInput(value);
    const fingerprint = await memoryFingerprint(input);
    const payload = { ...input, user_id: userId, fingerprint,
      source: source === 'chat_command' ? source : 'manual', source_ref: memoryText(sourceRef).slice(0, 160) || null };
    const data = await run(db.from(MEMORY_TABLE).upsert(payload, { onConflict: 'user_id,fingerprint', ignoreDuplicates: true }).select('*').maybeSingle());
    const existing = data || await run(own(MEMORY_TABLE, userId).eq('fingerprint', fingerprint).single());
    const item = normalizeMemoryItem(existing);
    if (!item || item.user_id !== userId) throw new Error('A gravação da memória não foi confirmada.');
    if (item.status !== 'active') throw new Error('Esta memória está desativada. Reative-a na tela Memória da Emy.');
    return item;
  }
  async function update(userId: string, id: string, values: unknown, expectedRevision?: number) {
    const previous = await get(userId, id);
    if (expectedRevision !== undefined && previous.revision !== expectedRevision) throw new Error('Esta memória mudou. Atualize a lista antes de editar.');
    const input = validateMemoryInput({ ...previous, ...asRecord(values) });
    const item = normalizeMemoryItem(await run(db.from(MEMORY_TABLE).update(input).eq('user_id', userId).eq('id', id).eq('revision', previous.revision).select('*').single()));
    if (!item || item.user_id !== userId) throw new Error('A alteração não foi confirmada. Atualize a lista.');
    return item;
  }
  async function remove(userId: string, id: string) {
    requireId(userId, 'Usuário'); requireId(id);
    await run(db.from(MEMORY_TABLE).delete().eq('user_id', userId).eq('id', id).select('id'));
    return true;
  }
  async function context(userId: string, body: Record<string, unknown>): Promise<MemoryContext> {
    const policy = normalizeMemoryPolicy(body);
    if (policy.mode === 'off') return { policy, status: 'off', items: [] };
    try {
      let query = own(MEMORY_TABLE, userId).eq('status', 'active');
      if (policy.mode === 'pinned') query = query.eq('id', policy.pinnedId);
      else if (policy.referenceIds !== undefined) {
        if (!policy.referenceIds.length) return { policy, status: 'ready', items: [] };
        query = query.in('id', policy.referenceIds);
      }
      const records = await run(query.order('updated_at', { ascending: false }).limit(500), 2000);
      const rows = Array.isArray(records) ? records : [];
      const pinned = policy.mode === 'pinned' ? rows.map(normalizeMemoryItem).find((item) => item?.id === policy.pinnedId && item.user_id === userId) : null;
      const retrievalBody = { ...body };
      // An explicit pin may establish a missing person/project context, never replace a different active context.
      if (pinned?.scope === 'person' && !memoryText(body.personId)) retrievalBody.personId = pinned.scope_id;
      if (pinned?.scope === 'project' && !memoryText(body.projectId)) retrievalBody.projectId = pinned.scope_id;
      const items = selectMemoryItems(rows, userId, retrievalBody, policy);
      return { policy, items, status: policy.mode === 'pinned' && !items.length ? 'not_found' : 'ready' };
    } catch { return { policy, status: 'unavailable', items: [] }; }
  }
  async function listLearning(userId: string) {
    const data = await run(own(LEARNING_TABLE, userId).order('created_at', { ascending: false }).limit(200));
    return (Array.isArray(data) ? data : []).filter((item) => item.user_id === userId);
  }
  async function proposeLearning(userId: string, body: Record<string, unknown>, skillId: string) {
    const candidate = extractPreferenceLearning(body);
    if (!candidate) return null;
    requireId(userId, 'Usuário');
    const input = validateMemoryInput({ ...candidate, kind: 'preference' });
    const fingerprint = await memoryFingerprint(input);
    const existing = await run(own(MEMORY_TABLE, userId).eq('fingerprint', fingerprint).maybeSingle());
    if (existing) return null; // Do not re-propose an accepted or archived preference.
    const payload = { ...input, user_id: userId, status: 'pending', fingerprint, skill_id: skillId,
      source_ref: memoryText(body.requestId).slice(0, 160) || null, source_excerpt: candidate.source_excerpt,
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() };
    const event = await run(db.from(LEARNING_TABLE).upsert(payload, { onConflict: 'user_id,fingerprint', ignoreDuplicates: true }).select('*').maybeSingle());
    return event && event.user_id === userId ? event : null;
  }
  async function approveLearning(userId: string, id: string, expectedRevision: number) {
    requireId(userId, 'Usuário'); requireId(id);
    if (!Number.isInteger(expectedRevision) || expectedRevision < 1) throw new Error('Atualize a proposta antes de aprovar.');
    const result = await run(db.rpc('emy_approve_learning', { p_user_id: userId, p_event_id: id, p_expected_revision: expectedRevision }));
    const item = normalizeMemoryItem(asRecord(result).memory);
    if (!item || item.user_id !== userId) throw new Error('A aprovação não foi confirmada.');
    return item;
  }
  async function rejectLearning(userId: string, id: string, expectedRevision: number) {
    requireId(userId, 'Usuário'); requireId(id);
    return run(db.from(LEARNING_TABLE).update({ status: 'rejected' }).eq('user_id', userId).eq('id', id).eq('status', 'pending').eq('revision', expectedRevision).select('*').single());
  }
  return { get, list, create, update, remove, context, listLearning, proposeLearning, approveLearning, rejectLearning };
}
