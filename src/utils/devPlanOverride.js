const LOCAL_DEV_PLAN_OVERRIDE = 'deluxe';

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

export function applyLocalDevPlanOverride(user) {
  if (!user || !isLocalDevHost()) return user;

  return {
    ...user,
    plan: LOCAL_DEV_PLAN_OVERRIDE,
    subscription_status: 'local_test',
    subscriptionStatus: 'local_test',
  };
}

export function isLocalDevPlanOverrideActive() {
  return isLocalDevHost();
}
