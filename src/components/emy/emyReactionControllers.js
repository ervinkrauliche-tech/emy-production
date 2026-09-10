export const EMY_REACTION_EMOTIONS = Object.freeze({
  NEUTRAL: 'neutral',
  HAPPY: 'happy',
  ANGRY: 'angry',
  CONFUSED: 'confused',
  SAD: 'sad',
  SHY: 'shy',
  SURPRISED: 'surprised',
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
  [EMY_REACTION_EMOTIONS.ANGRY]: 'confused',
  [EMY_REACTION_EMOTIONS.CONFUSED]: 'confused',
  [EMY_REACTION_EMOTIONS.SAD]: 'sad',
  [EMY_REACTION_EMOTIONS.SHY]: 'idea',
  [EMY_REACTION_EMOTIONS.SURPRISED]: 'idea',
});

const GAZE_ANCHORS = Object.freeze({
  [EMY_GAZE_TARGETS.USER]: { x: 0.5, y: 0.3, active: false },
  [EMY_GAZE_TARGETS.CENTER]: { x: 0.5, y: 0.3, active: false },
  [EMY_GAZE_TARGETS.RIGHT_PANEL]: { x: 0.82, y: 0.42, active: true },
  [EMY_GAZE_TARGETS.INPUT]: { x: 0.58, y: 0.86, active: true },
  [EMY_GAZE_TARGETS.IMAGE]: { x: 0.78, y: 0.38, active: true },
  [EMY_GAZE_TARGETS.LEFT_MENU]: { x: 0.1, y: 0.78, active: true },
});

const ALLOWED_POSE_STATES = new Set(Object.values(EMY_POSE_STATES));
const ALLOWED_EMOTIONS = new Set(Object.values(EMY_REACTION_EMOTIONS));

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

export function GazeController({
  target = EMY_GAZE_TARGETS.CENTER,
  intensity = 1,
  viewportWidth = 390,
  viewportHeight = 720,
} = {}) {
  const normalizedTarget = normalizeGazeTarget(target);
  const anchor = GAZE_ANCHORS[normalizedTarget] || GAZE_ANCHORS[EMY_GAZE_TARGETS.CENTER];

  return {
    target: normalizedTarget,
    active: Boolean(anchor.active),
    intensity: Math.max(0, Math.min(Number(intensity) || 0, 1.2)),
    x: Math.round(anchor.x * Math.max(Number(viewportWidth) || 390, 1)),
    y: Math.round(anchor.y * Math.max(Number(viewportHeight) || 720, 1)),
  };
}

export function PoseController({
  mode = 'sparks',
  emotion = EMY_REACTION_EMOTIONS.NEUTRAL,
  thinking = false,
  idea = false,
  bored = false,
  introPose = '',
  manualPose = EMY_POSE_STATES.DEFAULT,
} = {}) {
  if (bored) return EMY_POSE_STATES.BORED;
  if (thinking) return EMY_POSE_STATES.THINKING;
  if (idea) return EMY_POSE_STATES.IDEA;

  if (introPose) {
    return normalizePose(introPose);
  }

  if (mode === 'insight' && emotion === EMY_REACTION_EMOTIONS.CONFUSED) {
    return EMY_POSE_STATES.THINKING;
  }

  return normalizePose(manualPose);
}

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
    manualPose,
  });

  return {
    ...emotionState,
    gaze,
    poseState,
  };
}
