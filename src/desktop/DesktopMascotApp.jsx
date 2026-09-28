import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, Loader2, Mic, MicOff, PhoneOff, Send, Square, Volume2, VolumeX } from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { emyApi } from '@/api/emyBackendClient';
import EmyLive2DCharacter from '@/components/emy/EmyLive2DCharacter';
import AiContentReportButton from '@/components/emy/AiContentReportButton';
import { speakEmy, speakEmyQuickAck, stopEmySpeech } from '@/components/emy/emyVoice';
import {
  getLive2DPoseForVoiceEmotion,
  getLive2DVisualStateForVoiceEmotion,
} from '@/components/emy/emySpeechHumanizer';
import {
  captureDesktopForMascot,
  hideDesktopMascot,
  readDesktopMascotPreferences,
  subscribeDesktopMascotPreferences,
} from '@/desktop/desktopMascotBridge';
import {
  buildDesktopMascotPersonalization,
  buildDesktopMascotPrompt,
  DESKTOP_MASCOT_CANCEL_EVENT,
  DESKTOP_MASCOT_ASSISTANT_REVEAL_EVENT,
  DESKTOP_MASCOT_VOICE_PREVIEW_EVENT,
  DESKTOP_MASCOT_LIVE_TURN_EVENT,
  DESKTOP_MASCOT_PUSH_ASSISTANT_EVENT,
  DESKTOP_MASCOT_PUSH_USER_EVENT,
  DESKTOP_MASCOT_BROADCAST_CHANNEL,
  sendQuestionThroughMainApp,
} from '@/desktop/desktopMascotEvents';
import { useMascotMicrophone } from './useMascotMicrophone';
import { useMascotLiveVoice } from './useMascotLiveVoice';
import { isExplicitResearchRequest, isExplicitScreenRequest } from './mascotMicrophone';
import { createMascotVoiceTurnGuard, getMascotSendFailure } from './mascotVoiceTurn';
import { useEmyIdleCycle } from '@/hooks/useEmyIdleCycle';
import { followMascotAudio } from './mascotAudioReveal';
import { fitMascotInput, getMascotInputLayout, getMascotBubbleWidth, getMascotWindowHeight } from './mascotBubbleLayout';

const MASCOT_POSITION_KEY = 'emy_desktop_mascot_position_v6';
const MASCOT_WINDOW = {
  width: 700,
  height: 900,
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
const MASCOT_VOICE_START_FALLBACK_MS = 6000;
const MASCOT_INTERRUPT_ACKS = ['Hm...', 'Deixa eu ver.', 'Claro.'];
const MASCOT_TYPEWRITER_MIN_SYNC_DELAY_MS = 18;
const MASCOT_TYPEWRITER_MAX_SYNC_DELAY_MS = 180;
const MASCOT_SCREEN_PROMPT =
  'Olha minha tela e me explica o que voce ve. Se nossa conversa ja tiver contexto, continua a partir dele.';
const MASCOT_SCREEN_CAPTURE_TIMEOUT_MS = 8000;
const MASCOT_SCREEN_ANALYSIS_TIMEOUT_MS = 22000;
const MASCOT_VISIBLE_HIT_ZONES = [
  { x: 0.5, y: 0.22, rx: 0.15, ry: 0.13 },
  { x: 0.5, y: 0.45, rx: 0.24, ry: 0.18 },
  { x: 0.5, y: 0.67, rx: 0.2, ry: 0.25 },
  { x: 0.31, y: 0.52, rx: 0.08, ry: 0.22 },
  { x: 0.69, y: 0.52, rx: 0.08, ry: 0.22 },
  { x: 0.3, y: 0.73, rx: 0.06, ry: 0.14 },
  { x: 0.7, y: 0.73, rx: 0.06, ry: 0.14 },
];

// Drag has its own hit map. It starts at the visible head and continues
// all the way through the lower body, without using the empty area above it.
const MASCOT_DRAG_HIT_ZONES = [
  { x: 0.5, y: 0.37, rx: 0.15, ry: 0.10 },
  { x: 0.5, y: 0.54, rx: 0.25, ry: 0.20 },
  { x: 0.5, y: 0.79, rx: 0.24, ry: 0.27 },
  { x: 0.31, y: 0.61, rx: 0.09, ry: 0.22 },
  { x: 0.69, y: 0.61, rx: 0.09, ry: 0.22 },
  { x: 0.32, y: 0.86, rx: 0.08, ry: 0.16 },
  { x: 0.68, y: 0.86, rx: 0.08, ry: 0.16 },
];

function assertMascotRequestActive(signal) {
  if (!signal?.aborted) return;
  const error = new Error('mascot_request_aborted');
  error.name = 'AbortError';
  error.code = 'mascot_request_aborted';
  throw error;
}

function withMascotTimeout(promise, timeoutMs, code) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      const error = new Error(code);
      error.code = code;
      reject(error);
    }, timeoutMs);
    Promise.resolve(promise).then(
      (value) => { window.clearTimeout(timer); resolve(value); },
      (error) => { window.clearTimeout(timer); reject(error); },
    );
  });
}

async function compressMascotScreenImage(base64, maxWidth = 800, quality = 0.62) {
  const source = String(base64 || '').trim();
  if (!source.startsWith('data:image')) return source;

  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(image.width, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) { resolve(source); return; }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        let result = canvas.toDataURL('image/jpeg', quality);
        if (result.length > 900_000) result = canvas.toDataURL('image/jpeg', 0.48);
        if (result.length > 900_000) result = canvas.toDataURL('image/jpeg', 0.36);
        resolve(result);
      } catch {
        resolve(source);
      }
    };
    image.onerror = () => resolve(source);
    image.src = source;
  });
}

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

