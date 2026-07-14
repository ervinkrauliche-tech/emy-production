import { getSupabaseClient, supabaseConfig } from '@/api/supabaseClient';
import { normalizeConversationRecord } from '@/api/supabaseAdapters/conversationAdapter';

// Supabase compatibility layer for Emy projects.
// Project reads rebuild project.conversation_ids from public.project_conversations
// so the current frontend contract can stay intact.

const PROJECTS_TABLE = 'projects';
const PROJECT_CONVERSATIONS_TABLE = 'project_conversations';
const CONVERSATIONS_TABLE = 'conversations';

export const projectAdapterStatus = 'supabase-only';

const PROJECT_COLUMNS = new Set([
  'id',
  'user_id',
  'user_email',
  'created_by',
  'name',
  'icon_emoji',
  'icon_color',
  'metadata',
  'created_at',
  'updated_at',
]);

const PROJECT_ALIAS_KEYS = new Set([
  'userId',
  'userEmail',
  'createdBy',
  'createdAt',
  'updatedAt',
  'created_date',
  'updated_date',
]);

export function isSupabaseProjectConfigured() {
  return Boolean(supabaseConfig.isConfigured);
}

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function compactObject(value = {}) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => typeof item !== 'undefined')
  );
}

function normalizeId(value, label = 'id') {
  const normalized = String(value || '').trim();

  if (!normalized) {
    throw new Error(`[projectAdapter] ${label} is required.`);
  }

  return normalized;
}

function getFirstDefined(...values) {
  return values.find((value) => typeof value !== 'undefined');
}

function toIdList(value = []) {
  return Array.isArray(value)
    ? value.map((item) => String(item || '').trim()).filter(Boolean)
    : [];
}

function shouldStoreInMetadata(key, value) {
  if (typeof value === 'undefined' || typeof value === 'function') return false;
  if (!key || key === 'metadata' || key === 'id') return false;
  if (PROJECT_COLUMNS.has(key)) return false;
  if (PROJECT_ALIAS_KEYS.has(key)) return false;
  if (key === 'conversation_ids' || key === 'conversationIds') return false;

  return true;
}

function buildProjectMetadata(source = {}, existingMetadata = {}) {
  const current = isPlainObject(existingMetadata) ? existingMetadata : {};
  const existing = isPlainObject(source.metadata) ? source.metadata : {};
  const metadata = { ...current, ...existing };

  Object.entries(source).forEach(([key, value]) => {
    if (shouldStoreInMetadata(key, value)) metadata[key] = value;
  });

  return compactObject(metadata);
}

function buildSupabaseProjectPayload(source = {}, { partial = false, existingMetadata = {} } = {}) {
  const payload = {};
  const userId = getFirstDefined(source.user_id, source.userId);

  if (!partial || typeof userId !== 'undefined') payload.user_id = userId;
  if (!partial || typeof source.name !== 'undefined') {
    payload.name = String(source.name || '').trim();
  }
  if (typeof source.icon_emoji !== 'undefined') payload.icon_emoji = source.icon_emoji;
  if (typeof source.iconEmoji !== 'undefined') payload.icon_emoji = source.iconEmoji;
  if (typeof source.icon_color !== 'undefined') payload.icon_color = source.icon_color;
  if (typeof source.iconColor !== 'undefined') payload.icon_color = source.iconColor;
  if (typeof source.created_at !== 'undefined') payload.created_at = source.created_at;
  if (typeof source.updated_at !== 'undefined') payload.updated_at = source.updated_at;

  const metadata = buildProjectMetadata(source, existingMetadata);
  if (Object.keys(metadata).length > 0) payload.metadata = metadata;

  if (!partial && !payload.user_id) {
    throw new Error('[projectAdapter] user_id/userId is required for Supabase projects.');
  }
  if (!partial && !payload.name) {
    throw new Error('[projectAdapter] name is required to create a project.');
  }

  return compactObject(payload);
}

async function getCurrentSupabaseUserId() {
  const { data, error } = await getSupabaseClient().auth.getUser();
  if (error) throw error;
  return String(data?.user?.id || '').trim();
}

async function assertProjectOwnedByCurrentUser(projectId) {
  const normalizedProjectId = normalizeId(projectId, 'projectId');
  const userId = await getCurrentSupabaseUserId();

  if (!userId) {
    throw new Error('[projectAdapter] authenticated user_id is required for project changes.');
  }

  const { data, error } = await getSupabaseClient()
    .from(PROJECTS_TABLE)
    .select('id')
    .eq('id', normalizedProjectId)
    .eq('user_id', userId)
    .single();

  if (error) throw error;
  return data;
}

