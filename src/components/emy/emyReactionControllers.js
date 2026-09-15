export const EMY_REACTION_EMOTIONS = Object.freeze({
  NEUTRAL: 'neutral',
  HAPPY: 'happy',
  EXCITED: 'excited',
  AFFECTIONATE: 'affectionate',
  ANGRY: 'angry',
  CONFUSED: 'confused',
  SAD: 'sad',
  SHY: 'shy',
  SURPRISED: 'surprised',
  TEASING: 'teasing',
  SERIOUS: 'serious',
  SLEEPY: 'sleepy',
  THINKING: 'thinking',
  ANNOYED: 'annoyed',
  WHISPER: 'whisper',
});

export const EMY_GAZE_TARGETS = Object.freeze({
  USER: 'user',
  CENTER: 'center',
  RIGHT_PANEL: 'rightPanel',
  INPUT: 'input',
  IMAGE: 'image',
  LEFT_MENU: 'leftMenu',
});

export const EMY_POSE_STATES = Object.freeze({
  DEFAULT: 'default',
  THINKING: 'thinking',
  IDEA: 'idea',
  EXPLAINING: 'explaining',
  WAVING: 'waving',
  BORED: 'bored',
});

const VISUAL_STATE_BY_EMOTION = Object.freeze({
  [EMY_REACTION_EMOTIONS.NEUTRAL]: 'idle',
  [EMY_REACTION_EMOTIONS.HAPPY]: 'idea',
  [EMY_REACTION_EMOTIONS.EXCITED]: 'idea',
  [EMY_REACTION_EMOTIONS.AFFECTIONATE]: 'idea',
  [EMY_REACTION_EMOTIONS.ANGRY]: 'confused',
  [EMY_REACTION_EMOTIONS.CONFUSED]: 'confused',
  [EMY_REACTION_EMOTIONS.SAD]: 'sad',
  [EMY_REACTION_EMOTIONS.SHY]: 'idea',
  [EMY_REACTION_EMOTIONS.SURPRISED]: 'idea',
  [EMY_REACTION_EMOTIONS.TEASING]: 'teasing',
  [EMY_REACTION_EMOTIONS.SERIOUS]: 'serious',
  [EMY_REACTION_EMOTIONS.SLEEPY]: 'sleepy',
  [EMY_REACTION_EMOTIONS.THINKING]: 'thinking',
  [EMY_REACTION_EMOTIONS.ANNOYED]: 'annoyed',
  [EMY_REACTION_EMOTIONS.WHISPER]: 'idle',
});

const GAZE_ANCHORS = Object.freeze({
  [EMY_GAZE_TARGETS.USER]: { x: 0.5, y: 0.3, active: false },
  [EMY_GAZE_TARGETS.CENTER]: { x: 0.5, y: 0.3, active: false },
  [EMY_GAZE_TARGETS.RIGHT_PANEL]: { x: 0.82, y: 0.42, active: true },
  [EMY_GAZE_TARGETS.INPUT]: { x: 0.58, y: 0.86, active: true },
  [EMY_GAZE_TARGETS.IMAGE]: { x: 0.78, y: 0.38, active: true },
  [EMY_GAZE_TARGETS.LEFT_MENU]: { x: 0.1, y: 0.78, active: true },
});

/** @type {Set<string>} */
const ALLOWED_POSE_STATES = new Set(Object.values(EMY_POSE_STATES));
/** @type {Set<string>} */
const ALLOWED_EMOTIONS = new Set(Object.values(EMY_REACTION_EMOTIONS));
/** @type {Set<string>} */
const THINKING_POSE_EMOTIONS = new Set([
  EMY_REACTION_EMOTIONS.THINKING,
  EMY_REACTION_EMOTIONS.SERIOUS,
  EMY_REACTION_EMOTIONS.ANNOYED,
]);
/** @type {Set<string>} */
const IDEA_POSE_EMOTIONS = new Set([
  EMY_REACTION_EMOTIONS.HAPPY,
  EMY_REACTION_EMOTIONS.EXCITED,
  EMY_REACTION_EMOTIONS.TEASING,
  EMY_REACTION_EMOTIONS.SURPRISED,
]);
/** @type {Set<string>} */
const EXPLAINING_POSE_EMOTIONS = new Set([
  EMY_REACTION_EMOTIONS.AFFECTIONATE,
  EMY_REACTION_EMOTIONS.SHY,
]);

function normalizeEmotion(emotion) {
  const normalized = String(emotion || '').trim().toLowerCase();
  return ALLOWED_EMOTIONS.has(normalized) ? normalized : EMY_REACTION_EMOTIONS.NEUTRAL;
}

function normalizePose(pose) {
  const normalized = String(pose || '').trim().toLowerCase();
  return ALLOWED_POSE_STATES.has(normalized) ? normalized : EMY_POSE_STATES.DEFAULT;
}

function normalizeGazeTarget(target) {
  const normalized = String(target || '').trim();
  return GAZE_ANCHORS[normalized] ? normalized : EMY_GAZE_TARGETS.CENTER;
}

/**
 * @param {{
 *   emotion?: string,
 *   intensity?: number,
 *   confused?: boolean,
 *   idea?: boolean,
 *   thinking?: boolean,
 * }} [config]
 */
