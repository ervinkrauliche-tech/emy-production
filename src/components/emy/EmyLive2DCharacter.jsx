const MOBILE_EYE_LONG_PRESS_MS = 180;
const MOBILE_EYE_LONG_PRESS_MOVE_TOLERANCE = 10;

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EMY_DAY_STATE_OVERRIDE_EVENT,
  EMY_DAY_STATE_UPDATE_MS,
  getActiveEmyDayState,
  getEmyDayStateConfig,
} from './emyDayState';
import { emyLive2DModel } from './emyLive2DModel';
import EmyStateSymbol from './EmyStateSymbol';
import { createPngPoseAssetLoader } from './emyPngPoseAssets';

const MOBILE_LAYOUT_QUERY = '(max-width: 767px)';
const EMY_PHYSICAL_REACT_EVENT = 'emy:physical-react';
const EMY_MENU_SWIPE_PROGRESS_EVENT = 'emy-menu-swipe-progress';
const EMY_MENU_SWIPE_SETTLE_EVENT = 'emy-menu-swipe-settle';
const EMY_MASCOT_DRAG_EVENT = 'emy:mascot-drag';
const FACE_TOUCH_REACTION_MS = 420;
const BODY_TOUCH_REACTION_MS = 180;
const BODY_TOUCH_REACTION_RESET_MS = 420;
const BODY_TOUCH_REACTION_FINISH_MS = 220;
const PLAY_DRAG_START_THRESHOLD = 10;
const PLAY_DRAG_MAX_X = 3;
const PLAY_DRAG_MAX_Y = 2;
const PLAY_DRAG_MAX_ROTATE = 0.12;
const SWIPE_HAIR_SETTLE_DELAY_MS = 120;
const SWIPE_HAIR_SETTLE_RETURN_MS = 220;
const SWIPE_HAIR_SETTLE_IMPULSE = 0.55;
const SWIPE_HAIR_SETTLE_RECOIL = 0.18;
const EYE_OPEN_LAYERS = {
  left: [
    'olho-principal-esq-branco.png',
    'olho-principal-esq-iris.png',
    'olho-principal-esq-cilios.png',
  ],
  right: [
    'olho-principal-dir-branco.png',
    'olho-principal-dir-iris.png',
    'olho-principal-dir-cilios.png',
  ],
};
const EYE_CLOSED_LAYERS = {
  left: ['olho-fechado-esq.png'],
  right: ['olho-fechado-dir.png'],
};
const IRIS_LAYERS = new Set(['olho-principal-esq-iris.png', 'olho-principal-dir-iris.png']);
const MOBILE_LOOK_ORIGIN = { x: 0.5, y: 0.42 };
const MOBILE_LOOK_RANGE = { x: 0.54, y: 0.58 };
const MOBILE_IRIS_LOOK_LIMIT = { x: 0.25, y: 0.13 };
const MOBILE_FACE_LOOK_LIMIT = { x: 0.3, y: 0.18 };
const MASCOT_IRIS_LOOK_LIMIT = { x: 0.38, up: 0.34, down: 0.22 };
const MASCOT_FACE_LOOK_LIMIT = { x: 0.46, up: 0.38, down: 0.26 };
const MOUTH_SHAPES = {
  CLOSED: 'closed',
  OPEN: 'open',
  ROUND: 'round',
  SMILE: 'smile',
  TWIST: 'twist',
  SAD: 'sad',
};
const SPEAKING_MOUTH_SHAPES = [
  MOUTH_SHAPES.OPEN,
  MOUTH_SHAPES.ROUND,
  MOUTH_SHAPES.SMILE,
  MOUTH_SHAPES.OPEN,
  MOUTH_SHAPES.CLOSED,
];
function getViewportLayoutMode() {
  if (typeof window === 'undefined') return 'desktop';

  return window.matchMedia(MOBILE_LAYOUT_QUERY).matches ? 'mobile' : 'desktop';
}

