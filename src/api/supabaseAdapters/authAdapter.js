import { Capacitor } from '@capacitor/core';
import { getSupabaseClient } from '@/api/supabaseClient';

const PROFILES_TABLE = 'profiles';
const AUTH_SESSION_TIMEOUT_MS = 8000;

export const authAdapterStatus = 'supabase-auth';

const USER_EDITABLE_PROFILE_COLUMNS = new Set([
  'full_name',
  'name',
  'avatar_url',
  'deletion_requested',
  'deletion_requested_at',
]);

const SENSITIVE_PROFILE_COLUMNS = new Set([
  'id',
  'email',
  'role',
  'plan',
  'credits',
  'messages_today',
  'last_reset_at',
  'subscription_status',
  'subscription_product_id',
  'subscription_expires_at',
  'created_at',
  'updated_at',
]);

const SENSITIVE_METADATA_KEYS = new Set([
  ...SENSITIVE_PROFILE_COLUMNS,
  'messagesToday',
  'lastResetAt',
  'subscriptionStatus',
  'subscriptionProductId',
  'subscriptionExpiresAt',
  'subscription_expiry',
  'subscriptionExpiry',
  'billing_status',
  'billingStatus',
  'purchase_status',
  'purchaseStatus',
  'is_admin',
  'isAdmin',
]);

const NORMALIZED_SENSITIVE_METADATA_KEYS = new Set(
  [...SENSITIVE_METADATA_KEYS].map((key) => String(key).toLowerCase())
);

const PROFILE_ALIASES = {
  fullName: 'full_name',
  avatarUrl: 'avatar_url',
  messagesToday: 'messages_today',
  lastResetAt: 'last_reset_at',
  subscriptionStatus: 'subscription_status',
  subscriptionProductId: 'subscription_product_id',
  subscriptionExpiresAt: 'subscription_expires_at',
  deletionRequested: 'deletion_requested',
  deletionRequestedAt: 'deletion_requested_at',
};

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function compactObject(value = {}) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => typeof item !== 'undefined')
  );
}