function getMascotTextForPlaybackProgress(text = '', rawProgress = 0) {
  const safeText = String(text || '');
  if (!safeText) return '';

  const progress = Math.max(0, Math.min(1, Number(rawProgress) || 0));
  if (progress >= 1) return safeText;

  const totalWeight = safeText.split('').reduce((sum, char, index) => (
    sum + getMascotTypewriterWeight(char, safeText[index + 1] || '')
  ), 0);
  const targetWeight = totalWeight * progress;
  let weight = 0;
  let length = 0;

  while (length < safeText.length && weight < targetWeight) {
    weight += getMascotTypewriterWeight(
      safeText[length],
      safeText[length + 1] || '',
    );
    length += 1;
  }

  return safeText.slice(0, length);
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

function isPointInsideMascotDragArea(localX, localY, bounds) {
  const x = localX / Math.max(bounds?.width || MASCOT_WINDOW.width, 1);
  const y = localY / Math.max(bounds?.height || MASCOT_WINDOW.height, 1);

  if (x < 0.16 || x > 0.84 || y < 0.27 || y > 1) return false;

  return MASCOT_DRAG_HIT_ZONES.some((zone) => isInsideEllipse(x, y, zone));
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

  if (!isPointInsideMascotDragArea(localX, localY, bounds)) return null;
  if (isPointInsideMascotArea(localX, localY, bounds, MASCOT_FACE_CLICK_AREA)) return 'face';
  return 'body';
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
  const [inputOverlayOpen, setInputOverlayOpen] = useState(false);
  const [inputOverlayHeight, setInputOverlayHeight] = useState(38);
  const [answer, setAnswer] = useState('');
  const [displayedAnswer, setDisplayedAnswer] = useState('');
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [lookTarget, setLookTarget] = useState(null);
  const [isSpeakingAnswer, setIsSpeakingAnswer] = useState(false);
  const [voiceFinished, setVoiceFinished] = useState(true);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [responseStopped, setResponseStopped] = useState(false);
  const [voicePlan, setVoicePlan] = useState(null);
  const [panelPlacement, setPanelPlacement] = useState('center');
  const [microphoneError, setMicrophoneError] = useState('');
  const [interruptAckActive, setInterruptAckActive] = useState(false);
  const [liveVoiceFallback, setLiveVoiceFallback] = useState(false);
  const [voiceUserBubble, setVoiceUserBubble] = useState('');
  const [voiceUserBubbleFading, setVoiceUserBubbleFading] = useState(false);
  const [voiceUserActive, setVoiceUserActive] = useState(false);
  const [voiceAssistantBubble, setVoiceAssistantBubble] = useState('');
  const [voiceSyncAssistantId, setVoiceSyncAssistantId] = useState('');
  const [mainChatSyncActive, setMainChatSyncActive] = useState(false);
  const [bubbleViewportWidth, setBubbleViewportWidth] = useState(() => window.innerWidth || 700);
  const stateRef = useRef(state);
  const voiceFinishedRef = useRef(voiceFinished);
  const isSpeakingAnswerRef = useRef(isSpeakingAnswer);
  const inputOverlayOpenRef = useRef(inputOverlayOpen);
  const queuedTypedQuestionsRef = useRef([]);
  stateRef.current = state;
  voiceFinishedRef.current = voiceFinished;
  isSpeakingAnswerRef.current = isSpeakingAnswer;
  inputOverlayOpenRef.current = inputOverlayOpen;
  const inputRef = useRef(null);
  const inputOverlayRef = useRef(null);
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
  const spokenSubmitRef = useRef(null);
  const openInputTimerRef = useRef(0);
  const microphoneDefaultRef = useRef(false);
  const bargeInRef = useRef(false);
  const interruptionAckPendingRef = useRef(false);
  const interruptionAckIndexRef = useRef(0);
  const interruptAckActiveRef = useRef(false);
  const voiceUserFadeTimerRef = useRef(0);
  const voiceTranscriptRevealTimerRef = useRef(0);
  const voiceTranscriptTargetRef = useRef('');
  const voiceTranscriptVisibleRef = useRef('');
  const screenIntentPendingRef = useRef(false);
  const researchIntentPendingRef = useRef(false);
  const liveScreenInspectRef = useRef(false);
  const screenAnswerPendingRef = useRef(false);
  const resumeLiveAfterScreenRef = useRef(false);
  const liveResearchRef = useRef(false);
  const researchAnswerPendingRef = useRef(false);
  const resumeLiveAfterResearchRef = useRef(false);
  const pushedChatAnswerPendingRef = useRef(false);
  const mirroredMainChatIdsRef = useRef(new Set());
  const resumeLiveAfterPushedChatRef = useRef(false);
  const inspectScreenRef = useRef(null);
  const researchRequestRef = useRef(null);
  const liveVoiceControlRef = useRef(null);
  const livePrimaryStartingRef = useRef(false);
  const liveCallUserActivatedRef = useRef(false);
  const voiceTurnGuardRef = useRef(null);
  if (!voiceTurnGuardRef.current) voiceTurnGuardRef.current = createMascotVoiceTurnGuard();

  const revealVoiceTranscript = useCallback((value) => {
    const target = String(value || '').replace(/\s+/g, ' ').trim();
    if (!target) return;
    voiceTranscriptTargetRef.current = target;

    const tick = () => {
      voiceTranscriptRevealTimerRef.current = 0;
      const latestTarget = String(voiceTranscriptTargetRef.current || '').trim();
      if (!latestTarget) return;

      const targetWords = latestTarget.split(/\s+/).filter(Boolean);
      const visibleWords = String(voiceTranscriptVisibleRef.current || '')
        .split(/\s+/)
        .filter(Boolean);

      let common = 0;
      while (
        common < visibleWords.length &&
        common < targetWords.length &&
        visibleWords[common].toLowerCase() === targetWords[common].toLowerCase()
      ) {
        common += 1;
      }

      let nextWords = visibleWords;
      if (common < visibleWords.length) nextWords = targetWords.slice(0, common);

      if (nextWords.length < targetWords.length) {
        nextWords = targetWords.slice(0, nextWords.length + 1);
      }

      const nextText = nextWords.join(' ');
      voiceTranscriptVisibleRef.current = nextText;
      setVoiceUserBubble(nextText);
      setVoiceUserBubbleFading(false);

      if (nextText !== latestTarget) {
        voiceTranscriptRevealTimerRef.current = window.setTimeout(tick, 55);
      }
    };

    if (!voiceTranscriptRevealTimerRef.current) tick();
  }, []);

  const handleLiveTranscript = useCallback((text) => {
    if (interruptAckActiveRef.current) return;
    setMicrophoneError('');

    // Keep listening physically while an answer is being generated, but ignore
    // that audio logically so it cannot cancel/replace the in-flight response.
    if (state === 'processing') return;

    const liveText = String(text || '').trim();
    if (!liveText || voiceTurnGuardRef.current.isEcho(liveText)) return;
    if (voiceUserFadeTimerRef.current) {
      window.clearTimeout(voiceUserFadeTimerRef.current);
      voiceUserFadeTimerRef.current = 0;
    }
    revealVoiceTranscript(liveText);
    api?.eventApi?.emit(DESKTOP_MASCOT_VOICE_PREVIEW_EVENT, {
      text: liveText,
      listening: true,
      source: 'desktop_mascot',
    }).catch(() => {});
    setError('');
    // A fresh turn must reveal its transcript even while the old answer is visible.
    if (state !== 'answer' || voiceFinished || !isSpeakingAnswer || bargeInRef.current) return;

    interruptionAckPendingRef.current = true;
    bargeInRef.current = true;
    voiceTurnGuardRef.current.endAnswer();
    setVoiceAssistantBubble((current) => displayedAnswer || current);
    if (answerTimerRef.current) {
      window.clearTimeout(answerTimerRef.current);
      answerTimerRef.current = 0;
    }
    stopEmySpeech();
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);
    setResponseStopped(true);
    setDisplayedAnswer('');
    setAnswer('');
    setState('passive');
    window.setTimeout(() => { bargeInRef.current = false; }, 500);
  }, [api, displayedAnswer, isSpeakingAnswer, revealVoiceTranscript, state, voiceFinished]);
  const handleMicrophoneSpeechStart = useCallback(() => {
    if (interruptAckActiveRef.current) return;

    // The recorded microphone already raises its VAD threshold while Emy is
    // speaking. A confirmed speech-start here is therefore a real barge-in:
    // stop Emy immediately, just like the original live voice behavior.
    setMicrophoneError('');

    // Microphone noise/activity while Emy is still generating an answer must
    // never abort the in-flight request or change the processing animation.
    if (state === 'processing') return;

    if (voiceUserFadeTimerRef.current) {
      window.clearTimeout(voiceUserFadeTimerRef.current);
      voiceUserFadeTimerRef.current = 0;
    }
    if (state !== 'answer' || voiceFinished) setVoiceAssistantBubble('');
    setVoiceUserBubble('Ouvindo...');
    setVoiceUserBubbleFading(false);
    api?.eventApi?.emit(DESKTOP_MASCOT_VOICE_PREVIEW_EVENT, {
      text: '',
      listening: true,
      source: 'desktop_mascot',
    }).catch(() => {});

    if (state !== 'answer' || voiceFinished || !isSpeakingAnswer || bargeInRef.current) return;

    interruptionAckPendingRef.current = true;
    bargeInRef.current = true;
    voiceTurnGuardRef.current.endAnswer();
    setVoiceAssistantBubble((current) => displayedAnswer || current);
    if (answerTimerRef.current) {
      window.clearTimeout(answerTimerRef.current);
      answerTimerRef.current = 0;
    }
    stopEmySpeech();
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);
    setResponseStopped(true);
    setDisplayedAnswer('');
    setAnswer('');
    setState('passive');
    window.setTimeout(() => { bargeInRef.current = false; }, 500);
  }, [api, displayedAnswer, interruptAckActive, isSpeakingAnswer, state, voiceFinished]);
  const emitLiveTurn = useCallback((role, turn, final = false, cancelled = false) => {
    const text = String(turn?.text || '').trim();
    const turnId = String(turn?.turnId || '').trim();
    if (!api?.eventApi?.emit || !role || !turnId || (!text && !cancelled)) return;
    api.eventApi.emit(DESKTOP_MASCOT_LIVE_TURN_EVENT, {
      role,
      turnId,
      text,
      final,
      cancelled,
      interrupted: Boolean(turn?.interrupted),
      source: 'desktop_mascot_live',
    }).catch(() => {});
  }, [api]);

  const commitLiveMessage = useCallback((role, turn) => {
    const text = String(turn?.text || '').trim();
    const turnId = String(turn?.turnId || '').trim();
    if (!text || !turnId) return;
    const id = `desktop_live_${role}_${turnId}`;
    setMessages((current) => {
      const nextMessage = { id, role, content: text, mode: 'mind', liveVoice: true, interrupted: Boolean(turn?.interrupted) };
      const index = current.findIndex((message) => message?.id === id);
      if (index < 0) return [...current, nextMessage];
      return current.map((message, itemIndex) => itemIndex === index ? { ...message, ...nextMessage } : message);
    });
  }, []);

  const startLiveScreenInspection = useCallback((turn) => {
    const text = String(turn?.text || '').trim();
    if (!text || liveScreenInspectRef.current || screenAnswerPendingRef.current) return;

    screenIntentPendingRef.current = false;
    liveScreenInspectRef.current = true;
    resumeLiveAfterScreenRef.current = true;
    emitLiveTurn('user', turn, false, true);
    setVoiceUserActive(false);
    setVoiceUserBubble(text);
    setVoiceAssistantBubble('');
    setDisplayedAnswer('');
    setAnswer('');
    setResponseStopped(false);
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);

    void (async () => {
      try {
        liveVoiceControlRef.current?.setOutputMuted?.(true);
        liveVoiceControlRef.current?.interruptOutput?.();
        await liveVoiceControlRef.current?.disable?.();
        await inspectScreenRef.current?.(text);
      } finally {
        liveScreenInspectRef.current = false;
        if (!screenAnswerPendingRef.current && resumeLiveAfterScreenRef.current && liveCallUserActivatedRef.current) {
          resumeLiveAfterScreenRef.current = false;
          await liveVoiceControlRef.current?.enable?.();
          if (voiceMutedRef.current) liveVoiceControlRef.current?.setOutputMuted?.(true);
        }
      }
    })();
  }, [emitLiveTurn]);

  const startLiveResearch = useCallback((turn) => {
    const text = String(turn?.text || '').trim();
    if (!text || liveResearchRef.current || researchAnswerPendingRef.current) return;

    researchIntentPendingRef.current = false;
    liveResearchRef.current = true;
    resumeLiveAfterResearchRef.current = true;
    emitLiveTurn('user', turn, false, true);
    setVoiceUserActive(false);
    setVoiceUserBubble(text);
    setVoiceAssistantBubble('');
    setDisplayedAnswer('');
    setAnswer('');
    setResponseStopped(false);
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);

    void (async () => {
      try {
        liveVoiceControlRef.current?.setOutputMuted?.(true);
        liveVoiceControlRef.current?.interruptOutput?.();
        await liveVoiceControlRef.current?.disable?.();
        await researchRequestRef.current?.(text);
      } finally {
        liveResearchRef.current = false;
        if (!researchAnswerPendingRef.current && resumeLiveAfterResearchRef.current && liveCallUserActivatedRef.current) {
          resumeLiveAfterResearchRef.current = false;
          await liveVoiceControlRef.current?.enable?.();
          if (voiceMutedRef.current) liveVoiceControlRef.current?.setOutputMuted?.(true);
        }
      }
    })();
  }, [emitLiveTurn]);

  const liveVoice = useMascotLiveVoice({
    messages,
    instructions: 'Mantenha a identidade da Emy: voz macia, próxima e brasileira; soe como uma amiga jovem-adulta falando perto, não como assistente genérica. Fale numa cadência calma e natural, aproximadamente 145 a 155 palavras por minuto. Não acelere respostas curtas, não atropele palavras e não comprima sílabas; deixe micro-pausas naturais entre orações. Use emoção natural, pequenas risadas audíveis quando algo for engraçado, hm pensativo, suspiro leve ou surpresa curta quando fizer sentido, sem exagerar e sem descrever essas reações em palavras. Quando o usuário pedir para olhar, ver ou analisar a tela atual, nunca peça para apertar botão de compartilhar tela nem diga que ele precisa iniciar compartilhamento: o aplicativo faz a captura automaticamente; aguarde o fluxo de análise da Emy.',
    onUserSpeechStart: () => {
      if (screenIntentPendingRef.current || researchIntentPendingRef.current || liveScreenInspectRef.current || screenAnswerPendingRef.current || liveResearchRef.current || researchAnswerPendingRef.current) return;

      // In a real full-duplex call the user's speech must remain visible even
      // while Emy is talking. Echo rejection is handled by the transcript guard;
      // do not block the user-turn UI during assistant playback.
      setMicrophoneError('');
      if (voiceUserFadeTimerRef.current) window.clearTimeout(voiceUserFadeTimerRef.current);
      if (voiceFinished) setVoiceAssistantBubble('');
      setVoiceUserActive(true);
      setVoiceUserBubble('Ouvindo...');
      setVoiceUserBubbleFading(false);
      // While Emy is audibly speaking, keep the answer state until a real
      // transcript arrives. That avoids false VAD/echo activity cancelling her.
      if (state !== 'answer' || voiceFinished || !isSpeakingAnswer) {
        setState('passive');
      }
    },
    onUserTranscript: (turn) => {
      if (liveScreenInspectRef.current || screenAnswerPendingRef.current || liveResearchRef.current || researchAnswerPendingRef.current) return;

      const liveText = String(turn?.text || '').trim();
      if (
        state === 'answer' &&
        !voiceFinished &&
        liveText &&
        voiceTurnGuardRef.current.isEcho(liveText)
      ) {
        return;
      }

      // A genuine Live transcript is stronger evidence than raw VAD. If the
      // local detector missed the barge-in, cut Emy on the first real user delta.
      if (state === 'answer' && !voiceFinished && isSpeakingAnswer) {
        liveVoiceControlRef.current?.interruptOutput?.();
        setIsSpeakingAnswer(false);
        setVoiceFinished(true);
        setResponseStopped(true);
        setState('passive');
      }

      setVoiceUserActive(true);
      setVoiceUserBubble(turn.text);
      setVoiceUserBubbleFading(false);

      if (screenIntentPendingRef.current || researchIntentPendingRef.current) {
        liveVoiceControlRef.current?.setOutputMuted?.(true);
        liveVoiceControlRef.current?.interruptOutput?.();
        return;
      }
      if (isExplicitScreenRequest(turn.text)) {
        screenIntentPendingRef.current = true;
        liveVoiceControlRef.current?.setOutputMuted?.(true);
        liveVoiceControlRef.current?.interruptOutput?.();
        startLiveScreenInspection(turn);
        return;
      }
      if (isExplicitResearchRequest(turn.text)) {
        researchIntentPendingRef.current = true;
        liveVoiceControlRef.current?.setOutputMuted?.(true);
        liveVoiceControlRef.current?.interruptOutput?.();
        return;
      }

      api?.eventApi?.emit(DESKTOP_MASCOT_VOICE_PREVIEW_EVENT, { text: turn.text, listening: true, source: 'desktop_mascot_live' }).catch(() => {});
      emitLiveTurn('user', turn, false);
    },
    onUserSpeechEnd: (turn) => {
      if (screenIntentPendingRef.current) {
        startLiveScreenInspection(turn);
        return;
      }
      if (researchIntentPendingRef.current) {
        startLiveResearch(turn);
      }
    },
    onUserFinal: (turn) => {
      setVoiceUserActive(false);
      api?.eventApi?.emit(DESKTOP_MASCOT_VOICE_PREVIEW_EVENT, { text: '', listening: false, source: 'desktop_mascot_live' }).catch(() => {});

      if (liveScreenInspectRef.current || screenAnswerPendingRef.current || liveResearchRef.current || researchAnswerPendingRef.current) {
        emitLiveTurn('user', turn, false, true);
        return false;
      }

      setVoiceUserBubble(turn.text);
      if (isExplicitScreenRequest(turn.text)) {
        startLiveScreenInspection(turn);
        return false;
      }
      if (isExplicitResearchRequest(turn.text)) {
        startLiveResearch(turn);
        return false;
      }
      commitLiveMessage('user', turn);
      emitLiveTurn('user', turn, true);
      return true;
    },
    onAssistantTranscript: (turn) => {
      if (screenIntentPendingRef.current || researchIntentPendingRef.current || liveScreenInspectRef.current || screenAnswerPendingRef.current || liveResearchRef.current || researchAnswerPendingRef.current) return;
      setVoiceAssistantBubble(turn.text);
      setDisplayedAnswer(turn.text);
      setAnswer('');
      setState('answer');
      setResponseStopped(false);
      setVoiceFinished(false);
      setIsSpeakingAnswer(true);
      emitLiveTurn('assistant', turn, false);
    },
    onAssistantFinal: (turn) => {
      if (screenIntentPendingRef.current || researchIntentPendingRef.current || liveScreenInspectRef.current || screenAnswerPendingRef.current || liveResearchRef.current || researchAnswerPendingRef.current) return;
      setVoiceAssistantBubble(turn.text);
      setDisplayedAnswer(turn.text);
      commitLiveMessage('assistant', turn);
      emitLiveTurn('assistant', turn, true);
      setIsSpeakingAnswer(false);
      setVoiceFinished(true);
      setResponseStopped(Boolean(turn.interrupted));
      setState('passive');
    },
    onBargeIn: ({ assistantText }) => {
      if (screenIntentPendingRef.current || researchIntentPendingRef.current || liveScreenInspectRef.current || screenAnswerPendingRef.current || liveResearchRef.current || researchAnswerPendingRef.current) return;
      if (assistantText) setVoiceAssistantBubble(assistantText);
      setIsSpeakingAnswer(false);
      setVoiceFinished(true);
      setResponseStopped(true);
      setState('passive');
    },
    onError: (failure) => {
      // Startup failures are handled by the recorded fallback below, so do not
      // flash a scary connection error before fallback has a chance to start.
      if (livePrimaryStartingRef.current) return;
      setMicrophoneError(`A chamada de voz teve um problema. ${String(failure?.message || '').slice(0, 100)}`.trim());
    },
    onUnavailable: (failure) => {
      if (livePrimaryStartingRef.current) return;
      const detail = String(failure?.message || failure?.code || 'live_session_failed').trim();
      setMicrophoneError(`A chamada ao vivo não iniciou: ${detail.slice(0, 220)}`);
    },
  });
  liveVoiceControlRef.current = liveVoice;

  useEffect(() => {
    if (!screenAnswerPendingRef.current || !voiceFinished) return;
    screenAnswerPendingRef.current = false;
    if (!resumeLiveAfterScreenRef.current || !liveCallUserActivatedRef.current) return;
    resumeLiveAfterScreenRef.current = false;
    void liveVoiceControlRef.current?.enable?.().then?.(() => {
      if (voiceMutedRef.current) liveVoiceControlRef.current?.setOutputMuted?.(true);
    });
  }, [voiceFinished]);

  useEffect(() => {
    if (!researchAnswerPendingRef.current || !voiceFinished) return;
    researchAnswerPendingRef.current = false;
    if (!resumeLiveAfterResearchRef.current || !liveCallUserActivatedRef.current) return;
    resumeLiveAfterResearchRef.current = false;
    void liveVoiceControlRef.current?.enable?.().then?.(() => {
      if (voiceMutedRef.current) liveVoiceControlRef.current?.setOutputMuted?.(true);
    });
  }, [voiceFinished]);

  useEffect(() => {
    if (!pushedChatAnswerPendingRef.current || !voiceFinished) return;
    pushedChatAnswerPendingRef.current = false;
    if (!resumeLiveAfterPushedChatRef.current || !liveCallUserActivatedRef.current) return;
    resumeLiveAfterPushedChatRef.current = false;
    void liveVoiceControlRef.current?.enable?.().then?.(() => {
      if (voiceMutedRef.current) liveVoiceControlRef.current?.setOutputMuted?.(true);
    });
  }, [voiceFinished]);

  const mirrorMainChatUser = useCallback((payload = {}) => {
    const text = String(payload?.text || '').trim();
    if (!text) return false;

    const rawId = String(payload?.messageId || `main_chat_user_${Date.now()}`);
    const syncId = `user:${rawId}`;
    if (mirroredMainChatIdsRef.current.has(syncId)) return false;

    mirroredMainChatIdsRef.current.add(syncId);
    if (mirroredMainChatIdsRef.current.size > 64) {
      const oldest = mirroredMainChatIdsRef.current.values().next().value;
      if (oldest) mirroredMainChatIdsRef.current.delete(oldest);
    }

    const wasLiveEnabled = Boolean(liveVoiceControlRef.current?.enabled);
    resumeLiveAfterPushedChatRef.current =
      resumeLiveAfterPushedChatRef.current || wasLiveEnabled;
    if (wasLiveEnabled) {
      liveVoiceControlRef.current?.interruptOutput?.();
      void liveVoiceControlRef.current?.disable?.();
    }

    stopEmySpeech();
    voiceTurnGuardRef.current.endAnswer();

    setMessages((current) => [
      ...current,
      {
        id: rawId,
        role: 'user',
        content: text,
        mode: 'mind',
        mainChatSync: true,
        hasImage: Boolean(payload?.hasImage),
      },
    ].slice(-24));

    setMainChatSyncActive(true);
    setVoiceUserBubble(text);
    setVoiceUserBubbleFading(false);
    setVoiceUserActive(false);
    setVoiceAssistantBubble('');
    setVoiceSyncAssistantId('');
    setResponseStopped(false);
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);
    setAnswer('');
    setDisplayedAnswer('');
    setQuestion('');
    setInputOverlayOpen(false);
    setState('processing');
    return true;
  }, []);

  const mirrorMainChatResponse = useCallback((payload = {}) => {
    const text = String(payload?.text || '').trim();
    if (!text) return false;

    const syncId = String(payload?.messageId || `main_chat_${Date.now()}`);
    if (mirroredMainChatIdsRef.current.has(syncId)) return false;

    mirroredMainChatIdsRef.current.add(syncId);
    if (mirroredMainChatIdsRef.current.size > 64) {
      const oldest = mirroredMainChatIdsRef.current.values().next().value;
      if (oldest) mirroredMainChatIdsRef.current.delete(oldest);
    }

    const userText = String(payload?.userText || '').trim();
    setMessages((current) => {
      const next = [...current];
      if (userText) {
        next.push({ id: `${syncId}_user`, role: 'user', content: userText, mode: 'mind', mainChatSync: true });
      }
      next.push({ id: syncId, role: 'assistant', content: text, mode: payload?.mode || 'mind', mainChatSync: true });
      return next.slice(-24);
    });

    pushedChatAnswerPendingRef.current = false;
    setMainChatSyncActive(false);
    setVoiceUserBubble('');
    setVoiceUserBubbleFading(false);
    setResponseStopped(false);
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);
    setAnswer('');
    setDisplayedAnswer(text);
    setVoiceAssistantBubble(text);
    setState('answer');
    return true;
  }, []);

  useEffect(() => {
    if (!api?.eventApi?.listen) return undefined;
    let disposed = false;
    let unlisten = null;

    api.eventApi.listen(DESKTOP_MASCOT_PUSH_USER_EVENT, (event) => {
      if (disposed) return;
      mirrorMainChatUser(event?.payload || {});
    }).then((cleanup) => {
      unlisten = cleanup;
      if (disposed) cleanup();
    }).catch(() => {});

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [api, mirrorMainChatUser]);

  useEffect(() => {
    if (!api?.eventApi?.listen) return undefined;
    let disposed = false;
    let unlisten = null;

    api.eventApi.listen(DESKTOP_MASCOT_PUSH_ASSISTANT_EVENT, (event) => {
      const payload = event?.payload || {};
      const text = String(payload.text || '').trim();
      if (!text) return;

      if (payload.syncOnly) {
        mirrorMainChatResponse(payload);
        return;
      }

      void (async () => {
        const wasLiveEnabled = Boolean(liveVoiceControlRef.current?.enabled);
        resumeLiveAfterPushedChatRef.current =
          resumeLiveAfterPushedChatRef.current || wasLiveEnabled;
        if (wasLiveEnabled) {
          liveVoiceControlRef.current?.interruptOutput?.();
          await liveVoiceControlRef.current?.disable?.();
        }
        if (disposed) return;

        const userText = payload.speakInMascot
          ? ''
          : String(payload.userText || '').trim();
        const syncId = String(payload.messageId || `main_chat_${Date.now()}`);

        if (mirroredMainChatIdsRef.current.has(syncId)) return;
        mirroredMainChatIdsRef.current.add(syncId);
        if (mirroredMainChatIdsRef.current.size > 64) {
          const oldest = mirroredMainChatIdsRef.current.values().next().value;
          if (oldest) mirroredMainChatIdsRef.current.delete(oldest);
        }

        setMessages((current) => {
          const next = [...current];
          if (userText) {
            next.push({ id: `${syncId}_user`, role: 'user', content: userText, mode: 'mind', mainChatSync: true });
          }
          next.push({ id: syncId, role: 'assistant', content: text, mode: payload.mode || 'mind', mainChatSync: true });
          return next.slice(-24);
        });
        setMainChatSyncActive(false);
        setVoiceUserBubble('');
        setVoiceUserBubbleFading(false);
        setVoiceUserActive(false);
        setVoiceAssistantBubble('');
        setDisplayedAnswer('');
        setResponseStopped(false);
        setAnswer('');
        window.setTimeout(() => {
          if (disposed) return;
          pushedChatAnswerPendingRef.current = true;
          setVoiceFinished(false);
          setAnswer(text);
          setState('answer');
        }, 0);
      })();
    }).then((cleanup) => {
      unlisten = cleanup;
      if (disposed) cleanup();
    }).catch(() => {});

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [api, mirrorMainChatResponse]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;

    const channel = new BroadcastChannel(DESKTOP_MASCOT_BROADCAST_CHANNEL);
    channel.onmessage = (event) => {
      const payload = event?.data || {};
      if (payload?.source !== 'main_chat') return;

      if (payload?.kind === 'user') {
        mirrorMainChatUser(payload);
        return;
      }

      // Spoken assistant pushes are owned by the targeted Tauri event so the
      // same answer cannot be mirrored first and then spoken a second time.
      if (payload?.syncOnly) mirrorMainChatResponse(payload);
    };

    return () => {
      try { channel.close(); } catch {}
    };
  }, [mirrorMainChatResponse, mirrorMainChatUser]);

  const legacyMicrophone = useMascotMicrophone({
    api,
    // Keep the capture device open for the whole voice-call session. Processing
    // is a logical state only; reopening the device between turns creates gaps.
    blocked:
      !isAuthenticated ||
      state === 'input' ||
      !liveVoiceFallback,
    assistantSpeaking: () => interruptAckActiveRef.current || (state === 'answer' && !voiceFinished && isSpeakingAnswer),
    onSpeechStart: handleMicrophoneSpeechStart,
    onUtterance: (text) => spokenSubmitRef.current?.(text),
    onTranscript: handleLiveTranscript,
    onError: (message) => setMicrophoneError(message),
  });
  // Full-duplex GPT-Live is the normal call path. The recorded/transcribed
  // microphone remains available only as a fallback when Live cannot connect.
  const microphone = liveVoiceFallback ? legacyMicrophone : liveVoice;
  const disableMicrophone = useCallback(async () => {
    liveVoice.interruptOutput?.();
    await liveVoice.disable();
    await legacyMicrophone.disable();

    liveCallUserActivatedRef.current = false;
    setLiveVoiceFallback(false);
    voiceMutedRef.current = false;
    setVoiceMuted(false);
    liveVoice.setOutputMuted?.(false);
    setVoiceUserActive(false);
    setVoiceUserBubble('');
    setVoiceUserBubbleFading(false);
    setVoiceAssistantBubble('');
    setMicrophoneError('');
  }, [legacyMicrophone.disable, liveVoice.disable, liveVoice.interruptOutput]);
  const microphoneReconnecting = microphone.enabled && microphone.status === 'reconnecting';
  const microphoneNotice = microphoneError;
  const microphoneLabel = microphone.enabled
    ? microphone.status === 'listening'
      ? 'Desligar microfone (ouvindo)'
      : microphone.status === 'speaking'
        ? 'Desligar microfone (Emy falando)'
        : microphoneReconnecting
          ? 'Desligar microfone (reconectando)'
          : 'Desligar microfone (conectando)'
    : 'Ativar microfone';
  const microphoneTogglePendingRef = useRef(false);
  const toggleMicrophone = async (event) => {
    event.stopPropagation();
    if (microphoneTogglePendingRef.current) return;
    microphoneTogglePendingRef.current = true;
    try {
    if (microphone.enabled || microphone.status === 'starting' || microphone.status === 'listening' || microphone.status === 'reconnecting') {
      await disableMicrophone();
      return;
    }
    if (!isAuthenticated || !user?.id) {
      setMicrophoneError('Entre na sua conta da Emy no app principal para usar o microfone.');
      return;
    }
    setMicrophoneError('');
    setError('');

    // Voice mode owns audio exclusively. Stop any typed-answer playback and
    // clear its visual speaking state before opening a Live session.
    stopEmySpeech();
    voiceTurnGuardRef.current.endAnswer();
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);
    setResponseStopped(false);
    setAnswer('');
    setDisplayedAnswer('');
    setVoiceAssistantBubble('');

    if (state === 'input') setState('passive');

    if (liveVoiceFallback) {
      await legacyMicrophone.enable();
      return;
    }

    liveCallUserActivatedRef.current = true;
    livePrimaryStartingRef.current = true;
    let startedLive = false;
    try {
      startedLive = await liveVoice.enable();
    } finally {
      livePrimaryStartingRef.current = false;
    }

    if (!startedLive) {
      setMicrophoneError('');
      setLiveVoiceFallback(true);
      await legacyMicrophone.enable();
    }
    } finally {
      microphoneTogglePendingRef.current = false;
    }
  };

  useEffect(() => {
    const text = String(displayedAnswer || '').trim();
    if (!text) return;
    setVoiceAssistantBubble(text);
    if (!voiceSyncAssistantId) return;
    api?.eventApi?.emit(DESKTOP_MASCOT_ASSISTANT_REVEAL_EVENT, {
      messageId: voiceSyncAssistantId,
      text,
      complete: Boolean(answer && displayedAnswer.length >= answer.length),
      source: 'desktop_mascot',
    }).catch(() => {});
  }, [api, answer, displayedAnswer, voiceSyncAssistantId]);

  useEffect(() => {
    if (!voiceUserBubble || voiceUserBubbleFading || voiceUserActive) return;
    const assistantText = String(voiceAssistantBubble || '').trim();
    const assistantWordCount = assistantText.split(/\s+/).filter(Boolean).length;
    const assistantStarted = Boolean(assistantText) || !voiceFinished;
    if (!assistantStarted) return;
    if (!voiceFinished && assistantWordCount < 6) return;
    if (voiceUserFadeTimerRef.current) window.clearTimeout(voiceUserFadeTimerRef.current);
    setVoiceUserBubbleFading(true);
    voiceUserFadeTimerRef.current = window.setTimeout(() => {
      setVoiceUserBubble('');
      setVoiceUserBubbleFading(false);
      voiceUserFadeTimerRef.current = 0;
    }, 760);
  }, [voiceAssistantBubble, voiceFinished, voiceUserActive, voiceUserBubble, voiceUserBubbleFading]);

  useEffect(() => () => {
    if (voiceUserFadeTimerRef.current) window.clearTimeout(voiceUserFadeTimerRef.current);
    if (voiceTranscriptRevealTimerRef.current) window.clearTimeout(voiceTranscriptRevealTimerRef.current);
  }, []);

  const adjustInputHeight = useCallback(() => {
    fitMascotInput(inputRef.current);
  }, []);

  const handleQuestionChange = useCallback((event) => {
    setQuestion(event.target.value);
  }, []);

  const voiceBubbleMode = microphone.enabled && state !== 'input';
  const mainChatUserBubbleMode = mainChatSyncActive && state !== 'input';
  const visibleVoiceBubbles = (
    voiceBubbleMode && Boolean(voiceAssistantBubble || voiceUserBubble)
  ) || (
    mainChatUserBubbleMode && Boolean(voiceUserBubble)
  );
  const visiblePanel = state === 'input' || (!voiceBubbleMode && !(
    mainChatUserBubbleMode && state === 'processing'
  ) && (
    state === 'processing' || state === 'answer' || Boolean(microphone.transcript.trim())
  ));
  const waitingForVoice = state === 'answer' && !displayedAnswer && !responseStopped;
  const panelMode = waitingForVoice ? 'processing'
    : microphone.enabled && state === 'passive' ? 'voice' : state;
  const bubbleText = panelMode === 'input' ? question
    : panelMode === 'voice' ? microphone.transcript : displayedAnswer;
  const inputLayout = useMemo(() => getMascotInputLayout(question, {
    availableWidth: bubbleViewportWidth,
  }), [question, bubbleViewportWidth]);
  const adaptivePanelWidth = useMemo(() => panelMode === 'input'
    ? inputLayout.width
    : getMascotBubbleWidth(bubbleText, { mode: panelMode, availableWidth: bubbleViewportWidth }),
  [bubbleText, panelMode, bubbleViewportWidth, inputLayout.width]);
  const adaptivePanelStyle = {
    width: `${adaptivePanelWidth}px`,
    left: `calc(50% - ${adaptivePanelWidth / 2}px)`,
    ...(inputOverlayOpen && panelMode === 'answer'
      ? {
          bottom: `calc(${630 + inputOverlayHeight}px - var(--emy-mascot-bottom-extension, 0px))`,
        }
      : {}),
  };
  const answerVoicePose =
    voicePlan?.live2d?.poseState || getLive2DPoseForVoiceEmotion(voicePlan?.emotion);
  const answerVoiceVisual =
    voicePlan?.live2d?.visualState || getLive2DVisualStateForVoiceEmotion(voicePlan?.emotion);
  const { phase: mascotIdlePhase } = useEmyIdleCycle({
    enabled: state === 'passive' && !microphone.enabled,
    busy: state === 'processing' || state === 'answer' || isSpeakingAnswer,
    conversationKey: 'desktop-mascot',
    messageKey: answer,
    readingGraceMs: 0,
  });
  const mascotBored = mascotIdlePhase === 'bored' || mascotIdlePhase === 'lazy';
  const poseState =
    mascotBored
      ? 'bored'
      : state === 'processing'
      ? 'thinking'
      : state === 'answer' && !responseStopped
        ? answerVoicePose === 'default'
          ? 'explaining'
          : answerVoicePose
        : state === 'input'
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
    setVoiceFinished(false);
    return request;
  }, [cancelPendingRequest]);

  const openInput = useCallback(async () => {
    const answerStillPlaying =
      stateRef.current === 'answer' &&
      !voiceFinishedRef.current;
    const voiceCallActive = Boolean(microphone.enabled);

    if (answerStillPlaying || voiceCallActive) {
      setError('');
      setQuestion('');
      setInputOverlayOpen(true);

      if (openInputTimerRef.current) window.clearTimeout(openInputTimerRef.current);
      openInputTimerRef.current = window.setTimeout(() => {
        if (!inputRef.current) return;
        adjustInputHeight('');
        inputRef.current.focus();
      }, 60);
      return;
    }

    cancelPendingRequest();
    await disableMicrophone();

    setError('');
    setQuestion('');
    setInputOverlayOpen(false);
    setResponseStopped(false);

    if (voiceFinishedRef.current) {
      setAnswer('');
      setDisplayedAnswer('');
      setVoicePlan(null);
      setIsSpeakingAnswer(false);
    }

    setState('input');

    if (openInputTimerRef.current) window.clearTimeout(openInputTimerRef.current);
    openInputTimerRef.current = window.setTimeout(() => {
      if (!inputRef.current) return;
      adjustInputHeight('');
      inputRef.current.focus();
    }, 60);
  }, [adjustInputHeight, cancelPendingRequest, disableMicrophone, microphone.enabled]);

  useEffect(() => {
    if (microphoneDefaultRef.current) return;
    microphoneDefaultRef.current = true;
    // Both microphone controllers already start disabled. Do not call the full
    // disable path here because it would tear down the prewarmed Live transport.
    void legacyMicrophone.disable();
  }, [legacyMicrophone.disable]);

  const closeToPassive = useCallback(() => {
    cancelPendingRequest();
    voiceTurnGuardRef.current.endAnswer();
    setState('passive');
    setQuestion('');
    setInputOverlayOpen(false);
    setMainChatSyncActive(false);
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
    voiceTurnGuardRef.current.endAnswer();
    if (!liveVoiceFallback && liveVoice.enabled) liveVoice.interruptOutput();
    else stopEmySpeech();
    setIsSpeakingAnswer(false);
    setVoiceFinished(true);
    setResponseStopped(true);
    if (state === 'processing' || !displayedAnswer) closeToPassive();
  }, [cancelPendingRequest, closeToPassive, displayedAnswer, liveVoice, liveVoiceFallback, state]);

  const toggleVoiceMuted = useCallback((event) => {
    event.stopPropagation();
    const muted = !voiceMutedRef.current;
    voiceMutedRef.current = muted;
    setVoiceMuted(muted);
    if (!liveVoiceFallback && liveVoice.enabled) {
      liveVoice.setOutputMuted?.(muted);
      if (muted) setIsSpeakingAnswer(false);
      return;
    }
    if (muted) voiceTurnGuardRef.current.endAnswer();
    else if (voiceAudioRef.current && !voiceAudioRef.current.paused) voiceTurnGuardRef.current.startAnswer(answer);
    const audio = voiceAudioRef.current;
    if (audio && typeof audio === 'object' && 'muted' in audio) {
      audio.muted = muted;
      setIsSpeakingAnswer(!muted && !audio.paused);
    } else if (muted) {
      stopEmySpeech();
      setIsSpeakingAnswer(false);
      setVoiceFinished(true);
      revealWithoutVoiceRef.current?.();
    }
  }, [answer, liveVoice, liveVoiceFallback]);

  useEffect(() => {
    return () => {
      cancelPendingRequest();
      if (openInputTimerRef.current) window.clearTimeout(openInputTimerRef.current);
    };
  }, [cancelPendingRequest]);

  useLayoutEffect(() => {
    if (state === 'input' || inputOverlayOpen) adjustInputHeight();
  }, [adjustInputHeight, question, state, adaptivePanelWidth, inputOverlayOpen]);

  useLayoutEffect(() => {
    if (!inputOverlayOpen || !inputOverlayRef.current) {
      setInputOverlayHeight(38);
      return undefined;
    }

    const panel = inputOverlayRef.current;
    const syncHeight = () => {
      const nextHeight = Math.max(38, Math.ceil(panel.getBoundingClientRect().height));
      setInputOverlayHeight((current) => current === nextHeight ? current : nextHeight);
    };

    syncHeight();

    if (typeof ResizeObserver === 'undefined') {
      const timer = window.setInterval(syncHeight, 120);
      return () => window.clearInterval(timer);
    }

    const observer = new ResizeObserver(syncHeight);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [inputOverlayOpen, question, inputLayout.width]);

  useEffect(() => {
    const resizeBubble = () => setBubbleViewportWidth(window.innerWidth || 700);
    window.addEventListener('resize', resizeBubble);
    return () => window.removeEventListener('resize', resizeBubble);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) disableMicrophone();
  }, [disableMicrophone, isAuthenticated]);

  useEffect(() => {
    const stopHiddenMascotActivity = () => {
      cancelPendingRequest();
      queuedTypedQuestionsRef.current = [];
      pushedChatAnswerPendingRef.current = false;
      screenAnswerPendingRef.current = false;
      researchAnswerPendingRef.current = false;
      resumeLiveAfterPushedChatRef.current = false;
      resumeLiveAfterScreenRef.current = false;
      resumeLiveAfterResearchRef.current = false;

      liveVoiceControlRef.current?.interruptOutput?.();
      stopEmySpeech();
      voiceTurnGuardRef.current.endAnswer();

      if (answerTimerRef.current) {
        window.clearTimeout(answerTimerRef.current);
        answerTimerRef.current = 0;
      }
      if (openInputTimerRef.current) {
        window.clearTimeout(openInputTimerRef.current);
        openInputTimerRef.current = 0;
      }

      setIsSpeakingAnswer(false);
      setVoiceFinished(true);
      setResponseStopped(true);
      setVoicePlan(null);
      setVoiceSyncAssistantId('');
      setVoiceAssistantBubble('');
      setVoiceUserBubble('');
      setVoiceUserBubbleFading(false);
      setVoiceUserActive(false);
      setAnswer('');
      setDisplayedAnswer('');
      setQuestion('');
      setInputOverlayOpen(false);
      setMainChatSyncActive(false);
      setState('passive');
      void disableMicrophone();
    };

    const onVisibility = () => {
      if (document.hidden) stopHiddenMascotActivity();
    };

    document.addEventListener('visibilitychange', onVisibility);

    const unsubscribe = subscribeDesktopMascotPreferences((preferences) => {
      if (!preferences.mascotEnabled) stopHiddenMascotActivity();
    });

    // Native hide does not consistently cause a WebView visibilitychange event,
    // so also stop every pending audio/timer when the actual mascot window hides.
    const timer = api ? window.setInterval(async () => {
      const visible = await api.getCurrentWindow().isVisible().catch(() => true);
      if (!visible) stopHiddenMascotActivity();
    }, 700) : null;

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      unsubscribe();
      if (timer) window.clearInterval(timer);
    };
  }, [api, cancelPendingRequest, disableMicrophone]);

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
        const nextSize = {
          width: size.width,
          height: getMascotWindowHeight(area.size.height, scale, area.bottomExtension),
        };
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
          return rootBounds && isPointInsideMascotDragArea(x, y, rootBounds);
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
    let voiceEndWatchdog = 0;
    let stopAudioReveal = null;
    let playbackFinished = false;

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
        if (stateRef.current !== 'answer') return;
        if (inputOverlayOpenRef.current) return;
        closeToPassive();
      }, closeDelay);
    };

    const clearVoiceEndWatchdog = () => {
      if (!voiceEndWatchdog) return;
      window.clearTimeout(voiceEndWatchdog);
      voiceEndWatchdog = 0;
    };

    const armVoiceEndWatchdog = (audioElement, durationMs = 0) => {
      clearVoiceEndWatchdog();
      if (!audioElement) return;

      const checkFinished = () => {
        if (cancelled) return;

        const mediaDuration = Number(audioElement.duration);
        const mediaTime = Number(audioElement.currentTime);
        const hasReachedEnd =
          audioElement.ended ||
          (
            Number.isFinite(mediaDuration) &&
            mediaDuration > 0 &&
            Number.isFinite(mediaTime) &&
            mediaTime >= Math.max(0, mediaDuration - 0.08)
          );

        if (hasReachedEnd) {
          voiceTurnGuardRef.current.endAnswer();
          playbackFinished = true;
          setIsSpeakingAnswer(false);
          setVoiceFinished(true);
          voiceAudioRef.current = null;
          clearVoiceEndWatchdog();
          return;
        }

        voiceEndWatchdog = window.setTimeout(checkFinished, 500);
      };

      const initialDelay = Math.max(
        1400,
        (Number.isFinite(durationMs) ? durationMs : 0) + 900,
      );
      voiceEndWatchdog = window.setTimeout(checkFinished, initialDelay);
    };

    const armStreamingVoiceEndWatchdog = (durationMs = 0) => {
      clearVoiceEndWatchdog();

      const expectedMs = Number.isFinite(durationMs) && durationMs > 0
        ? durationMs
        : Math.max(1800, safeAnswer.length * 65);
      const safetyDelay = Math.max(7000, expectedMs + 5000);

      voiceEndWatchdog = window.setTimeout(() => {
        if (cancelled || playbackFinished) return;

        stopEmySpeech();
        voiceTurnGuardRef.current.endAnswer();
        playbackFinished = true;
        setIsSpeakingAnswer(false);
        setVoiceFinished(true);
        voiceAudioRef.current = null;
        setDisplayedAnswer(safeAnswer);
        scheduleAutoClose(0);
        clearVoiceEndWatchdog();
      }, safetyDelay);
    };

    const clearRevealTimers = () => {
      stopAudioReveal?.();
      stopAudioReveal = null;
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
        if (playbackFinished) scheduleAutoClose();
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
          if (playbackFinished) scheduleAutoClose();
          return;
        }

        typeTimer = window.setTimeout(
          revealNext,
          getMascotTypewriterDelay(currentChar, nextChar, syncDelayMs),
        );
      };

      startTimer = window.setTimeout(revealNext, syncDelayMs ? 40 : 80);
    };

    clearAutoClose();
    setDisplayedAnswer('');
    setIsSpeakingAnswer(false);
    setVoiceFinished(false);
    setVoicePlan(null);
    voiceAudioRef.current = null;
    const revealWithoutVoice = () => {
      voiceTurnGuardRef.current.endAnswer();
      playbackFinished = true;
      setIsSpeakingAnswer(false);
      setVoiceFinished(true);
      startReveal(0);
    };
    revealWithoutVoiceRef.current = revealWithoutVoice;

    // Keep the bubble in its waiting state until audio really begins.
    // onError is responsible for revealing text when voice generation fails.
    fallbackTimer = 0;

    if (voiceMutedRef.current) {
      revealWithoutVoice();
    } else speakEmy(safeAnswer, {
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
      onStart: ({ audioElement, durationMs, streaming, voicePlan: startedVoicePlan } = {}) => {
        if (cancelled) return;
        if (startedVoicePlan) setVoicePlan(startedVoicePlan);
        const safeDurationMs = Number.isFinite(durationMs) ? durationMs : 0;
        setIsSpeakingAnswer(!voiceMutedRef.current);
        if (!voiceMutedRef.current) voiceTurnGuardRef.current.startAnswer(safeAnswer);
        if (voiceMutedRef.current && !voiceAudioRef.current) {
          stopEmySpeech();
          revealWithoutVoice();
          return;
        }
        if (revealStarted) return;
        if (audioElement) {
          revealStarted = true;
          window.clearTimeout(fallbackTimer);
          fallbackTimer = 0;
          armVoiceEndWatchdog(audioElement, safeDurationMs);
          stopAudioReveal = followMascotAudio({
            audio: audioElement,
            text: safeAnswer,
            onText: (text) => { if (!cancelled) setDisplayedAnswer(text); },
            reducedMotion: prefersMascotReducedMotion(),
          });
        } else if (streaming) {
          revealStarted = true;
          setDisplayedAnswer('');
          armStreamingVoiceEndWatchdog(safeDurationMs);
        } else {
          startReveal(safeDurationMs);
        }
      },
      onProgress: ({
        progress,
        elapsedMs,
        totalDurationMs,
        audibleFinished,
        streaming,
      } = {}) => {
        if (
          cancelled ||
          !streaming ||
          !Number.isFinite(progress)
        ) return;

        revealStarted = true;

        if (audibleFinished && progress < 0.999) {
          // Audio is already silent: stop mouth/speaking state immediately even
          // if the streaming transport still needs a moment to settle.
          clearVoiceEndWatchdog();
          voiceTurnGuardRef.current.endAnswer();
          playbackFinished = true;
          setIsSpeakingAnswer(false);
          setVoiceFinished(true);
          voiceAudioRef.current = null;
          setDisplayedAnswer(safeAnswer);
          if (!inputOverlayOpenRef.current && !answerTimerRef.current) scheduleAutoClose(0);
          return;
        }

        if (progress >= 0.999) {
          clearVoiceEndWatchdog();
          voiceTurnGuardRef.current.endAnswer();
          playbackFinished = true;
          setIsSpeakingAnswer(false);
          setVoiceFinished(true);
          setDisplayedAnswer(safeAnswer);
          if (!inputOverlayOpenRef.current && !answerTimerRef.current) {
            scheduleAutoClose(0);
          }
          return;
        }

        if (prefersMascotReducedMotion()) return;

        const visualLagMs = 180;
        const laggedProgress = (
          Number.isFinite(elapsedMs) &&
          Number.isFinite(totalDurationMs) &&
          totalDurationMs > 0
        )
          ? Math.max(0, Math.min(
              progress,
              (Math.max(0, elapsedMs - visualLagMs) / totalDurationMs),
            ))
          : Math.max(0, progress - 0.06);

        const nextText = getMascotTextForPlaybackProgress(safeAnswer, laggedProgress);
        setDisplayedAnswer((currentText) => (
          nextText.length >= currentText.length ? nextText : currentText
        ));
      },
      onEnd: () => {
        if (cancelled) return;
        clearVoiceEndWatchdog();
        voiceTurnGuardRef.current.endAnswer();
        playbackFinished = true;
        setIsSpeakingAnswer(false);
        setVoiceFinished(true);
        voiceAudioRef.current = null;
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
        clearVoiceEndWatchdog();
        voiceFailed = true;
        clearRevealTimers();
        revealStarted = false;
        voiceAudioRef.current = null;
        revealWithoutVoice();
      },
    });

    return () => {
      cancelled = true;
      voiceTurnGuardRef.current.endAnswer();
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      clearVoiceEndWatchdog();
      clearRevealTimers();
      clearAutoClose();
      setIsSpeakingAnswer(false);
      setVoicePlan(null);
      voiceAudioRef.current = null;
      revealWithoutVoiceRef.current = null;
      stopEmySpeech();
    };
  }, [answer, closeToPassive, responseStopped]);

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
      setState('input');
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
      if (safeImageBase64) {
        screenAnswerPendingRef.current = false;
        const imagePayload = {
          userId: user.id,
          message: buildDesktopMascotPrompt(cleanQuestion || MASCOT_SCREEN_PROMPT, { hasScreen: true }),
          mode: 'mind',
          source: 'desktop_mascot',
          personalization: buildDesktopMascotPersonalization(),
          clientContext: {
            source: 'desktop_mascot',
            interface: 'floating_mascot',
            screenCapture: true,
          },
          targetGender: 'unknown',
          relationshipType: 'unknown',
          relationship_type: 'unknown',
          conversationHistory: buildConversationHistory(nextMessages),
          recentMessages: buildConversationHistory(nextMessages),
          imageBase64: safeImageBase64,
        };

        let responseText = '';
        let resolvedMode = 'mind';
        try {
          const orchestrated = await emyApi.functions.invoke('emy-orchestrator', {
            message: cleanQuestion || MASCOT_SCREEN_PROMPT,
            capability: 'vision',
            imageBase64: safeImageBase64,
            conversationHistory: buildConversationHistory(nextMessages),
          }, {
            signal,
            timeoutMs: MASCOT_SCREEN_ANALYSIS_TIMEOUT_MS,
          });
          assertMascotRequestActive(signal);
          responseText = String(orchestrated?.data?.text || orchestrated?.data?.message || '').trim();
          if (!responseText) throw Object.assign(new Error('orchestrator_vision_empty'), { code: 'orchestrator_vision_empty' });
        } catch (orchestratorFailure) {
          assertMascotRequestActive(signal);
          try {
            const chatResponse = await emyApi.functions.invoke('emyChat', imagePayload, {
              signal,
              timeoutMs: MASCOT_SCREEN_ANALYSIS_TIMEOUT_MS,
            });
            assertMascotRequestActive(signal);
            responseText = getMessageText(chatResponse?.data);
            resolvedMode = chatResponse?.data?.resolvedMode || 'mind';
            if (!responseText) throw Object.assign(new Error('image_chat_empty'), { code: 'image_chat_empty' });
          } catch (chatFailure) {
            assertMascotRequestActive(signal);
            const visionResponse = await emyApi.functions.invoke('emy-vision', {
              imageBase64: safeImageBase64,
              prompt: cleanQuestion || MASCOT_SCREEN_PROMPT,
            }, {
              signal,
              timeoutMs: MASCOT_SCREEN_ANALYSIS_TIMEOUT_MS,
            });
            assertMascotRequestActive(signal);
            responseText = String(visionResponse?.data?.text || '').trim();
            if (!responseText) throw chatFailure || orchestratorFailure;
          }
        }

        const assistantMessage = {
          id: `mascot_assistant_${Date.now()}`,
          role: 'assistant',
          content: responseText,
          mode: resolvedMode,
        };
        setMessages((current) => [...current, assistantMessage]);
        setVoiceSyncAssistantId('');
        setVoiceAssistantBubble('');
        screenAnswerPendingRef.current = true;
        setAnswer(responseText);
        setState('answer');
        return { ok: true, screen: true };
      }

      let syncedResult = null;
      try {
        syncedResult = await sendQuestionThroughMainApp(
          api,
          cleanQuestion,
          null,
          { requestId: request.id, signal },
        );
      } catch (bridgeFailure) {
        assertMascotRequestActive(signal);
        const bridgeCode = String(bridgeFailure?.code || '');
        if (!['main_chat_busy', 'main_chat_timeout', 'main_chat_failed'].includes(bridgeCode)) {
          throw bridgeFailure;
        }
        console.warn('[emy-mascot] main app bridge unavailable; using direct backend', {
          code: bridgeCode,
          requestId: request.id,
        });
      }
      assertMascotRequestActive(signal);
      if (syncedResult?.answer) {
        const assistantMessage = {
          id: syncedResult.assistantMessageId || `mascot_assistant_${Date.now()}`,
          role: 'assistant',
          content: syncedResult.answer,
          mode: syncedResult.mode || 'mind',
        };

        setMessages((current) => [...current, assistantMessage]);
        setVoiceSyncAssistantId(String(syncedResult.assistantMessageId || assistantMessage.id || ''));
        setVoiceAssistantBubble('');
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

      const response = await emyApi.functions.invoke('emyChat', payload, {
        signal,
        ...(safeImageBase64 ? { timeoutMs: MASCOT_SCREEN_ANALYSIS_TIMEOUT_MS } : {}),
      });
      assertMascotRequestActive(signal);
      const responseText = getMessageText(response?.data) || 'Estou aqui. Me pergunta de novo de um jeitinho diferente?';
      const assistantMessage = {
        id: `mascot_assistant_${Date.now()}`,
        role: 'assistant',
        content: responseText,
        mode: response?.data?.resolvedMode || 'mind',
      };

      setMessages((current) => [...current, assistantMessage]);
      setVoiceSyncAssistantId('');
      setVoiceAssistantBubble('');
      setAnswer(responseText);
      setState('answer');
    } catch (failure) {
      if (safeImageBase64) screenAnswerPendingRef.current = false;
      if (signal.aborted || activeRequestRef.current !== request) return;
      const recovery = getMascotSendFailure(failure, { voiceActive: microphone.enabled, hasImage: Boolean(safeImageBase64) });
      const visionDiagnostic = safeImageBase64
        ? ` [${String(failure?.code || recovery.type || 'vision_error')}${Number.isInteger(failure?.status) ? ` HTTP ${failure.status}` : ''}]`
        : '';
      setError(`${recovery.message}${visionDiagnostic}`);
      setQuestion(cleanQuestion);
      setState(recovery.state);
      setVoiceFinished(true);
      // No raw error, payload, token, screenshot or transcript is logged.
      console.warn('[emy-mascot] response failed', {
        type: recovery.type,
        status: Number.isInteger(failure?.status) ? failure.status : null,
        requestId: request.id,
      });
      if (recovery.focusInput) window.setTimeout(() => inputRef.current?.focus(), 60);
    } finally {
      if (activeRequestRef.current === request) activeRequestRef.current = null;
    }
  }, [api, beginRequest, isAuthenticated, messages, microphone.enabled, state, user?.id]);

  const runMascotResearch = useCallback(async (text) => {
    const cleanQuestion = String(text || '').trim();
    if (!cleanQuestion) return;
    if (!isAuthenticated || !user?.id) {
      setError('Entre na sua conta da Emy no app principal para pesquisar.');
      return;
    }

    const userMessage = {
      id: `mascot_user_${Date.now()}`,
      role: 'user',
      content: cleanQuestion,
      mode: 'mind',
    };
    const nextMessages = [...messages, userMessage];
    const request = beginRequest();
    const signal = request.controller.signal;

    setMessages(nextMessages);
    setQuestion('');
    setAnswer('');
    setDisplayedAnswer('');
    setError('');
    setState('processing');

    try {
      const response = await emyApi.functions.invoke('emy-orchestrator', {
        message: cleanQuestion,
        forceResearch: true,
        capability: 'research',
        conversationHistory: buildConversationHistory(nextMessages),
      }, { signal });
      assertMascotRequestActive(signal);
      const responseText = String(response?.data?.text || response?.data?.message || '').trim();
      if (!responseText) throw Object.assign(new Error('research_empty'), { code: 'research_empty' });

      setMessages((current) => [...current, {
        id: `mascot_assistant_${Date.now()}`,
        role: 'assistant',
        content: responseText,
        mode: 'mind',
        researchSources: Array.isArray(response?.data?.sources) ? response.data.sources : [],
      }]);
      setVoiceAssistantBubble('');
      researchAnswerPendingRef.current = true;
      setVoiceFinished(false);
      setAnswer(responseText);
      setState('answer');
    } catch (failure) {
      researchAnswerPendingRef.current = false;
      if (signal.aborted || activeRequestRef.current !== request) return;
      setError(`Não consegui pesquisar agora. [${String(failure?.code || 'research_failed')}]`);
      setState('passive');
      setVoiceFinished(true);
    } finally {
      if (activeRequestRef.current === request) activeRequestRef.current = null;
    }
  }, [beginRequest, isAuthenticated, messages, user?.id]);
  researchRequestRef.current = runMascotResearch;

  const sendQuestion = useCallback(() => {
    const text = String(question || '').trim();
    if (!text) return;

    const queuedTurn = {
      text,
      screen: isExplicitScreenRequest(text),
    };

    if (
      !voiceFinishedRef.current ||
      stateRef.current === 'processing' ||
      Boolean(activeRequestRef.current)
    ) {
      queuedTypedQuestionsRef.current.push(queuedTurn);
      setQuestion('');
      setInputOverlayOpen(false);
      return;
    }

    if (queuedTurn.screen) {
      inspectScreenRef.current?.(text);
      return;
    }

    sendMascotMessage(text);
  }, [question, sendMascotMessage]);

  useEffect(() => {
    if (
      !voiceFinished ||
      state === 'processing' ||
      state === 'answer' ||
      activeRequestRef.current ||
      queuedTypedQuestionsRef.current.length === 0
    ) {
      return undefined;
    }

    const nextTurn = queuedTypedQuestionsRef.current.shift();
    if (!nextTurn?.text) return undefined;

    const timer = window.setTimeout(() => {
      if (nextTurn.screen) {
        inspectScreenRef.current?.(nextTurn.text);
      } else {
        sendMascotMessage(nextTurn.text);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [sendMascotMessage, state, voiceFinished]);

  const inspectScreen = useCallback(async (spokenPrompt = MASCOT_SCREEN_PROMPT) => {

    if (!isAuthenticated || !user?.id) {
      setError('Entre na sua conta da Emy no app principal para usar o mascote.');
      setState('input');
      return;
    }

    const request = beginRequest();
    const signal = request.controller.signal;
    setQuestion('');
    setAnswer('');
    setDisplayedAnswer('');
    setError('');
    setState('processing');

    try {
      const capture = await withMascotTimeout(
        captureDesktopForMascot(),
        MASCOT_SCREEN_CAPTURE_TIMEOUT_MS,
        'screen_capture_timeout',
      );
      assertMascotRequestActive(signal);
      const rawImageBase64 = String(capture?.imageBase64 || '').trim();
      if (!rawImageBase64) throw new Error('screen_capture_failed');

      const imageBase64 = await withMascotTimeout(
        compressMascotScreenImage(rawImageBase64),
        5000,
        'screen_compress_timeout',
      );
      assertMascotRequestActive(signal);
      if (!imageBase64) throw new Error('screen_compress_failed');
      if (imageBase64.length > 950_000) {
        throw Object.assign(new Error('screen_image_too_large'), { code: 'screen_image_too_large' });
      }

      await withMascotTimeout(
        sendMascotMessage(
          spokenPrompt,
          { imageBase64 },
          { allowWhileProcessing: true, request },
        ),
        MASCOT_SCREEN_ANALYSIS_TIMEOUT_MS,
        'screen_analysis_timeout',
      );
    } catch (failure) {
      const timedOut = ['screen_capture_timeout', 'screen_compress_timeout', 'screen_analysis_timeout'].includes(failure?.code);
      if (!timedOut && (request.controller.signal.aborted || activeRequestRef.current !== request)) return;
      if (timedOut && !request.controller.signal.aborted) request.controller.abort();
      if (timedOut) {
        setError('Demorou demais para analisar a tela. Tente pedir de novo.');
        setQuestion(spokenPrompt);
        setState(microphone.enabled ? 'passive' : 'input');
        setVoiceFinished(true);
        return;
      }
      const recovery = getMascotSendFailure(failure, { voiceActive: microphone.enabled, hasImage: true });
      const stageCode = String(failure?.code || recovery.type || 'screen_request_failed');
      const stageStatus = Number.isInteger(failure?.status) ? ` HTTP ${failure.status}` : '';
      setError(`${recovery.message} [${stageCode}${stageStatus}]`);
      setQuestion(spokenPrompt);
      setState(recovery.state);
      setVoiceFinished(true);
      console.warn('[emy-mascot] screen request failed', { type: recovery.type, requestId: request.id });
      if (recovery.focusInput) window.setTimeout(() => inputRef.current?.focus(), 60);
    } finally {
      if (activeRequestRef.current === request) activeRequestRef.current = null;
    }
  }, [beginRequest, isAuthenticated, microphone.enabled, sendMascotMessage, user?.id]);
  inspectScreenRef.current = inspectScreen;

  spokenSubmitRef.current = (text) => {
    const finalText = String(text || '').trim();
    // Preview filtering alone is insufficient: only accepted final speech may send.
    if (!finalText || voiceTurnGuardRef.current.isEcho(finalText, { final: true })) return;

    // If Emy is still generating, or the answer exists but audio has not actually
    // started yet, keep this new spoken turn queued. Never erase the pending answer.
    if (typeof stateRef !== 'undefined') {
      const currentState = stateRef.current;
      const speakingNow = typeof isSpeakingAnswerRef !== 'undefined'
        ? Boolean(isSpeakingAnswerRef.current)
        : false;
      if (currentState === 'processing' || (currentState === 'answer' && !speakingNow)) {
        if (typeof queuedTypedQuestionsRef !== 'undefined') {
          queuedTypedQuestionsRef.current.push({
            text: finalText,
            screen: isExplicitScreenRequest(finalText),
            source: 'voice',
          });
        }
        setVoiceUserBubble(finalText);
        setVoiceUserBubbleFading(false);
        return;
      }
    }
    setVoiceUserBubble(finalText);
    setVoiceUserBubbleFading(false);
    api?.eventApi?.emit(DESKTOP_MASCOT_VOICE_PREVIEW_EVENT, {
      text: finalText,
      listening: false,
      final: true,
      source: 'desktop_mascot',
    }).catch(() => {});

    if (interruptionAckPendingRef.current) {
      interruptionAckPendingRef.current = false;
      const ack = MASCOT_INTERRUPT_ACKS[
        interruptionAckIndexRef.current % MASCOT_INTERRUPT_ACKS.length
      ];
      interruptionAckIndexRef.current += 1;
      interruptAckActiveRef.current = true;
      setInterruptAckActive(true);
      let finished = false;
      const finishAck = () => {
        if (finished) return;
        finished = true;
        interruptAckActiveRef.current = false;
        setInterruptAckActive(false);
      };
      const started = speakEmyQuickAck(ack, { onEnd: finishAck, onError: finishAck });
      if (!started) finishAck();
      else window.setTimeout(finishAck, 1600);
    }

    return isExplicitScreenRequest(finalText)
      ? inspectScreen(finalText)
      : sendMascotMessage(finalText, null, { allowWhileProcessing: true });
  };

  const handleInputKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (inputOverlayOpen) {
        setInputOverlayOpen(false);
        setQuestion('');
        return;
      }
      closeToPassive();
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendQuestion();
    }
  };

  const handleCharacterPointerMove = (event) => {
    const rootBounds = getMascotInteractionBounds(rootRef.current);
    if (!rootBounds) return;

    const localX = event.clientX - rootBounds.left;
    const localY = event.clientY - rootBounds.top;
    event.currentTarget.style.cursor = isPointInsideMascotDragArea(localX, localY, rootBounds)
      ? 'grab'
      : 'default';
  };

  const handleCharacterPointerDown = async (event) => {
    if (event.button !== 0 || event.target?.closest?.('[data-mascot-interactive="true"]')) return;
    if (!api) return;

    const rootBounds = getMascotInteractionBounds(rootRef.current);
    if (!rootBounds) return;

    const localX = event.clientX - rootBounds.left;
    const localY = event.clientY - rootBounds.top;
    if (!isPointInsideMascotDragArea(localX, localY, rootBounds)) return;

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
    if (!getMascotClickRegion(event, rootRef.current)) return;
    if (inputOverlayOpen) {
      setInputOverlayOpen(false);
      setQuestion('');
      return;
    }
    if (state === 'input') {
      closeToPassive();
      return;
    }
    openInput();
  };

  return (
    <div ref={rootRef} className="emy-desktop-mascot-root">
      <AnimatePresence>
        {visibleVoiceBubbles && (
          <motion.div
            key="mascot-voice-bubbles"
            className="emy-mascot-voice-bubbles"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <AnimatePresence initial={false}>
              {voiceBubbleMode && voiceAssistantBubble && (
                <motion.div
                  key="assistant-voice-bubble"
                  className="emy-mascot-voice-bubble emy-mascot-voice-bubble--assistant"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span>{voiceAssistantBubble}</span>
                  {!responseStopped && answer && voiceAssistantBubble.length < answer.length && (
                    <motion.span
                      aria-hidden="true"
                      className="emy-mascot-answer-caret"
                      animate={prefersMascotReducedMotion() ? undefined : { opacity: [0.25, 1, 0.25] }}
                      transition={{ duration: 0.72, repeat: Infinity }}
                    />
                  )}
                  <AiContentReportButton
                    messageText={voiceAssistantBubble}
                    messageId={voiceSyncAssistantId || null}
                    mode="mind"
                    source="desktop_mascot_voice"
                    compact
                  />
                </motion.div>
              )}
              {voiceUserBubble && (
                <motion.div
                  key="user-voice-bubble"
                  className="emy-mascot-voice-bubble emy-mascot-voice-bubble--user"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={voiceUserBubbleFading
                    ? { opacity: 0, y: -8, scale: 0.985 }
                    : { opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.985 }}
                  transition={{ duration: voiceUserBubbleFading ? 0.76 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  {voiceUserBubble}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {visiblePanel && (
          <motion.div
            key="mascot-panel"
            data-mascot-interactive="true"
            className={`emy-mascot-panel emy-mascot-panel--${panelPlacement} emy-mascot-panel--${panelMode}${microphone.enabled ? ' emy-mascot-panel--microphone-active' : ''}${inputOverlayOpen && panelMode === 'answer' ? ' emy-mascot-panel--stacked-answer' : ''}`}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={adaptivePanelStyle}
            data-panel-mode={panelMode}
            onClick={panelMode === 'answer' ? closeToPassive : undefined}
          >
            {panelMode === 'voice' && (
              <p className="emy-mascot-voice-status" role="status">
                {microphone.transcript}
              </p>
            )}

            {state === 'input' && (
              <div className={`emy-mascot-input-wrapper${inputLayout.showSend ? ' emy-mascot-input-wrapper--with-send' : ''}${inputLayout.sendExternal ? ' emy-mascot-input-wrapper--send-external' : ''}`}>
                <textarea
                  ref={inputRef}
                  value={question}
                  onChange={handleQuestionChange}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Digite..."
                  aria-label="Pergunte para a Emy"
                  rows={1}
                  className="emy-mascot-input"
                />
                {inputLayout.showSend && (
                  <button className="emy-mascot-send" type="button" aria-label="Enviar" disabled={!question.trim()} onClick={sendQuestion}>
                    <Send size={17} />
                  </button>
                )}
                {error && <p className="emy-mascot-error">{error}</p>}
              </div>
            )}

            {panelMode === 'processing' && (
              <div className="emy-mascot-processing" aria-label="Emy pensando">
                <Loader2 size={17} className="emy-mascot-spin" />
              </div>
            )}

            {panelMode === 'answer' && (
              <div>
                <p ref={answerRef} className="emy-mascot-answer" aria-live="polite">
                  {displayedAnswer}
                  {!responseStopped && answer && displayedAnswer.length < answer.length && (
                    <motion.span
                      aria-hidden="true"
                      className="emy-mascot-answer-caret"
                      animate={prefersMascotReducedMotion() ? undefined : { opacity: [0.25, 1, 0.25] }}
                      transition={{ duration: 0.72, repeat: Infinity }}
                    />
                  )}
                </p>
                {displayedAnswer && (
                  <AiContentReportButton
                    messageText={displayedAnswer}
                    messageId={voiceSyncAssistantId || null}
                    mode="mind"
                    source="desktop_mascot"
                    compact
                  />
                )}
              </div>
            )}

          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {inputOverlayOpen && (state === 'answer' || microphone.enabled) && (
          <motion.div
            ref={inputOverlayRef}
            key="mascot-input-overlay"
            data-mascot-interactive="true"
            className="emy-mascot-panel emy-mascot-panel--input emy-mascot-panel--input-overlay"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{
              width: `${inputLayout.width}px`,
              left: `calc(50% - ${inputLayout.width / 2}px)`,
            }}
          >
            <div className={`emy-mascot-input-wrapper${inputLayout.showSend ? ' emy-mascot-input-wrapper--with-send' : ''}${inputLayout.sendExternal ? ' emy-mascot-input-wrapper--send-external' : ''}`}>
              <textarea
                ref={inputRef}
                value={question}
                onChange={handleQuestionChange}
                onKeyDown={handleInputKeyDown}
                placeholder="Digite..."
                aria-label="Pergunte para a Emy"
                rows={1}
                className="emy-mascot-input"
              />
              {inputLayout.showSend && (
                <button
                  className="emy-mascot-send"
                  type="button"
                  aria-label="Enviar"
                  disabled={!question.trim()}
                  onClick={sendQuestion}
                >
                  <Send size={17} />
                </button>
              )}
              {error && <p className="emy-mascot-error">{error}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

            {!microphone.enabled && (state === 'processing' || state === 'answer') && !responseStopped
              && (state === 'processing' || isSpeakingAnswer || displayedAnswer.length < answer.length) && (
              <button
                type="button"
                data-mascot-interactive="true"
                className="emy-mascot-response-control emy-mascot-response-control--stop"
                aria-label="Parar resposta"
                title="Parar resposta"
                onClick={stopResponse}
              >
                <Square size={13} fill="currentColor" />
              </button>
            )}

      {microphone.enabled && state !== 'input' && !inputOverlayOpen && (
        <button
          type="button"
          data-mascot-interactive="true"
          className="emy-mascot-response-control emy-mascot-response-control--type"
          aria-label="Digitar"
          title="Digitar"
          onClick={(event) => {
            event.stopPropagation();
            void openInput();
          }}
        >
          <Keyboard size={16} />
        </button>
      )}

      {microphone.enabled && (
        <button
          type="button"
          data-mascot-interactive="true"
          className="emy-mascot-response-control emy-mascot-response-control--hangup"
          aria-label="Encerrar chamada"
          title="Encerrar chamada"
          onClick={async (event) => {
            event.stopPropagation();
            await disableMicrophone();
            await hideDesktopMascot();
          }}
        >
          <PhoneOff size={17} />
        </button>
      )}

      <button
        type="button"
        data-mascot-interactive="true"
        className="emy-mascot-response-control emy-mascot-response-control--sound"
        aria-label={voiceMuted ? 'Ativar voz' : 'Silenciar voz'}
        title={voiceMuted ? 'Ativar voz' : 'Silenciar voz'}
        aria-pressed={voiceMuted}
        onClick={toggleVoiceMuted}
      >
        {voiceMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>

      <button
          type="button"
          data-mascot-interactive="true"
          className="emy-mascot-response-control emy-mascot-response-control--microphone"
          aria-label={microphoneLabel}
          title={microphoneLabel}
          aria-pressed={microphone.enabled}
          aria-describedby={microphoneNotice || microphoneReconnecting ? 'mascot-microphone-notice' : undefined}
          data-status={microphone.status}
          onClick={toggleMicrophone}
        >
          {microphone.enabled ? <Mic size={16} /> : <MicOff size={17} />}
      </button>
      {microphoneNotice && (
        <div
          id="mascot-microphone-notice"
          className="emy-mascot-microphone-notice"
          role="alert"
        >
          {microphoneNotice}
        </div>
      )}

      <div
        className="emy-mascot-character"
        onPointerMove={handleCharacterPointerMove}
        onPointerLeave={(event) => { event.currentTarget.style.cursor = 'default'; }}
        onPointerDown={handleCharacterPointerDown}
        onClick={handleCharacterClick}
      >
        <div
          className={`emy-mascot-character-model${mascotBored ? ' emy-mascot-character-model--bored' : ''}`}
        >
          <EmyLive2DCharacter
            emyMode="mind"
            poseState={poseState}
            visualState={visualState}
            speaking={isSpeakingAnswer && !voiceFinished}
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
