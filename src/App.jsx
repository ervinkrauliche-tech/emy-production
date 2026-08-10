import React from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Toaster } from '@/components/ui/toaster';
import { QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { queryClientInstance } from '@/lib/query-client';
import { pagesConfig } from './pages.config';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { getSupabaseClient } from '@/api/supabaseClient';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoginScreen from '@/components/emy/LoginScreen';
import OnboardingFlow from '@/components/emy/OnboardingFlow';
import TermosDeUso from '@/pages/TermosDeUso';
import DeleteAccount from '@/pages/DeleteAccount';
import Projects from '@/pages/Projects';
import Settings from '@/pages/Settings';
import Memories from '@/pages/Memories';
import Situations from '@/pages/Situations';
import MyEvolution from '@/pages/MyEvolution';
import Profile from '@/pages/Profile';
import ResetPasswordScreen from '@/components/emy/ResetPasswordScreen';
import MobileMenuNavigation, { getMenuPageCount, getMenuPageDirection, getMenuPageIndex } from '@/components/emy/MobileMenuNavigation';
import { Menu } from 'lucide-react';

const CapacitorApp = registerPlugin('App');
const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;
const SubscriptionPage = Pages.Subscription;
const ChatHistoryPage = Pages.ChatHistory;
const EMY_LOGIN_CHAT_ENTRY_KEY = 'emy_login_chat_entry';
const EMY_AUTH_LINK_ERROR_KEY = 'emy_auth_link_error';
const EMY_SIGNUP_WELCOME_PENDING_KEY = 'emy_signup_welcome_pending';
const EMY_SIGNUP_WELCOME_USER_PREFIX = 'emy_signup_welcome_pending:';

function isRecoveryAuthUrl(sourceUrl = null) {
  if (typeof window === 'undefined' && !sourceUrl) return false;
  const pathname = String(
    sourceUrl?.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')
  ).toLowerCase();
  const query = new URLSearchParams(
    sourceUrl?.search ?? (typeof window !== 'undefined' ? window.location.search : '')
  );
  const hash = new URLSearchParams(
    String(sourceUrl?.hash ?? (typeof window !== 'undefined' ? window.location.hash : '')).replace(/^#/, '')
  );
  return (
    pathname === '/reset-password' ||
    query.get('type') === 'recovery' ||
    hash.get('type') === 'recovery' ||
    query.get('reset-password') === 'true'
  );
}

function getRecoveryRouteTarget(sourceUrl = null) {
  const search = sourceUrl?.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const hash = sourceUrl?.hash ?? (typeof window !== 'undefined' ? window.location.hash : '');
  return '/reset-password' + search + hash;
}

function getSafeAuthCallbackError(error) {
  return {
    message: error?.message || String(error || 'Erro de autenticação'),
    code: error?.code || error?.error_code || undefined,
    status: error?.status || error?.statusCode || undefined,
  };
}

function parseEmyAuthCallbackUrl(rawUrl) {
  if (!rawUrl) return null;

  try {
    const parsedUrl = new URL(rawUrl);
    const isEmyAuthCallback =
      parsedUrl.protocol === 'emy:' &&
      parsedUrl.hostname === 'auth' &&
      parsedUrl.pathname === '/callback';

    return isEmyAuthCallback ? parsedUrl : null;
  } catch {
    return null;
  }
}

function parsePasswordRecoveryUrl(rawUrl) {
  if (!rawUrl) return null;

  try {
    const parsedUrl = new URL(rawUrl);
    const isEmyResetPassword =
      parsedUrl.protocol === 'emy:' &&
      parsedUrl.hostname === 'reset-password';
    const isWebResetPassword =
      /^https?:$/.test(parsedUrl.protocol) &&
      parsedUrl.hostname === 'useemy.com' &&
      parsedUrl.pathname.toLowerCase().startsWith('/reset-password');

    return isEmyResetPassword || isWebResetPassword ? parsedUrl : null;
  } catch {
    return null;
  }
}

function getAuthCallbackParams(sourceUrl = null) {
  const searchParams = new URLSearchParams(
    sourceUrl?.search ?? (typeof window !== 'undefined' ? window.location.search : '')
  );
  const hashParams = new URLSearchParams(
    String(sourceUrl?.hash ?? (typeof window !== 'undefined' ? window.location.hash : '')).replace(/^#/, '')
  );
  const getParam = (name) => searchParams.get(name) || hashParams.get(name);

  return {
    callbackError: getParam('error_description') || getParam('error'),
    code: getParam('code'),
    accessToken: getParam('access_token'),
    refreshToken: getParam('refresh_token'),
    type: getParam('type'),
  };
}

async function completeSupabaseAuthCallback(params) {
  const supabase = getSupabaseClient();

  if (params.callbackError) {
    throw new Error(params.callbackError.replace(/\+/g, ' '));
  }

  if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error) throw error;
  } else if (params.accessToken && params.refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: params.accessToken,
      refresh_token: params.refreshToken,
    });
    if (error) throw error;
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;
  if (!data?.session) {
    throw new Error('Link inválido ou expirado.');
  }

  return data.session;
}

