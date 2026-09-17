import { useCallback, useEffect, useRef, useState } from 'react';
import { EMY_IDLE_TIMING, getEmyIdlePhase } from '../components/emy/emyBehavior';

export function useEmyIdleCycle({ enabled, busy, conversationKey, messageKey, readingGraceMs = 0 }) {
  const [phase, setPhase] = useState('normal');
  const phaseRef = useRef('normal');
  const lastActivityRef = useRef(0);
  const lastWakeAtRef = useRef(0);
  const updatePhase = useCallback((next) => {
    if (phaseRef.current === next) return;
    phaseRef.current = next;
    setPhase(next);
  }, []);
  const reset = useCallback(() => {
    if (phaseRef.current === 'bored' || phaseRef.current === 'lazy') lastWakeAtRef.current = Date.now();
    lastActivityRef.current = Date.now();
    updatePhase('normal');
  }, [updatePhase]);
  useEffect(() => {
    reset();
    if (!enabled || busy || typeof window === 'undefined') return undefined;
    // Reading grace applies after a reply, not after every tap or keystroke.
    lastActivityRef.current = Date.now() + readingGraceMs;
    const tick = () => {
      if (!document.hidden) updatePhase(getEmyIdlePhase(Date.now() - lastActivityRef.current, EMY_IDLE_TIMING));
    };
    const onVisibility = () => reset();
    const events = ['pointerdown', 'keydown', 'input', 'wheel', 'scroll'];
    events.forEach((name) => document.addEventListener(name, reset, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearInterval(timer);
      events.forEach((name) => document.removeEventListener(name, reset, true));
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, busy, conversationKey, messageKey, readingGraceMs, reset, updatePhase]);
  // A single cycle recovers on its own; restarting it requires user activity.
  return { phase: enabled && !busy ? phase : 'normal', reset, lastWakeAtRef };
}
