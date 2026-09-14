import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Keyboard, Loader2, Send, Square, Volume2, VolumeX } from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { emyApi } from '@/api/emyBackendClient';
import EmyLive2DCharacter from '@/components/emy/EmyLive2DCharacter';
import { speakEmy, stopEmySpeech } from '@/components/emy/emyVoice';
import {
  getLive2DPoseForVoiceEmotion,
  getLive2DVisualStateForVoiceEmotion,
} from '@/components/emy/emySpeechHumanizer';
import {
  captureDesktopForMascot,
  readDesktopMascotPreferences,
  subscribeDesktopMascotPreferences,
} from '@/desktop/desktopMascotBridge';
import {
  buildDesktopMascotPersonalization,
  buildDesktopMascotPrompt,
  DESKTOP_MASCOT_CANCEL_EVENT,
  sendQuestionThroughMainApp,
} from '@/desktop/desktopMascotEvents';

const MASCOT_POSITION_KEY = 'emy_desktop_mascot_position_v6';
const MASCOT_WINDOW = {
  width: 700,
  height: 720,
  margin: 8,
  horizontalBleed: 140,
};
const MASCOT_CHARACTER_FRAME = {
  width: 1000,
  height: 1500,
  left: -150,
  bottom: 'calc(-860px - var(--emy-mascot-bottom-extension, 0px))',
};
const MASCOT_DRAG_THRESHOLD = 5;
const MASCOT_FACE_CLICK_AREA = { left: 0.38, right: 0.62, top: 0.15, bottom: 0.3 };
const MASCOT_BODY_INPUT_AREA = { left: 0.34, right: 0.66, top: 0.34, bottom: 0.78 };
const MASCOT_VOICE_START_FALLBACK_MS = 8000;
const MASCOT_TYPEWRITER_MIN_SYNC_DELAY_MS = 18;
const MASCOT_TYPEWRITER_MAX_SYNC_DELAY_MS = 180;
const MASCOT_SCREEN_PROMPT =
  'Olha minha tela e me explica o que voce ve. Se nossa conversa ja tiver contexto, continua a partir dele.';
const MASCOT_VISIBLE_HIT_ZONES = [
  { x: 0.5, y: 0.22, rx: 0.15, ry: 0.13 },
  { x: 0.5, y: 0.45, rx: 0.24, ry: 0.18 },
  { x: 0.5, y: 0.67, rx: 0.2, ry: 0.25 },
  { x: 0.31, y: 0.52, rx: 0.08, ry: 0.22 },
  { x: 0.69, y: 0.52, rx: 0.08, ry: 0.22 },
  { x: 0.3, y: 0.73, rx: 0.06, ry: 0.14 },
  { x: 0.7, y: 0.73, rx: 0.06, ry: 0.14 },
];

function getMessageText(rawData) {
  let data = rawData;

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return data.trim();
    }
  }

  if (data?.message && typeof data.message === 'string') {
    try {
      const inner = JSON.parse(data.message);
      if (inner && typeof inner === 'object') data = { ...data, ...inner };
    } catch {}
  }

  return String(data?.message || data?.reply || data?.content || '').trim();
}

function prefersMascotReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getMascotTypewriterWeight(char = '', nextChar = '') {
  if (/[.!?]/.test(char)) return 3.9;
  if (/[,;:]/.test(char)) return 2.25;
  if (/\s/.test(char)) return 0.62;
  if (/[.!?,;:]/.test(nextChar)) return 1.18;
  return 1;
}

function getMascotTypewriterSyncDelay(text = '', revealDurationMs = 0) {
  const safeText = String(text || '');
  const duration = Number(revealDurationMs);

  if (!safeText || !Number.isFinite(duration) || duration <= 0) return null;

  const targetDuration = Math.max(560, duration - 140);
  const totalWeight = safeText.split('').reduce((sum, char, index) => (
    sum + getMascotTypewriterWeight(char, safeText[index + 1] || '')
  ), 0);

  if (!totalWeight) return null;

  return Math.min(
    MASCOT_TYPEWRITER_MAX_SYNC_DELAY_MS,
    Math.max(MASCOT_TYPEWRITER_MIN_SYNC_DELAY_MS, targetDuration / totalWeight),
  );
}

function getMascotTypewriterDelay(char = '', nextChar = '', syncDelayMs = null) {
  if (Number.isFinite(syncDelayMs) && syncDelayMs > 0) {
    return Math.round(syncDelayMs * getMascotTypewriterWeight(char, nextChar));
  }

  if (/[.!?]/.test(char)) return 300;
  if (/[,;:]/.test(char)) return 170;
  if (/\s/.test(char)) return 42;
  if (/[.!?,;:]/.test(nextChar)) return 70;
  return 64;
}

function buildConversationHistory(messages) {
  return messages
    .filter((message) => message?.role === 'user' || message?.role === 'assistant')
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: String(message.content || '').slice(0, 420),
      mode: message.mode || 'mind',
    }));
}

function readSavedPosition() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MASCOT_POSITION_KEY) || 'null');
    if (Number.isFinite(parsed?.x) && Number.isFinite(parsed?.y)) return parsed;
  } catch {}
  return null;
}