function markSignupWelcomePending(userId) {
  if (typeof window === 'undefined' || !userId) return;

  try {
    window.sessionStorage.setItem(EMY_SIGNUP_WELCOME_PENDING_KEY, '1');
    window.localStorage.setItem(`${EMY_SIGNUP_WELCOME_USER_PREFIX}${userId}`, String(Date.now()));
  } catch {}
}

function hasAuthCallbackParams(params = {}) {
  return Boolean(params.callbackError || params.code || (params.accessToken && params.refreshToken));
}

const LayoutWrapper = ({ children, currentPageName }) =>
  Layout ? (
    <Layout currentPageName={currentPageName}>{children}</Layout>
  ) : (
    <>{children}</>
  );

function AnimatedPage({ children, direction = 0 }) {
  const shouldReduceMotion = useReducedMotion();
  const [useLoginEntryAnimation] = React.useState(() => {
    if (typeof window === 'undefined') return false;

    const shouldAnimate = sessionStorage.getItem(EMY_LOGIN_CHAT_ENTRY_KEY) === '1';

    if (shouldAnimate) {
      sessionStorage.removeItem(EMY_LOGIN_CHAT_ENTRY_KEY);
    }

    return shouldAnimate;
  });

  if (shouldReduceMotion) {
    return <>{children}</>;
  }

  const isNativeAndroid =
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  const transitionDuration = isNativeAndroid
    ? useLoginEntryAnimation
      ? 0.26
      : 0.18
    : useLoginEntryAnimation
      ? 0.36
      : 0.22;

  return (
    <motion.div
      initial={
        useLoginEntryAnimation
          ? { opacity: 0, x: -22 }
          : direction
            ? { opacity: 0.82, x: direction * 36 }
            : { opacity: 0, y: 8 }
      }
      animate={useLoginEntryAnimation || direction ? { opacity: 1, x: 0 } : { opacity: 1, y: 0 }}
      exit={
        useLoginEntryAnimation
          ? { opacity: 0, x: 10 }
          : direction
            ? { opacity: 0.82, x: -direction * 36 }
            : { opacity: 0, y: -6 }
      }
      transition={{
        duration: transitionDuration,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{ minHeight: '100%', willChange: 'transform, opacity' }}
    >
      {children}
    </motion.div>
  );
}

function AuthenticatedRoutes({ routeLocation, routeDirection }) {
  return (
    <AnimatePresence initial={false}>
    <Routes location={routeLocation} key={routeLocation.pathname}>
      <Route
        path="/"
        element={
          <AnimatedPage direction={routeDirection}>
            <LayoutWrapper currentPageName={mainPageKey}>
              <MainPage />
            </LayoutWrapper>
          </AnimatedPage>
        }
      />

      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            path === 'ChatHistory' ? (
              <LayoutWrapper currentPageName={path}>
                <Page />
              </LayoutWrapper>
            ) : (
              <AnimatedPage direction={routeDirection}>
                <LayoutWrapper currentPageName={path}>
                  <Page />
                </LayoutWrapper>
              </AnimatedPage>
            )
          }
        />
      ))}

      <Route path="/Projects" element={<AnimatedPage direction={routeDirection}><Projects /></AnimatedPage>} />
      <Route path="/Settings" element={<Settings />} />
      <Route path="/settings" element={<Navigate to="/Settings" replace />} />
      <Route path="/Memories" element={<AnimatedPage direction={routeDirection}><Memories /></AnimatedPage>} />
      <Route path="/Profile" element={<AnimatedPage direction={routeDirection}><Profile /></AnimatedPage>} />
      <Route path="/Situations" element={<AnimatedPage direction={routeDirection}><LayoutWrapper currentPageName="Situations"><Situations /></LayoutWrapper></AnimatedPage>} />
      <Route path="/MyEvolution" element={<AnimatedPage direction={routeDirection}><LayoutWrapper currentPageName="MyEvolution"><MyEvolution /></LayoutWrapper></AnimatedPage>} />

      <Route path="*" element={<AnimatedPage direction={routeDirection}><PageNotFound /></AnimatedPage>} />
    </Routes>
    </AnimatePresence>
  );
}

