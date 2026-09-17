// Pure contract shared by the Edge Function and the character.
export const EMY_BEHAVIOR_VERSION = 1;
export const EMY_BEHAVIOR_INTENTS = ['listen', 'explain', 'tease', 'reassure', 'clarify', 'celebrate', 'reflect', 'greet'] as const;
export const EMY_BEHAVIOR_EMOTIONS = ['neutral', 'happy', 'excited', 'affectionate', 'angry', 'confused', 'sad', 'shy', 'surprised', 'teasing', 'serious', 'sleepy', 'thinking', 'annoyed', 'whisper'] as const;
// Boredom belongs to the local clock, never to a model-issued command.
export const EMY_BEHAVIOR_POSES = ['default', 'thinking', 'idea', 'explaining', 'waving'] as const;
export const EMY_BEHAVIOR_GAZES = ['user', 'center', 'rightPanel', 'input', 'image', 'leftMenu'] as const;
export type EmyBehavior = {
  version: 1;
  intent: typeof EMY_BEHAVIOR_INTENTS[number];
  emotion: typeof EMY_BEHAVIOR_EMOTIONS[number];
  pose: typeof EMY_BEHAVIOR_POSES[number];
  gazeTarget: typeof EMY_BEHAVIOR_GAZES[number];
  intensity: number;
  holdMs: number;
  serious: boolean;
};
function member<T extends string>(value: unknown, values: readonly T[], fallback: T): T {
  return typeof value === 'string' && values.includes(value as T) ? value as T : fallback;
}
function bounded(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
export function normalizeEmyBehavior(value: unknown): EmyBehavior | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  if (source.version !== EMY_BEHAVIOR_VERSION) return null;
  const behavior: EmyBehavior = {
    version: 1,
    intent: member(source.intent, EMY_BEHAVIOR_INTENTS, 'listen'),
    emotion: member(source.emotion, EMY_BEHAVIOR_EMOTIONS, 'neutral'),
    pose: member(source.pose, EMY_BEHAVIOR_POSES, 'default'),
    gazeTarget: member(source.gazeTarget, EMY_BEHAVIOR_GAZES, 'user'),
    intensity: bounded(source.intensity, 0, 1, 0.5),
    holdMs: Math.round(bounded(source.holdMs, 600, 8000, 2600)),
    serious: source.serious === true || source.emotion === 'serious',
  };
  // A serious reply must not inherit a celebratory pose or an ironic smile.
  if (behavior.serious) {
    if (['tease', 'celebrate', 'greet'].includes(behavior.intent)) behavior.intent = 'reassure';
    if (!['serious', 'sad', 'thinking', 'confused', 'neutral', 'whisper'].includes(behavior.emotion)) behavior.emotion = 'serious';
    if (['idea', 'waving'].includes(behavior.pose)) behavior.pose = 'default';
    behavior.gazeTarget = 'user';
  }
  // Project only known fields. Never spread model output into character props.
  return behavior;
}

export function normalizeEmySparksIntro(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text || text.length > 800) return '';
  if (/^[{\[]|```|"(?:options|resolvedMode|behavior)"\s*:/u.test(text)) return '';
  // Ready-to-send lists remain in options, not in Emy's own commentary.
  if (/(?:^|\n)\s*(?:\d+[.)]\s|[-*•]\s)/u.test(text)) return '';
  if (/(?:^|\s)[12][.)]\s.{3,}\s[23][.)]\s/u.test(text)) return '';
  return text;
}
