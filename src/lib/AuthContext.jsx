import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { emyApi } from '@/api/emyBackendClient';
import { getSupabaseClient, supabaseConfig } from '@/api/supabaseClient';
import { applyLocalDevPlanOverride } from '@/utils/devPlanOverride';
import { clearUserScopedLocalState } from '@/utils/userScopedLocalState';

const AuthContext = createContext();
const ACTIVE_AUTH_USER_ID_KEY = 'emy_active_auth_user_id';
const PASSWORD_RECOVERY_KEY = 'emy_password_recovery';
const AUTH_CHECK_TIMEOUT_MS = 8000;
const LOCAL_AUTH_LOADING_WATCHDOG_MS = 3000;

function getSafeErrorDetails(error) {
  return {
    message: error?.message,
    code: error?.code,
    status: error?.status,
    name: error?.name,
  };
}

function logDevError(label, error, level = 'error') {
  if (!import.meta.env.DEV) return;

  const logger = level === 'warn' ? console.warn : console.error;
  logger(label, getSafeErrorDetails(error));
}

function isLocalDevHost() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;

  const hostname = window.location.hostname;

  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname.startsWith('192.168.') ||
    hostname.endsWith('.local')
  );
}

function withTimeout(promise, timeoutMs, message) {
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

function readPasswordRecoveryState() {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(PASSWORD_RECOVERY_KEY) === 'true';
  } catch {
    return false;
  }
}
function writePasswordRecoveryState(active) {
  if (typeof window === 'undefined') return;
  try {
    if (active) window.sessionStorage.setItem(PASSWORD_RECOVERY_KEY, 'true');
    else window.sessionStorage.removeItem(PASSWORD_RECOVERY_KEY);
  } catch {}
}

function readActiveAuthUserId() {
  if (typeof window === 'undefined') return '';

  try {
    return String(window.localStorage.getItem(ACTIVE_AUTH_USER_ID_KEY) || '').trim();
  } catch {
    return '';
  }
}

function writeActiveAuthUserId(userId) {
  if (typeof window === 'undefined') return;

  try {
    if (userId) {
      window.localStorage.setItem(ACTIVE_AUTH_USER_ID_KEY, String(userId));
    } else {
      window.localStorage.removeItem(ACTIVE_AUTH_USER_ID_KEY);
    }
  } catch {}
}

function isMissingSessionError(error) {
  const name = String(error?.name || '').toLowerCase();
  const message = String(error?.message || '').toLowerCase();

  return (
    name.includes('authsessionmissing') ||
    message.includes('auth session missing') ||
    message.includes('session missing')
  );
}

function buildSessionUser(currentSession) {
  const authUser = currentSession?.user;
  if (!authUser?.id) return null;

  const metadata =
    authUser.user_metadata && typeof authUser.user_metadata === 'object'
      ? authUser.user_metadata
      : {};
  const email = String(authUser.email || '').trim().toLowerCase();
  const fullName = metadata.full_name || metadata.name || '';
  const name = metadata.name || fullName || (email ? email.split('@')[0] : '');

  return {
    ...metadata,
    id: authUser.id,
    email,
    role: metadata.role || 'user',
    plan: metadata.plan || 'free',
    credits: Number(metadata.credits || 0),
    messages_today: Number(metadata.messages_today || 0),
    full_name: fullName,
    fullName,
    name,
    avatar_url: metadata.avatar_url || null,
    avatarUrl: metadata.avatar_url || null,
    created_at: authUser.created_at || null,
    createdAt: authUser.created_at || null,
    created_date: authUser.created_at || null,
    email_confirmed_at: authUser.email_confirmed_at || null,
    confirmed_at: authUser.confirmed_at || null,
    auth_user: authUser,
  };
}