function useIsMobileViewport() {
  const [isMobile, setIsMobile] = React.useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(max-width: 767px)').matches ?? false;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mediaQuery = window.matchMedia?.('(max-width: 767px)');
    if (!mediaQuery) return undefined;

    const update = () => setIsMobile(mediaQuery.matches);
    update();

    mediaQuery.addEventListener?.('change', update);
    return () => mediaQuery.removeEventListener?.('change', update);
  }, []);

  return isMobile;
}

function MobilePersistentRail({
  activeIndex,
  dragOffset,
  isSettling,
  reduceMotion,
}) {
  const transition = reduceMotion || !isSettling
    ? 'none'
    : 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1)';
  const getPanelPaddingTop = (key) => {
    if (key === 'chat') return 0;
    if (key === 'settings' || key === 'chats') return 'calc(var(--emy-safe-top) + 148px)';
    return 'calc(var(--emy-safe-top) + 76px)';
  };

  return (
    <div
      className="md:hidden"
      style={{
        minHeight: '100dvh',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 'max-content',
          minHeight: '100dvh',
          transform: `translate3d(calc(${-activeIndex * 100}vw + ${dragOffset}px), 0, 0)`,
          transition,
          willChange: 'transform',
        }}
      >
        {[ 
          { key: 'plans', content: SubscriptionPage ? <SubscriptionPage /> : null },
          { key: 'chats', content: ChatHistoryPage ? <LayoutWrapper currentPageName="ChatHistory"><ChatHistoryPage /></LayoutWrapper> : null },
          { key: 'chat', content: <LayoutWrapper currentPageName={mainPageKey}><MainPage /></LayoutWrapper> },
          { key: 'settings', content: <Settings /> },
          { key: 'profile', content: <Profile /> },
        ].map((page, index) => (
          <section
            key={page.key}
            aria-hidden={index !== activeIndex}
            data-emy-mobile-panel={page.key}
            style={{
              flex: '0 0 100vw',
              width: '100vw',
              minWidth: '100vw',
              maxWidth: '100vw',
              minHeight: '100dvh',
              height: '100dvh',
              position: 'relative',
              overflow: page.key === 'chat' ? 'hidden' : 'auto',
              WebkitOverflowScrolling: page.key === 'chat' ? undefined : 'touch',
              overscrollBehaviorY: page.key === 'chat' ? undefined : 'contain',
              contain: 'layout paint size',
              paddingTop: getPanelPaddingTop(page.key),
              boxSizing: 'border-box',
              borderLeft: index === 0 ? 'none' : '1px solid rgba(255,255,255,0.08)',
            }}
          >
            {page.content}
          </section>
        ))}
      </div>
    </div>
  );
}