function savePosition(position) {
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return;
  try {
    window.localStorage.setItem(
      MASCOT_POSITION_KEY,
      JSON.stringify({ x: Math.round(position.x), y: Math.round(position.y) }),
    );
  } catch {}
}

function getMascotWorkArea(monitor) {
  const workArea = monitor?.workArea || monitor || {};

  return {
    position: workArea.position || monitor?.position || { x: 0, y: 0 },
    size: workArea.size || monitor?.size || { width: 1366, height: 768 },
  };
}

function clampMascotPosition(position, workArea, size) {
  const minX = workArea.position.x - MASCOT_WINDOW.horizontalBleed;
  const maxX = Math.max(
    minX,
    workArea.position.x + workArea.size.width - size.width + MASCOT_WINDOW.horizontalBleed,
  );
  const bottomY = Math.max(
    workArea.position.y,
    workArea.position.y + workArea.size.height - size.height,
  );

  return {
    x: Math.round(Math.min(Math.max(position.x, minX), maxX)),
    y: Math.round(bottomY),
  };
}

function getMascotPanelPlacement(position, workArea, size) {
  const windowCenter = position.x + size.width / 2;
  const leftLimit = workArea.position.x + workArea.size.width * 0.36;
  const rightLimit = workArea.position.x + workArea.size.width * 0.64;

  if (windowCenter < leftLimit) return 'right';
  if (windowCenter > rightLimit) return 'left';
  return 'center';
}

function getMascotGlobalLookTarget(cursor, position, scaleFactor, bounds) {
  const safeScale = Math.max(scaleFactor || 1, 1);
  const width = Math.max(bounds?.width || MASCOT_WINDOW.width, 1) * safeScale;
  const height = Math.max(bounds?.height || MASCOT_WINDOW.height, 1) * safeScale;
  const screenWidth = Math.max(window.screen?.availWidth || MASCOT_WINDOW.width, MASCOT_WINDOW.width) * safeScale;
  const screenHeight = Math.max(window.screen?.availHeight || MASCOT_WINDOW.height, MASCOT_WINDOW.height) * safeScale;
  const originX = position.x + width * 0.5;
  const originY = position.y + height * 0.23;
  const rangeX = Math.max(screenWidth * 0.36, width * 0.82);
  const rangeY = Math.max(screenHeight * 0.42, height * 0.78);

  return {
    x: Math.tanh((cursor.x - originX) / rangeX),
    y: Math.tanh((cursor.y - originY) / rangeY),
  };
}

function isInsideEllipse(x, y, zone) {
  const dx = (x - zone.x) / zone.rx;
  const dy = (y - zone.y) / zone.ry;
  return dx * dx + dy * dy <= 1;
}

function isPointInsideMascotCharacter(localX, localY, bounds) {
  const x = localX / Math.max(bounds?.width || MASCOT_WINDOW.width, 1);
  const y = localY / Math.max(bounds?.height || MASCOT_WINDOW.height, 1);

  if (x < 0.16 || x > 0.84 || y < 0.07 || y > 0.98) return false;

  return MASCOT_VISIBLE_HIT_ZONES.some((zone) => isInsideEllipse(x, y, zone));
}

function isPointInsideMascotArea(localX, localY, bounds, area) {
  const x = localX / Math.max(bounds?.width || MASCOT_WINDOW.width, 1);
  const y = localY / Math.max(bounds?.height || MASCOT_WINDOW.height, 1);

  return x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
}

function getMascotInteractionBounds(root) {
  const rect = root?.getBoundingClientRect?.();
  if (!rect) return null;
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: Math.max(1, rect.height - Number(root.dataset.bottomExtension || 0)),
  };
}

function getMascotClickRegion(event, root) {
  const bounds = getMascotInteractionBounds(root);
  if (!bounds || !Number.isFinite(event?.clientX) || !Number.isFinite(event?.clientY)) return null;

  const localX = event.clientX - bounds.left;
  const localY = event.clientY - bounds.top;

  if (!isPointInsideMascotCharacter(localX, localY, bounds)) return null;
  if (isPointInsideMascotArea(localX, localY, bounds, MASCOT_FACE_CLICK_AREA)) return 'face';
  if (isPointInsideMascotArea(localX, localY, bounds, MASCOT_BODY_INPUT_AREA)) return 'body';
  return null;
}

async function loadTauriWindowApi() {
  if (typeof window === 'undefined' || !window.__TAURI_INTERNALS__) return null;

  const [windowApi, shortcutApi, eventApi, coreApi] = await Promise.all([
    import('@tauri-apps/api/window'),
    import('@tauri-apps/plugin-global-shortcut'),
    import('@tauri-apps/api/event'),
    import('@tauri-apps/api/core'),
  ]);

  return { ...windowApi, shortcutApi, eventApi, coreApi };
}