function omitLegacyOwnerFields(value = {}) {
  const result = { ...value };
  delete result.user_email;
  delete result.userEmail;
  delete result.created_by;
  delete result.createdBy;
  return result;
}

export function normalizeProjectRecord(project, conversationIds = undefined) {
  if (!project) return null;

  const metadata = isPlainObject(project.metadata) ? project.metadata : {};
  const publicMetadata = omitLegacyOwnerFields(metadata);
  const publicProject = omitLegacyOwnerFields(project);
  const userId = getFirstDefined(project.user_id, metadata.user_id, metadata.userId);
  const createdAt = getFirstDefined(
    project.created_at,
    metadata.created_at,
    metadata.createdAt,
    metadata.created_date
  );
  const updatedAt = getFirstDefined(
    project.updated_at,
    metadata.updated_at,
    metadata.updatedAt,
    metadata.updated_date,
    createdAt
  );
  const ids = Array.isArray(conversationIds)
    ? toIdList(conversationIds)
    : toIdList(project.conversation_ids || project.conversationIds || metadata.conversation_ids);

  return {
    ...publicMetadata,
    ...publicProject,
    metadata: publicMetadata,
    id: project.id ? String(project.id) : project.id,
    name: String(project.name || metadata.name || '').trim(),
    icon_emoji: getFirstDefined(project.icon_emoji, project.iconEmoji, metadata.icon_emoji, '\uD83D\uDCC1'),
    iconEmoji: getFirstDefined(project.icon_emoji, project.iconEmoji, metadata.icon_emoji, '\uD83D\uDCC1'),
    icon_color: getFirstDefined(project.icon_color, project.iconColor, metadata.icon_color, '#A78BFA'),
    iconColor: getFirstDefined(project.icon_color, project.iconColor, metadata.icon_color, '#A78BFA'),
    conversation_ids: ids,
    conversationIds: ids,
    user_id: userId || null,
    userId: userId || null,
    created_at: createdAt || null,
    createdAt: createdAt || null,
    created_date: createdAt || null,
    updated_at: updatedAt || null,
    updatedAt: updatedAt || null,
    updated_date: updatedAt || null,
  };
}

function normalizeProjectList(projects) {
  return (Array.isArray(projects) ? projects : [])
    .map((project) => normalizeProjectRecord(project))
    .filter(Boolean);
}

function normalizeListOptions(options = {}, legacyLimit = undefined) {
  if (typeof options === 'string') {
    return {
      sort: options,
      limit: legacyLimit,
    };
  }

  if (typeof options === 'number') return { limit: options };

  return options || {};
}

function getSortConfig(sort = '-created_at') {
  const raw = String(sort || '-created_at');
  const descending = raw.startsWith('-');
  const key = descending ? raw.slice(1) : raw;
  const columnMap = {
    created_date: 'created_at',
    updated_date: 'updated_at',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  };

  return {
    column: columnMap[key] || key || 'created_at',
    ascending: !descending,
  };
}

function groupProjectConversationLinks(links = []) {
  const grouped = new Map();

  (Array.isArray(links) ? links : []).forEach((link) => {
    const projectId = String(link.project_id || '');
    const conversationId = String(link.conversation_id || '');
    if (!projectId || !conversationId) return;

    if (!grouped.has(projectId)) grouped.set(projectId, []);
    grouped.get(projectId).push(link);
  });

  grouped.forEach((items, projectId) => {
    grouped.set(
      projectId,
      [...items]
        .sort((a, b) => {
          const aPosition = Number.isFinite(Number(a.position)) ? Number(a.position) : 999999;
          const bPosition = Number.isFinite(Number(b.position)) ? Number(b.position) : 999999;
          if (aPosition !== bPosition) return aPosition - bPosition;

          return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
        })
        .map((item) => String(item.conversation_id))
    );
  });

  return grouped;
}

async function fetchProjectConversationLinks(projectIds = []) {
  if (!projectIds.length) return new Map();

  const { data, error } = await getSupabaseClient()
    .from(PROJECT_CONVERSATIONS_TABLE)
    .select('project_id, conversation_id, position, created_at')
    .in('project_id', projectIds);

  if (error) throw error;

  return groupProjectConversationLinks(data);
}