function MobileScrollTopMenuButton({ activeIndex }) {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const getActivePanel = () => document.querySelectorAll('[data-emy-mobile-panel]')[activeIndex] || null;

    const getScrollTarget = () => {
      const panel = getActivePanel();
      if (!panel) return null;

      const candidates = [panel, ...panel.querySelectorAll('*')];
      return candidates.find((element) => {
        if (!(element instanceof HTMLElement)) return false;
        const style = window.getComputedStyle(element);
        const canScroll = /(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`);
        return canScroll && element.scrollHeight > element.clientHeight + 8;
      }) || null;
    };

    let scrollTarget = null;

    const update = () => {
      scrollTarget = getScrollTarget();
      setVisible(Boolean(scrollTarget && scrollTarget.scrollTop > 80));
    };

    update();
    const rafId = window.requestAnimationFrame(update);
    const intervalId = window.setInterval(update, 500);

    const handleScroll = () => update();
    document.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', update);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
      document.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', update);
    };
  }, [activeIndex]);

  const handleClick = () => {
    const panel = document.querySelectorAll('[data-emy-mobile-panel]')[activeIndex];
    if (!panel) return;

    const candidates = [panel, ...panel.querySelectorAll('*')];
    const scrollTarget = candidates.find((element) => {
      if (!(element instanceof HTMLElement)) return false;
      const style = window.getComputedStyle(element);
      const canScroll = /(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`);
      return canScroll && element.scrollHeight > element.clientHeight + 8;
    });

    scrollTarget?.scrollTo?.({ top: 0, behavior: 'smooth' });
    window.dispatchEvent(new CustomEvent('emy:open-top-navigation'));
  };

  return (
    <button
      type="button"
      className="md:hidden fixed left-4 z-[55] flex items-center justify-center active:scale-95"
      style={{
        top: 'calc(var(--emy-safe-top) + 10px)',
        width: 38,
        height: 38,
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 14,
        color: '#E8EAF0',
        background: 'rgba(8,10,15,0.52)',
        boxShadow: '0 10px 24px rgba(0,0,0,0.24)',
        backdropFilter: 'blur(16px) saturate(1.15)',
        WebkitBackdropFilter: 'blur(16px) saturate(1.15)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(-8px)',
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 160ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      aria-label="Voltar ao menu superior"
      data-emy-no-feed-swipe="true"
      onClick={handleClick}
    >
      <Menu size={19} strokeWidth={2.2} />
    </button>
  );
}

function EmyLoadingScreen() {
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      style={{
        minHeight: '100dvh',
        paddingTop: 'var(--emy-safe-top)',
        paddingBottom: 'var(--emy-safe-bottom)',
        background:
          'radial-gradient(circle at 50% 42%, rgba(122,62,255,0.10), transparent 26%), linear-gradient(180deg, #0B0D12 0%, #0F1115 100%)',
      }}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: 44, height: 44 }}
      >
        <div
          style={{
            position: 'absolute',
            width: 58,
            height: 58,
            borderRadius: '999px',
            background:
              'radial-gradient(circle, rgba(122,62,255,0.16) 0%, rgba(122,62,255,0.06) 42%, transparent 72%)',
            filter: 'blur(8px)',
            opacity: 0.95,
          }}
        />

        <div
          className="animate-spin"
          style={{
            width: 36,
            height: 36,
            borderRadius: '999px',
            background:
              'conic-gradient(from 0deg, rgba(212,175,55,0.98) 0deg, rgba(190,155,120,0.95) 40deg, rgba(167,139,250,0.92) 120deg, rgba(122,62,255,0.30) 210deg, rgba(255,255,255,0.05) 300deg, rgba(212,175,55,0.98) 360deg)',
            WebkitMask:
              'radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px))',
            mask:
              'radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px))',
            boxShadow:
              '0 0 14px rgba(122,62,255,0.10), 0 0 10px rgba(212,175,55,0.08)',
          }}
        />
      </div>
    </div>
  );
}

function LoginRoute() {
  const { checkUserAuth, isAuthenticated, isLoadingAuth, isPasswordRecovery, session, user } = useAuth();
  const navigate = useNavigate();

  if (isLoadingAuth) {
    return <EmyLoadingScreen />;
  }

  if (isPasswordRecovery || isRecoveryAuthUrl()) {
    const suffix = isRecoveryAuthUrl() ? window.location.search + window.location.hash : '';
    return <Navigate to={'/reset-password' + suffix} replace />;
  }

  if (isAuthenticated && (user?.id || session?.user?.id)) {
    return <Navigate to="/" replace />;
  }

  return (
    <LoginScreen
      onAuthSuccess={async () => {
        await checkUserAuth();
        sessionStorage.setItem(EMY_LOGIN_CHAT_ENTRY_KEY, '1');
        navigate('/', { replace: true });
      }}
    />
  );
}

function AuthCallbackRoute() {
  const { checkUserAuth } = useAuth();
  const navigate = useNavigate();

  React.useEffect(() => {
    let isActive = true;

    const handleAuthCallback = async () => {
      try {
        if (isRecoveryAuthUrl()) {
          navigate(getRecoveryRouteTarget(), { replace: true });
          return;
        }

        const callbackParams = getAuthCallbackParams();
        await completeSupabaseAuthCallback(callbackParams);

        const confirmedUser = await checkUserAuth();

        if (isActive) {
          if (confirmedUser) {
            try {
              sessionStorage.setItem(EMY_LOGIN_CHAT_ENTRY_KEY, '1');
            } catch {}
            if (callbackParams.type === 'signup') {
              markSignupWelcomePending(confirmedUser.id);
            }
          }

          navigate(confirmedUser ? '/' : '/login', { replace: true });
        }
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error('Supabase auth callback failed:', getSafeAuthCallbackError(error));
        }

        if (isActive) {
          try {
            sessionStorage.setItem(EMY_AUTH_LINK_ERROR_KEY, 'invalid_or_expired');
          } catch {}

          navigate('/login', { replace: true });
        }
      }
    };

    handleAuthCallback();

    return () => {
      isActive = false;
    };
  }, [checkUserAuth, navigate]);

  return <EmyLoadingScreen />;
}