function sanitizeProfileMetadata(metadata = {}) {
  if (!isPlainObject(metadata)) return {};

  return Object.fromEntries(
    Object.entries(metadata).filter(
      ([key, value]) =>
        !NORMALIZED_SENSITIVE_METADATA_KEYS.has(String(key).toLowerCase()) &&
        typeof value !== 'undefined' &&
        typeof value !== 'function'
    )
  );
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function getFirstDefined(...values) {
  return values.find((value) => typeof value !== 'undefined' && value !== null);
}

function getAuthMetadata(authUser) {
  return isPlainObject(authUser?.user_metadata) ? authUser.user_metadata : {};
}

function isAuthUserEmailConfirmed(authUser) {
  return Boolean(authUser?.email_confirmed_at || authUser?.confirmed_at);
}

export function normalizeProfileRecord(profile = {}, authUser = null) {
  const metadata = isPlainObject(profile.metadata) ? profile.metadata : {};
  const authMetadata = getAuthMetadata(authUser);
  const id = String(profile.id || authUser?.id || '').trim();
  const email = normalizeEmail(profile.email || authUser?.email);
  const fullName = getFirstDefined(
    profile.full_name,
    profile.fullName,
    metadata.full_name,
    metadata.fullName,
    authMetadata.full_name,
    authMetadata.name,
    ''
  );
  const name = getFirstDefined(
    profile.name,
    metadata.name,
    fullName,
    email ? email.split('@')[0] : ''
  );
  const avatarUrl = getFirstDefined(
    profile.avatar_url,
    profile.avatarUrl,
    metadata.avatar_url,
    metadata.avatarUrl,
    authMetadata.avatar_url,
    null
  );
  const createdAt = getFirstDefined(profile.created_at, metadata.created_at, null);
  const updatedAt = getFirstDefined(profile.updated_at, metadata.updated_at, createdAt);

  return {
    ...metadata,
    ...profile,
    metadata,
    id,
    email,
    role: profile.role || metadata.role || 'user',
    plan: profile.plan || metadata.plan || 'free',
    credits: Number(profile.credits ?? metadata.credits ?? 0),
    messages_today: Number(profile.messages_today ?? metadata.messages_today ?? 0),
    messagesToday: Number(profile.messages_today ?? metadata.messages_today ?? 0),
    last_reset_at: getFirstDefined(profile.last_reset_at, metadata.last_reset_at, null),
    lastResetAt: getFirstDefined(profile.last_reset_at, metadata.last_reset_at, null),
    full_name: fullName || '',
    fullName: fullName || '',
    name: name || '',
    avatar_url: avatarUrl,
    avatarUrl,
    created_at: createdAt,
    createdAt,
    created_date: createdAt,
    updated_at: updatedAt,
    updatedAt,
    updated_date: updatedAt,
    auth_user: authUser,
  };
}

function buildInitialProfile(authUser) {
  const metadata = getAuthMetadata(authUser);
  const email = normalizeEmail(authUser?.email);
  const fullName = getFirstDefined(metadata.full_name, metadata.name, '');

  return compactObject({
    id: authUser.id,
    email,
    full_name: fullName || null,
    name: fullName || (email ? email.split('@')[0] : null),
    avatar_url: metadata.avatar_url || null,
    metadata: {},
  });
}

function buildProfilePatch(updates = {}, existingMetadata = {}) {
  const patch = {};
  const metadata = {
    ...sanitizeProfileMetadata(existingMetadata),
    ...sanitizeProfileMetadata(updates.metadata),
  };

  Object.entries(updates || {}).forEach(([rawKey, value]) => {
    if (typeof value === 'undefined' || rawKey === 'id') return;

    const key = PROFILE_ALIASES[rawKey] || rawKey;

    if (rawKey === 'metadata' || key === 'metadata') {
      return;
    }

    if (SENSITIVE_PROFILE_COLUMNS.has(key)) {
      return;
    }

    if (USER_EDITABLE_PROFILE_COLUMNS.has(key)) {
      patch[key] = value;
      return;
    }

    if (
      rawKey !== 'metadata' &&
      typeof value !== 'function' &&
      rawKey !== 'auth_user' &&
      rawKey !== 'raw'
    ) {
      metadata[rawKey] = value;
    }
  });

  if (Object.keys(metadata).length > 0) {
    patch.metadata = metadata;
  }

  return compactObject(patch);
}

function redirectAfterAuth(pathOrUrl) {
  if (typeof window === 'undefined' || !pathOrUrl) return;
  window.location.href = pathOrUrl;
}

function getAuthRedirectUrl({ passwordRecovery = false } = {}) {
  if (typeof window === 'undefined') return undefined;

  const suffix = passwordRecovery ? '?reset-password=true' : '';

  if (Capacitor.isNativePlatform()) {
    return `emy://auth/callback${suffix}`;
  }

  return `${window.location.origin}/auth/callback${suffix}`;
}

function createAuthFlowError(message, { status, code } = {}) {
  const error = new Error(message);
  if (status) error.status = status;
  if (code) error.code = code;
  return error;
}

function isExistingSignupUser(data) {
  const identities = data?.user?.identities;
  return Array.isArray(identities) && identities.length === 0;
}

export function isMissingSessionError(error) {
  const name = String(error?.name || '').toLowerCase();
  const message = String(error?.message || '').toLowerCase();

  return (
    name.includes('authsessionmissing') ||
    message.includes('auth session missing') ||
    message.includes('session missing')
  );
}

function withAuthTimeout(promise, timeoutMs, message) {
  let timeoutId;

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(new Error(message));
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutId) window.clearTimeout(timeoutId);
  });
}

export async function getSession() {
  const { data, error } = await withAuthTimeout(
    getSupabaseClient().auth.getSession(),
    AUTH_SESSION_TIMEOUT_MS,
    'Tempo esgotado ao carregar sessão.'
  );

  if (error) {
    if (isMissingSessionError(error)) return null;
    throw error;
  }
  return data?.session || null;
}

export async function getCurrentAuthUser() {
  const session = await getSession();

  if (!session?.user) {
    return null;
  }

  const { data, error } = await getSupabaseClient().auth.getUser();
  if (error) {
    if (isMissingSessionError(error)) return null;
    throw error;
  }

  const authUser = data?.user || session.user || null;

  if (authUser && !isAuthUserEmailConfirmed(authUser)) {
    await getSupabaseClient().auth.signOut();
    return null;
  }

  return authUser;
}

export async function ensureProfile(authUser) {
  if (!authUser?.id) {
    const error = new Error('Usuário não autenticado.');
    error.status = 401;
    throw error;
  }

  const supabase = getSupabaseClient();
  const { data: existing, error: selectError } = await supabase
    .from(PROFILES_TABLE)
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (selectError) throw selectError;
  if (existing) return normalizeProfileRecord(existing, authUser);

  const { data: created, error: insertError } = await supabase
    .from(PROFILES_TABLE)
    .insert(buildInitialProfile(authUser))
    .select('*')
    .single();

  if (insertError) throw insertError;

  return normalizeProfileRecord(created, authUser);
}

