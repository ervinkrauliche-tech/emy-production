function getRealUserId(user) {
  if (!user) return '';

  if (typeof user === 'string' || typeof user === 'number') {
    return String(user).trim();
  }

  return String(user.id || '').trim();
}

export function canUseDevUserIdFallback() {
  return false;
}

export function getEffectiveUserId(user) {
  const realUserId = getRealUserId(user);

  if (realUserId) return realUserId;

  return null;
}