export function EmotionController({
  emotion = EMY_REACTION_EMOTIONS.NEUTRAL,
  intensity = 0,
  confused = false,
  idea = false,
  thinking = false,
} = {}) {
  const normalizedEmotion = confused
    ? EMY_REACTION_EMOTIONS.CONFUSED
    : idea
      ? EMY_REACTION_EMOTIONS.HAPPY
      : normalizeEmotion(emotion);
  const visualState = thinking && normalizedEmotion === EMY_REACTION_EMOTIONS.NEUTRAL
    ? 'thinking'
    : VISUAL_STATE_BY_EMOTION[normalizedEmotion] || 'idle';

  return {
    emotion: normalizedEmotion,
    intensity: Math.max(0, Math.min(Number(intensity) || 0, 1)),
    visualState,
  };
}

/**
 * @param {{
 *   target?: string,
 *   intensity?: number,
 *   viewportWidth?: number,
 *   viewportHeight?: number,
 * }} [config]
 */
export function GazeController({
  target = EMY_GAZE_TARGETS.CENTER,
  intensity = 1,
  viewportWidth = 390,
  viewportHeight = 720,
} = {}) {
  const normalizedTarget = normalizeGazeTarget(target);
  if (normalizedTarget === EMY_GAZE_TARGETS.USER) {
    return { target: normalizedTarget, active: true, normalized: true, x: 0, y: 0, intensity: 1 };
  }
  const anchor = GAZE_ANCHORS[normalizedTarget] || GAZE_ANCHORS[EMY_GAZE_TARGETS.CENTER];

  return {
    target: normalizedTarget,
    active: Boolean(anchor.active),
    intensity: Math.max(0, Math.min(Number(intensity) || 0, 1.2)),
    x: Math.round(anchor.x * Math.max(Number(viewportWidth) || 390, 1)),
    y: Math.round(anchor.y * Math.max(Number(viewportHeight) || 720, 1)),
  };
}

/**
 * @param {{
 *   mode?: string,
 *   emotion?: string,
 *   thinking?: boolean,
 *   idea?: boolean,
 *   bored?: boolean,
 *   introPose?: string,
 *   behaviorPose?: string,
 *   manualPose?: string,
 * }} [config]
 */
export function PoseController({
  mode = 'sparks',
  emotion = EMY_REACTION_EMOTIONS.NEUTRAL,
  thinking = false,
  idea = false,
  bored = false,
  introPose = '',
  behaviorPose = '',
  manualPose = EMY_POSE_STATES.DEFAULT,
} = {}) {
  const normalizedEmotion = normalizeEmotion(emotion);

  if (bored) return EMY_POSE_STATES.BORED;
  if (thinking) return EMY_POSE_STATES.THINKING;
  if (ALLOWED_POSE_STATES.has(behaviorPose)) return normalizePose(behaviorPose);
  if (idea) return EMY_POSE_STATES.IDEA;

  if (introPose) {
    return normalizePose(introPose);
  }

  if (mode === 'insight' && normalizedEmotion === EMY_REACTION_EMOTIONS.CONFUSED) {
    return EMY_POSE_STATES.THINKING;
  }

  if (THINKING_POSE_EMOTIONS.has(normalizedEmotion)) {
    return EMY_POSE_STATES.THINKING;
  }

  if (IDEA_POSE_EMOTIONS.has(normalizedEmotion)) {
    return EMY_POSE_STATES.IDEA;
  }

  if (EXPLAINING_POSE_EMOTIONS.has(normalizedEmotion)) {
    return EMY_POSE_STATES.EXPLAINING;
  }

  return normalizePose(manualPose);
}

/**
 * @param {{
 *   emotion?: string,
 *   emotionIntensity?: number,
 *   gazeTarget?: string,
 *   gazeIntensity?: number,
 *   viewportWidth?: number,
 *   viewportHeight?: number,
 *   mode?: string,
 *   thinking?: boolean,
 *   visualThinking?: boolean,
 *   poseThinking?: boolean,
 *   confused?: boolean,
 *   idea?: boolean,
 *   bored?: boolean,
 *   introPose?: string,
 *   behaviorPose?: string,
 *   manualPose?: string,
 * }} [config]
 */
export function resolveEmyReactionState({
  emotion,
  emotionIntensity,
  gazeTarget,
  gazeIntensity,
  viewportWidth,
  viewportHeight,
  mode,
  thinking,
  visualThinking,
  poseThinking,
  confused,
  idea,
  bored,
  introPose,
  behaviorPose,
  manualPose,
} = {}) {
  const emotionState = EmotionController({
    emotion,
    intensity: emotionIntensity,
    confused,
    idea,
    thinking: visualThinking ?? thinking,
  });
  const gaze = GazeController({
    target: gazeTarget,
    intensity: gazeIntensity,
    viewportWidth,
    viewportHeight,
  });
  const poseState = PoseController({
    mode,
    emotion: emotionState.emotion,
    thinking: poseThinking ?? thinking,
    idea,
    bored,
    introPose,
    behaviorPose,
    manualPose,
  });

  return {
    ...emotionState,
    gaze,
    poseState,
  };
}
