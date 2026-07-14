import { getSupabaseClient, supabaseConfig } from '@/api/supabaseClient';
import { normalizeConversationTitle } from '@/utils/conversationUtils';

// Supabase compatibility layer for the conversation contract expected by Emy.

const CONVERSATIONS_TABLE = 'conversations';

export const conversationAdapterStatus = 'supabase-only';

const CONVERSATION_COLUMNS = new Set([
  'id',
  'user_id',
  'user_email',
  'created_by',
  'title',
  'messages',
  'last_message_preview',
  'mode',
  'archived',
  'is_archived',
  'archived_at',
  'pinned',
  'title_manually_edited',
  'metadata',
  'created_at',
  'updated_at',
]);

const GENERATED_ALIAS_KEYS = new Set([
  'userId',
  'userEmail',
  'createdBy',
  'createdAt',
  'updatedAt',
  'created_date',
  'updated_date',
  'lastMessagePreview',
  'isArchived',
  'isPinned',
  'titleManuallyEdited',
]);

const METADATA_COMPAT_KEYS = new Set([
  'targetGender',
  'target_gender',
  'targetLabel',
  'target_label',
  'conversationTarget',
  'conversation_target',
  'target',
  'relationshipType',
  'relationship_type',
  'relationType',
  'relation_type',
  'relationshipLabel',
  'relationship_label',
  'targetRelationship',
  'target_relationship',
  'conversationRelationship',
  'conversation_relationship',
  'relationship',
  'pinned_at',
  'pinnedAt',
  'is_pinned',
  'profileMeta',
  '__profileMeta',
]);