function NativeAuthDeepLinkHandler() {
  const { checkUserAuth } = useAuth();
  const navigate = useNavigate();

  React.useEffect(() => {
    if (
      !Capacitor.isNativePlatform() ||
      typeof CapacitorApp?.addListener !== 'function'
    ) {
      return undefined;
    }

    let isActive = true;
    let listener = null;

    const handleAuthDeepLink = async ({ url } = {}) => {
      const recoveryUrl = parsePasswordRecoveryUrl(url);
      if (recoveryUrl) {
        const recoveryTarget = '/reset-password' + recoveryUrl.search + recoveryUrl.hash;
        navigate(recoveryTarget, { replace: true });
        return;
      }

      const callbackUrl = parseEmyAuthCallbackUrl(url);
      if (!callbackUrl) return;

      try {
        if (isRecoveryAuthUrl(callbackUrl)) {
          navigate(getRecoveryRouteTarget(callbackUrl), { replace: true });
          return;
        }

        const callbackParams = getAuthCallbackParams(callbackUrl);
        await completeSupabaseAuthCallback(callbackParams);

        const confirmedUser = await checkUserAuth();

        if (!isActive) return;

        if (confirmedUser) {
          try {
            sessionStorage.setItem(EMY_LOGIN_CHAT_ENTRY_KEY, '1');
          } catch {}
          if (callbackParams.type === 'signup') {
            markSignupWelcomePending(confirmedUser.id);
          }

          navigate('/', { replace: true });
        } else {
          navigate('/login', { replace: true });
        }
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error('Supabase native auth callback failed:', getSafeAuthCallbackError(error));
        }

        if (isActive) {
          try {
            sessionStorage.setItem(EMY_AUTH_LINK_ERROR_KEY, 'invalid_or_expired');
          } catch {}

          navigate('/login', { replace: true });
        }
      }
    };

    const registerUrlListener = async () => {
      try {
        const handle = await CapacitorApp.addListener('appUrlOpen', handleAuthDeepLink);

        if (isActive) {
          listener = handle;
        } else {
          handle?.remove?.();
        }
      } catch {
        // If the native App plugin is unavailable, keep normal routing untouched.
      }
    };

    registerUrlListener();

    return () => {
      isActive = false;
      listener?.remove?.();
    };
  }, [checkUserAuth, navigate]);

  return null;
}

