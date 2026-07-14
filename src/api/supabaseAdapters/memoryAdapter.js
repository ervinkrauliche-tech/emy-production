import { getSupabaseClient, supabaseConfig } from '@/api/supabaseClient';

// Supabase memory adapter for the existing public.emy_memories table.

const MEMORIES_TABLE = 'emy_memories';

export const memoryAdapterStatus = 'supabase-only';

export function isSupabaseMemoryConfigured() {
  return Boolean(supabaseConfig.isConfigured);
}

function isInvalidSupabaseRestUrl() {
  const cleanUrl = String(supabaseConfig.url || '').trim().replace(/\/+$/, '');

  return cleanUrl.toLowerCase().endsWith('/rest/v1');
}

function assertValidSupabaseMemoryUrl() {
  if (!isInvalidSupabaseRestUrl()) return;

  throw new Error(
    'VITE_SUPABASE_URL esta incorreta: use a URL do projeto Supabase, como https://xxxxx.supabase.co, sem /rest/v1.'
  );
}

function normalizeText(value = '') {
  return String(value || '').trim();
}

function normalizeUserId(userId) {
  const normalized = normalizeText(userId);

  if (!normalized) {
    throw new Error('[memoryAdapter] userId is required for memory operations.');
  }

  return normalized;
}

function normalizeMemoryId(memoryId) {
  const normalized = normalizeText(memoryId);

  if (!normalized) {
    throw new Error('[memoryAdapter] memoryId is required for memory operations.');
  }

  return normalized;
}

function normalizeMemoryRecord(memory) {
  if (!memory) return null;

  const text = normalizeText(
    memory.memory_text ||
      memory.memoryText ||
      memory.text ||
      memory.content ||
      memory.label ||
      ''
  );

  if (!text) return null;

  return {
    id: String(memory.id || text),
    user_id: memory.user_id || memory.userId || null,
    userId: memory.user_id || memory.userId || null,
    memory_text: text,
    memoryText: text,
    text,
    label: normalizeText(memory.label || text).slice(0, 48),
    memory_type: memory.memory_type || memory.memoryType || 'manual',
    memoryType: memory.memory_type || memory.memoryType || 'manual',
    source: memory.source || 'user',
    is_active:
      typeof memory.is_active === 'boolean'
        ? memory.is_active
        : typeof memory.isActive === 'boolean'
          ? memory.isActive
          : true,
    isActive:
      typeof memory.is_active === 'boolean'
        ? memory.is_active
        : typeof memory.isActive === 'boolean'
          ? memory.isActive
          : true,
    created_at: memory.created_at || memory.createdAt || null,
    createdAt: memory.created_at || memory.createdAt || null,
    updated_at: memory.updated_at || memory.updatedAt || null,
    updatedAt: memory.updated_at || memory.updatedAt || null,
    raw: memory,
  };
}

function normalizeMemoryList(memories) {
  return (Array.isArray(memories) ? memories : [])
    .map(normalizeMemoryRecord)
    .filter(Boolean);
}

async function listMemoriesFromSupabase(userId) {
  assertValidSupabaseMemoryUrl();

  const normalizedUserId = normalizeUserId(userId);
  const { data, error } = await getSupabaseClient()
    .from(MEMORIES_TABLE)
    .select('*')
    .eq('user_id', normalizedUserId)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return normalizeMemoryList(data);
}

async function createMemoryInSupabase(userId, memoryText, options = {}) {
  assertValidSupabaseMemoryUrl();

  const normalizedUserId = normalizeUserId(userId);
  const text = normalizeText(memoryText || options.memoryText || options.text);

  if (!text) {
    throw new Error('[memoryAdapter] memoryText is required to create a memory.');
  }

  const payload = {
    user_id: normalizedUserId,
    memory_text: text,
    memory_type: options.memory_type || options.memoryType || 'manual',
    source: options.source || 'user',
    is_active:
      typeof options.is_active === 'boolean'
        ? options.is_active
        : typeof options.isActive === 'boolean'
          ? options.isActive
          : true,
  };

  const { data, error } = await getSupabaseClient()
    .from(MEMORIES_TABLE)
    .insert(payload)
    .select('*')
    .single();

  if (error) throw error;

  return normalizeMemoryRecord(data);
}

function buildSupabaseUpdatePayload(updates = {}) {
  const payload = {};
  const nextText = normalizeText(
    updates.memory_text ||
      updates.memoryText ||
      updates.memory ||
      updates.text ||
      updates.content ||
      ''
  );

  if (nextText) payload.memory_text = nextText;

  if (typeof updates.memory_type !== 'undefined') payload.memory_type = updates.memory_type;
  if (typeof updates.memoryType !== 'undefined') payload.memory_type = updates.memoryType;
  if (typeof updates.source !== 'undefined') payload.source = updates.source;
  if (typeof updates.is_active === 'boolean') payload.is_active = updates.is_active;
  if (typeof updates.isActive === 'boolean') payload.is_active = updates.isActive;

  if (Object.keys(payload).length > 0) {
    payload.updated_at = new Date().toISOString();
  }

  return payload;
}

async function updateMemoryInSupabase(memoryId, updates = {}) {
  assertValidSupabaseMemoryUrl();

  const normalizedMemoryId = normalizeMemoryId(memoryId);
  const payload = buildSupabaseUpdatePayload(updates);

  if (Object.keys(payload).length === 0) {
    throw new Error('[memoryAdapter] updateMemory requires at least one supported field.');
  }

  const { data, error } = await getSupabaseClient()
    .from(MEMORIES_TABLE)
    .update(payload)
    .eq('id', normalizedMemoryId)
    .select('*')
    .single();

  if (error) throw error;

  return normalizeMemoryRecord(data);
}

export async function listMemories(userId) {
  return listMemoriesFromSupabase(userId);
}

export async function createMemory(userId, memoryText, options = {}) {
  return createMemoryInSupabase(userId, memoryText, options);
}

export async function updateMemory(memoryId, updates = {}) {
  return updateMemoryInSupabase(memoryId, updates);
}

export async function deactivateMemory(memoryId, options = {}) {
  return updateMemoryInSupabase(memoryId, { ...options, is_active: false });
}

export async function deleteMemory(memoryId, options = {}) {
  // Soft-delete during the hybrid migration to avoid accidental data loss.
  // The existing public.emy_memories.is_active column keeps the row recoverable.
  return deactivateMemory(memoryId, options);
}