async function listProjectsFromSupabase(options = {}) {
  const { column, ascending } = getSortConfig(options.sort || options.orderBy || '-created_at');
  let query = getSupabaseClient()
    .from(PROJECTS_TABLE)
    .select('*')
    .order(column, { ascending });

  const userId = String(options.userId || options.user_id || '').trim() || await getCurrentSupabaseUserId();

  if (!userId) {
    throw new Error('[projectAdapter] authenticated user_id is required to list projects.');
  }

  query = query.eq('user_id', userId);
  if (Number.isFinite(Number(options.limit))) query = query.limit(Number(options.limit));

  const { data, error } = await query;
  if (error) throw error;

  const projectIds = (Array.isArray(data) ? data : []).map((project) => String(project.id));
  const linksByProject = await fetchProjectConversationLinks(projectIds);

  return (Array.isArray(data) ? data : [])
    .map((project) => normalizeProjectRecord(project, linksByProject.get(String(project.id)) || []))
    .filter(Boolean);
}

async function insertProjectConversationLinks(projectId, conversationIds = []) {
  const ids = toIdList(conversationIds);
  if (!ids.length) return [];

  const rows = ids.map((conversationId, index) => ({
    project_id: normalizeId(projectId, 'projectId'),
    conversation_id: normalizeId(conversationId, 'conversationId'),
    position: index,
  }));

  const { data, error } = await getSupabaseClient()
    .from(PROJECT_CONVERSATIONS_TABLE)
    .upsert(rows, { onConflict: 'project_id,conversation_id' })
    .select('*');

  if (error) throw error;

  return data || [];
}

async function setProjectConversationIds(projectId, conversationIds = []) {
  const normalizedProjectId = normalizeId(projectId, 'projectId');
  const nextIds = toIdList(conversationIds);

  const { data: currentLinks, error: currentError } = await getSupabaseClient()
    .from(PROJECT_CONVERSATIONS_TABLE)
    .select('conversation_id')
    .eq('project_id', normalizedProjectId);

  if (currentError) throw currentError;

  const currentIds = toIdList((currentLinks || []).map((link) => link.conversation_id));
  const nextSet = new Set(nextIds);
  const idsToRemove = currentIds.filter((id) => !nextSet.has(id));

  if (nextIds.length > 0) {
    await insertProjectConversationLinks(normalizedProjectId, nextIds);
  }

  if (idsToRemove.length > 0) {
    const { error } = await getSupabaseClient()
      .from(PROJECT_CONVERSATIONS_TABLE)
      .delete()
      .eq('project_id', normalizedProjectId)
      .in('conversation_id', idsToRemove);

    if (error) throw error;
  }

  return nextIds;
}

async function createProjectInSupabase(data = {}) {
  const conversationIds = toIdList(data.conversation_ids || data.conversationIds);
  const ownerUserId = String(data.user_id || data.userId || '').trim() || await getCurrentSupabaseUserId();
  const payload = buildSupabaseProjectPayload(
    {
      ...data,
      user_id: ownerUserId,
      userId: ownerUserId,
    },
    { partial: false }
  );
  const { data: created, error } = await getSupabaseClient()
    .from(PROJECTS_TABLE)
    .insert(payload)
    .select('*')
    .single();

  if (error) throw error;

  if (conversationIds.length > 0) {
    await insertProjectConversationLinks(created.id, conversationIds);
  }

  return normalizeProjectRecord(created, conversationIds);
}

async function updateProjectInSupabase(id, updates = {}) {
  const normalizedProjectId = normalizeId(id, 'projectId');
  const ownerUserId = await getCurrentSupabaseUserId();
  const metadataPatch = buildProjectMetadata(updates);
  let existingMetadata = {};

  if (Object.keys(metadataPatch).length > 0) {
    const { data: existing, error: existingError } = await getSupabaseClient()
      .from(PROJECTS_TABLE)
      .select('metadata')
      .eq('id', normalizedProjectId)
      .eq('user_id', ownerUserId)
      .single();

    if (existingError) throw existingError;
    existingMetadata = isPlainObject(existing?.metadata) ? existing.metadata : {};
  }

  const hasConversationIds =
    Array.isArray(updates.conversation_ids) || Array.isArray(updates.conversationIds);
  const conversationIds = hasConversationIds
    ? toIdList(updates.conversation_ids || updates.conversationIds)
    : null;
  const payload = buildSupabaseProjectPayload(
    {
      ...updates,
      updated_at: updates.updated_at || new Date().toISOString(),
    },
    { partial: true, existingMetadata }
  );

  let project = null;

  if (Object.keys(payload).length > 0) {
    const { data, error } = await getSupabaseClient()
      .from(PROJECTS_TABLE)
      .update(payload)
      .eq('id', normalizedProjectId)
      .eq('user_id', ownerUserId)
      .select('*')
      .single();

    if (error) throw error;
    project = data;
  } else {
    const { data, error } = await getSupabaseClient()
      .from(PROJECTS_TABLE)
      .select('*')
      .eq('id', normalizedProjectId)
      .eq('user_id', ownerUserId)
      .single();

    if (error) throw error;
    project = data;
  }

  const resolvedConversationIds = hasConversationIds
    ? await setProjectConversationIds(normalizedProjectId, conversationIds)
    : (await fetchProjectConversationLinks([normalizedProjectId])).get(normalizedProjectId) || [];

  return normalizeProjectRecord(project, resolvedConversationIds);
}