function WebAuthCallbackBridge() {
  const { checkUserAuth } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const handledRef = React.useRef(false);

  React.useEffect(() => {
    if (handledRef.current || typeof window === 'undefined') return;
    if (location.pathname === '/auth/callback') return;

    const callbackParams = getAuthCallbackParams();
    if (!hasAuthCallbackParams(callbackParams)) return;

    handledRef.current = true;
    let isActive = true;

    const handleRootAuthCallback = async () => {
      try {
        if (isRecoveryAuthUrl()) {
          navigate(getRecoveryRouteTarget(), { replace: true });
          return;
        }

        await completeSupabaseAuthCallback(callbackParams);
        const confirmedUser = await checkUserAuth();

        if (!isActive) return;

        if (confirmedUser) {
          try {
            sessionStorage.setItem(EMY_LOGIN_CHAT_ENTRY_KEY, '1');
          } catch {}

          if (callbackParams.type === 'signup') {
            markSignupWelcomePending(confirmedUser.id);
          }
        }

        navigate(confirmedUser ? '/' : '/login', { replace: true });
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error('Supabase web auth callback failed:', getSafeAuthCallbackError(error));
        }

        if (isActive) {
          try {
            sessionStorage.setItem(EMY_AUTH_LINK_ERROR_KEY, 'invalid_or_expired');
          } catch {}

          navigate('/login', { replace: true });
        }
      }
    };

    handleRootAuthCallback();

    return () => {
      isActive = false;
    };
  }, [checkUserAuth, location.pathname, navigate]);

  return null;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, isPasswordRecovery, authError, session, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const previousPathRef = React.useRef(location.pathname);
  const mobileInitialRouteHandledRef = React.useRef(false);
  const swipeSettleTimerRef = React.useRef(null);
  const isMobile = useIsMobileViewport();
  const reduceMotion = useReducedMotion();
  const chatMenuIndex = getMenuPageIndex('/Home');
  const [mobileActiveIndex, setMobileActiveIndex] = React.useState(chatMenuIndex);
  const [mobileDragOffset, setMobileDragOffset] = React.useState(0);
  const [mobileSettling, setMobileSettling] = React.useState(false);
  const routeDirection = getMenuPageDirection(previousPathRef.current, location.pathname);

  React.useEffect(() => {
    if (mobileInitialRouteHandledRef.current || typeof window === 'undefined') return;
    if (isPasswordRecovery || isLoadingPublicSettings || isLoadingAuth || authError) return;
    if (!user?.id && !session?.user?.id) return;

    const activeUser = user || session?.user;
    if (activeUser && !localStorage.getItem('emy_target_gender')) return;

    if (!isMobile) {
      mobileInitialRouteHandledRef.current = true;
      return;
    }

    const activeMenuIndex = getMenuPageIndex(location.pathname);

    mobileInitialRouteHandledRef.current = true;

    if (activeMenuIndex >= 0 && activeMenuIndex !== chatMenuIndex) {
      navigate('/Home', { replace: true });
    }
  }, [
    authError,
    isLoadingAuth,
    isLoadingPublicSettings,
    isPasswordRecovery,
    isMobile,
    location.pathname,
    navigate,
    session,
    user,
  ]);

  React.useEffect(() => {
    previousPathRef.current = location.pathname;
  }, [location.pathname]);

  React.useEffect(() => {
    const clearSwipeTimer = () => {
      if (swipeSettleTimerRef.current) {
        window.clearTimeout(swipeSettleTimerRef.current);
        swipeSettleTimerRef.current = null;
      }
    };

    const handleSwipeProgress = (event) => {
      const detail = event.detail || {};
      if (!isMobile || detail.atEdge) return;

      clearSwipeTimer();
      setMobileSettling(false);
      setMobileDragOffset(detail.offsetX || 0);
    };

    const handleSwipeSettle = (event) => {
      const detail = event.detail || {};
      if (!isMobile) return;

      clearSwipeTimer();

      const nextIndex = Number.isInteger(detail.targetIndex)
        ? detail.targetIndex
        : mobileActiveIndex;

      if (detail.commit && nextIndex !== mobileActiveIndex) {
        const width = detail.width || window.innerWidth || 1;
        const directionOffset = nextIndex > mobileActiveIndex ? -width : width;
        setMobileSettling(true);
        setMobileDragOffset(directionOffset);

        swipeSettleTimerRef.current = window.setTimeout(() => {
          setMobileActiveIndex(nextIndex);
          setMobileDragOffset(0);
          setMobileSettling(false);
          swipeSettleTimerRef.current = null;
        }, 190);
        return;
      }

      setMobileSettling(true);
      setMobileDragOffset(0);
      swipeSettleTimerRef.current = window.setTimeout(() => {
        setMobileSettling(false);
        swipeSettleTimerRef.current = null;
      }, 190);
    };

    window.addEventListener('emy-menu-swipe-progress', handleSwipeProgress);
    window.addEventListener('emy-menu-swipe-settle', handleSwipeSettle);

    return () => {
      clearSwipeTimer();
      window.removeEventListener('emy-menu-swipe-progress', handleSwipeProgress);
      window.removeEventListener('emy-menu-swipe-settle', handleSwipeSettle);
    };
  }, [isMobile, mobileActiveIndex]);

  const handleMobileSelectIndex = React.useCallback((nextIndex) => {
    if (nextIndex === mobileActiveIndex) return;

    if (swipeSettleTimerRef.current) {
      window.clearTimeout(swipeSettleTimerRef.current);
      swipeSettleTimerRef.current = null;
    }

    setMobileSettling(true);
    setMobileDragOffset(0);
    setMobileActiveIndex(nextIndex);

    window.setTimeout(() => {
      setMobileSettling(false);
    }, 190);
  }, [mobileActiveIndex]);

  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  if (isLoadingPublicSettings || isLoadingAuth) {
    return <EmyLoadingScreen />;
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }

    if (authError.type === 'auth_required') {
      return <Navigate to="/login" replace />;
    }
  }

  if (!user?.id && !session?.user?.id) {
    return <Navigate to="/login" replace />;
  }

  const activeUser = user || session?.user;
  const needsOnboarding = activeUser && !localStorage.getItem('emy_target_gender');

  if (needsOnboarding) {
    return <OnboardingFlow onFinish={() => window.location.reload()} />;
  }

  return (
    <>
    <div
      data-emy-menu-page-root="true"
      style={{
        minHeight: '100dvh',
        touchAction: 'pan-y',
        overscrollBehaviorX: 'contain',
        overflowX: 'hidden',
        position: 'relative',
      }}
    >
      {isMobile ? (
        <MobilePersistentRail
          activeIndex={mobileActiveIndex}
          dragOffset={mobileDragOffset}
          isSettling={mobileSettling}
          reduceMotion={reduceMotion}
        />
      ) : (
        <AuthenticatedRoutes routeLocation={location} routeDirection={routeDirection} />
      )}
    </div>
    {isMobile ? <MobileScrollTopMenuButton activeIndex={mobileActiveIndex} /> : null}
    <MobileMenuNavigation activeIndex={isMobile ? mobileActiveIndex : undefined} onSelectIndex={isMobile ? handleMobileSelectIndex : undefined} />
    </>
  );
};