function DesktopMascotInner() {
  const { user, isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const [api, setApi] = useState(null);
  const [state, setState] = useState('passive');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [displayedAnswer, setDisplayedAnswer] = useState('');
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [lookTarget, setLookTarget] = useState(null);
  const [isSpeakingAnswer, setIsSpeakingAnswer] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [responseStopped, setResponseStopped] = useState(false);
  const [voicePlan, setVoicePlan] = useState(null);
  const [panelPlacement, setPanelPlacement] = useState('center');
  const inputRef = useRef(null);
  const answerRef = useRef(null);
  const rootRef = useRef(null);
  const lastIgnoreCursorRef = useRef(null);
  const answerTimerRef = useRef(0);
  const dragMovedRef = useRef(false);
  const dragStateRef = useRef(null);
  const dragFrameRef = useRef(0);
  const suppressNextClickRef = useRef(false);
  const activeRequestRef = useRef(null);
  const voiceMutedRef = useRef(false);
  const voiceAudioRef = useRef(null);
  const revealWithoutVoiceRef = useRef(null);
  const displayBoundsRef = useRef(null);

  const visiblePanel = state === 'menu' || state === 'input' || state === 'processing' || state === 'answer';
  const answerVoicePose =
    voicePlan?.live2d?.poseState || getLive2DPoseForVoiceEmotion(voicePlan?.emotion);
  const answerVoiceVisual =
    voicePlan?.live2d?.visualState || getLive2DVisualStateForVoiceEmotion(voicePlan?.emotion);
  const poseState =
    state === 'processing'
      ? 'thinking'
      : state === 'answer' && !responseStopped
        ? answerVoicePose === 'default'
          ? 'explaining'
          : answerVoicePose
        : state === 'menu' || state === 'input'
          ? 'waving'
          : 'default';
  const visualState =
    state === 'processing'
      ? 'thinking'
      : state === 'answer' && !responseStopped
        ? answerVoiceVisual === 'idle'
          ? 'idea'
          : answerVoiceVisual
        : 'idle';

  const interactiveSelector = useMemo(
    () => [
      '[data-mascot-interactive="true"]',
      '[data-emy-live2d-character="true"]',
    ].join(','),
    [],
  );

  const cancelPendingRequest = useCallback(() => {
    const request = activeRequestRef.current;
    if (!request) return;
    activeRequestRef.current = null;
    request.controller.abort();
    api?.eventApi?.emit(DESKTOP_MASCOT_CANCEL_EVENT, { requestId: request.id }).catch(() => {});
  }, [api]);

  const beginRequest = useCallback(() => {
    cancelPendingRequest();
    const request = {
      id: `mascot_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      controller: new AbortController(),
    };
    activeRequestRef.current = request;
    setResponseStopped(false);
    return request;
  }, [cancelPendingRequest]);

  const openInput = useCallback(() => {
    cancelPendingRequest();
    setError('');
    setAnswer('');
    setDisplayedAnswer('');
    setVoicePlan(null);
    setState('input');
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }, [cancelPendingRequest]);

  const openMenu = useCallback(() => {
    cancelPendingRequest();
    setError('');
    setAnswer('');
    setDisplayedAnswer('');
    setVoicePlan(null);
    setState('menu');
  }, [cancelPendingRequest]);

  const closeToPassive = useCallback(() => {
    cancelPendingRequest();
    setState('passive');
    setQuestion('');
    setAnswer('');
    setDisplayedAnswer('');
    setError('');
    setVoicePlan(null);
    setIsSpeakingAnswer(false);
    stopEmySpeech();
    if (answerTimerRef.current) {
      window.clearTimeout(answerTimerRef.current);
      answerTimerRef.current = 0;
    }
  }, [cancelPendingRequest]);

  const stopResponse = useCallback((event) => {
    event.stopPropagation();
    cancelPendingRequest();
    stopEmySpeech();
    setIsSpeakingAnswer(false);
    setResponseStopped(true);
    if (state === 'processing' || !displayedAnswer) closeToPassive();
  }, [cancelPendingRequest, closeToPassive, displayedAnswer, state]);

  const toggleVoiceMuted = useCallback((event) => {
    event.stopPropagation();
    const muted = !voiceMutedRef.current;
    voiceMutedRef.current = muted;
    setVoiceMuted(muted);
    if (voiceAudioRef.current) {
      voiceAudioRef.current.muted = muted;
      setIsSpeakingAnswer(!muted && !voiceAudioRef.current.paused);
    } else if (muted) {
      stopEmySpeech();
      setIsSpeakingAnswer(false);
      revealWithoutVoiceRef.current?.();
    }
  }, []);

  useEffect(() => () => cancelPendingRequest(), [cancelPendingRequest]);

  useEffect(() => {
    document.documentElement.classList.add('is-emy-desktop-mascot');
    document.body.classList.add('is-emy-desktop-mascot');

    let cancelled = false;
    let unlistenMoved = null;

    loadTauriWindowApi().then(async (nextApi) => {
      if (cancelled || !nextApi) return;
      setApi(nextApi);

      const currentWindow = nextApi.getCurrentWindow();
      await currentWindow.setAlwaysOnTop(readDesktopMascotPreferences().mascotAlwaysOnTop).catch(() => {});

      const monitor = await nextApi.currentMonitor().catch(() => null);
      const size = await currentWindow.outerSize().catch(() => ({
        width: MASCOT_WINDOW.width,
        height: MASCOT_WINDOW.height,
      }));
      const workArea = getMascotWorkArea(monitor);
      const savedPosition = readSavedPosition();
      const nextPosition = clampMascotPosition(
        savedPosition || {
          x: workArea.position.x + workArea.size.width - size.width - MASCOT_WINDOW.margin,
          y: workArea.position.y + workArea.size.height - size.height - MASCOT_WINDOW.margin,
        },
        workArea,
        size,
      );

      savePosition(nextPosition);
      setPanelPlacement(getMascotPanelPlacement(nextPosition, workArea, size));
      await currentWindow
        .setPosition(new nextApi.PhysicalPosition(nextPosition.x, nextPosition.y))
        .catch(() => {});

      unlistenMoved = await currentWindow.onMoved(({ payload }) => {
        dragMovedRef.current = true;
        const activeArea = displayBoundsRef.current?.area || workArea;
        const activeSize = displayBoundsRef.current?.size || size;
        const lockedPosition = clampMascotPosition(payload, activeArea, activeSize);
        if (
          Math.abs(payload.x - lockedPosition.x) > 1 ||
          Math.abs(payload.y - lockedPosition.y) > 1
        ) {
          currentWindow
            .setPosition(new nextApi.PhysicalPosition(lockedPosition.x, lockedPosition.y))
            .catch(() => {});
        }
        savePosition(lockedPosition);
        setPanelPlacement(getMascotPanelPlacement(lockedPosition, activeArea, activeSize));
        window.setTimeout(() => {
          dragMovedRef.current = false;
        }, 120);
      }).catch(() => null);
    });

    return () => {
      cancelled = true;
      unlistenMoved?.();
      document.documentElement.classList.remove('is-emy-desktop-mascot');
      document.body.classList.remove('is-emy-desktop-mascot');
    };
  }, []);

  useEffect(() => {
    if (!api) return undefined;
    let cancelled = false;
    let timer;
    const syncDisplayArea = async () => {
      try {
        const currentWindow = api.getCurrentWindow();
        if (dragStateRef.current || !(await currentWindow.isVisible())) return;
        const area = await api.coreApi.invoke('get_mascot_display_area');
        const position = await currentWindow.outerPosition();
        const size = await currentWindow.outerSize();
        const scale = await currentWindow.scaleFactor();
        if (cancelled || dragStateRef.current) return;
        const nextSize = { width: size.width, height: MASCOT_WINDOW.height + area.bottomExtension };
        displayBoundsRef.current = { area, size: nextSize };
        const extension = area.bottomExtension / Math.max(scale, 1);
        rootRef.current?.style.setProperty('--emy-mascot-bottom-extension', `${extension}px`);
        rootRef.current?.setAttribute('data-bottom-extension', String(extension));
        if (size.height !== nextSize.height) {
          await currentWindow.setSize(new api.PhysicalSize(nextSize.width, nextSize.height));
        }
        const nextPosition = clampMascotPosition(position, area, nextSize);
        if (position.x !== nextPosition.x || position.y !== nextPosition.y) {
          await currentWindow.setPosition(new api.PhysicalPosition(nextPosition.x, nextPosition.y));
        }
      } catch {
        // Older desktop shells retain their normal work-area behavior.
      } finally {
        if (!cancelled) timer = window.setTimeout(syncDisplayArea, 1000);
      }
    };
    syncDisplayArea();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [api]);

  useEffect(() => {
    if (!api) return undefined;

    return subscribeDesktopMascotPreferences((preferences) => {
      api.getCurrentWindow().setAlwaysOnTop(Boolean(preferences.mascotAlwaysOnTop)).catch(() => {});
    });
  }, [api]);

  useEffect(() => {
    if (!api) return undefined;

    const handleShortcut = (event) => {
      if (event?.state === 'Pressed') openInput();
    };

    api.shortcutApi.register('Alt+E', handleShortcut).catch(() => {});

    return () => {
      api.shortcutApi.unregister('Alt+E').catch(() => {});
    };
  }, [api, openInput]);

  useEffect(() => {
    if (!api) return undefined;

    let cancelled = false;
    let scaleFactor = window.devicePixelRatio || 1;

    const syncScale = async () => {
      scaleFactor = await api.getCurrentWindow().scaleFactor().catch(() => window.devicePixelRatio || 1);
    };

    const syncCursor = async () => {
      if (cancelled) return;

      const currentWindow = api.getCurrentWindow();
      const [cursor, position] = await Promise.all([
        api.cursorPosition().catch(() => null),
        currentWindow.outerPosition().catch(() => null),
      ]);
      if (!cursor || !position) return;

      const x = (cursor.x - position.x) / Math.max(scaleFactor, 1);
      const y = (cursor.y - position.y) / Math.max(scaleFactor, 1);
      const interactiveElements = Array.from(rootRef.current?.querySelectorAll(interactiveSelector) || []);
      const rootBounds = getMascotInteractionBounds(rootRef.current);
      const normalizedLook = getMascotGlobalLookTarget(cursor, position, scaleFactor, rootBounds);
      const isInteractive = interactiveElements.some((element) => {
        const rect = element.getBoundingClientRect();
        if (element.getAttribute('data-emy-live2d-character') === 'true') {
          return rootBounds && isPointInsideMascotCharacter(x, y, rootBounds);
        }

        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      });
      const shouldIgnoreCursor = !isInteractive && !dragStateRef.current;

      if (lastIgnoreCursorRef.current !== shouldIgnoreCursor) {
        lastIgnoreCursorRef.current = shouldIgnoreCursor;
        currentWindow.setIgnoreCursorEvents(shouldIgnoreCursor).catch(() => {});
      }

      setLookTarget((current) => {
        const intensity = state === 'passive' ? 0.96 : 0.48;
        if (
          current?.normalized &&
          Math.abs(current.x - normalizedLook.x) < 0.006 &&
          Math.abs(current.y - normalizedLook.y) < 0.006 &&
          Math.abs((current.intensity || 0) - intensity) < 0.001
        ) {
          return current;
        }
        return {
          active: true,
          normalized: true,
          x: normalizedLook.x,
          y: normalizedLook.y,
          intensity,
        };
      });
    };

    syncScale();
    const scaleTimer = window.setInterval(syncScale, 4000);
    const cursorTimer = window.setInterval(syncCursor, 45);

    return () => {
      cancelled = true;
      window.clearInterval(scaleTimer);
      window.clearInterval(cursorTimer);
      api.getCurrentWindow().setIgnoreCursorEvents(false).catch(() => {});
    };
  }, [api, interactiveSelector, state]);

  useEffect(() => {
    if (state !== 'answer' || !answer || responseStopped) return undefined;

    const safeAnswer = String(answer || '');
    let cancelled = false;
    let voiceFailed = false;
    let revealStarted = false;
    let fallbackTimer = 0;
    let startTimer = 0;
    let typeTimer = 0;

    const clearAutoClose = () => {
      if (!answerTimerRef.current) return;
      window.clearTimeout(answerTimerRef.current);
      answerTimerRef.current = 0;
    };

    const scheduleAutoClose = (durationMs = 0) => {
      clearAutoClose();

      const readingTime = Math.min(18000, Math.max(4200, safeAnswer.length * 70));
      const voiceReadingTime = Number.isFinite(durationMs) && durationMs > 0
        ? durationMs + Math.min(5200, Math.max(1800, safeAnswer.length * 18))
        : readingTime;
      const closeDelay = Math.min(28000, Math.max(readingTime, voiceReadingTime));

      answerTimerRef.current = window.setTimeout(() => {
        closeToPassive();
      }, closeDelay);
    };

    const clearRevealTimers = () => {
      if (startTimer) {
        window.clearTimeout(startTimer);
        startTimer = 0;
      }
      if (typeTimer) {
        window.clearTimeout(typeTimer);
        typeTimer = 0;
      }
    };

    const startReveal = (durationMs = 0, { forceRestart = false } = {}) => {
      if (cancelled || (revealStarted && !forceRestart)) return;

      if (forceRestart) clearRevealTimers();
      revealStarted = true;
      if (fallbackTimer) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = 0;
      }

      if (prefersMascotReducedMotion()) {
        setDisplayedAnswer(safeAnswer);
        scheduleAutoClose(durationMs);
        return;
      }

      let index = 0;
      const syncDelayMs = getMascotTypewriterSyncDelay(safeAnswer, durationMs);

      setDisplayedAnswer('');

      const revealNext = () => {
        if (cancelled) return;

        index = Math.min(index + 1, safeAnswer.length);
        const currentChar = safeAnswer[index - 1] || '';
        const nextChar = safeAnswer[index] || '';

        setDisplayedAnswer(safeAnswer.slice(0, index));

        if (index >= safeAnswer.length) {
          scheduleAutoClose();
          return;
        }

        typeTimer = window.setTimeout(
          revealNext,
          getMascotTypewriterDelay(currentChar, nextChar, syncDelayMs),
        );
      };

      startTimer = window.setTimeout(revealNext, syncDelayMs ? 40 : 160);
    };

    clearAutoClose();
    setDisplayedAnswer('');
    setIsSpeakingAnswer(false);
    setVoicePlan(null);
    voiceAudioRef.current = null;
    revealWithoutVoiceRef.current = () => startReveal(0);

    fallbackTimer = window.setTimeout(() => {
      startReveal(0);
    }, MASCOT_VOICE_START_FALLBACK_MS);

    speakEmy(safeAnswer, {
      mode: 'mind',
      context: 'mascot',
      onAudioReady: (audio) => {
        if (cancelled) return;
        voiceAudioRef.current = audio;
        audio.muted = voiceMutedRef.current;
      },
      onVoicePlan: (nextVoicePlan) => {
        if (!cancelled) setVoicePlan(nextVoicePlan);
      },
      onStart: ({ durationMs, voicePlan: startedVoicePlan } = {}) => {
        if (cancelled) return;
        if (startedVoicePlan) setVoicePlan(startedVoicePlan);
        const safeDurationMs = Number.isFinite(durationMs) ? durationMs : 0;
        setIsSpeakingAnswer(!voiceMutedRef.current);
        if (voiceMutedRef.current && !voiceAudioRef.current) stopEmySpeech();
        if (revealStarted) {
          startReveal(safeDurationMs, { forceRestart: true });
          return;
        }
        startReveal(safeDurationMs);
      },
      onEnd: () => {
        if (cancelled) return;
        setIsSpeakingAnswer(false);
        if (voiceFailed) return;
        if (!revealStarted) {
          startReveal(0);
          return;
        }
        setDisplayedAnswer(safeAnswer);
        clearRevealTimers();
        if (!answerTimerRef.current) scheduleAutoClose(0);
      },
      onError: () => {
        if (cancelled) return;
        voiceFailed = true;
        setIsSpeakingAnswer(false);
        startReveal(0);
      },
    });

    return () => {
      cancelled = true;
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      clearRevealTimers();
      clearAutoClose();
      setIsSpeakingAnswer(false);
      setVoicePlan(null);
      voiceAudioRef.current = null;
      revealWithoutVoiceRef.current = null;
      stopEmySpeech();
    };
  }, [answer, closeToPassive, responseStopped, state]);

  useEffect(() => {
    if (state !== 'answer') return;

    window.requestAnimationFrame(() => {
      if (answerRef.current) answerRef.current.scrollTop = 0;
    });
  }, [answer, state]);

  useEffect(() => {
    if (!api) return undefined;

    const finishHorizontalDrag = (event) => {
      const dragState = dragStateRef.current;
      if (!dragState) return;
      if (
        event?.pointerId !== undefined &&
        dragState.pointerId !== undefined &&
        event.pointerId !== dragState.pointerId
      ) {
        return;
      }

      const moved = dragState.moved;
      window.dispatchEvent(new CustomEvent('emy:mascot-drag', {
        detail: { active: false, progress: dragState.hairProgress || 0 },
      }));
      dragStateRef.current = null;
      if (dragFrameRef.current) {
        window.cancelAnimationFrame(dragFrameRef.current);
        dragFrameRef.current = 0;
      }
      if (moved) {
        suppressNextClickRef.current = true;
        dragMovedRef.current = true;
      }
      window.setTimeout(() => {
        dragMovedRef.current = false;
        suppressNextClickRef.current = false;
      }, 120);
    };

    const syncHorizontalDrag = () => {
      const dragState = dragStateRef.current;
      if (!dragState) return;

      if (dragFrameRef.current) return;

      dragFrameRef.current = window.requestAnimationFrame(async () => {
        dragFrameRef.current = 0;

        const currentDrag = dragStateRef.current;
        if (!currentDrag) return;

        const cursor = await api.cursorPosition().catch(() => null);
        if (!cursor || dragStateRef.current !== currentDrag) return;
        if (
          !currentDrag.moved &&
          Math.abs(cursor.x - currentDrag.startCursorX) < MASCOT_DRAG_THRESHOLD
        ) {
          return;
        }

        currentDrag.moved = true;
        dragMovedRef.current = true;

        const nextPosition = clampMascotPosition(
          { x: cursor.x - currentDrag.offsetX, y: currentDrag.lastPosition.y },
          currentDrag.workArea,
          currentDrag.size,
        );

        if (
          Math.abs(nextPosition.x - currentDrag.lastPosition.x) < 1 &&
          Math.abs(nextPosition.y - currentDrag.lastPosition.y) < 1
        ) {
          return;
        }

        const now = performance.now();
        const elapsed = Math.max(16, now - (currentDrag.hairSampleTime || now - 16));
        const deltaX = nextPosition.x - (currentDrag.hairSampleX ?? currentDrag.lastPosition.x);
        const placement = getMascotPanelPlacement(nextPosition, currentDrag.workArea, currentDrag.size);
        const velocity = deltaX / elapsed / Math.max(window.devicePixelRatio || 1, 1);
        currentDrag.hairProgress = Math.max(-0.7, Math.min(0.7, velocity / 1.3));
        if (!currentDrag.hairSampleTime || elapsed >= 32) {
          window.dispatchEvent(new CustomEvent('emy:mascot-drag', {
            detail: { active: true, progress: currentDrag.hairProgress },
          }));
          currentDrag.hairSampleTime = now;
          currentDrag.hairSampleX = nextPosition.x;
        }
        currentDrag.lastPosition = nextPosition;
        dragMovedRef.current = true;
        setPanelPlacement(placement);
        savePosition(nextPosition);

        await api
          .getCurrentWindow()
          .setPosition(new api.PhysicalPosition(nextPosition.x, nextPosition.y))
          .catch(() => {});
      });
    };

    window.addEventListener('pointermove', syncHorizontalDrag, { passive: true });
    window.addEventListener('pointerup', finishHorizontalDrag);
    window.addEventListener('pointercancel', finishHorizontalDrag);

    return () => {
      window.removeEventListener('pointermove', syncHorizontalDrag);
      window.removeEventListener('pointerup', finishHorizontalDrag);
      window.removeEventListener('pointercancel', finishHorizontalDrag);
      if (dragFrameRef.current) window.cancelAnimationFrame(dragFrameRef.current);
      dragStateRef.current = null;
      dragFrameRef.current = 0;
    };
  }, [api]);

  const sendMascotMessage = useCallback(async (
    text,
    imageData = null,
    { allowWhileProcessing = false, request: captureRequest = null } = {},
  ) => {
    const cleanQuestion = String(text || '').trim();
    const safeImageBase64 = String(imageData?.imageBase64 || '').trim();
    if ((!cleanQuestion && !safeImageBase64) || (state === 'processing' && !allowWhileProcessing)) return;

    if (!isAuthenticated || !user?.id) {
      setError('Entre na sua conta da Emy no app principal para usar o mascote.');
      setState('menu');
      return;
    }

    const userMessage = {
      id: `mascot_user_${Date.now()}`,
      role: 'user',
      content: cleanQuestion,
      imageBase64: safeImageBase64 || null,
      imageUrl: safeImageBase64 || null,
      mode: 'mind',
    };
    const nextMessages = [...messages, userMessage];
    const request = captureRequest || beginRequest();
    const signal = request.controller.signal;
    if (signal.aborted || activeRequestRef.current !== request) return;

    setMessages(nextMessages);
    setQuestion('');
    setAnswer('');
    setDisplayedAnswer('');
    setError('');
    setState('processing');

    try {
      const syncedResult = await sendQuestionThroughMainApp(
        api,
        cleanQuestion,
        safeImageBase64 ? { imageBase64: safeImageBase64 } : null,
        { requestId: request.id, signal },
      );
      signal.throwIfAborted();
      if (syncedResult?.answer) {
        const assistantMessage = {
          id: syncedResult.assistantMessageId || `mascot_assistant_${Date.now()}`,
          role: 'assistant',
          content: syncedResult.answer,
          mode: syncedResult.mode || 'mind',
        };

        setMessages((current) => [...current, assistantMessage]);
        setAnswer(syncedResult.answer);
        setState('answer');
        return;
      }

      const payload = {
        userId: user.id,
        message: buildDesktopMascotPrompt(cleanQuestion, { hasScreen: Boolean(safeImageBase64) }),
        mode: 'mind',
        source: 'desktop_mascot',
        personalization: buildDesktopMascotPersonalization(),
        clientContext: {
          source: 'desktop_mascot',
          interface: 'floating_mascot',
          screenCapture: Boolean(safeImageBase64),
        },
        targetGender: 'unknown',
        relationshipType: 'unknown',
        relationship_type: 'unknown',
        conversationHistory: buildConversationHistory(nextMessages),
        recentMessages: buildConversationHistory(nextMessages),
        ...(safeImageBase64 ? { imageBase64: safeImageBase64 } : {}),
      };

      const response = await emyApi.functions.invoke('emyChat', payload, { signal });
      signal.throwIfAborted();
      const responseText = getMessageText(response?.data) || 'Estou aqui. Me pergunta de novo de um jeitinho diferente?';
      const assistantMessage = {
        id: `mascot_assistant_${Date.now()}`,
        role: 'assistant',
        content: responseText,
        mode: response?.data?.resolvedMode || 'mind',
      };

      setMessages((current) => [...current, assistantMessage]);
      setAnswer(responseText);
      setState('answer');
    } catch {
      if (signal.aborted || activeRequestRef.current !== request) return;
      setError('Não consegui responder agora. Tenta de novo em instantes.');
      setState('input');
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } finally {
      if (activeRequestRef.current === request) activeRequestRef.current = null;
    }
  }, [api, beginRequest, isAuthenticated, messages, state, user?.id]);

  const sendQuestion = useCallback(() => {
    sendMascotMessage(question);
  }, [question, sendMascotMessage]);

  const inspectScreen = useCallback(async () => {
    if (state === 'processing') return;

    if (!isAuthenticated || !user?.id) {
      setError('Entre na sua conta da Emy no app principal para usar o mascote.');
      setState('menu');
      return;
    }

    const request = beginRequest();
    setQuestion('');
    setAnswer('');
    setDisplayedAnswer('');
    setError('');
    setState('processing');

    try {
      const capture = await captureDesktopForMascot();
      request.controller.signal.throwIfAborted();
      const imageBase64 = String(capture?.imageBase64 || '').trim();

      if (!imageBase64) {
        throw new Error('screen_capture_failed');
      }

      await sendMascotMessage(
        MASCOT_SCREEN_PROMPT,
        { imageBase64 },
        { allowWhileProcessing: true, request },
      );
    } catch {
      if (request.controller.signal.aborted) return;
      setError('Não consegui ver sua tela agora. Tenta de novo em instantes.');
      setState('menu');
    } finally {
      if (activeRequestRef.current === request) activeRequestRef.current = null;
    }
  }, [beginRequest, isAuthenticated, sendMascotMessage, state, user?.id]);

  const handleInputKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeToPassive();
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendQuestion();
    }
  };

  const handleCharacterPointerDown = async (event) => {
    if (event.button !== 0 || event.target?.closest?.('[data-mascot-interactive="true"]')) return;
    if (!api) return;

    const rootBounds = getMascotInteractionBounds(rootRef.current);
    if (!rootBounds) return;

    const localX = event.clientX - rootBounds.left;
    const localY = event.clientY - rootBounds.top;
    if (!isPointInsideMascotCharacter(localX, localY, rootBounds)) return;

    event.preventDefault();
    event.currentTarget?.setPointerCapture?.(event.pointerId);

    const currentWindow = api.getCurrentWindow();
    const [cursor, position, monitor, size] = await Promise.all([
      api.cursorPosition().catch(() => null),
      currentWindow.outerPosition().catch(() => null),
      api.currentMonitor().catch(() => null),
      currentWindow.outerSize().catch(() => ({ width: MASCOT_WINDOW.width, height: MASCOT_WINDOW.height })),
    ]);
    if (!cursor || !position) return;

    const workArea = displayBoundsRef.current?.area || getMascotWorkArea(monitor);
    const lockedPosition = clampMascotPosition(position, workArea, size);
    dragStateRef.current = {
      pointerId: event.pointerId,
      startCursorX: cursor.x,
      offsetX: cursor.x - lockedPosition.x,
      workArea,
      size,
      lastPosition: lockedPosition,
      moved: false,
    };
    dragMovedRef.current = false;
    suppressNextClickRef.current = false;
    lastIgnoreCursorRef.current = false;
    currentWindow.setIgnoreCursorEvents(false).catch(() => {});
    currentWindow
      .setPosition(new api.PhysicalPosition(lockedPosition.x, lockedPosition.y))
      .catch(() => {});
  };

  const handleCharacterClick = (event) => {
    if (dragMovedRef.current || suppressNextClickRef.current || state === 'processing') return;
    if (getMascotClickRegion(event, rootRef.current) !== 'body') return;
    if (state === 'menu' || state === 'input') {
      closeToPassive();
      return;
    }
    openMenu();
  };

  return (
    <div ref={rootRef} className="emy-desktop-mascot-root">
      <AnimatePresence mode="wait">
        {visiblePanel && (
          <motion.div
            key="mascot-panel"
            layout
            data-mascot-interactive="true"
            className={`emy-mascot-panel emy-mascot-panel--${panelPlacement} emy-mascot-panel--${state}`}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={state === 'answer' ? closeToPassive : undefined}
          >
            {state === 'menu' && (
              <>
                <div className="emy-mascot-action-menu" aria-label="Ações do mascote da Emy">
                  <button
                    className="emy-mascot-action-button"
                    type="button"
                    aria-label="Digitar para a Emy"
                    onClick={openInput}
                  >
                    <Keyboard size={16} />
                    <span>Digitar</span>
                  </button>
                  <button
                    className="emy-mascot-action-button emy-mascot-action-button--screen"
                    type="button"
                    aria-label="Pedir para a Emy ver a tela"
                    onClick={inspectScreen}
                  >
                    <Eye size={16} />
                    <span>Ver tela</span>
                  </button>
                </div>
                {error && <p className="emy-mascot-error emy-mascot-error--menu">{error}</p>}
              </>
            )}

            {state === 'input' && (
              <>
                <textarea
                  ref={inputRef}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Pergunte para a Emy..."
                  rows={1}
                  className="emy-mascot-input"
                />
                <button className="emy-mascot-send" type="button" aria-label="Enviar" onClick={sendQuestion}>
                  <Send size={17} />
                </button>
                {error && <p className="emy-mascot-error">{error}</p>}
              </>
            )}

            {state === 'processing' && (
              <div className="emy-mascot-processing" aria-label="Emy pensando">
                <Loader2 size={17} className="emy-mascot-spin" />
                <span>...</span>
              </div>
            )}

            {state === 'answer' && (
              <p ref={answerRef} className="emy-mascot-answer" aria-live="polite">
                {displayedAnswer || '...'}
                {!responseStopped && answer && displayedAnswer.length < answer.length && (
                  <motion.span
                    aria-hidden="true"
                    className="emy-mascot-answer-caret"
                    animate={prefersMascotReducedMotion() ? undefined : { opacity: [0.25, 1, 0.25] }}
                    transition={{ duration: 0.72, repeat: Infinity }}
                  />
                )}
              </p>
            )}

            {(state === 'processing' || state === 'answer') && (
              <div className="emy-mascot-response-controls">
                <button
                  type="button"
                  className="emy-mascot-response-control"
                  aria-label={voiceMuted ? 'Ativar voz' : 'Silenciar voz'}
                  title={voiceMuted ? 'Ativar voz' : 'Silenciar voz'}
                  aria-pressed={voiceMuted}
                  onClick={toggleVoiceMuted}
                >
                  {voiceMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                {!responseStopped && (state === 'processing' || isSpeakingAnswer || displayedAnswer.length < answer.length) && (
                  <button
                    type="button"
                    className="emy-mascot-response-control emy-mascot-response-control--stop"
                    aria-label="Parar resposta"
                    title="Parar resposta"
                    onClick={stopResponse}
                  >
                    <Square size={13} fill="currentColor" />
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="emy-mascot-character"
        onPointerDown={handleCharacterPointerDown}
        onClick={handleCharacterClick}
      >
        <div
          className="emy-mascot-character-model"
        >
          <EmyLive2DCharacter
            emyMode="mind"
            poseState={poseState}
            visualState={visualState}
            speaking={isSpeakingAnswer}
            bodyInteractEnabled
            externalLookTarget={lookTarget}
            layoutModeOverride="mascotPreview"
            className="emy-mascot-live2d"
            style={MASCOT_CHARACTER_FRAME}
          />
        </div>
      </div>
    </div>
  );
}

export default function DesktopMascotApp() {
  return (
    <AuthProvider>
      <DesktopMascotInner />
    </AuthProvider>
  );
}
