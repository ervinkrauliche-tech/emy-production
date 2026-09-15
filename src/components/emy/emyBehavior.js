export { normalizeEmyBehavior, normalizeEmySparksIntro } from '../../../supabase/functions/_shared/emyBehavior.ts';
import { normalizeEmyBehavior } from '../../../supabase/functions/_shared/emyBehavior.ts';

// Preserve the existing threshold; later phases are independently tunable.
export const EMY_IDLE_TIMING = Object.freeze({ boredMs: 25000, lazyMs: 120000, recoverMs: 240000 });
export function getEmyIdlePhase(elapsedMs, timing = EMY_IDLE_TIMING) {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  if (elapsed >= timing.recoverMs) return 'recovered';
  if (elapsed >= timing.lazyMs) return 'lazy';
  if (elapsed >= timing.boredMs) return 'bored';
  return 'normal';
}
export function getEmyReadingGraceMs(text = '') {
  const words = String(text).trim().split(/\s+/u).filter(Boolean).length;
  return Math.min(30000, Math.max(0, words - 80) * 250);
}
/** @param {{behavior?: unknown, elapsedMs?: number, presenting?: boolean, availablePoses?: object}} [config] */
export function resolveEmyPerformance({ behavior, elapsedMs = 0, presenting = false, availablePoses } = {}) {
  const plan = normalizeEmyBehavior(behavior);
  if (!plan) return null;
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  if (elapsed >= plan.holdMs && !presenting) return null;
  const requestedPose = elapsed >= plan.holdMs ? 'default' : plan.pose;
  const pose = availablePoses && !Object.hasOwn(availablePoses, requestedPose) ? 'default' : requestedPose;
  return { ...plan, pose, gazeTarget: elapsed >= Math.min(1200, plan.holdMs) ? 'user' : plan.gazeTarget };
}

/** @param {{performance?: {gazeTarget?: string}, uiTarget?: string, manualTracking?: boolean, resting?: boolean}} [config] */
export function resolveEmyGazeIntent({ performance, uiTarget = 'center', manualTracking = false, resting = false } = {}) {
  if (manualTracking) return 'center';
  if (uiTarget && uiTarget !== 'center') return uiTarget;
  if (resting) return 'center';
  return performance?.gazeTarget || 'user';
}
