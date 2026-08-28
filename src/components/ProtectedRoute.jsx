import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';

const DefaultFallback = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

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

export default function ProtectedRoute({ fallback = <DefaultFallback />, unauthenticatedElement, children }) {
  const { user, session, isAuthenticated, isLoadingAuth, authError } = useAuth();
  const location = useLocation();
  const shouldBlockForAuthLoading = isLoadingAuth && !isLocalDevHost();

  if (shouldBlockForAuthLoading) {
    return fallback;
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }

    return (
      unauthenticatedElement || (
        <Navigate to="/login" replace state={{ from: location }} />
      )
    );
  }

  if (!isAuthenticated || (!user?.id && !session?.user?.id)) {
    return (
      unauthenticatedElement || (
        <Navigate to="/login" replace state={{ from: location }} />
      )
    );
  }

  return children || <Outlet />;
}
