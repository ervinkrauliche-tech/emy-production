import { isMemoryId, normalizeMemoryPolicy } from '../../supabase/functions/_shared/emyMemory.ts';
export const MEMORY_POLICY_EVENT = 'emy:memory-policy-updated';
export const defaultMemoryPreferences = { enabled: true, learningEnabled: false };
export function memoryPolicyStorageKey(userId) {
  return isMemoryId(userId) ? `emy_memory_policy_v2_${userId}` : null;
}
export function readMemoryPreferences(userId, storage) {
  const key = memoryPolicyStorageKey(userId);
  if (!key) return { enabled: false, learningEnabled: false };
  try {
    const value = JSON.parse((storage || globalThis.localStorage)?.getItem(key) || 'null');
    return { enabled: value?.enabled !== false, learningEnabled: value?.learningEnabled === true };
  } catch { return { enabled: false, learningEnabled: false }; }
}
export function buildMemoryRequest({ enabled = false, learningEnabled = false, selectedMemoryId = null, snapshot = null, personalization = null, conversationId = null } = {}) {
  const remembered = snapshot?.version === 2 ? snapshot : null;
  const policy = normalizeMemoryPolicy({ personalization,
    memoryPolicy: !enabled ? { version: 2, mode: 'off' }
      : remembered ? { ...remembered, learningEnabled }
      : { version: 2, mode: selectedMemoryId ? 'pinned' : 'auto', pinnedId: selectedMemoryId, learningEnabled },
  });
  return { memoryPolicy: policy, conversationId, memoryMode: policy.mode,
    ignoreMemories: policy.mode === 'off', useMemories: policy.mode !== 'off', memoryEnabled: policy.mode !== 'off',
    selectedMemoryId: policy.pinnedId, memoryContext: '', selectedMemoryText: '', selectedMemory: null,
    selectedMemories: [], activeMemory: null, memoryIds: [], memory: '', sparksMemory: '' };
}