function isAuthUserEmailConfirmed(authUser) {
  return Boolean(authUser?.email_confirmed_at || authUser?.confirmed_at);
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(() => !isLocalDevHost());
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(readPasswordRecoveryState);
  const [appPublicSettings] = useState({ auth_required: true });
  const activeUserIdRef = useRef(null);

  const finishAuthCheck = useCallback(() => {
    setAuthChecked(true);
    setIsLoadingAuth(false);
    setIsLoadingPublicSettings(false);
  }, []);

  const applyAuthenticatedUser = useCallback((currentUser, currentSession = null) => {
    const nextUserId = String(currentUser?.id || currentSession?.user?.id || '').trim();
    const previousUserId = String(activeUserIdRef.current || readActiveAuthUserId()).trim();

    if (nextUserId && previousUserId && nextUserId !== previousUserId) {
      clearUserScopedLocalState();
    }

    if (nextUserId) {
      activeUserIdRef.current = nextUserId;
      writeActiveAuthUserId(nextUserId);
    }

    if (currentSession) {
      setSession(currentSession);
    }

    setUser(applyLocalDevPlanOverride(currentUser));
    setIsAuthenticated(Boolean(currentUser?.id || currentSession?.user?.id));
    setAuthError(null);
  }, []);

  const markUnauthenticated = useCallback((error = null) => {
    if (activeUserIdRef.current || readActiveAuthUserId()) {
      clearUserScopedLocalState();
    }

    activeUserIdRef.current = null;
    writeActiveAuthUserId('');
    setUser(null);
    setSession(null);
    setIsAuthenticated(false);
    setAuthError(
      error || {
        type: 'auth_required',
        message: 'Authentication required',
      }
    );
  }, []);

  const refreshProfileForSession = useCallback(
    async (currentSession) => {
      if (!currentSession?.user) return null;

      try {
        const currentUser = await emyApi.auth.me();
        applyAuthenticatedUser(currentUser, currentSession);
        return currentUser;
      } catch (error) {
        if (isMissingSessionError(error) || error?.status === 401 || error?.status === 403) {
          markUnauthenticated();
        } else {
          logDevError('Supabase profile refresh failed', error, 'warn');
        }

        return null;
      }
    },
    [applyAuthenticatedUser, markUnauthenticated]
  );

  const checkUserAuth = useCallback(async () => {
    if (!isLocalDevHost()) {
      setIsLoadingAuth(true);
    }

    try {
      if (!supabaseConfig.isConfigured) {
        markUnauthenticated({
          type: 'unknown',
          message: 'Supabase is not configured.',
        });
        return null;
      }

      const currentSession = await emyApi.auth.getSession();

      if (!currentSession?.user) {
        markUnauthenticated();
        return null;
      }

      if (!isAuthUserEmailConfirmed(currentSession.user)) {
        await getSupabaseClient().auth.signOut();
        markUnauthenticated({
          type: 'auth_required',
          message: 'Email confirmation required',
        });
        return null;
      }

      const sessionUser = buildSessionUser(currentSession);
      applyAuthenticatedUser(sessionUser, currentSession);
      refreshProfileForSession(currentSession);
      return sessionUser;
    } catch (error) {
      if (isMissingSessionError(error) || error?.status === 401 || error?.status === 403) {
        markUnauthenticated();
      } else {
        logDevError('Supabase auth check failed', error);
        markUnauthenticated({
          type: 'unknown',
          message: error?.message || 'Failed to load auth state',
        });
      }
      return null;
    } finally {
      finishAuthCheck();
    }
  }, [applyAuthenticatedUser, finishAuthCheck, markUnauthenticated, refreshProfileForSession]);

  const checkAppState = useCallback(async () => {
    try {
      await withTimeout(
        checkUserAuth(),
        AUTH_CHECK_TIMEOUT_MS,
        'Tempo esgotado ao carregar autenticação.'
      );
    } catch (error) {
      logDevError('Supabase auth check timed out', error, 'warn');
      markUnauthenticated();
      finishAuthCheck();
    }
  }, [checkUserAuth]);
  const beginPasswordRecovery = useCallback(() => {
    writePasswordRecoveryState(true);
    setIsPasswordRecovery(true);
  }, []);
  const clearPasswordRecovery = useCallback(() => {
    writePasswordRecoveryState(false);
    setIsPasswordRecovery(false);
  }, []);

  useEffect(() => {
    checkAppState();
  }, [checkAppState]);

  useEffect(() => {
    if (!isLoadingAuth || !isLocalDevHost()) return undefined;

    const watchdogId = window.setTimeout(() => {
      logDevError(
        'Local auth loading watchdog released the app from loading state',
        new Error('Auth loading watchdog timeout'),
        'warn'
      );
      markUnauthenticated();
      finishAuthCheck();
    }, LOCAL_AUTH_LOADING_WATCHDOG_MS);

    return () => window.clearTimeout(watchdogId);
  }, [finishAuthCheck, isLoadingAuth, markUnauthenticated]);

  useEffect(() => {
    if (!supabaseConfig.isConfigured) return undefined;

    const {
      data: { subscription },
    } = getSupabaseClient().auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        beginPasswordRecovery();
        if (nextSession?.user) {
          applyAuthenticatedUser(buildSessionUser(nextSession), nextSession);
        }
        finishAuthCheck();
        return;
      }
      if (!nextSession?.user) {
        markUnauthenticated();
        finishAuthCheck();
        return;
      }

      if (!isAuthUserEmailConfirmed(nextSession.user)) {
        getSupabaseClient().auth.signOut();
        markUnauthenticated({
          type: 'auth_required',
          message: 'Email confirmation required',
        });
        finishAuthCheck();
        return;
      }

      applyAuthenticatedUser(buildSessionUser(nextSession), nextSession);
      finishAuthCheck();

      window.setTimeout(() => {
        refreshProfileForSession(nextSession);
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, [applyAuthenticatedUser, beginPasswordRecovery, finishAuthCheck, markUnauthenticated, refreshProfileForSession]);

  const logout = useCallback(async (shouldRedirect = true) => {
    setUser(null);
    setSession(null);
    setIsAuthenticated(false);
    setAuthChecked(true);
    setIsLoadingAuth(false);
    setAuthError({
      type: 'auth_required',
      message: 'Authentication required',
    });
    clearUserScopedLocalState();
    clearPasswordRecovery();
    activeUserIdRef.current = null;
    writeActiveAuthUserId('');

    await emyApi.auth.logout();

    if (shouldRedirect && typeof window !== 'undefined') {
      window.location.replace('/login');
    }
  }, [clearPasswordRecovery]);

  const navigateToLogin = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAuthenticated,
        isLoadingAuth,
        isLoadingPublicSettings,
        authChecked,
        authError,
        isPasswordRecovery,
        appPublicSettings,
        logout,
        navigateToLogin,
        checkAppState,
        checkUserAuth,
        beginPasswordRecovery,
        clearPasswordRecovery,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
