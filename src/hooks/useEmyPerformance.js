import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeEmyBehavior, resolveEmyPerformance } from '../components/emy/emyBehavior';

export function useEmyPerformance({ behavior, messageKey, conversationKey, enabled, presenting, availablePoses }) {
  const plan = useMemo(() => normalizeEmyBehavior(behavior), [behavior]);
  const key = `${conversationKey || ''}:${messageKey || ''}`;
  const started = useRef({ key: '', at: 0 });
  const closedKey = useRef('');
  const [clock, setClock] = useState({ key: '', elapsedMs: 0 });
  useEffect(() => {
    if (!enabled || !plan || !messageKey) {
      if (started.current.key === key) closedKey.current = key;
      setClock({ key: '', elapsedMs: 0 });
      return undefined;
    }
    // Reopening history must not replay a gesture; StrictMode resumes its clock.
    if (closedKey.current === key) return undefined;
    if (started.current.key !== key) started.current = { key, at: Date.now() };
    const elapsed = Math.min(plan.holdMs, Math.max(0, Date.now() - started.current.at));
    setClock({ key, elapsedMs: elapsed });
    let cancelled = false;
    const advance = (elapsedMs) => {
      if (!cancelled) setClock((current) => current.key === key
        ? { key, elapsedMs: Math.max(current.elapsedMs, elapsedMs) } : current);
    };
    const gazeHold = Math.min(1200, plan.holdMs);
    const gazeTimer = window.setTimeout(() => advance(gazeHold), Math.max(0, gazeHold - elapsed));
    const poseTimer = window.setTimeout(() => advance(plan.holdMs), Math.max(0, plan.holdMs - elapsed));
    const stop = () => {
      cancelled = true;
      window.clearTimeout(gazeTimer);
      window.clearTimeout(poseTimer);
    };
    const onVisibility = () => {
      if (!document.hidden) return;
      stop();
      closedKey.current = key;
      setClock({ key: '', elapsedMs: 0 });
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, key, messageKey, plan]);
  return enabled && clock.key === key ? resolveEmyPerformance({
    behavior: plan, elapsedMs: clock.elapsedMs, presenting, availablePoses,
  }) : null;
}