export function isSupabaseConversationConfigured() {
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

function normalizeId(value) {
  const normalized = String(value || '').trim();

  if (!normalized) {
    throw new Error('[conversationAdapter] conversation id is required.');
  }

  return normalized;
}

function getFirstDefined(...values) {
  return values.find((value) => typeof value !== 'undefined');
}

function toBoolean(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1') return true;
  if (value === 0 || value === '0') return false;

  const text = String(value || '').toLowerCase();
  if (text === 'true') return true;
  if (text === 'false') return false;

  return fallback;
}

function normalizeMessages(messages) {
  // Message cleanup stays in the chat flow for now. The current Home payload
  // already removes transient imageBase64 before saving; the adapter preserves
  // every message field it receives so old and new UI payloads keep rendering.
  return Array.isArray(messages) ? messages : [];
}

function shouldStoreInMetadata(key, value) {
  if (typeof value === 'undefined' || typeof value === 'function') return false;
  if (!key || key === 'metadata' || key === 'id') return false;
  if (CONVERSATION_COLUMNS.has(key)) return false;
  if (METADATA_COMPAT_KEYS.has(key)) return true;
  if (GENERATED_ALIAS_KEYS.has(key)) return false;

  return true;
}

function buildConversationMetadata(source = {}, existingMetadata = {}) {
  const current = isPlainObject(existingMetadata) ? existingMetadata : {};
  const existing = isPlainObject(source.metadata) ? source.metadata : {};
  const metadata = { ...current, ...existing };

  Object.entries(source).forEach(([key, value]) => {
    if (shouldStoreInMetadata(key, value)) {
      metadata[key] = value;
    }
  });

  if (typeof source.is_pinned !== 'undefined') metadata.is_pinned = source.is_pinned;
  if (typeof source.pinned_at !== 'undefined') metadata.pinned_at = source.pinned_at;
  if (typeof source.pinnedAt !== 'undefined') metadata.pinnedAt = source.pinnedAt;

  return compactObject(metadata);
}

function omitLegacyOwnerFields(value = {}) {
  const result = { ...value };
  delete result.user_email;
  delete result.userEmail;
  delete result.created_by;
  delete result.createdBy;
  return result;
}

export function normalizeConversationRecord(conversation) {
  if (!conversation) return null;

  const metadata = isPlainObject(conversation.metadata) ? conversation.metadata : {};
  const publicMetadata = omitLegacyOwnerFields(metadata);
  const publicConversation = omitLegacyOwnerFields(conversation);
  const userId = getFirstDefined(conversation.user_id, metadata.user_id, metadata.userId);
  const createdAt = getFirstDefined(
    conversation.created_at,
    metadata.created_at,
    metadata.createdAt,
    metadata.created_date
  );
  const updatedAt = getFirstDefined(
    conversation.updated_at,
    metadata.updated_at,
    metadata.updatedAt,
    metadata.updated_date,
    createdAt
  );
  const archived = toBoolean(
    getFirstDefined(conversation.archived, conversation.is_archived, metadata.archived, metadata.is_archived),
    false
  );
  const pinned = toBoolean(
    getFirstDefined(conversation.pinned, metadata.pinned, metadata.is_pinned, metadata.isPinned),
    false
  );
  const titleManuallyEdited = toBoolean(
    getFirstDefined(
      conversation.title_manually_edited,
      metadata.title_manually_edited,
      metadata.titleManuallyEdited
    ),
    false
  );
  const lastMessagePreview = getFirstDefined(
    conversation.last_message_preview,
    metadata.last_message_preview,
    metadata.lastMessagePreview,
    ''
  );

  return {
    ...publicMetadata,
    ...publicConversation,
    metadata: publicMetadata,
    id: conversation.id ? String(conversation.id) : conversation.id,
    title:
      normalizeConversationTitle(conversation.title, '') ||
      normalizeConversationTitle(metadata.title),
    messages: normalizeMessages(conversation.messages || metadata.messages),
    last_message_preview: lastMessagePreview,
    lastMessagePreview,
    mode: getFirstDefined(conversation.mode, metadata.mode, null),
    user_id: userId || null,
    userId: userId || null,
    archived,
    is_archived: archived,
    isArchived: archived,
    archived_at: getFirstDefined(conversation.archived_at, metadata.archived_at, metadata.archivedAt, null),
    pinned,
    is_pinned: pinned,
    isPinned: pinned,
    pinned_at: getFirstDefined(metadata.pinned_at, metadata.pinnedAt, null),
    title_manually_edited: titleManuallyEdited,
    titleManuallyEdited,
    created_at: createdAt || null,
    createdAt: createdAt || null,
    created_date: createdAt || null,
    updated_at: updatedAt || null,
    updatedAt: updatedAt || null,
    updated_date: updatedAt || null,
  };
}

function normalizeConversationList(conversations) {
  return (Array.isArray(conversations) ? conversations : [])
    .map(normalizeConversationRecord)
    .filter(Boolean);
}

function normalizeListOptions(options = {}, legacyLimit = undefined) {
  if (typeof options === 'string') {
    return {
      sort: options,
      limit: legacyLimit,
    };
  }

  if (typeof options === 'number') {
    return { limit: options };
  }

  return options || {};
}

function getSortConfig(sort = '-updated_at') {
  const raw = String(sort || '-updated_at');
  const descending = raw.startsWith('-');
  const key = descending ? raw.slice(1) : raw;

  const columnMap = {
    created_date: 'created_at',
    updated_date: 'updated_at',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  };

  return {
    column: columnMap[key] || key || 'updated_at',
    ascending: !descending,
  };
}

function filterConversationsForOptions(conversations, options = {}) {
  const userId = String(options.userId || options.user_id || '').trim();

  return normalizeConversationList(conversations).filter((conversation) => {
    if (options.includeArchived === false && conversation.is_archived) return false;
    if (userId && String(conversation.user_id || conversation.userId || '') !== userId) return false;

    return true;
  });
}

function buildSupabaseConversationPayload(
  source = {},
  { partial = false, existingMetadata = {} } = {}
) {
  const payload = {};
  const userId = getFirstDefined(source.user_id, source.userId);
  const archived = getFirstDefined(source.archived, source.is_archived, source.isArchived);
  const pinned = getFirstDefined(source.pinned, source.is_pinned, source.isPinned);
  const titleManuallyEdited = getFirstDefined(
    source.title_manually_edited,
    source.titleManuallyEdited
  );

  if (!partial || typeof userId !== 'undefined') payload.user_id = userId;
  if (!partial || typeof source.title !== 'undefined') {
    payload.title = normalizeConversationTitle(source.title);
  }
  if (!partial || typeof source.messages !== 'undefined') {
    payload.messages = normalizeMessages(source.messages);
  }
  if (typeof source.last_message_preview !== 'undefined') {
    payload.last_message_preview = source.last_message_preview;
  }
  if (typeof source.lastMessagePreview !== 'undefined') {
    payload.last_message_preview = source.lastMessagePreview;
  }
  if (typeof source.mode !== 'undefined') payload.mode = source.mode;
  if (typeof archived !== 'undefined') {
    const value = toBoolean(archived, false);
    payload.archived = value;
    payload.is_archived = value;
    if (value && typeof source.archived_at === 'undefined' && typeof source.archivedAt === 'undefined') {
      payload.archived_at = new Date().toISOString();
    }
  }
  if (typeof source.archived_at !== 'undefined') payload.archived_at = source.archived_at;
  if (typeof source.archivedAt !== 'undefined') payload.archived_at = source.archivedAt;
  if (typeof pinned !== 'undefined') payload.pinned = toBoolean(pinned, false);
  if (typeof titleManuallyEdited !== 'undefined') {
    payload.title_manually_edited = toBoolean(titleManuallyEdited, false);
  }
  if (typeof source.created_at !== 'undefined') payload.created_at = source.created_at;
  if (typeof source.updated_at !== 'undefined') payload.updated_at = source.updated_at;

  const metadata = buildConversationMetadata(source, existingMetadata);
  if (Object.keys(metadata).length > 0) payload.metadata = metadata;

  if (!partial && !payload.user_id) {
    throw new Error('[conversationAdapter] user_id/userId is required for Supabase conversations.');
  }

  return compactObject(payload);
}

async function getCurrentSupabaseUserId() {
  const { data, error } = await getSupabaseClient().auth.getUser();
  if (error) throw error;
  return String(data?.user?.id || '').trim();
}

async function listConversationsFromSupabase(options = {}) {
  const { column, ascending } = getSortConfig(options.sort || options.orderBy || '-updated_at');
  let query = getSupabaseClient()
    .from(CONVERSATIONS_TABLE)
    .select('*')
    .order(column, { ascending });

  const userId = String(options.userId || options.user_id || '').trim() || await getCurrentSupabaseUserId();

  if (!userId) {
    throw new Error('[conversationAdapter] authenticated user_id is required to list conversations.');
  }

  query = query.eq('user_id', userId);
  if (options.includeArchived === false) {
    query = query.eq('archived', false).eq('is_archived', false);
  }
  if (Number.isFinite(Number(options.limit))) {
    query = query.limit(Number(options.limit));
  }

  const { data, error } = await query;
  if (error) throw error;

  return normalizeConversationList(data);
}

async function createConversationInSupabase(data = {}) {
  const ownerUserId = String(data.user_id || data.userId || '').trim() || await getCurrentSupabaseUserId();
  const payload = buildSupabaseConversationPayload(
    {
      ...data,
      user_id: ownerUserId,
      userId: ownerUserId,
    },
    { partial: false }
  );
  const { data: created, error } = await getSupabaseClient()
    .from(CONVERSATIONS_TABLE)
    .insert(payload)
    .select('*')
    .single();

  if (error) throw error;

  return normalizeConversationRecord(created);
}

async function updateConversationInSupabase(id, updates = {}) {
  const normalizedId = normalizeId(id);
  const ownerUserId = await getCurrentSupabaseUserId();
  const metadataPatch = buildConversationMetadata(updates);
  let existingMetadata = {};

  if (Object.keys(metadataPatch).length > 0) {
    const { data: existing, error: existingError } = await getSupabaseClient()
      .from(CONVERSATIONS_TABLE)
      .select('metadata')
      .eq('id', normalizedId)
      .eq('user_id', ownerUserId)
      .single();

    if (existingError) throw existingError;
    existingMetadata = isPlainObject(existing?.metadata) ? existing.metadata : {};
  }

  const payload = buildSupabaseConversationPayload(
    {
      ...updates,
      updated_at: updates.updated_at || new Date().toISOString(),
    },
    { partial: true, existingMetadata }
  );

  if (Object.keys(payload).length === 0) {
    throw new Error('[conversationAdapter] updateConversation requires at least one field.');
  }

  const { data, error } = await getSupabaseClient()
    .from(CONVERSATIONS_TABLE)
    .update(payload)
    .eq('id', normalizedId)
    .eq('user_id', ownerUserId)
    .select('*')
    .single();

  if (error) throw error;

  return normalizeConversationRecord(data);
}

async function deleteConversationInSupabase(id) {
  const ownerUserId = await getCurrentSupabaseUserId();
  const { error } = await getSupabaseClient()
    .from(CONVERSATIONS_TABLE)
    .delete()
    .eq('id', normalizeId(id))
    .eq('user_id', ownerUserId);

  if (error) throw error;

  return { id: normalizeId(id), deleted: true };
}

export async function listConversations(options = {}, legacyLimit = undefined) {
  const normalizedOptions = normalizeListOptions(options, legacyLimit);
  return listConversationsFromSupabase(normalizedOptions);
}

export async function createConversation(data = {}) {
  return createConversationInSupabase(data);
}

export async function updateConversation(id, updates = {}) {
  return updateConversationInSupabase(id, updates);
}

export async function deleteConversation(id) {
  return deleteConversationInSupabase(id);
}

export function archiveConversation(id) {
  return updateConversation(id, {
    archived: true,
    is_archived: true,
    archived_at: new Date().toISOString(),
  });
}

export function unarchiveConversation(id) {
  return updateConversation(id, {
    archived: false,
    is_archived: false,
    archived_at: null,
  });
}

export function pinConversation(id) {
  return updateConversation(id, {
    pinned: true,
    is_pinned: true,
    pinned_at: new Date().toISOString(),
  });
}

export function unpinConversation(id) {
  return updateConversation(id, {
    pinned: false,
    is_pinned: false,
    pinned_at: null,
  });
}

export const conversationAdapter = {
  listConversations,
  createConversation,
  updateConversation,
  deleteConversation,
  archiveConversation,
  unarchiveConversation,
  pinConversation,
  unpinConversation,
};

export default conversationAdapter;