function PasswordRecoveryNavigation() {
  const { isPasswordRecovery } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  React.useEffect(() => {
    if (!isPasswordRecovery || location.pathname === '/reset-password') return;
    const suffix = isRecoveryAuthUrl() ? window.location.search + window.location.hash : '';
    navigate('/reset-password' + suffix, { replace: true });
  }, [isPasswordRecovery, location.pathname, navigate]);

  return null;
}

function AndroidBackButtonHandler() {
  const navigate = useNavigate();
  const location = useLocation();

  React.useEffect(() => {
    if (
      !Capacitor.isNativePlatform() ||
      Capacitor.getPlatform() !== 'android' ||
      typeof CapacitorApp?.addListener !== 'function'
    ) {
      return undefined;
    }

    let isActive = true;
    let listener = null;
    const rootPaths = new Set(['/', '/Home']);

    const hasRouteHistory = () =>
      Number(window.history.state?.idx || 0) > 0;

    const handleBackButton = () => {
      const currentPath = window.location.pathname;
      const isRoot = rootPaths.has(currentPath);

      if (hasRouteHistory()) {
        navigate(-1);
        return;
      }

      if (!isRoot) {
        navigate('/', { replace: true });
        return;
      }

      if (typeof CapacitorApp.exitApp === 'function') {
        CapacitorApp.exitApp();
      }
    };

    const registerBackButton = async () => {
      try {
        const handle = await CapacitorApp.addListener('backButton', handleBackButton);

        if (isActive) {
          listener = handle;
        } else {
          handle?.remove?.();
        }
      } catch {
        // If the native App plugin is unavailable, keep the browser history behavior untouched.
      }
    };

    registerBackButton();

    return () => {
      isActive = false;
      listener?.remove?.();
    };
  }, [location.pathname, navigate]);

  return null;
}

function App() {
  React.useEffect(() => {
    document.documentElement.style.backgroundColor = '#0F1115';
    document.body.style.backgroundColor = '#0F1115';
    document.body.style.margin = '0';

    const root = document.getElementById('root');
    if (root) {
      root.style.backgroundColor = '#0F1115';
      root.style.minHeight = '100dvh';
    }
  }, []);

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AndroidBackButtonHandler />
          <NativeAuthDeepLinkHandler />
          <WebAuthCallbackBridge />
          <PasswordRecoveryNavigation />
          <Routes>
            <Route path="/login" element={<LoginRoute />} />
            <Route path="/Login" element={<Navigate to="/login" replace />} />
            <Route path="/auth/callback" element={<AuthCallbackRoute />} />
            <Route path="/reset-password" element={<ResetPasswordScreen />} />
            <Route path="/privacy" element={<TermosDeUso />} />
            <Route path="/terms" element={<TermosDeUso />} />
            <Route path="/delete-account" element={<DeleteAccount />} />
            <Route element={<ProtectedRoute fallback={<EmyLoadingScreen />} />}>
              <Route path="/*" element={<AuthenticatedApp />} />
            </Route>
          </Routes>
        </Router>

        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;
