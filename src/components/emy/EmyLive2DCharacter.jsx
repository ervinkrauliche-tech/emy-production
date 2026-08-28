import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  EMY_DAY_STATE_OVERRIDE_EVENT,
  EMY_DAY_STATES,
  EMY_DAY_STATE_UPDATE_MS,
  getActiveEmyDayState,
  getEmyDayStateConfig,
  setStoredEmyDayStateOverride,
} from './emyDayState';
import { emyLive2DModel } from './emyLive2DModel';

const MOBILE_LAYOUT_QUERY = '(max-width: 767px)';
const EMY_DESKTOP_PNG_REMIX_DEBUG_LAYOUT_KEY = 'emy_desktop_pngremix_layout_debug_v1';
const EMY_PHYSICAL_REACT_EVENT = 'emy:physical-react';
const EMY_MENU_SWIPE_PROGRESS_EVENT = 'emy-menu-swipe-progress';
const EMY_MENU_SWIPE_SETTLE_EVENT = 'emy-menu-swipe-settle';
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
  left: ['brancoesquerda.png', 'irisesquerda.png'],
  right: ['brancodireita.png', 'irisdireita.png'],
};
const EYE_CLOSED_LAYERS = {
  left: ['fechadoesq.png'],
  right: ['fechadodir.png'],
};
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

function getStoredDebugLayout(storageKey, fallbackLayout) {
  if (typeof window === 'undefined') return fallbackLayout;

  try {
    const storedLayout = JSON.parse(window.localStorage.getItem(storageKey) || 'null');

    if (!storedLayout) return fallbackLayout;

    return {
      x: Number.isFinite(Number(storedLayout.x)) ? Number(storedLayout.x) : fallbackLayout.x,
      y: Number.isFinite(Number(storedLayout.y)) ? Number(storedLayout.y) : fallbackLayout.y,
      scale: Number.isFinite(Number(storedLayout.scale))
        ? Number(storedLayout.scale)
        : fallbackLayout.scale,
    };
  } catch {
    return fallbackLayout;
  }
}

const DEBUG_DAY_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: 'morning', label: 'Manha' },
  { value: 'afternoon', label: 'Tarde' },
  { value: 'night', label: 'Noite' },
];
const DEBUG_POSE_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: 'default', label: 'Principal' },
  { value: 'thinking', label: 'Pensando' },
];

