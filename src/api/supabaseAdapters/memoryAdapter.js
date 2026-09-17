import { getSupabaseClient, supabaseConfig } from '@/api/supabaseClient';
import { createMemoryStore } from '../../../supabase/functions/_shared/emyMemoryStore.ts';
import { memoryToClient, isMemoryId, LEARNING_TABLE } from '../../../supabase/functions/_shared/emyMemory.ts';

export const memoryAdapterStatus = 'supabase-memory-v2';
export function isSupabaseMemoryConfigured() { return Boolean(supabaseConfig.isConfigured); }
function store() { return createMemoryStore(getSupabaseClient()); }
async function safe(operation) {
  try { return await operation(); } catch (error) {
    if (['42P01', 'PGRST205', 'PGRST202'].includes(error?.code)) {
      throw new Error('A nova memória ainda não foi ativada no servidor. Nenhum dado antigo foi apagado.');
    }
    throw error;
  }
}
export async function listMemories(userId, includeArchived = false) {
  return safe(async () => (await store().list(userId, includeArchived)).map(memoryToClient));
}
export async function createMemory(userId, text, options = {}) {
  return safe(async () => memoryToClient(await store().create(userId, { ...options, content: text })));
}
export async function updateMemory(memoryId, updates = {}) {
  const content = updates.content || updates.memory_text || updates.memoryText || updates.text;
  return safe(async () => memoryToClient(await store().update(updates.userId, memoryId, { ...updates, ...(content ? { content } : {}) }, updates.revision)));
}
export async function deactivateMemory(memoryId, options = {}) {
  return updateMemory(memoryId, { ...options, status: 'archived' });
}
export async function deleteMemory(memoryId, options = {}) {
  return safe(() => store().remove(options.userId, memoryId));
}
export async function listLearning(userId) { return safe(() => store().listLearning(userId)); }
export async function approveLearning(userId, id, revision) {
  return safe(async () => memoryToClient(await store().approveLearning(userId, id, revision)));
}
export async function rejectLearning(userId, id, revision) { return safe(() => store().rejectLearning(userId, id, revision)); }
export async function deleteLearning(userId, id) {
  if (!isMemoryId(userId) || !isMemoryId(id)) throw new Error('Identificação de aprendizado inválida.');
  return safe(async () => {
    const { error } = await getSupabaseClient().from(LEARNING_TABLE).delete().eq('user_id', userId).eq('id', id);
    if (error) throw error;
    return true;
  });
}