async function deleteProjectInSupabase(id) {
  const normalizedProjectId = normalizeId(id, 'projectId');
  const ownerUserId = await getCurrentSupabaseUserId();
  const { error } = await getSupabaseClient()
    .from(PROJECTS_TABLE)
    .delete()
    .eq('id', normalizedProjectId)
    .eq('user_id', ownerUserId);

  if (error) throw error;

  return { id: normalizedProjectId, deleted: true };
}

async function attachConversationToProjectInSupabase(projectId, conversationId, options = {}) {
  const normalizedProjectId = normalizeId(projectId, 'projectId');
  const normalizedConversationId = normalizeId(conversationId, 'conversationId');
  await assertProjectOwnedByCurrentUser(normalizedProjectId);
  const payload = {
    project_id: normalizedProjectId,
    conversation_id: normalizedConversationId,
  };

  if (typeof options.position !== 'undefined') payload.position = options.position;

  const { error } = await getSupabaseClient()
    .from(PROJECT_CONVERSATIONS_TABLE)
    .upsert(payload, { onConflict: 'project_id,conversation_id' })
    .select('*')
    .single();

  if (error) throw error;

  return updateProjectInSupabase(normalizedProjectId, { updated_at: new Date().toISOString() });
}

async function detachConversationFromProjectInSupabase(projectId, conversationId) {
  const normalizedProjectId = normalizeId(projectId, 'projectId');
  const normalizedConversationId = normalizeId(conversationId, 'conversationId');
  await assertProjectOwnedByCurrentUser(normalizedProjectId);
  const { error } = await getSupabaseClient()
    .from(PROJECT_CONVERSATIONS_TABLE)
    .delete()
    .eq('project_id', normalizedProjectId)
    .eq('conversation_id', normalizedConversationId);

  if (error) throw error;

  return updateProjectInSupabase(normalizedProjectId, { updated_at: new Date().toISOString() });
}

async function listProjectConversationsFromSupabase(projectId) {
  const normalizedProjectId = normalizeId(projectId, 'projectId');
  const userId = await getCurrentSupabaseUserId();

  if (!userId) {
    throw new Error('[projectAdapter] authenticated user_id is required to list project conversations.');
  }

  const { data: links, error: linkError } = await getSupabaseClient()
    .from(PROJECT_CONVERSATIONS_TABLE)
    .select('conversation_id, position, created_at')
    .eq('project_id', normalizedProjectId)
    .order('position', { ascending: true });

  if (linkError) throw linkError;

  const ids = toIdList((links || []).map((link) => link.conversation_id));
  if (!ids.length) return [];

  const { data: conversations, error } = await getSupabaseClient()
    .from(CONVERSATIONS_TABLE)
    .select('*')
    .in('id', ids)
    .eq('user_id', userId);

  if (error) throw error;

  const byId = new Map(
    (Array.isArray(conversations) ? conversations : []).map((conversation) => [
      String(conversation.id),
      conversation,
    ])
  );

  return ids
    .map((conversationId) => normalizeConversationRecord(byId.get(String(conversationId))))
    .filter(Boolean);
}

export async function listProjects(options = {}, legacyLimit = undefined) {
  const normalizedOptions = normalizeListOptions(options, legacyLimit);
  return listProjectsFromSupabase(normalizedOptions);
}

export async function createProject(data = {}) {
  return createProjectInSupabase(data);
}

export async function updateProject(id, updates = {}) {
  return updateProjectInSupabase(id, updates);
}

export async function deleteProject(id) {
  return deleteProjectInSupabase(id);
}

export async function attachConversationToProject(projectId, conversationId, options = {}) {
  return attachConversationToProjectInSupabase(projectId, conversationId, options);
}

export async function detachConversationFromProject(projectId, conversationId) {
  return detachConversationFromProjectInSupabase(projectId, conversationId);
}

export async function listProjectConversations(projectId) {
  return listProjectConversationsFromSupabase(projectId);
}

export const projectAdapter = {
  listProjects,
  createProject,
  updateProject,
  deleteProject,
  attachConversationToProject,
  detachConversationFromProject,
  listProjectConversations,
};

export default projectAdapter;