function PngRemixDebugPanel({
  layout,
  dayState,
  poseState,
  onLayoutChange,
  onDayStateChange,
  onPoseStateChange,
}) {
  const updateLayoutValue = (key, value) => {
    onLayoutChange?.((currentLayout) => ({
      ...currentLayout,
      [key]: key === 'scale' ? Number(value) : Math.round(Number(value)),
    }));
  };
  const nudgeLayoutValue = (key, amount) => {
    onLayoutChange?.((currentLayout) => ({
      ...currentLayout,
      [key]: key === 'scale'
        ? Number((Number(currentLayout[key] || 0) + amount).toFixed(2))
        : Math.round(Number(currentLayout[key] || 0) + amount),
    }));
  };
  const stopDebugEvent = (event) => event.stopPropagation();
  const rowStyle = {
    display: 'grid',
    gridTemplateColumns: '42px 34px 1fr 34px 52px',
    alignItems: 'center',
    gap: 7,
    minHeight: 34,
  };
  const roundButtonStyle = {
    height: 32,
    borderRadius: 16,
    border: '1px solid rgba(255,255,255,0.13)',
    background: 'rgba(255,255,255,0.07)',
    color: '#F5F7FB',
    fontSize: 18,
    fontWeight: 800,
  };
  const segmentButtonStyle = (active) => ({
    height: 30,
    borderRadius: 999,
    padding: '0 10px',
    border: active ? '1px solid rgba(212,175,55,0.45)' : '1px solid rgba(255,255,255,0.10)',
    background: active ? 'rgba(212,175,55,0.18)' : 'rgba(255,255,255,0.055)',
    color: active ? '#F6D96D' : 'rgba(245,247,251,0.78)',
    fontSize: 11,
    fontWeight: 800,
  });

  return (
    <div
      data-emy-no-feed-swipe="true"
      data-emy-character-look-disabled="true"
      onPointerDown={stopDebugEvent}
      onMouseDown={stopDebugEvent}
      onClick={stopDebugEvent}
      style={{
        position: 'fixed',
        top: 'calc(var(--emy-safe-top) + 14px)',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(560px, calc(100vw - 32px))',
        zIndex: 9999,
        pointerEvents: 'auto',
        borderRadius: 18,
        padding: '12px 14px 11px',
        background: 'rgba(18,20,28,0.94)',
        border: '1px solid rgba(255,255,255,0.10)',
        boxShadow: '0 18px 42px rgba(0,0,0,0.42)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        color: '#F5F7FB',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 9 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: 'rgba(245,247,251,0.88)' }}>
          Emy PC
        </span>
        <span style={{ fontSize: 12, fontWeight: 800, color: '#F6D96D' }}>
          X {layout.x} / Y {layout.y} / S {Number(layout.scale).toFixed(2)}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {DEBUG_DAY_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onDayStateChange?.(option.value)}
            style={segmentButtonStyle(dayState === option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {DEBUG_POSE_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onPoseStateChange?.(option.value)}
            style={segmentButtonStyle(poseState === option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {[
        { key: 'x', label: 'X', min: -1200, max: 1200, step: 1, nudge: 1 },
        { key: 'y', label: 'Y', min: -1400, max: 1600, step: 1, nudge: 1 },
        { key: 'scale', label: 'Scale', min: 0.4, max: 5, step: 0.01, nudge: 0.01 },
      ].map((control) => (
        <div key={control.key} style={rowStyle}>
          <span style={{ fontSize: 12, fontWeight: 800 }}>{control.label}</span>
          <button
            type="button"
            onClick={() => nudgeLayoutValue(control.key, -control.nudge)}
            style={roundButtonStyle}
          >
            -
          </button>
          <input
            type="range"
            min={control.min}
            max={control.max}
            step={control.step}
            value={layout[control.key]}
            onChange={(event) => updateLayoutValue(control.key, event.target.value)}
            style={{ width: '100%', accentColor: '#8B5CF6' }}
          />
          <button
            type="button"
            onClick={() => nudgeLayoutValue(control.key, control.nudge)}
            style={roundButtonStyle}
          >
            +
          </button>
          <span style={{ fontSize: 12, fontWeight: 800, color: '#F6D96D', textAlign: 'right' }}>
            {control.key === 'scale' ? Number(layout.scale).toFixed(2) : layout[control.key]}
          </span>
        </div>
      ))}
    </div>
  );
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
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

function getLayerFixedOffsetTransform(layer) {
  const layerOffset = emyLive2DModel.pngRemix?.mouseFollow?.layerOffsets?.[layer];

  if (!layerOffset) return undefined;

  const offsetX = Number(layerOffset.x || 0);
  const offsetY = Number(layerOffset.y || 0);
  const offsetXPercent = Number(layerOffset.xPercent || 0);
  const offsetYPercent = Number(layerOffset.yPercent || 0);

  if (!offsetX && !offsetY && !offsetXPercent && !offsetYPercent) return undefined;

  return `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0) translate3d(${offsetXPercent.toFixed(2)}%, ${offsetYPercent.toFixed(2)}%, 0)`;
}

function getLayerAlignmentTransform(layer, characterSize, poseConfig) {
  const alignment = emyLive2DModel.pngRemix?.layerAlignment;
  const isPoseLayer = layer === poseConfig?.body || poseConfig?.frontLayers?.includes(layer);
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
      : mouseFollow?.desktopMotionMultiplier ?? 1,
  );
  const shouldApplyFollow =
    !(
      layoutMode === 'mobile' &&
      mobileLayers.length &&
      !allowAllMobileLayers &&
      !mobileLayers.includes(layer)
    );

  const layerFollow = shouldApplyFollow ? mouseFollow?.layers?.[layer] : null;

  if (!layerFollow) return undefined;

  const x = mouseOffset.x * Number(layerFollow.x || 0) * modeMultiplier;
  const y = mouseOffset.y * Number(layerFollow.y || 0) * modeMultiplier;

  if (!x && !y) return undefined;

  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
}

function getLayerIdleMotionStyle(layer, layoutMode, index) {
  if (!isIdleMotionEnabled(layoutMode)) return {};
  const idleMotion = emyLive2DModel.pngRemix?.idleMotion;
  const layerMotion = idleMotion?.layers?.[layer];

  if (!layerMotion) return {};

  const multiplier = Number(
    layoutMode === 'mobile'
      ? idleMotion.mobileMultiplier ?? 1
      : idleMotion.desktopMultiplier ?? 1,
  );
  const x = Number(layerMotion.x || 0) * multiplier;
  const y = Number(layerMotion.y || 0) * multiplier;
  const rotate = Number(layerMotion.rotate || 0) * multiplier;
  const duration = Number(idleMotion.duration || 4.8);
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

  const lateralOffset = Number(hairOffset.x || 0);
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
  if (!bodyReaction.active || !bodyReaction.x) return '';

  const referenceHairX = Number(
    emyLive2DModel.pngRemix?.hairPhysics?.layers?.['cabeloatras.png']?.x || 1,
  );
  const hairDirection = Math.sign(referenceHairX) || 1;
  const x = Number(bodyReaction.x) * hairDirection * 1.4;
  const rotate = x * 0.012;

  return `translate3d(${x.toFixed(2)}px, 0, 0) rotate(${rotate.toFixed(3)}deg)`;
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
  return isPointInsideHitArea(point, rect, getBodyReactionHitArea(layoutMode));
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

  return 'default';
}

function getPngRemixPoseConfig(dayStateConfig, poseState) {
  const normalizedPose = normalizePoseState(poseState);
  const poses = dayStateConfig?.poses || {};

  return (
    poses[normalizedPose] ||
    poses.default ||
    {
      body: dayStateConfig?.body,
    }
  );
}

function getPngRemixAccessoryLayer(pngRemix, poseState, emyMode) {
  const normalizedPose = normalizePoseState(poseState);
  const normalizedMode = normalizeEmyMode(emyMode);
  const poseAccessories = pngRemix?.posePersonalityAccessories?.[normalizedPose] || {};

  return poseAccessories[normalizedMode] || pngRemix?.personalityAccessories?.[normalizedMode];
}

function getPreloadPngRemixLayers(pngRemix) {
  const layers = new Set();

  Object.values(pngRemix?.dayStates || {}).forEach((dayStateConfig) => {
    if (dayStateConfig?.body) layers.add(dayStateConfig.body);

    Object.values(dayStateConfig?.poses || {}).forEach((poseConfig) => {
      if (poseConfig?.body) layers.add(poseConfig.body);
      (poseConfig?.frontLayers || []).forEach((layer) => {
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
  className = '',
  style = {},
}) {
  const characterRef = useRef(null);
  const mouseTargetRef = useRef({ x: 0, y: 0 });
  const mouseCurrentRef = useRef({ x: 0, y: 0 });
  const renderedMouseOffsetRef = useRef({ x: 0, y: 0 });
  const clickTargetRef = useRef(null);
  const clickReleaseTimeoutRef = useRef(0);
  const lastClickLookRef = useRef({ at: 0, x: null, y: null });
  const blinkTimeoutRef = useRef(0);
  const blinkEndTimeoutRef = useRef(0);
  const scheduleBlinkRef = useRef(null);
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
  const playDragPendingRef = useRef(false);
  const playDragActiveRef = useRef(false);
  const playDragCleanupRef = useRef(null);
  const playDragStartRef = useRef({ x: 0, y: 0 });
  const [layoutMode, setLayoutMode] = useState(getViewportLayoutMode);
  const [dayState, setDayState] = useState(getActiveEmyDayState);
  const [desktopDebugDayState, setDesktopDebugDayState] = useState('auto');
  const [desktopDebugPoseState, setDesktopDebugPoseState] = useState('auto');
  const [desktopDebugLayout, setDesktopDebugLayout] = useState(() =>
    getStoredDebugLayout(EMY_DESKTOP_PNG_REMIX_DEBUG_LAYOUT_KEY, getPngRemixLayout('desktop'))
  );
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const [playDragOffset, setPlayDragOffset] = useState({ x: 0, y: 0, active: false });
  const [hairPhysicsOffset, setHairPhysicsOffset] = useState({
    x: 0,
    y: 0,
    active: false,
    smooth: false,
  });
  const [bodyReaction, setBodyReaction] = useState({ x: 0, active: false });
  const [physicalReaction, setPhysicalReaction] = useState({ active: false, direction: 1 });
  const [closedEyes, setClosedEyes] = useState({ left: false, right: false });
  const [mouthOpen, setMouthOpen] = useState(false);
  const [characterSize, setCharacterSize] = useState({ width: 0, height: 0 });
  const pngRemix = emyLive2DModel.pngRemix;
  const effectiveDayState =
    layoutMode === 'desktop' && EMY_DAY_STATES.includes(desktopDebugDayState)
      ? desktopDebugDayState
      : dayState;
  const effectivePoseState =
    layoutMode === 'desktop' && desktopDebugPoseState !== 'auto'
      ? desktopDebugPoseState
      : poseState;
  const dayStateConfig = getEmyDayStateConfig(pngRemix, effectiveDayState);
  const layout = layoutMode === 'desktop' ? desktopDebugLayout : getPngRemixLayout(layoutMode);
  const baseTransform = style.transform || '';
  const characterReactionTransform = getCharacterReactionTransform(
    physicalReaction,
    layoutMode,
    playDragOffset,
  );
  const wholeBodyReactionTransform = getWholeBodyReactionTransform(bodyReaction);
  const poseConfig = getPngRemixPoseConfig(dayStateConfig, effectivePoseState);
  const bodyLayer = poseConfig.body;
  const accessoryLayer = getPngRemixAccessoryLayer(pngRemix, effectivePoseState, emyMode);
  const pngRemixLayers = pngRemix?.enabled
    ? [
      ...(pngRemix.layers?.back || []).map((layer) => ({ layer, visible: true })),
      { layer: bodyLayer, visible: true },
      { layer: accessoryLayer, visible: true },
      ...(pngRemix.layers?.face || []).map((layer) => ({ layer, visible: true })),
      ...(pngRemix.layers?.eyesOpen || []).map((layer) => ({
        layer,
        visible: isOpenEyeLayerVisible(layer, closedEyes),
      })),
      { layer: pngRemix.layers?.mouthClosed, visible: !mouthOpen },
      { layer: pngRemix.layers?.mouthOpen, visible: mouthOpen },
      ...(pngRemix.layers?.eyesClosed || []).map((layer) => ({
        layer,
        visible: isClosedEyeLayerVisible(layer, closedEyes),
      })),
      ...(poseConfig.frontLayers || []).map((layer) => ({ layer, visible: true })),
      ...(pngRemix.layers?.front || []).map((layer) => ({ layer, visible: true })),
    ].filter(({ layer }) => Boolean(layer))
    : [];
  const triggerBodyTouchReaction = () => {
    if (!pngRemix?.enabled || typeof window === 'undefined') return;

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

    const firstSway = (Math.random() < 0.5 ? -1 : 1) * randomBetween(0.32, 0.56);
    const secondSway = -firstSway * randomBetween(0.35, 0.5);

    setHairPhysicsOffset({
      x: firstSway,
      y: 0,
      active: true,
      smooth: true,
    });
    setBodyReaction({ x: firstSway, active: true });

    bodyTouchReactionTimeoutRef.current = window.setTimeout(() => {
      setHairPhysicsOffset({
        x: secondSway,
        y: 0,
        active: true,
        smooth: true,
      });
      setBodyReaction({ x: secondSway, active: true });
      bodyTouchReactionTimeoutRef.current = 0;
    }, BODY_TOUCH_REACTION_MS);

    bodyTouchReactionResetTimeoutRef.current = window.setTimeout(() => {
      setHairPhysicsOffset({ x: 0, y: 0, active: false, smooth: true });
      setBodyReaction({ x: 0, active: true });
      bodyTouchReactionResetTimeoutRef.current = 0;

      bodyTouchReactionFinishTimeoutRef.current = window.setTimeout(() => {
        setBodyReaction({ x: 0, active: false });
        bodyTouchReactionFinishTimeoutRef.current = 0;
      }, BODY_TOUCH_REACTION_FINISH_MS);
    }, BODY_TOUCH_REACTION_RESET_MS);
  };

  function handleDesktopDebugDayStateChange(nextDayState) {
    setDesktopDebugDayState(nextDayState);

    if (nextDayState === 'auto') {
      setStoredEmyDayStateOverride(null);
      setDayState(getActiveEmyDayState());
      return;
    }

    if (EMY_DAY_STATES.includes(nextDayState)) {
      setStoredEmyDayStateOverride(nextDayState);
      setDayState(nextDayState);
    }
  }

  const desktopDebugPanel = layoutMode === 'desktop' && typeof document !== 'undefined'
    ? createPortal(
      <PngRemixDebugPanel
        layout={desktopDebugLayout}
        dayState={desktopDebugDayState}
        poseState={desktopDebugPoseState}
        onLayoutChange={setDesktopDebugLayout}
        onDayStateChange={handleDesktopDebugDayStateChange}
        onPoseStateChange={setDesktopDebugPoseState}
      />,
      document.body,
    )
    : null;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia(MOBILE_LAYOUT_QUERY);

    const syncLayoutMode = () => {
      const nextMode = mediaQuery.matches ? 'mobile' : 'desktop';

      setLayoutMode((currentMode) => {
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

    getPreloadPngRemixLayers(pngRemix).forEach((layer) => {
      const image = new Image();
      image.src = `${pngRemix.basePath}/${layer}`;
    });
  }, [pngRemix?.enabled]);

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

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      window.localStorage.setItem(
        EMY_DESKTOP_PNG_REMIX_DEBUG_LAYOUT_KEY,
        JSON.stringify(desktopDebugLayout),
      );
    } catch {}
  }, [desktopDebugLayout]);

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
      }

      const nextOffset = {
        x: clamp(deltaX / 150, -1, 1),
        y: clamp(deltaY / 180, -1, 1),
        active: true,
      };

      setPlayDragOffset(nextOffset);

      const originX = rect.left + rect.width / 2;
      const originY = rect.top + rect.height * 0.42;
      const clickLook = pngRemix?.mouseFollow?.clickLook || {};
      const intensity = Number(clickLook.mobileIntensity ?? clickLook.intensity ?? 1);

      clickTargetRef.current = {
        x: clamp(
          ((movePoint.clientX - originX) / Math.max(window.innerWidth * 0.45, 1)) * intensity,
          -1,
          1,
        ),
        y: clamp(
          ((movePoint.clientY - originY) / Math.max(window.innerHeight * 0.45, 1)) * intensity,
          -1,
          1,
        ),
      };

      if (moveEvent.cancelable) {
        moveEvent.preventDefault();
      }
    };

    const finishDrag = () => {
      if (hasStartedDragging) {
        stopPlayDrag();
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

      startPlayDrag(event);

      if (blinkTarget) {
        startManualBlinkPress(event);
      } else if (
        layoutMode === 'desktop' &&
        event.type === 'pointerdown' &&
        isPointInsideBodyReactionHitArea(point, rect, layoutMode)
      ) {
        triggerBodyTouchReaction();
      }
    };

    window.addEventListener('pointerdown', handleCapturedPress, true);
    window.addEventListener('mousedown', handleCapturedPress, true);
    window.addEventListener('touchstart', handleCapturedPress, true);

    return () => {
      window.removeEventListener('pointerdown', handleCapturedPress, true);
      window.removeEventListener('mousedown', handleCapturedPress, true);
      window.removeEventListener('touchstart', handleCapturedPress, true);
    };
  }, [layoutMode, pngRemix?.enabled]);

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

    window.addEventListener(EMY_MENU_SWIPE_PROGRESS_EVENT, handleSwipeProgress);
    window.addEventListener(EMY_MENU_SWIPE_SETTLE_EVENT, handleSwipeSettle);

    return () => {
      window.removeEventListener(EMY_MENU_SWIPE_PROGRESS_EVENT, handleSwipeProgress);
      window.removeEventListener(EMY_MENU_SWIPE_SETTLE_EVENT, handleSwipeSettle);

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
      setBodyReaction({ x: 0, active: false });
      if (blinkTimeoutRef.current) window.clearTimeout(blinkTimeoutRef.current);
      if (blinkEndTimeoutRef.current) window.clearTimeout(blinkEndTimeoutRef.current);
      blinkTimeoutRef.current = 0;
      blinkEndTimeoutRef.current = 0;
    };
  }, [pngRemix?.enabled]);

  useEffect(() => {
    if (!speaking || typeof window === 'undefined') {
      setMouthOpen(false);
      return undefined;
    }

    let cancelled = false;
    let timeoutId = 0;

    const tick = () => {
      if (cancelled) return;

      setMouthOpen((current) => !current);
      timeoutId = window.setTimeout(tick, randomBetween(90, 150));
    };

    tick();

    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      setMouthOpen(false);
    };
  }, [speaking]);

  useEffect(() => {
    const mouseFollowEnabled = isMouseFollowEnabled(layoutMode);
    const clickLookEnabled = isClickLookEnabled(layoutMode);

    if (typeof window === 'undefined' || (!mouseFollowEnabled && !clickLookEnabled)) {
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
    const smoothing = Number(pngRemix?.mouseFollow?.smoothing || 0.16);
    const clickHoldMs = Number(pngRemix?.mouseFollow?.clickLook?.holdMs || 2100);

    const getPointerTarget = (event, point = getEventClientPoint(event)) => {
      if (!point) return null;

      const rect = characterRef.current?.getBoundingClientRect();
      const originX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const originY = rect ? rect.top + rect.height * 0.42 : window.innerHeight / 2;

      return {
        x: clamp((point.clientX - originX) / Math.max(window.innerWidth * 0.45, 1), -1, 1),
        y: clamp((point.clientY - originY) / Math.max(window.innerHeight * 0.45, 1), -1, 1),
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
        layoutMode !== 'mobile' &&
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

      if (!setClickLookTarget(point)) return;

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
        clickTargetRef.current = null;
        if (!mouseFollowEnabled) mouseTargetRef.current = { x: 0, y: 0 };
        clickReleaseTimeoutRef.current = 0;
      }, clickHoldMs);
    };

    const handleMobileLookMove = (event) => {
      if (layoutMode !== 'mobile' || !mobileLookPressActiveRef.current) return;

      const point = getEventClientPoint(event);
      if (!point) return;

      setClickLookTarget(point);
    };

    const handleMobileLookEnd = () => {
      mobileLookPressActiveRef.current = false;
    };

    const handlePointerLeave = () => {
      if (clickTargetRef.current) return;
      mouseTargetRef.current = { x: 0, y: 0 };
    };

    const animate = () => {
      if (!running) return;

      const current = mouseCurrentRef.current;
      const target = clickTargetRef.current || mouseTargetRef.current;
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
      window.addEventListener('mousedown', handleClickLook, true);
      window.addEventListener('touchstart', handleClickLook, true);
      window.addEventListener('click', handleClickLook, true);
      window.addEventListener('pointermove', handleMobileLookMove, { passive: true });
      window.addEventListener('touchmove', handleMobileLookMove, { passive: true });
      window.addEventListener('pointerup', handleMobileLookEnd);
      window.addEventListener('pointercancel', handleMobileLookEnd);
      window.addEventListener('touchend', handleMobileLookEnd);
      window.addEventListener('touchcancel', handleMobileLookEnd);
    }
    window.addEventListener('pointerleave', handlePointerLeave);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      running = false;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handleClickLook, true);
      window.removeEventListener('mousedown', handleClickLook, true);
      window.removeEventListener('touchstart', handleClickLook, true);
      window.removeEventListener('click', handleClickLook, true);
      window.removeEventListener('pointermove', handleMobileLookMove);
      window.removeEventListener('touchmove', handleMobileLookMove);
      window.removeEventListener('pointerup', handleMobileLookEnd);
      window.removeEventListener('pointercancel', handleMobileLookEnd);
      window.removeEventListener('touchend', handleMobileLookEnd);
      window.removeEventListener('touchcancel', handleMobileLookEnd);
      window.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (clickReleaseTimeoutRef.current) {
        window.clearTimeout(clickReleaseTimeoutRef.current);
        clickReleaseTimeoutRef.current = 0;
      }
      mouseTargetRef.current = { x: 0, y: 0 };
      mouseCurrentRef.current = { x: 0, y: 0 };
      renderedMouseOffsetRef.current = { x: 0, y: 0 };
      clickTargetRef.current = null;
      mobileLookPressActiveRef.current = false;
      setMouseOffset({ x: 0, y: 0 });
    };
  }, [layoutMode, pngRemix?.mouseFollow?.smoothing]);

  if (!pngRemix?.enabled) return null;

  return (
    <>
      <div
        ref={characterRef}
        aria-hidden="true"
        className={className}
        data-emy-no-feed-swipe="true"
        data-emy-character-look-disabled="true"
        style={{
          position: 'absolute',
          pointerEvents: 'auto',
          cursor: 'pointer',
          touchAction: layoutMode === 'mobile' ? 'none' : 'manipulation',
          ...style,
          transform: `${baseTransform} translate3d(${layout.x}px, ${layout.y}px, 0) scale(${layout.scale}) ${characterReactionTransform} ${wholeBodyReactionTransform}`.trim(),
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
        {pngRemixLayers.map(({ layer, visible }, index) => (
          (() => {
            const fixedOffsetTransform = getLayerFixedOffsetTransform(layer);
            const alignmentTransform = getLayerAlignmentTransform(layer, characterSize, poseConfig);
            const mouseFollowTransform = getLayerMouseFollowTransform(
              layer,
              mouseOffset,
              layoutMode,
            );
            const hairPhysicsTransform = getLayerHairPhysicsTransform(
              layer,
              hairPhysicsOffset,
              layoutMode,
            );
            const idleMotionStyle = getLayerIdleMotionStyle(layer, layoutMode, index);
            const layerMouseTransform = layoutMode === 'mobile' && playDragOffset.active
              ? undefined
              : mouseFollowTransform;
            const layerTransform = [
              fixedOffsetTransform,
              alignmentTransform,
              layerMouseTransform,
              hairPhysicsTransform,
            ].filter(Boolean).join(' ') || undefined;

            return (
              <span
                key={layer}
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
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              >
                <img
                  alt=""
                  src={`${pngRemix.basePath}/${layer}`}
                  draggable="false"
                  loading="eager"
                  decoding="sync"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    objectPosition: 'center bottom',
                    transformOrigin: 'center bottom',
                    pointerEvents: 'none',
                    userSelect: 'none',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    ...idleMotionStyle,
                  }}
                />
              </span>
            );
          })()
        ))}
      </div>
      {desktopDebugPanel}
    </>
  );
}