export async function me() {
  const authUser = await getCurrentAuthUser();

  if (!authUser) {
    const error = new Error('Usuário não autenticado.');
    error.status = 401;
    throw error;
  }

  return ensureProfile(authUser);
}

export async function updateMe(updates = {}) {
  const currentUser = await me();
  return updateUser(currentUser.id, updates);
}

export async function updateUser(id, updates = {}) {
  const currentAuthUser = await getCurrentAuthUser();

  if (!currentAuthUser?.id || String(currentAuthUser.id) !== String(id)) {
    const error = new Error('Não é possível atualizar outro usuário.');
    error.status = 403;
    throw error;
  }

  const supabase = getSupabaseClient();
  const existing = await ensureProfile(currentAuthUser);
  const patch = buildProfilePatch(updates, existing.metadata);

  if (Object.keys(patch).length === 0) {
    return existing;
  }

  const { data, error } = await supabase
    .from(PROFILES_TABLE)
    .update(patch)
    .eq('id', currentAuthUser.id)
    .select('*')
    .single();

  if (error) throw error;

  return normalizeProfileRecord(data, currentAuthUser);
}

export async function getUser(id) {
  const currentAuthUser = await getCurrentAuthUser();

  if (!currentAuthUser?.id || String(currentAuthUser.id) !== String(id)) {
    const error = new Error('Não é possível carregar outro usuário.');
    error.status = 403;
    throw error;
  }

  return ensureProfile(currentAuthUser);
}

export async function loginViaEmailPassword(email, password) {
  const { data, error } = await getSupabaseClient().auth.signInWithPassword({
    email: normalizeEmail(email),
    password,
  });

  if (error) throw error;

  if (data?.user && !isAuthUserEmailConfirmed(data.user)) {
    await getSupabaseClient().auth.signOut();
    throw new Error('Confirme seu email antes de entrar.');
  }

  const user = data?.user ? await ensureProfile(data.user) : null;

  return {
    access_token: data?.session?.access_token || null,
    session: data?.session || null,
    user,
  };
}

export async function register({ email, password, ...options } = {}) {
  const redirectTo = options.emailRedirectTo || getAuthRedirectUrl();
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: normalizeEmail(email),
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: options.data || options.user_metadata || {},
    },
  });

  if (error) throw error;

  if (isExistingSignupUser(data)) {
    throw createAuthFlowError('Email already registered', {
      status: 400,
      code: 'email_exists',
    });
  }

  const isConfirmed = data?.user ? isAuthUserEmailConfirmed(data.user) : false;

  if (data?.user && data?.session && !isConfirmed) {
    await getSupabaseClient().auth.signOut();
  }

  const user =
    data?.user && data?.session && isConfirmed
      ? await ensureProfile(data.user)
      : null;

  return {
    access_token: isConfirmed ? data?.session?.access_token || null : null,
    session: isConfirmed ? data?.session || null : null,
    user,
  };
}

export async function resendSignupEmail(email) {
  const { data, error } = await getSupabaseClient().auth.resend({
    type: 'signup',
    email: normalizeEmail(email),
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
    },
  });

  if (error) throw error;
  return data;
}

export async function resetPasswordRequest(email) {
  const redirectTo = getAuthRedirectUrl({ passwordRecovery: true });
  const { data, error } = await getSupabaseClient().auth.resetPasswordForEmail(
    normalizeEmail(email),
    { redirectTo }
  );

  if (error) throw error;
  return data;
}

export async function resetPassword({ password } = {}) {
  const { data, error } = await getSupabaseClient().auth.updateUser({ password });
  if (error) throw error;
  return data;
}

export async function changePassword({ newPassword, password } = {}) {
  return resetPassword({ password: newPassword || password });
}

export async function isAuthenticated() {
  try {
    const authUser = await getCurrentAuthUser();
    return Boolean(authUser?.id);
  } catch (error) {
    if (isMissingSessionError(error)) return false;
    throw error;
  }
}

export async function logout(redirectTo = null) {
  const { error } = await getSupabaseClient().auth.signOut();
  if (error) throw error;
  redirectAfterAuth(redirectTo);
}

export function redirectToLogin(redirectTo = '/login') {
  redirectAfterAuth(redirectTo || '/login');
}

export const authAdapter = {
  getSession,
  me,
  updateMe,
  get: getUser,
  update: updateUser,
  loginViaEmailPassword,
  register,
  resendSignupEmail,
  resetPasswordRequest,
  resetPassword,
  changePassword,
  isAuthenticated,
  logout,
  redirectToLogin,
};

export default authAdapter;