function getPngRemixLayout(mode = getViewportLayoutMode()) {
  const layout = emyLive2DModel.pngRemix?.layout || {};
  const modeLayout = layout[mode] || layout.desktop || layout.mobile || layout;

  return {
    x: Number(modeLayout.x || 0),
    y: Number(modeLayout.y || 0),
    scale: Number(modeLayout.scale || 1) || 1,
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function pickSpeakingMouthShape(currentShape = MOUTH_SHAPES.CLOSED) {
  const availableShapes = SPEAKING_MOUTH_SHAPES.filter((shape) => shape !== currentShape);
  const nextIndex = Math.floor(Math.random() * availableShapes.length);

  return availableShapes[nextIndex] || MOUTH_SHAPES.OPEN;
}

function isMouseFollowEnabled(mode) {
  const mouseFollow = emyLive2DModel.pngRemix?.mouseFollow;
  const modes = mouseFollow?.modes || [];

  if (!mouseFollow?.enabled) return false;
  if (!modes.length) return true;

  return modes.includes(mode);
}

function isClickLookEnabled(mode) {
  const clickLook = emyLive2DModel.pngRemix?.mouseFollow?.clickLook;
  const modes = clickLook?.modes || [];

  if (!clickLook?.enabled) return false;
  if (!modes.length) return true;

  return modes.includes(mode);
}

function isHairPhysicsEnabled(mode) {
  const hairPhysics = emyLive2DModel.pngRemix?.hairPhysics;
  const modes = hairPhysics?.modes || [];

  if (mode === 'mascotPreview') return Boolean(hairPhysics?.mascotEnabled);
  if (!hairPhysics?.enabled) return false;
  if (!modes.length) return true;

  return modes.includes(mode);
}

function isIdleMotionEnabled(mode) {
  const idleMotion = emyLive2DModel.pngRemix?.idleMotion;
  const modes = idleMotion?.modes || [];

  if (!idleMotion?.enabled) return false;
  if (!modes.length) return true;

  return modes.includes(mode);
}

function getLayerOffsetTransform(layerOffset) {
  if (!layerOffset) return undefined;

  const offsetX = Number(layerOffset.x || 0);
  const offsetY = Number(layerOffset.y || 0);
  const offsetXPercent = Number(layerOffset.xPercent || 0);
  const offsetYPercent = Number(layerOffset.yPercent || 0);

  if (!offsetX && !offsetY && !offsetXPercent && !offsetYPercent) return undefined;

  return `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0) translate3d(${offsetXPercent.toFixed(2)}%, ${offsetYPercent.toFixed(2)}%, 0)`;
}

function getLayerFixedOffsetTransform(layer) {
  return getLayerOffsetTransform(emyLive2DModel.pngRemix?.mouseFollow?.layerOffsets?.[layer]);
}

function getPoseLayerOffsetTransform(layer, poseConfig, layoutMode) {
  const layerOffset = poseConfig?.layerOffsets?.[layer];
  const modeLayerOffset = layerOffset?.[layoutMode] || layerOffset;

  return getLayerOffsetTransform(modeLayerOffset);
}

function getLayerAlignmentTransform(layer, characterSize, poseConfig) {
  const alignment = emyLive2DModel.pngRemix?.layerAlignment;
  const isPoseLayer =
    layer === poseConfig?.body ||
    poseConfig?.frontLayers?.includes(layer) ||
    poseConfig?.overlayLayers?.includes(layer);
  const layerAlignment = isPoseLayer
    ? poseConfig?.alignment || alignment?.layers?.[layer]
    : alignment?.layers?.[layer];

  if (!layerAlignment || !characterSize.width || !characterSize.height) {
    return undefined;
  }

  const sourceWidth = Number(alignment?.sourceSize?.width || 0);
  const sourceHeight = Number(alignment?.sourceSize?.height || 0);

  if (!sourceWidth || !sourceHeight) return undefined;

  const renderScale = Math.min(
    Number(characterSize.width || 0) / sourceWidth,
    Number(characterSize.height || 0) / sourceHeight,
  );
  const x = Number(layerAlignment.x || 0) * renderScale;
  const y = Number(layerAlignment.y || 0) * renderScale;

  if (!x && !y) return undefined;

  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
}

function getLayerMouseFollowTransform(layer, mouseOffset, layoutMode, allowAllMobileLayers = false) {
  const mouseFollow = emyLive2DModel.pngRemix?.mouseFollow;
  const mobileLayers = mouseFollow?.mobileLayers || [];
  const modeMultiplier = Number(
    layoutMode === 'mobile'
      ? mouseFollow?.mobileMotionMultiplier ?? 1
      : layoutMode === 'mascotPreview'
        ? mouseFollow?.mascotPreviewMotionMultiplier ?? mouseFollow?.desktopMotionMultiplier ?? 1
      : mouseFollow?.desktopMotionMultiplier ?? 1,
  );
  const shouldApplyFollow =
    !(
      layoutMode === 'mobile' &&
      mobileLayers.length &&
      !allowAllMobileLayers &&
      !mobileLayers.includes(layer)
    );

  const baseLayerFollow = shouldApplyFollow ? mouseFollow?.layers?.[layer] : null;
  const modeLayerFollow = shouldApplyFollow ? mouseFollow?.modeLayers?.[layoutMode]?.[layer] : null;
  const layerFollow = baseLayerFollow || modeLayerFollow
    ? { ...(baseLayerFollow || {}), ...(modeLayerFollow || {}) }
    : null;

  if (!layerFollow) return undefined;

  const safeMouseOffset = getSafeLayerMouseOffset(layer, mouseOffset, layoutMode);
  const x = safeMouseOffset.x * Number(layerFollow.x || 0) * modeMultiplier;
  const y = safeMouseOffset.y * Number(layerFollow.y || 0) * modeMultiplier;

  if (!x && !y) return undefined;

  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
}

function getLayerIdleMotionStyle(layer, layoutMode, index, resting = false) {
  if (!isIdleMotionEnabled(layoutMode)) return {};
  const idleMotion = emyLive2DModel.pngRemix?.idleMotion;
  const layerMotion = idleMotion?.layers?.[layer];

  if (!layerMotion) return {};

  const multiplier = Number(
    layoutMode === 'mobile'
      ? idleMotion.mobileMultiplier ?? 1
      : layoutMode === 'mascotPreview'
        ? idleMotion.mascotPreviewMultiplier ?? idleMotion.desktopMultiplier ?? 1
      : idleMotion.desktopMultiplier ?? 1,
  );
  const motionScale = resting ? 0.45 : 1;
  const x = Number(layerMotion.x || 0) * multiplier * motionScale;
  const y = Number(layerMotion.y || 0) * multiplier * motionScale;
  const rotate = Number(layerMotion.rotate || 0) * multiplier * motionScale;
  const duration = Number(idleMotion.duration || 4.8) * (resting ? 1.6 : 1);
  const delay = ((index % 5) * -0.37).toFixed(2);

  if (!x && !y && !rotate) return {};

  return {
    '--emy-idle-x-a': `${(x * 0.55).toFixed(2)}px`,
    '--emy-idle-y-a': `${(y * 0.42).toFixed(2)}px`,
    '--emy-idle-rotate-a': `${(rotate * 0.55).toFixed(3)}deg`,
    '--emy-idle-x-b': `${(x * -0.42).toFixed(2)}px`,
    '--emy-idle-y-b': `${y.toFixed(2)}px`,
    '--emy-idle-rotate-b': `${(rotate * -0.42).toFixed(3)}deg`,
    '--emy-idle-x-c': `${(x * 0.28).toFixed(2)}px`,
    '--emy-idle-y-c': `${(y * 0.62).toFixed(2)}px`,
    '--emy-idle-rotate-c': `${(rotate * 0.28).toFixed(3)}deg`,
    animation: `emy-png-idle ${duration}s ease-in-out ${delay}s infinite`,
  };
}

function getLayerHairPhysicsTransform(layer, hairOffset, layoutMode) {
  if (!hairOffset.active || !isHairPhysicsEnabled(layoutMode)) return undefined;

  const hairPhysics = emyLive2DModel.pngRemix?.hairPhysics;
  const layerPhysics = hairPhysics?.layers?.[layer];

  if (!layerPhysics) return undefined;
  if (layoutMode === 'mascotPreview' && !/^(cabelo|franja)-/.test(layer)) return undefined;

  const multiplier = layoutMode === 'mascotPreview' ? Number(hairPhysics.mascotMultiplier || 1) : 1;
  const lateralOffset = Number(hairOffset.x || 0) * multiplier;
  const verticalOffset = Number(hairOffset.y || 0);
  const x = lateralOffset * Number(layerPhysics.x || 0);
  const y =
    Math.abs(lateralOffset) * Number(layerPhysics.y || 0) +
    verticalOffset * Number(layerPhysics.tapY ?? layerPhysics.y ?? 0);
  const rotate =
    lateralOffset * Number(layerPhysics.rotate || 0) +
    verticalOffset * Number(layerPhysics.tapRotate || 0);

  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rotate.toFixed(2)}deg)`;
}

function getWholeBodyReactionTransform(bodyReaction) {
  if (!bodyReaction.active) return '';

  const scale = Number(bodyReaction.scale || 1);
  // Âncora vertical fixa: apenas escala, sem deslocamento Y; foco só via layout X/scala
  return `scale(${scale.toFixed(3)})`;
}

function getCharacterReactionTransform(
  physicalReaction,
  layoutMode,
  playDragOffset,
) {
  if (layoutMode !== 'mobile') return '';

  const transforms = [];

  if (playDragOffset.active) {
    transforms.push(
      `translate3d(${(playDragOffset.x * PLAY_DRAG_MAX_X).toFixed(2)}px, ${(playDragOffset.y * PLAY_DRAG_MAX_Y).toFixed(2)}px, 0) rotate(${(playDragOffset.x * PLAY_DRAG_MAX_ROTATE).toFixed(2)}deg)`
    );
  }

  if (physicalReaction.active) {
    const direction = physicalReaction.direction || 1;
    transforms.push(
      `translate3d(${(1.2 * direction).toFixed(2)}px, 0.8px, 0) rotate(${(0.12 * direction).toFixed(2)}deg)`
    );
  }

  return transforms.join(' ');
}

function getEventClientPoint(event) {
  const touch = event.touches?.[0] || event.changedTouches?.[0];

  if (touch) {
    return {
      clientX: touch.clientX,
      clientY: touch.clientY,
    };
  }

  if (typeof event.clientX === 'number' && typeof event.clientY === 'number') {
    return {
      clientX: event.clientX,
      clientY: event.clientY,
    };
  }

  return null;
}

function getMobileViewportLookTarget(point) {
  if (
    !point ||
    !Number.isFinite(point.clientX) ||
    !Number.isFinite(point.clientY) ||
    typeof window === 'undefined'
  ) {
    return null;
  }

  const viewportWidth = Math.max(window.visualViewport?.width || window.innerWidth || 1, 1);
  const viewportHeight = Math.max(window.visualViewport?.height || window.innerHeight || 1, 1);
  const originX = viewportWidth * MOBILE_LOOK_ORIGIN.x;
  const originY = viewportHeight * MOBILE_LOOK_ORIGIN.y;

  return {
    x: clamp((point.clientX - originX) / Math.max(viewportWidth * MOBILE_LOOK_RANGE.x, 1), -1, 1),
    y: clamp((point.clientY - originY) / Math.max(viewportHeight * MOBILE_LOOK_RANGE.y, 1), -1, 1),
  };
}

function getSafeLayerMouseOffset(layer, mouseOffset, layoutMode) {
  if (layoutMode === 'mascotPreview') {
    const limit = IRIS_LAYERS.has(layer) ? MASCOT_IRIS_LOOK_LIMIT : MASCOT_FACE_LOOK_LIMIT;

    return {
      x: clamp(mouseOffset.x, -limit.x, limit.x),
      y: clamp(mouseOffset.y, -limit.up, limit.down),
    };
  }

  if (layoutMode !== 'mobile') return mouseOffset;

  const limit = IRIS_LAYERS.has(layer) ? MOBILE_IRIS_LOOK_LIMIT : MOBILE_FACE_LOOK_LIMIT;

  return {
    x: clamp(mouseOffset.x, -limit.x, limit.x),
    y: clamp(mouseOffset.y, -limit.y, limit.y),
  };
}

function getHeadBlinkZone(zoneName, layoutMode) {
  const zones = emyLive2DModel.pngRemix?.headBlinkZones || {};
  const modeZones = zones[layoutMode] || zones.desktop || zones.mobile || {};
  const area = modeZones[zoneName] || {};

  return {
    left: clamp(Number(area.left ?? 0), 0, 1),
    right: clamp(Number(area.right ?? 1), 0, 1),
    top: clamp(Number(area.top ?? 0), 0, 1),
    bottom: clamp(Number(area.bottom ?? 1), 0, 1),
  };
}

function getPlayDragHitArea(layoutMode) {
  const hitArea = emyLive2DModel.pngRemix?.playDragHitArea || {};
  const area = hitArea[layoutMode] || hitArea.desktop || hitArea.mobile || {};

  return {
    left: clamp(Number(area.left ?? 0), 0, 1),
    right: clamp(Number(area.right ?? 1), 0, 1),
    top: clamp(Number(area.top ?? 0), 0, 1),
    bottom: clamp(Number(area.bottom ?? 1), 0, 1),
  };
}

function isPointInsideHitArea(point, rect, area) {
  const left = rect.left + rect.width * Math.min(area.left, area.right);
  const right = rect.left + rect.width * Math.max(area.left, area.right);
  const top = rect.top + rect.height * Math.min(area.top, area.bottom);
  const bottom = rect.top + rect.height * Math.max(area.top, area.bottom);

  return (
    point.clientX >= left &&
    point.clientX <= right &&
    point.clientY >= top &&
    point.clientY <= bottom
  );
}

const MOBILE_BODY_REACTION_ZONES = [
  // Neck / shoulders / upper chest.
  { left: 0.27, right: 0.73, top: 0.20, bottom: 0.40 },
  // Chest / torso. Keep this wide enough to include shoulders/arms on mobile.
  { left: 0.20, right: 0.80, top: 0.40, bottom: 0.58 },
  // Waist / hips.
  { left: 0.18, right: 0.82, top: 0.58, bottom: 0.78 },
  // Lower visible body.
  { left: 0.14, right: 0.86, top: 0.78, bottom: 0.98 },
];

function isPointInsideMobileBodyReactionZones(point, rect) {
  const x = (point.clientX - rect.left) / Math.max(rect.width, 1);
  const y = (point.clientY - rect.top) / Math.max(rect.height, 1);

  return MOBILE_BODY_REACTION_ZONES.some((zone) => (
    x >= zone.left &&
    x <= zone.right &&
    y >= zone.top &&
    y <= zone.bottom
  ));
}

function getManualBlinkTarget(point, rect, layoutMode) {
  if (isPointInsideHitArea(point, rect, getHeadBlinkZone('left', layoutMode))) {
    return 'left';
  }

  if (isPointInsideHitArea(point, rect, getHeadBlinkZone('middle', layoutMode))) {
    return 'both';
  }

  if (isPointInsideHitArea(point, rect, getHeadBlinkZone('right', layoutMode))) {
    return 'right';
  }

  return null;
}

function isPointInsideManualBlinkHitArea(point, rect, layoutMode) {
  return Boolean(getManualBlinkTarget(point, rect, layoutMode));
}

function getBodyReactionHitArea(layoutMode) {
  const hitArea = emyLive2DModel.pngRemix?.bodyReactionHitArea || {};
  const area = hitArea[layoutMode] || hitArea.desktop || hitArea.mobile || {};

  return {
    left: clamp(Number(area.left ?? 0), 0, 1),
    right: clamp(Number(area.right ?? 1), 0, 1),
    top: clamp(Number(area.top ?? 0), 0, 1),
    bottom: clamp(Number(area.bottom ?? 1), 0, 1),
  };
}

function isPointInsideBodyReactionHitArea(point, rect, layoutMode) {
  const bodyReactionHitArea = getBodyReactionHitArea(layoutMode);

  if (!isPointInsideHitArea(point, rect, bodyReactionHitArea)) return false;
  if (layoutMode === 'mobile') return isPointInsideMobileBodyReactionZones(point, rect);

  return true;
}

function isPointInsidePlayDragHitArea(point, rect, layoutMode) {
  return isPointInsideHitArea(point, rect, getPlayDragHitArea(layoutMode));
}

function getEyeSideFromLayer(layer, layerGroups) {
  if (layerGroups.left.includes(layer)) return 'left';
  if (layerGroups.right.includes(layer)) return 'right';

  return null;
}

function isOpenEyeLayerVisible(layer, closedEyes) {
  const side = getEyeSideFromLayer(layer, EYE_OPEN_LAYERS);

  return !side || !closedEyes[side];
}

function isClosedEyeLayerVisible(layer, closedEyes) {
  const side = getEyeSideFromLayer(layer, EYE_CLOSED_LAYERS);

  return Boolean(side && closedEyes[side]);
}

function getClosedEyesState(target, closed) {
  if (!closed) return { left: false, right: false };
  if (target === 'left') return { left: true, right: false };
  if (target === 'right') return { left: false, right: true };

  return { left: true, right: true };
}

function normalizeEmyMode(mode) {
  const normalizedMode = String(mode || '').trim().toLowerCase();

  if (normalizedMode === 'insight') return 'insight';
  if (normalizedMode === 'mind') return 'mind';

  return 'sparks';
}

function normalizePoseState(poseState) {
  const normalizedPose = String(poseState || '').trim().toLowerCase();

  if (normalizedPose === 'thinking') return 'thinking';
  if (normalizedPose === 'idea') return 'idea';
  if (normalizedPose === 'explaining') return 'explaining';
  if (normalizedPose === 'waving') return 'waving';
  if (normalizedPose === 'bored') return 'bored';

  return 'default';
}

function getPngRemixPoseConfig(dayStateConfig, poseState, pngRemix = null) {
  const normalizedPose = normalizePoseState(poseState);
  const poses = dayStateConfig?.poses || {};
  // The bored pose is a dedicated rig currently authored under the night
  // state. Reuse that rig for morning/afternoon too instead of silently
  // falling back to the current day's default body.
  const sharedBoredPose = pngRemix?.globalPoses?.bored || pngRemix?.dayStates?.night?.poses?.bored;

  return (
    (normalizedPose === 'bored' ? sharedBoredPose : poses[normalizedPose]) ||
    poses.default ||
    {
      body: dayStateConfig?.body,
    }
  );
}

function getPoseLookOffset(poseConfig, layoutMode) {
  const look = poseConfig?.look;
  const modeLook = look?.[layoutMode] || look;

  if (!modeLook) return { x: 0, y: 0 };

  return {
    x: Number(modeLook.x || 0),
    y: Number(modeLook.y || 0),
  };
}

function getPngRemixAccessoryLayer(pngRemix, poseState, emyMode) {
  const normalizedPose = normalizePoseState(poseState);
  const normalizedMode = normalizeEmyMode(emyMode);
  const poseAccessories = pngRemix?.posePersonalityAccessories?.[normalizedPose] || {};

  return poseAccessories[normalizedMode] || pngRemix?.personalityAccessories?.[normalizedMode];
}

function getPngRemixMouthShapes(pngRemix) {
  const layers = pngRemix?.layers || {};

  return {
    [MOUTH_SHAPES.CLOSED]: layers.mouthShapes?.closed || layers.mouthClosed,
    [MOUTH_SHAPES.OPEN]: layers.mouthShapes?.open || layers.mouthOpen,
    [MOUTH_SHAPES.ROUND]: layers.mouthShapes?.round || layers.mouthOpen,
    [MOUTH_SHAPES.SMILE]: layers.mouthShapes?.smile || layers.mouthClosed,
    [MOUTH_SHAPES.TWIST]: layers.mouthShapes?.twist || layers.mouthClosed,
    [MOUTH_SHAPES.SAD]: layers.mouthShapes?.sad || layers.mouthClosed,
  };
}

function getIdleMouthShape(normalizedPoseState, visualState) {
  const normalizedVisualState = String(visualState || '').trim().toLowerCase();
  if (['teasing', 'annoyed'].includes(normalizedVisualState)) return MOUTH_SHAPES.TWIST;
  if (['serious', 'sleepy'].includes(normalizedVisualState)) return MOUTH_SHAPES.CLOSED;

  if (normalizedVisualState === 'confused') return MOUTH_SHAPES.TWIST;
  if (normalizedVisualState === 'sad') return MOUTH_SHAPES.SAD;
  if (['idea', 'explaining', 'waving'].includes(normalizedPoseState)) return MOUTH_SHAPES.SMILE;

  return MOUTH_SHAPES.CLOSED;
}

function getPreloadPngRemixLayers(pngRemix) {
  const layers = new Set();

  Object.values(pngRemix?.layers || {}).forEach((layerGroup) => {
    if (Array.isArray(layerGroup)) {
      layerGroup.forEach((layer) => {
        if (layer) layers.add(layer);
      });
    } else if (layerGroup && typeof layerGroup === 'object') {
      Object.values(layerGroup).forEach((layer) => {
        if (layer) layers.add(layer);
      });
    } else if (layerGroup) {
      layers.add(layerGroup);
    }
  });

  Object.values(pngRemix?.dayStates || {}).forEach((dayStateConfig) => {
    if (dayStateConfig?.body) layers.add(dayStateConfig.body);

    Object.values(dayStateConfig?.poses || {}).forEach((poseConfig) => {
      if (poseConfig?.body) layers.add(poseConfig.body);
      (poseConfig?.frontLayers || []).forEach((layer) => {
        if (layer) layers.add(layer);
      });
      (poseConfig?.overlayLayers || []).forEach((layer) => {
        if (layer) layers.add(layer);
      });
    });
  });

  Object.values(pngRemix?.personalityAccessories || {}).forEach((layer) => {
    if (layer) layers.add(layer);
  });

  Object.values(pngRemix?.posePersonalityAccessories || {}).forEach((accessories) => {
    Object.values(accessories || {}).forEach((layer) => {
      if (layer) layers.add(layer);
    });
  });

  return [...layers];
}

export default function EmyLive2DCharacter({
  speaking = false,
  emyMode = 'sparks',
  poseState = 'default',
  visualState = 'idle',
  boredSleeping = false,
  bodyInteractEnabled = false,
  onBodyInteract = null,
  externalLookTarget = null,
  onMobileEyeTrackingMove = null,
  layoutModeOverride = null,
  className = '',
  style = {},
}) {
  const characterRef = useRef(null);
  const mouseTargetRef = useRef({ x: 0, y: 0 });
  const mouseCurrentRef = useRef({ x: 0, y: 0 });
  const renderedMouseOffsetRef = useRef({ x: 0, y: 0 });
  const clickTargetRef = useRef(null);
  const externalLookTargetRef = useRef(null);
  const clickReleaseTimeoutRef = useRef(0);
  const lastClickLookRef = useRef({ at: 0, x: null, y: null });
  const blinkTimeoutRef = useRef(0);
  const blinkEndTimeoutRef = useRef(0);
  const scheduleBlinkRef = useRef(null);
  const poseLookTimeoutRef = useRef(0);
  const physicalReactionRafRef = useRef(0);
  const physicalReactionTimeoutRef = useRef(0);
  const physicalReactionResetTimeoutRef = useRef(0);
  const bodyTouchReactionTimeoutRef = useRef(0);
  const bodyTouchReactionResetTimeoutRef = useRef(0);
  const bodyTouchReactionFinishTimeoutRef = useRef(0);
  const hairPhysicsReleaseTimeoutRef = useRef(0);
  const pressStartTimeRef = useRef(0);
  const pressCleanupRef = useRef(null);
  const manualBlinkPressActiveRef = useRef(false);
  const mobileLookPressActiveRef = useRef(false);
  const mobileLongPressTimerRef = useRef(0);
    console.log("[EMY_LONG_PRESS] START timer iniciado");
  const mobileLongPressStartRef = useRef({ x: 0, y: 0 });
  const mobileLongPressTrackingRef = useRef(false);
  const mobileLongPressConsumedRef = useRef(false);
  const proximityTransform = useRef('');
  useEffect(() => {
    if (!onMobileEyeTrackingMove) return;
    const handler = (data) => {
      if (!data?.active) { proximityTransform.current = ''; return; }
      // proximidade sutil via dados do tracking já enviados
    };
    // não substitui callback existente; apenas referência
  }, [onMobileEyeTrackingMove]);
  const mobileLongPressCancelledRef = useRef(false);
  const mobileLongPressPointerIdRef = useRef(null);
    console.log("[EMY_LONG_PRESS] START - ponto de referência");
  const playDragPendingRef = useRef(false);
  const playDragActiveRef = useRef(false);
  const playDragCleanupRef = useRef(null);
  const playDragStartRef = useRef({ x: 0, y: 0 });
  const bodyInteractEnabledRef = useRef(bodyInteractEnabled);
  const onBodyInteractRef = useRef(onBodyInteract);
  const [viewportLayoutMode, setViewportLayoutMode] = useState(getViewportLayoutMode);
  const layoutMode = layoutModeOverride || viewportLayoutMode;
  const [dayState, setDayState] = useState(getActiveEmyDayState);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const [playDragOffset, setPlayDragOffset] = useState({ x: 0, y: 0, active: false });
  const [hairPhysicsOffset, setHairPhysicsOffset] = useState({
    x: 0,
    y: 0,
    active: false,
    smooth: false,
  });
  const [bodyReaction, setBodyReaction] = useState({
    x: 0,
    y: 0,
    scale: 1,
    rotate: 0,
    active: false,
  });
  const [physicalReaction, setPhysicalReaction] = useState({ active: false, direction: 1 });
  const [closedEyes, setClosedEyes] = useState({ left: false, right: false });
  const [mouthShape, setMouthShape] = useState(MOUTH_SHAPES.CLOSED);
  const [poseLookActive, setPoseLookActive] = useState(false);
  const [characterSize, setCharacterSize] = useState({ width: 0, height: 0 });
  const [loadedMascotPose, setLoadedMascotPose] = useState(null);
  const loadMascotPose = useMemo(() => createPngPoseAssetLoader(), []);
  const pngRemix = emyLive2DModel.pngRemix;
  const dayStateConfig = getEmyDayStateConfig(pngRemix, dayState);
  const layout = getPngRemixLayout(layoutMode);
  const stateSymbolAnchor = pngRemix?.stateSymbol?.[layoutMode] || pngRemix?.stateSymbol?.mobile || {};
  const externalLookTargetActive = Boolean(
    externalLookTarget?.active &&
      Number.isFinite(externalLookTarget.x) &&
      Number.isFinite(externalLookTarget.y)
  );
  const baseTransform = style.transform || '';
  const characterReactionTransform = getCharacterReactionTransform(
    physicalReaction,
    layoutMode,
    playDragOffset,
  );
  const wholeBodyReactionTransform = getWholeBodyReactionTransform(bodyReaction);
  const requestedPoseConfig = getPngRemixPoseConfig(dayStateConfig, poseState, pngRemix);
  const renderedPoseState = layoutMode === 'mascotPreview'
    ? loadedMascotPose?.poseState || 'default'
    : poseState;
  const normalizedPoseState = normalizePoseState(renderedPoseState);
  const poseLookLocked = normalizedPoseState === 'thinking' || normalizedPoseState === 'idea';
  const poseConfig = layoutMode === 'mascotPreview'
    ? loadedMascotPose?.config || getPngRemixPoseConfig(dayStateConfig, 'default', pngRemix)
    : requestedPoseConfig;
  const mouthShapes = getPngRemixMouthShapes(pngRemix);
  const activeMouthShape = speaking
    ? mouthShape
    : getIdleMouthShape(normalizedPoseState, visualState);
  const poseLookOffset = poseLookActive && !externalLookTargetActive
    ? getPoseLookOffset(poseConfig, layoutMode)
    : { x: 0, y: 0 };
  const effectiveMouseOffset = {
    x: clamp(mouseOffset.x + poseLookOffset.x, -1, 1),
    y: clamp(mouseOffset.y + poseLookOffset.y, -1, 1),
  };
  const bodyLayer = poseConfig.body;
  const accessoryLayer = getPngRemixAccessoryLayer(pngRemix, renderedPoseState, emyMode);
  const usePoseOwnHead = Boolean(poseConfig.useOwnHead);
  const pngRemixLayers = pngRemix?.enabled
    ? [
      ...(usePoseOwnHead ? (poseConfig.backLayers || []) : (pngRemix.layers?.back || []))
        .map((layer) => ({ layer, visible: true })),
      { layer: bodyLayer, visible: true, slot: 'body' },
      { layer: accessoryLayer, visible: true },
      ...(usePoseOwnHead ? (poseConfig.faceLayers || []) : (pngRemix.layers?.face || []))
        .map((layer) => ({
          layer,
          visible: !(boredSleeping && /^olho-(?:esq|dir)-(?:branco|iris|cilios)\.png$/i.test(layer)),
        })),
      ...(boredSleeping ? (poseConfig.sleepEyeLayers || []).map((layer) => ({ layer, visible: true })) : []),
      ...(!usePoseOwnHead ? (pngRemix.layers?.eyesOpen || []).map((layer) => ({
        layer,
        visible: isOpenEyeLayerVisible(layer, closedEyes),
      })) : []),
      ...(!usePoseOwnHead ? (pngRemix.layers?.eyesClosed || []).map((layer) => ({
        layer,
        visible: isClosedEyeLayerVisible(layer, closedEyes),
      })) : []),
      ...(!usePoseOwnHead ? Object.entries(mouthShapes).map(([shape, layer]) => ({
        layer,
        visible: shape === activeMouthShape,
      })) : []),
      ...(poseConfig.frontLayers || []).map((layer) => ({ layer, visible: true })),
      ...(!usePoseOwnHead ? (pngRemix.layers?.front || []).map((layer) => ({ layer, visible: true })) : []),
      ...(poseConfig.overlayLayers || []).map((layer) => ({ layer, visible: true })),
      ...(poseConfig.armLayers || []).map((layer) => ({ layer, visible: true })),
      ...(poseConfig.topHairLayers || []).map((layer) => ({ layer, visible: true })),
    ].filter(({ layer }) => Boolean(layer))
    : [];

  useEffect(() => {
    if (layoutMode !== 'mascotPreview') return undefined;
    let cancelled = false;
    const layers = [
      requestedPoseConfig.body,
      ...(requestedPoseConfig.frontLayers || []),
      ...(requestedPoseConfig.overlayLayers || []),
      getPngRemixAccessoryLayer(pngRemix, poseState, emyMode),
    ];
    // Keep the current body and arms together until the next pose is decoded.
    loadMascotPose(pngRemix.basePath, layers).then((sources) => {
      if (!cancelled) setLoadedMascotPose({ config: requestedPoseConfig, poseState, sources });
    }).catch(() => {
      // Retain the last complete pose if the asset server is unavailable.
    });
    return () => { cancelled = true; };
  }, [layoutMode, requestedPoseConfig, pngRemix, poseState, emyMode, loadMascotPose]);

  useEffect(() => () => loadMascotPose.dispose(), [loadMascotPose]);

  useEffect(() => {
    bodyInteractEnabledRef.current = bodyInteractEnabled;
    onBodyInteractRef.current = onBodyInteract;
  }, [bodyInteractEnabled, onBodyInteract]);

  useEffect(() => {
    if (externalLookTargetActive) {
      externalLookTargetRef.current = {
        x: externalLookTarget.x,
        y: externalLookTarget.y,
        intensity: externalLookTarget.intensity,
        normalized: Boolean(externalLookTarget.normalized),
      };
      return;
    }

    externalLookTargetRef.current = null;
  }, [
    externalLookTargetActive,
    externalLookTarget?.x,
    externalLookTarget?.y,
    externalLookTarget?.intensity,
    externalLookTarget?.normalized,
  ]);

  const notifyBodyInteract = () => {
    if (!bodyInteractEnabledRef.current) return false;
    if (typeof onBodyInteractRef.current !== 'function') return false;

    onBodyInteractRef.current();
    return true;
  };

  const triggerBodyTouchReaction = ({ notify = true } = {}) => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return;

    if (notify) {
      notifyBodyInteract();
    }

    if (!manualBlinkPressActiveRef.current) {
      if (blinkTimeoutRef.current) {
        window.clearTimeout(blinkTimeoutRef.current);
        blinkTimeoutRef.current = 0;
      }
      if (blinkEndTimeoutRef.current) {
        window.clearTimeout(blinkEndTimeoutRef.current);
        blinkEndTimeoutRef.current = 0;
      }

      setClosedEyes(getClosedEyesState('both', true));
      blinkEndTimeoutRef.current = window.setTimeout(() => {
        setClosedEyes(getClosedEyesState('both', false));
        blinkEndTimeoutRef.current = 0;
        scheduleBlinkRef.current?.();
      }, randomBetween(115, 155));
    }

    if (bodyTouchReactionTimeoutRef.current) {
      window.clearTimeout(bodyTouchReactionTimeoutRef.current);
    }
    if (bodyTouchReactionResetTimeoutRef.current) {
      window.clearTimeout(bodyTouchReactionResetTimeoutRef.current);
    }
    if (bodyTouchReactionFinishTimeoutRef.current) {
      window.clearTimeout(bodyTouchReactionFinishTimeoutRef.current);
    }
    if (hairPhysicsReleaseTimeoutRef.current) {
      window.clearTimeout(hairPhysicsReleaseTimeoutRef.current);
      hairPhysicsReleaseTimeoutRef.current = 0;
    }

    const direction = Math.random() < 0.5 ? -1 : 1;
    const firstSway = direction * randomBetween(0.34, 0.52);
    const secondSway = -firstSway * randomBetween(0.28, 0.42);

    setHairPhysicsOffset({
      x: firstSway * 1.15,
      y: 0,
      active: true,
      smooth: true,
    });
    setBodyReaction({
      scale: 0.997,
      active: true,
    });

    bodyTouchReactionTimeoutRef.current = window.setTimeout(() => {
      setHairPhysicsOffset({
        x: secondSway,
        y: 0,
        active: true,
        smooth: true,
      });
      setBodyReaction({
        scale: 1.012,
        active: true,
      });
      bodyTouchReactionTimeoutRef.current = 0;
    }, BODY_TOUCH_REACTION_MS);

    bodyTouchReactionResetTimeoutRef.current = window.setTimeout(() => {
      setHairPhysicsOffset({ x: 0, y: 0, active: false, smooth: true });
      setBodyReaction({ scale: 1, active: true });
      bodyTouchReactionResetTimeoutRef.current = 0;

      bodyTouchReactionFinishTimeoutRef.current = window.setTimeout(() => {
        setBodyReaction({ scale: 1, active: false });
        bodyTouchReactionFinishTimeoutRef.current = 0;
      }, BODY_TOUCH_REACTION_FINISH_MS);
    }, BODY_TOUCH_REACTION_RESET_MS);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (poseLookTimeoutRef.current) {
      window.clearTimeout(poseLookTimeoutRef.current);
      poseLookTimeoutRef.current = 0;
    }

    setPoseLookActive(false);

    if (!poseLookLocked) {
      return undefined;
    }

    clickTargetRef.current = null;
    mouseTargetRef.current = { x: 0, y: 0 };
    mouseCurrentRef.current = { x: 0, y: 0 };
    renderedMouseOffsetRef.current = { x: 0, y: 0 };
    setMouseOffset({ x: 0, y: 0 });

    if (clickReleaseTimeoutRef.current) {
      window.clearTimeout(clickReleaseTimeoutRef.current);
      clickReleaseTimeoutRef.current = 0;
    }

    poseLookTimeoutRef.current = window.setTimeout(() => {
      setPoseLookActive(true);
      poseLookTimeoutRef.current = 0;
    }, 120);

    return () => {
      if (poseLookTimeoutRef.current) {
        window.clearTimeout(poseLookTimeoutRef.current);
        poseLookTimeoutRef.current = 0;
      }
    };
  }, [poseLookLocked, layoutMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia(MOBILE_LAYOUT_QUERY);

    const syncLayoutMode = () => {
      const nextMode = mediaQuery.matches ? 'mobile' : 'desktop';

      setViewportLayoutMode((currentMode) => {
        if (currentMode === nextMode) return currentMode;
        return nextMode;
      });
    };

    syncLayoutMode();
    mediaQuery.addEventListener?.('change', syncLayoutMode);

    return () => {
      mediaQuery.removeEventListener?.('change', syncLayoutMode);
    };
  }, []);

  useEffect(() => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return undefined;

    const element = characterRef.current;
    if (!element) return undefined;

    const syncCharacterSize = () => {
      setCharacterSize((currentSize) => {
        const width = Math.round(Number(element.offsetWidth || 0) * 100) / 100;
        const height = Math.round(Number(element.offsetHeight || 0) * 100) / 100;

        if (currentSize.width === width && currentSize.height === height) {
          return currentSize;
        }

        return { width, height };
      });
    };

    syncCharacterSize();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', syncCharacterSize);

      return () => {
        window.removeEventListener('resize', syncCharacterSize);
      };
    }

    const resizeObserver = new ResizeObserver(syncCharacterSize);
    resizeObserver.observe(element);

    return () => {
      resizeObserver.disconnect();
    };
  }, [pngRemix?.enabled]);

  useEffect(() => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return;
    if (layoutMode === 'mascotPreview') return;

    getPreloadPngRemixLayers(pngRemix).forEach((layer) => {
      const image = new Image();
      image.src = `${pngRemix.basePath}/${layer}`;
    });
  }, [pngRemix?.enabled, layoutMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const syncDayState = () => {
      const nextDayState = getActiveEmyDayState();

      setDayState((currentDayState) => {
        if (currentDayState === nextDayState) return currentDayState;
        return nextDayState;
      });
    };

    syncDayState();
    const intervalId = window.setInterval(syncDayState, EMY_DAY_STATE_UPDATE_MS);
    window.addEventListener(EMY_DAY_STATE_OVERRIDE_EVENT, syncDayState);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(EMY_DAY_STATE_OVERRIDE_EVENT, syncDayState);
    };
  }, []);

  const stopPlayDrag = () => {
    if (typeof window === 'undefined') return;

    playDragPendingRef.current = false;
    playDragActiveRef.current = false;
    playDragCleanupRef.current?.();
    clickTargetRef.current = null;
    mouseTargetRef.current = { x: 0, y: 0 };
    setPlayDragOffset({ x: 0, y: 0, active: false });
  };

  const startPlayDrag = (event) => {
    if (
      (event.type === 'pointerdown' && event.pointerType === 'mouse') ||
      (event.type === 'mousedown') ||
      (event.type === 'pointerdown' && event.button !== 0)
    ) {
      return;
    }
    if (!pngRemix?.enabled || typeof window === 'undefined') return;
    if (layoutMode !== 'mobile') return;
    if (poseLookLocked) return;
    if (playDragActiveRef.current || playDragPendingRef.current) return;

    const point = getEventClientPoint(event);
    const rect = characterRef.current?.getBoundingClientRect();

    if (!point || !rect || !isPointInsidePlayDragHitArea(point, rect, layoutMode)) return;
    if (isPointInsideManualBlinkHitArea(point, rect, layoutMode)) return;
    const isBodyReactionPoint = isPointInsideBodyReactionHitArea(point, rect, layoutMode);

    playDragCleanupRef.current?.();
    playDragPendingRef.current = true;
    playDragStartRef.current = {
      x: point.clientX,
      y: point.clientY,
    };
    clickTargetRef.current = null;
    mouseTargetRef.current = { x: 0, y: 0 };
    let hasStartedDragging = false;

    const updateDrag = (moveEvent) => {
      if (!playDragPendingRef.current) return;

      const movePoint = getEventClientPoint(moveEvent);
      if (!movePoint) return;
      const deltaX = movePoint.clientX - playDragStartRef.current.x;
      const deltaY = movePoint.clientY - playDragStartRef.current.y;
      const distance = Math.hypot(deltaX, deltaY);

      if (!hasStartedDragging && distance < PLAY_DRAG_START_THRESHOLD) return;

      if (!hasStartedDragging) {
        hasStartedDragging = true;
        playDragActiveRef.current = true;
        setPlayDragOffset({ x: 0, y: 0, active: true });
        // Olhos seguem apenas em drag LENTO (não swipe rápido de página/chat)
        const timeMs = Date.now() - pressStartTimeRef.current;
        const velocity = distance / Math.max(timeMs, 1);
        if (velocity < 0.5) setPoseLookActive(true);
      }

      const nextOffset = {
        x: clamp(deltaX / 150, -1, 1),
        y: clamp(deltaY / 180, -1, 1),
        active: true,
      };

      setPlayDragOffset(nextOffset);

      const clickLook = pngRemix?.mouseFollow?.clickLook || {};
      const intensity = Number(clickLook.mobileIntensity ?? clickLook.intensity ?? 1);
      const viewportTarget = getMobileViewportLookTarget(movePoint);

      if (viewportTarget) {
        clickTargetRef.current = {
          x: clamp(viewportTarget.x * intensity, -1, 1),
          y: clamp(viewportTarget.y * intensity, -1, 1),
        };
      }

      if (moveEvent.cancelable) {
        moveEvent.preventDefault();
      }
    };

    const finishDrag = () => {
      if (hasStartedDragging) {
        stopPlayDrag();
        setPoseLookActive(false); // volta ao olhar normal ao soltar (somente se olhos estavam ativos)
        return;
      }

      playDragPendingRef.current = false;
      playDragActiveRef.current = false;
      playDragCleanupRef.current?.();
      if (isBodyReactionPoint) {
        triggerBodyTouchReaction();
      }
    };

    window.addEventListener('pointermove', updateDrag, { passive: false });
    window.addEventListener('touchmove', updateDrag, { passive: false });
    window.addEventListener('pointerup', finishDrag, { once: true });
    window.addEventListener('pointercancel', finishDrag, { once: true });
    window.addEventListener('touchend', finishDrag, { once: true });
    window.addEventListener('touchcancel', finishDrag, { once: true });

    playDragCleanupRef.current = () => {
      window.removeEventListener('pointermove', updateDrag);
      window.removeEventListener('touchmove', updateDrag);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('touchend', finishDrag);
      window.removeEventListener('touchcancel', finishDrag);
      playDragCleanupRef.current = null;
    };
  };

  const startManualBlinkPress = (event) => {
    if (
      (event.type === 'pointerdown' && event.pointerType === 'mouse' && event.button !== 0) ||
      (event.type === 'mousedown' && event.button !== 0)
    ) {
      return;
    }
    if (!pngRemix?.enabled || typeof window === 'undefined') return;
    if (manualBlinkPressActiveRef.current) return;

    const point = getEventClientPoint(event);
    const rect = characterRef.current?.getBoundingClientRect();
    const blinkTarget = point && rect ? getManualBlinkTarget(point, rect, layoutMode) : null;

    if (!blinkTarget) return;

    pressCleanupRef.current?.();

    if (blinkTimeoutRef.current) {
      window.clearTimeout(blinkTimeoutRef.current);
      blinkTimeoutRef.current = 0;
    }
    if (blinkEndTimeoutRef.current) {
      window.clearTimeout(blinkEndTimeoutRef.current);
      blinkEndTimeoutRef.current = 0;
    }

    pressStartTimeRef.current = Date.now();
    manualBlinkPressActiveRef.current = true;
    setClosedEyes(getClosedEyesState(blinkTarget, true));

    const finishPress = () => {
      if (!manualBlinkPressActiveRef.current) return;

      manualBlinkPressActiveRef.current = false;
      pressCleanupRef.current?.();

      const pressedFor = Date.now() - pressStartTimeRef.current;
      const remainingBlinkMs = Math.max(120 - pressedFor, 0);

      blinkEndTimeoutRef.current = window.setTimeout(() => {
        setClosedEyes(getClosedEyesState(blinkTarget, false));
        blinkEndTimeoutRef.current = 0;
        scheduleBlinkRef.current?.();
      }, remainingBlinkMs);
    };

    window.addEventListener('pointerup', finishPress, { once: true });
    window.addEventListener('pointercancel', finishPress, { once: true });
    window.addEventListener('mouseup', finishPress, { once: true });
    window.addEventListener('touchend', finishPress, { once: true });
    window.addEventListener('touchcancel', finishPress, { once: true });

    pressCleanupRef.current = () => {
      window.removeEventListener('pointerup', finishPress);
      window.removeEventListener('pointercancel', finishPress);
      window.removeEventListener('mouseup', finishPress);
      window.removeEventListener('touchend', finishPress);
      window.removeEventListener('touchcancel', finishPress);
      pressCleanupRef.current = null;
    };
  };

  useEffect(() => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return undefined;

    const handleCapturedPress = (event) => {
      const interactiveTarget = event.target?.closest?.(
        'button, a, input, textarea, select, [role="button"]',
      );
      if (interactiveTarget) return;

      const point = getEventClientPoint(event);
      const rect = characterRef.current?.getBoundingClientRect();

      if (!point || !rect) return;

      const blinkTarget = getManualBlinkTarget(point, rect, layoutMode);
      const bodyTarget = isPointInsideBodyReactionHitArea(point, rect, layoutMode);

      if (blinkTarget) {
        startPlayDrag(event);
        startManualBlinkPress(event);
      } else if (
        layoutMode === 'mobile' &&
        bodyTarget &&
        bodyInteractEnabledRef.current
      ) {
        triggerBodyTouchReaction();
      } else if (
        layoutMode === 'desktop' &&
        event.type === 'pointerdown' &&
        bodyTarget
      ) {
        triggerBodyTouchReaction();
      } else {
        startPlayDrag(event);
      }
    };

    // Pointer Events already cover touch and mouse on modern browsers.
    // Registering pointerdown + mousedown + touchstart made one physical tap
    // notify the focus handler more than once on Android.
    window.addEventListener('pointerdown', handleCapturedPress, true);

    return () => {
      window.removeEventListener('pointerdown', handleCapturedPress, true);
    };
  }, [layoutMode, pngRemix?.enabled, poseLookLocked]);

  useEffect(() => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return undefined;

    const resetHairPhysics = (swipeProgress = 0) => {
      if (hairPhysicsReleaseTimeoutRef.current) {
        window.clearTimeout(hairPhysicsReleaseTimeoutRef.current);
      }

      setPlayDragOffset({ x: 0, y: 0, active: false });

      if (Math.abs(swipeProgress) <= 0.01 || !isHairPhysicsEnabled(layoutMode)) {
        setHairPhysicsOffset({ x: 0, y: 0, active: false, smooth: true });
        hairPhysicsReleaseTimeoutRef.current = 0;
        return;
      }

      const impulse = swipeProgress * SWIPE_HAIR_SETTLE_IMPULSE;
      const recoil = -swipeProgress * SWIPE_HAIR_SETTLE_RECOIL;

      setHairPhysicsOffset({
        x: impulse,
        y: 0,
        active: true,
        smooth: true,
      });

      hairPhysicsReleaseTimeoutRef.current = window.setTimeout(() => {
        setHairPhysicsOffset({
          x: recoil,
          y: 0,
          active: true,
          smooth: true,
        });

        hairPhysicsReleaseTimeoutRef.current = window.setTimeout(() => {
          setHairPhysicsOffset({ x: 0, y: 0, active: false, smooth: true });
          hairPhysicsReleaseTimeoutRef.current = 0;
        }, SWIPE_HAIR_SETTLE_RETURN_MS);
      }, SWIPE_HAIR_SETTLE_DELAY_MS);
    };

    const handleSwipeProgress = (event) => {
      if (layoutMode !== 'mobile') return;

      const detail = event.detail || {};
      const width = Math.max(Number(detail.width) || window.innerWidth || 1, 1);
      const offsetX = Number(detail.offsetX) || 0;
      const bodyProgress = clamp(offsetX / width, -1, 1);
      const maxProgress = Number(pngRemix?.hairPhysics?.maxProgress || 0.7);
      const progress = clamp(offsetX / width, -maxProgress, maxProgress);

      setPlayDragOffset({
        x: bodyProgress,
        y: 0,
        active: Math.abs(bodyProgress) > 0.01,
      });

      if (!isHairPhysicsEnabled(layoutMode)) return;

      if (hairPhysicsReleaseTimeoutRef.current) {
        window.clearTimeout(hairPhysicsReleaseTimeoutRef.current);
        hairPhysicsReleaseTimeoutRef.current = 0;
      }

      setHairPhysicsOffset({
        x: progress,
        y: 0,
        active: Math.abs(progress) > 0.01,
        smooth: false,
      });
    };

    const handleSwipeSettle = (event) => {
      const detail = event.detail || {};
      const width = Math.max(Number(detail.width) || window.innerWidth || 1, 1);
      const maxProgress = Number(pngRemix?.hairPhysics?.maxProgress || 0.7);
      const swipeProgress = clamp((Number(detail.offsetX) || 0) / width, -maxProgress, maxProgress);

      resetHairPhysics(swipeProgress);
    };

    const handleMascotDrag = (event) => {
      if (layoutMode !== 'mascotPreview' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const progress = clamp(Number(event.detail?.progress) || 0, -0.7, 0.7);
      if (!event.detail?.active) {
        resetHairPhysics(progress);
        return;
      }
      if (hairPhysicsReleaseTimeoutRef.current) {
        window.clearTimeout(hairPhysicsReleaseTimeoutRef.current);
        hairPhysicsReleaseTimeoutRef.current = 0;
      }
      setHairPhysicsOffset({ x: progress, y: 0, active: true, smooth: true });
      hairPhysicsReleaseTimeoutRef.current = window.setTimeout(() => resetHairPhysics(progress), 120);
    };

    window.addEventListener(EMY_MENU_SWIPE_PROGRESS_EVENT, handleSwipeProgress);
    window.addEventListener(EMY_MENU_SWIPE_SETTLE_EVENT, handleSwipeSettle);
    if (layoutMode === 'mascotPreview') window.addEventListener(EMY_MASCOT_DRAG_EVENT, handleMascotDrag);

    return () => {
      window.removeEventListener(EMY_MENU_SWIPE_PROGRESS_EVENT, handleSwipeProgress);
      window.removeEventListener(EMY_MENU_SWIPE_SETTLE_EVENT, handleSwipeSettle);
      window.removeEventListener(EMY_MASCOT_DRAG_EVENT, handleMascotDrag);

      if (hairPhysicsReleaseTimeoutRef.current) {
        window.clearTimeout(hairPhysicsReleaseTimeoutRef.current);
        hairPhysicsReleaseTimeoutRef.current = 0;
      }

      setHairPhysicsOffset({ x: 0, y: 0, active: false, smooth: false });
    };
  }, [layoutMode, pngRemix?.enabled]);

  useEffect(() => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return undefined;

    const handlePhysicalReaction = (event) => {
      if (layoutMode !== 'mobile') return;

      const detail = event.detail || {};
      const direction = Number(detail.direction) < 0 ? -1 : 1;

      if (physicalReactionTimeoutRef.current) {
        window.clearTimeout(physicalReactionTimeoutRef.current);
      }
      if (physicalReactionResetTimeoutRef.current) {
        window.clearTimeout(physicalReactionResetTimeoutRef.current);
      }
      if (physicalReactionRafRef.current) {
        window.cancelAnimationFrame(physicalReactionRafRef.current);
      }

      if (detail.reset) {
        setPhysicalReaction({ active: false, direction: 1 });
        physicalReactionRafRef.current = 0;
        physicalReactionTimeoutRef.current = 0;
        physicalReactionResetTimeoutRef.current = 0;
        return;
      }

      setPhysicalReaction({ active: false, direction });

      physicalReactionRafRef.current = window.requestAnimationFrame(() => {
        setPhysicalReaction({ active: true, direction });
        physicalReactionRafRef.current = 0;
      });

      physicalReactionTimeoutRef.current = window.setTimeout(() => {
        setPhysicalReaction({ active: false, direction });
        physicalReactionTimeoutRef.current = 0;
      }, 360);

      physicalReactionResetTimeoutRef.current = window.setTimeout(() => {
        setPhysicalReaction({ active: false, direction: 1 });
        physicalReactionResetTimeoutRef.current = 0;
      }, 820);
    };

    window.addEventListener(EMY_PHYSICAL_REACT_EVENT, handlePhysicalReaction);

    return () => {
      window.removeEventListener(EMY_PHYSICAL_REACT_EVENT, handlePhysicalReaction);
      if (physicalReactionTimeoutRef.current) {
        window.clearTimeout(physicalReactionTimeoutRef.current);
      }
      if (physicalReactionRafRef.current) {
        window.cancelAnimationFrame(physicalReactionRafRef.current);
      }
      if (physicalReactionResetTimeoutRef.current) {
        window.clearTimeout(physicalReactionResetTimeoutRef.current);
      }
      physicalReactionRafRef.current = 0;
      physicalReactionTimeoutRef.current = 0;
      physicalReactionResetTimeoutRef.current = 0;
    };
  }, [layoutMode, pngRemix?.enabled]);

  useEffect(() => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return undefined;

    const scheduleBlink = () => {
      blinkTimeoutRef.current = window.setTimeout(() => {
        blinkTimeoutRef.current = 0;
        setClosedEyes(getClosedEyesState('both', true));

        blinkEndTimeoutRef.current = window.setTimeout(() => {
          setClosedEyes(getClosedEyesState('both', false));
          blinkEndTimeoutRef.current = 0;
          scheduleBlink();
        }, randomBetween(130, 190));
      }, randomBetween(2600, 5200));
    };

    scheduleBlinkRef.current = scheduleBlink;
    scheduleBlink();

    return () => {
      scheduleBlinkRef.current = null;
      playDragCleanupRef.current?.();
      playDragPendingRef.current = false;
      playDragActiveRef.current = false;
      pressCleanupRef.current?.();
      manualBlinkPressActiveRef.current = false;
      if (bodyTouchReactionTimeoutRef.current) {
        window.clearTimeout(bodyTouchReactionTimeoutRef.current);
      }
      if (bodyTouchReactionResetTimeoutRef.current) {
        window.clearTimeout(bodyTouchReactionResetTimeoutRef.current);
      }
      if (bodyTouchReactionFinishTimeoutRef.current) {
        window.clearTimeout(bodyTouchReactionFinishTimeoutRef.current);
      }
      bodyTouchReactionTimeoutRef.current = 0;
      bodyTouchReactionResetTimeoutRef.current = 0;
      bodyTouchReactionFinishTimeoutRef.current = 0;
      setBodyReaction({ x: 0, y: 0, scale: 1, rotate: 0, active: false });
      if (blinkTimeoutRef.current) window.clearTimeout(blinkTimeoutRef.current);
      if (blinkEndTimeoutRef.current) window.clearTimeout(blinkEndTimeoutRef.current);
      blinkTimeoutRef.current = 0;
      blinkEndTimeoutRef.current = 0;
    };
  }, [pngRemix?.enabled]);

  useEffect(() => {
    if (!speaking || typeof window === 'undefined') {
      setMouthShape(MOUTH_SHAPES.CLOSED);
      return undefined;
    }

    let cancelled = false;
    let timeoutId = 0;

    const tick = () => {
      if (cancelled) return;

      setMouthShape((current) => pickSpeakingMouthShape(current));
      timeoutId = window.setTimeout(tick, randomBetween(85, 145));
    };

    tick();

    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      setMouthShape(MOUTH_SHAPES.CLOSED);
    };
  }, [speaking]);

  useEffect(() => {
    const mouseFollowEnabled = isMouseFollowEnabled(layoutMode) && !poseLookLocked;
    const clickLookEnabled = isClickLookEnabled(layoutMode) && !poseLookLocked;
    const externalLookEnabled = externalLookTargetActive || (layoutMode === 'mobile' && !poseLookLocked);

    if (typeof window === 'undefined' || (!mouseFollowEnabled && !clickLookEnabled && !externalLookEnabled)) {
      mouseTargetRef.current = { x: 0, y: 0 };
      mouseCurrentRef.current = { x: 0, y: 0 };
      renderedMouseOffsetRef.current = { x: 0, y: 0 };
      clickTargetRef.current = null;
      if (clickReleaseTimeoutRef.current) {
        window.clearTimeout(clickReleaseTimeoutRef.current);
        clickReleaseTimeoutRef.current = 0;
      }
      setMouseOffset({ x: 0, y: 0 });
      return undefined;
    }

    let rafId = 0;
    let running = true;
    const smoothing = Number(
      pngRemix?.mouseFollow?.smoothingByMode?.[layoutMode] ??
        pngRemix?.mouseFollow?.smoothing ??
        0.16,
    );
    const clickHoldMs = Number(pngRemix?.mouseFollow?.clickLook?.holdMs || 2100);

    const getPointerTarget = (event, point = getEventClientPoint(event)) => {
      if (!point) return null;
      if (layoutMode === 'mobile') return getMobileViewportLookTarget(point);
      if (!Number.isFinite(point.clientX) || !Number.isFinite(point.clientY)) return null;

      const rect = characterRef.current?.getBoundingClientRect();
      const lookOriginConfig = pngRemix?.mouseFollow?.lookOrigin?.[layoutMode] ||
        pngRemix?.mouseFollow?.lookOrigin ||
        {};
      const lookRangeConfig = pngRemix?.mouseFollow?.lookRange?.[layoutMode] ||
        pngRemix?.mouseFollow?.lookRange ||
        {};
      const originXRatio = Number(lookOriginConfig.x ?? 0.5);
      const originYRatio = Number(lookOriginConfig.y ?? 0.24);
      const rangeXRatio = Number(lookRangeConfig.x ?? 0.45);
      const rangeYRatio = Number(lookRangeConfig.y ?? 0.45);
      const originX = rect ? rect.left + rect.width * originXRatio : window.innerWidth / 2;
      const originY = rect ? rect.top + rect.height * originYRatio : window.innerHeight / 2;

      return {
        x: clamp((point.clientX - originX) / Math.max(window.innerWidth * rangeXRatio, 1), -1, 1),
        y: clamp((point.clientY - originY) / Math.max(window.innerHeight * rangeYRatio, 1), -1, 1),
      };
    };

    const handlePointerMove = (event) => {
      if (!mouseFollowEnabled || clickTargetRef.current) return;

      const target = getPointerTarget(event);
      if (target) mouseTargetRef.current = target;
    };

    const setClickLookTarget = (point) => {
      const target = getPointerTarget(null, point);
      if (!target) return false;

      const clickLook = pngRemix?.mouseFollow?.clickLook || {};
      const intensity = Number(
        layoutMode === 'mobile'
          ? clickLook.mobileIntensity ?? clickLook.intensity ?? 1
          : clickLook.intensity ?? 1,
      );

      clickTargetRef.current = {
        x: clamp(target.x * intensity, -1, 1),
        y: clamp(target.y * intensity, -1, 1),
      };

      return true;
    };

    const handleClickLook = (event) => {
      if (!clickLookEnabled) return;
      if (
        event.target?.closest?.('[data-emy-character-look-disabled="true"]')
      ) {
        return;
      }

      const now = Date.now();
      const point = getEventClientPoint(event);
      if (!point) return;

      const lastClickLook = lastClickLookRef.current;
      const samePoint =
        lastClickLook.x !== null &&
        Math.abs(point.clientX - lastClickLook.x) < 3 &&
        Math.abs(point.clientY - lastClickLook.y) < 3;

      if (samePoint && now - lastClickLook.at < 80) return;

      if (layoutMode !== 'mobile') {
        if (!setClickLookTarget(point)) return;
        mobileLookPressActiveRef.current = true;
        lastClickLookRef.current = { at: now, x: point.clientX, y: point.clientY };
        if (clickReleaseTimeoutRef.current) window.clearTimeout(clickReleaseTimeoutRef.current);
        clickReleaseTimeoutRef.current = window.setTimeout(() => {
          clickTargetRef.current = null;
          if (!mouseFollowEnabled) mouseTargetRef.current = { x: 0, y: 0 };
          clickReleaseTimeoutRef.current = 0;
        }, clickHoldMs);
        return;
      }

      if (!setClickLookTarget(point)) return;
      lastClickLookRef.current = { at: now, x: point.clientX, y: point.clientY };

      if (clickReleaseTimeoutRef.current) {
        window.clearTimeout(clickReleaseTimeoutRef.current);
      }

      clickReleaseTimeoutRef.current = window.setTimeout(() => {
        if (mobileLongPressTrackingRef.current) return;
        clickTargetRef.current = null;
        if (!mouseFollowEnabled) mouseTargetRef.current = { x: 0, y: 0 };
        clickReleaseTimeoutRef.current = 0;
      }, Math.min(clickHoldMs, 960));

      mobileLongPressStartRef.current = { x: point.clientX, y: point.clientY };
      if (mobileLongPressTimerRef.current) {
        window.clearTimeout(mobileLongPressTimerRef.current);
      }
      mobileLongPressTimerRef.current = window.setTimeout(() => {
        mobileLongPressTrackingRef.current = true;
        mobileLongPressConsumedRef.current = true;
        mobileLookPressActiveRef.current = true;
        const pt = { clientX: point.clientX, clientY: point.clientY };
        if (setClickLookTarget(pt)) {
          if (typeof onMobileEyeTrackingMove === 'function') {
            onMobileEyeTrackingMove({ x: pt.clientX, y: pt.clientY, active: true });
          }
        }
        mobileLongPressTimerRef.current = 0;
      }, MOBILE_EYE_LONG_PRESS_MS);
      return;

      if (layoutMode === 'mobile') {
        mobileLookPressActiveRef.current = true;
      }

      lastClickLookRef.current = {
        at: now,
        x: point.clientX,
        y: point.clientY,
      };

      if (clickReleaseTimeoutRef.current) {
        window.clearTimeout(clickReleaseTimeoutRef.current);
      }

      clickReleaseTimeoutRef.current = window.setTimeout(() => {
        if (mobileLongPressTrackingRef.current) return; // tracking ativo: não zera
        clickTargetRef.current = null;
        if (!mouseFollowEnabled) mouseTargetRef.current = { x: 0, y: 0 };
        clickReleaseTimeoutRef.current = 0;
      }, clickHoldMs);
    };

    const handleMobileLookMove = (event) => {
      if (layoutMode !== 'mobile' || !mobileLookPressActiveRef.current) return;
      if (!mobileLongPressTrackingRef.current) return;

      const point = getEventClientPoint(event);
      if (!point) return;

      setClickLookTarget(point);
      if (typeof onMobileEyeTrackingMove === 'function') {
        onMobileEyeTrackingMove({ x: point.clientX, y: point.clientY, active: true });
      }
    };

    const handleMobileLookEnd = () => {
      if (mobileLongPressTimerRef.current) {
        window.clearTimeout(mobileLongPressTimerRef.current);
        mobileLongPressTimerRef.current = 0;
      }

      const wasTracking = mobileLongPressTrackingRef.current;

      mobileLookPressActiveRef.current = false;
      mobileLongPressTrackingRef.current = false;
      if (typeof onMobileEyeTrackingMove === 'function') {
        onMobileEyeTrackingMove({ active: false });
      }

      if (layoutMode !== 'mobile') return;
      if (!wasTracking) return;

      clickTargetRef.current = null;
      if (!mouseFollowEnabled) mouseTargetRef.current = { x: 0, y: 0 };

      if (clickReleaseTimeoutRef.current) {
        window.clearTimeout(clickReleaseTimeoutRef.current);
        clickReleaseTimeoutRef.current = 0;
      }
    };

    const handlePointerLeave = () => {
      if (clickTargetRef.current) return;
      mouseTargetRef.current = { x: 0, y: 0 };
    };

    const animate = () => {
      if (!running) return;

      const current = mouseCurrentRef.current;
      const externalPoint = externalLookTargetRef.current;
      const externalTarget = externalPoint
        ? (() => {
          const target = externalPoint.normalized
            ? {
                x: clamp(externalPoint.x, -1, 1),
                y: clamp(externalPoint.y, -1, 1),
              }
            : getPointerTarget(null, {
                clientX: externalPoint.x,
                clientY: externalPoint.y,
              });
          const intensity = Number(externalPoint.intensity ?? 1);

          return target
            ? {
                x: clamp(target.x * intensity, -1, 1),
                y: clamp(target.y * intensity, -1, 1),
              }
            : null;
        })()
        : null;
      const target = externalTarget || clickTargetRef.current || mouseTargetRef.current;
      const next = {
        x: current.x + (target.x - current.x) * smoothing,
        y: current.y + (target.y - current.y) * smoothing,
      };
      const renderedNext = {
        x: Math.abs(next.x) < 0.001 ? 0 : next.x,
        y: Math.abs(next.y) < 0.001 ? 0 : next.y,
      };
      const renderedCurrent = renderedMouseOffsetRef.current;

      mouseCurrentRef.current = next;

      if (
        Math.abs(renderedNext.x - renderedCurrent.x) > 0.002 ||
        Math.abs(renderedNext.y - renderedCurrent.y) > 0.002
      ) {
        renderedMouseOffsetRef.current = renderedNext;
        setMouseOffset(renderedNext);
      }

      rafId = window.requestAnimationFrame(animate);
    };

    if (mouseFollowEnabled) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
    }
    if (clickLookEnabled) {
      window.addEventListener('pointerdown', handleClickLook, true);
      window.addEventListener('pointermove', handleMobileLookMove, { passive: true });
      window.addEventListener('pointerup', handleMobileLookEnd);
      window.addEventListener('pointercancel', handleMobileLookEnd);
    }
    window.addEventListener('pointerleave', handlePointerLeave);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      running = false;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handleClickLook, true);
      window.removeEventListener('pointermove', handleMobileLookMove);
      window.removeEventListener('pointerup', handleMobileLookEnd);
      window.removeEventListener('pointercancel', handleMobileLookEnd);
      window.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (clickReleaseTimeoutRef.current) {
        window.clearTimeout(clickReleaseTimeoutRef.current);
        clickReleaseTimeoutRef.current = 0;
      }
      if (mobileLongPressTimerRef.current) {
        window.clearTimeout(mobileLongPressTimerRef.current);
        mobileLongPressTimerRef.current = 0;
      }
      mouseTargetRef.current = { x: 0, y: 0 };
      mouseCurrentRef.current = { x: 0, y: 0 };
      renderedMouseOffsetRef.current = { x: 0, y: 0 };
      clickTargetRef.current = null;
      mobileLookPressActiveRef.current = false;
      mobileLongPressTrackingRef.current = false;
      if (typeof onMobileEyeTrackingMove === 'function') {
        onMobileEyeTrackingMove({ active: false });
      }
      setMouseOffset({ x: 0, y: 0 });
    };
  }, [externalLookTargetActive, layoutMode, pngRemix?.mouseFollow?.smoothing, poseLookLocked]);

  if (!pngRemix?.enabled) return null;

  return (
    <div
        ref={characterRef}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(event) => {
          if (mobileLongPressConsumedRef.current) {
            mobileLongPressConsumedRef.current = false;
            return;
          }
          if (!bodyInteractEnabledRef.current) return;

          const point = getEventClientPoint(event);
          const rect = characterRef.current?.getBoundingClientRect();

          if (!point || !rect || !isPointInsideBodyReactionHitArea(point, rect, layoutMode)) {
            return;
          }

          // Body focus is handled on pointerdown by the captured press handler.
          // Do not toggle again on the synthetic click that follows a touch.
        }}
        aria-hidden="true"
        className={className}
        data-emy-no-feed-swipe="true"
        data-emy-character-look-disabled="true"
        data-emy-live2d-character="true"
        data-emy-pose={normalizedPoseState}
        data-emy-visual-state={visualState}
        style={{
          position: 'absolute',
          pointerEvents: 'auto',
          cursor: 'pointer',
          touchAction: 'manipulation',
          ...style,
          transform: `${baseTransform} translate3d(${layout.x}px, ${layout.y}px, 0) scale(${layout.scale}) ${characterReactionTransform} ${wholeBodyReactionTransform} ${proximityTransform.current}`.trim(),
          transition: bodyReaction.active
            ? `transform ${BODY_TOUCH_REACTION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
            : layoutMode === 'mobile' && !playDragOffset.active
              ? `transform ${FACE_TOUCH_REACTION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
              : undefined,
          transformOrigin: 'center bottom',
        }}
      >
        <style>
          {`
          @keyframes emy-png-idle {
            0%, 100% {
              transform: translate3d(0, 0, 0) rotate(0deg);
            }
            28% {
              transform: translate3d(var(--emy-idle-x-a, 0px), var(--emy-idle-y-a, 0px), 0) rotate(var(--emy-idle-rotate-a, 0deg));
            }
            55% {
              transform: translate3d(var(--emy-idle-x-b, 0px), var(--emy-idle-y-b, 0px), 0) rotate(var(--emy-idle-rotate-b, 0deg));
            }
            78% {
              transform: translate3d(var(--emy-idle-x-c, 0px), var(--emy-idle-y-c, 0px), 0) rotate(var(--emy-idle-rotate-c, 0deg));
            }
          }
        `}
        </style>
        {pngRemixLayers.map(({ layer, visible, slot }, index) => (
          (() => {
            const fixedOffsetTransform = getLayerFixedOffsetTransform(layer);
            const alignmentTransform = getLayerAlignmentTransform(layer, characterSize, poseConfig);
            const poseLayerOffsetTransform = getPoseLayerOffsetTransform(
              layer,
              poseConfig,
              layoutMode,
            );
            const layerEffectiveMouseOffset = poseLookLocked && IRIS_LAYERS.has(layer)
              ? {
                  x: clamp(mouseOffset.x + poseLookOffset.x * 0.48, -1, 1),
                  y: clamp(mouseOffset.y + poseLookOffset.y * 0.82, -1, 1),
                }
              : effectiveMouseOffset;
            const mouseFollowTransform = getLayerMouseFollowTransform(
              layer,
              layerEffectiveMouseOffset,
              layoutMode,
            );
            const hairPhysicsTransform = getLayerHairPhysicsTransform(
              layer,
              hairPhysicsOffset,
              layoutMode,
            );
            const idleMotionStyle = poseConfig.useOwnHead
              ? {}
              : getLayerIdleMotionStyle(layer, layoutMode, index, visualState === 'sleepy');
            const layerMouseTransform = layoutMode === 'mobile' && playDragOffset.active
              ? undefined
              : mouseFollowTransform;
            const layerTransform = (
              poseConfig.useOwnHead
                ? [
                    // ENTEDIADA is a separate PNGTuber Remix project whose
                    // exported layers already share one 1024x2000 canvas.
                    // Never reapply the normal model's per-layer offsets.
                    alignmentTransform,
                    poseLayerOffsetTransform,
                  ]
                : [
                    fixedOffsetTransform,
                    alignmentTransform,
                    poseLayerOffsetTransform,
                    layerMouseTransform,
                    hairPhysicsTransform,
                  ]
            ).filter(Boolean).join(' ') || undefined;

            return (
              <span
                key={layoutMode === 'mascotPreview' ? slot || layer : layer}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: index,
                  opacity: visible ? 1 : 0,
                  visibility: visible ? 'visible' : 'hidden',
                  transform: layerTransform,
                  transformOrigin: 'center bottom',
                  transition: hairPhysicsOffset.active && !hairPhysicsOffset.smooth
                    ? 'none'
                    : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                  pointerEvents: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                }}
              >
                <img
                  alt=""
                  src={layoutMode === 'mascotPreview' && loadedMascotPose?.sources?.[layer]
                    ? loadedMascotPose.sources[layer]
                    : `${poseConfig.assetBasePath || pngRemix.basePath}/${layer}`}
                  data-emy-layer={layer}
                  draggable="false"
                  loading="eager"
                  decoding="sync"
                  onError={layoutMode === 'mascotPreview'
                    ? (event) => { event.currentTarget.style.visibility = 'hidden'; }
                    : undefined}
                  onLoad={layoutMode === 'mascotPreview'
                    ? (event) => { event.currentTarget.style.visibility = ''; }
                    : undefined}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    objectPosition: 'center bottom',
                    // Some source PNGs contain opaque pixels at the canvas edge.
                    // Keep the rendered layer clipped to the character viewport.
                    clipPath: poseConfig.useOwnHead ? 'inset(1px 0 1px 0)' : undefined,
                    transformOrigin: 'center bottom',
                    pointerEvents: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                    userSelect: 'none',
                    backfaceVisibility: layoutMode === 'mascotPreview' ? undefined : 'hidden',
                    WebkitBackfaceVisibility: layoutMode === 'mascotPreview' ? undefined : 'hidden',
                    ...idleMotionStyle,
                  }}
                />
              </span>
            );
          })()
        ))}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 10000,
            pointerEvents: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
            userSelect: 'none',
            transform: 'translateZ(0)',
          }}
        >
          <EmyStateSymbol
            state={visualState}
            anchor={stateSymbolAnchor}
            counterScale={layout.scale}
          />
        </div>
    </div>
  );
}
