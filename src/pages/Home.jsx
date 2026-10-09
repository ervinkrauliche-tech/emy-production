import '@/components/emy/EmyRefinementPanel.css';
import { chatMessageFontSize } from '@/utils/chatAppearance';
import { buildEmySceneConversationTurns, isEmyCallTranscript } from '@/components/emy/emySceneConversation.js';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { emyApi } from '@/api/emyBackendClient';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';

import ChatInput from '@/components/emy/ChatInput';
import ChatHeader from '@/components/emy/ChatHeader';
import ChatBubble from '@/components/emy/ChatBubble';
import SideMenu from '@/components/emy/SideMenu';
import LimitReachedModal from '@/components/emy/LimitReachedModal';
import SubscriptionOverlay from '@/components/emy/SubscriptionOverlay';
import ConversationTitleHeader, { SparksFirstThinkingIndicator } from '@/components/emy/ConversationTitleHeader';
import { buildFrontendSparkFallbackOptions as buildSparkFallback } from '@/utils/sparkFallbackOptions';
import { detectUserIntent } from '@/utils/detectUserIntent';
import { getSafeChatErrorMessage } from '@/utils/emyErrorMessages';
import { generateTitle as generateTitleFn } from '@/utils/generateTitle';
import { useAdaptiveSparksSend } from '@/hooks/useAdaptiveSparksSend';
import { useEmyMemories } from '@/hooks/useEmyMemories';
import { useEmyMemoryPolicy } from '@/hooks/useEmyMemoryPolicy';
import { buildMemoryRequest } from '@/utils/emyMemoryPolicy';
import { useRefineWithEmy } from '@/hooks/useRefineWithEmy';
import { useModeSelect as _useModeSelect } from '@/hooks/useModeSelect';
import { getMindAutomaticActionPayload as _extGetMindAction, isMindConversationPlanRequest as _extIsMindPlan, buildMindConversationPlanPayload as _extBuildMindPlan } from '@/utils/mindActionPayloads';
import { getLocalArchivedConversationIds as _getLocalArchived, isConversationArchived as _isConvArchived, normalizeConversationTitle } from '@/utils/conversationUtils';
import {
  EMY_PERSONALIZATION_STORAGE_KEY,
  DEFAULT_EMY_PERSONALIZATION,
  normalizeEmyPersonalization,
  buildEmyPersonalizationPayload,
  buildEmyPersonalizationExtras,
} from '@/config/emyPersonalization';
import { createSendToEmy } from '@/hooks/useSendToEmy';
import { useEmyPerformance } from '@/hooks/useEmyPerformance';
import { useEmyIdleCycle } from '@/hooks/useEmyIdleCycle';
import { normalizeEmyBehavior, getEmyReadingGraceMs, resolveEmyGazeIntent } from '@/components/emy/emyBehavior';
import { createPageUrl } from '@/utils';
import { useAuth } from '@/lib/AuthContext';
import { applyLocalDevPlanOverride } from '@/utils/devPlanOverride';
import TitleEditModal from '@/components/emy/TitleEditModal';
import ChatBottomOverlay from '@/components/emy/ChatBottomOverlay';
import EmyDynamicDayBackground from '@/components/emy/EmyDynamicDayBackground';
import EmyLive2DCharacter from '@/components/emy/EmyLive2DCharacter';
import { useSceneReplyAlignment } from '@/hooks/useSceneReplyAlignment';
import {
  captureCurrentScreenForEmy,
  getDesktopMascotStatus,
  isDesktopMascotNativeRuntime,
  readDesktopMascotPreferences,
  subscribeDesktopMascotPreferences,
  subscribeDesktopMascotStatus,
} from '@/desktop/desktopMascotBridge';
import { isExplicitScreenRequest } from '@/desktop/mascotMicrophone';
import {
  buildDesktopMascotPersonalization,
  buildDesktopMascotPrompt,
  DESKTOP_MASCOT_CANCEL_EVENT,
  DESKTOP_MASCOT_ASSISTANT_REVEAL_EVENT,
  DESKTOP_MASCOT_VOICE_PREVIEW_EVENT,
  DESKTOP_MASCOT_LIVE_TURN_EVENT,
  DESKTOP_MASCOT_MIC_COMMAND_EVENT,
  DESKTOP_MASCOT_MIC_STATE_EVENT,
  DESKTOP_MASCOT_MIC_TRANSCRIPT_EVENT,
  DESKTOP_MASCOT_PUSH_ASSISTANT_EVENT,
  DESKTOP_MASCOT_PUSH_USER_EVENT,
  DESKTOP_MASCOT_BROADCAST_CHANNEL,
  DESKTOP_MASCOT_SEND_ACK_EVENT,
  DESKTOP_MASCOT_SEND_EVENT,
  DESKTOP_MASCOT_SEND_RESULT_EVENT,
} from '@/desktop/desktopMascotEvents';
import {
  EMY_DAY_STATE_UPDATE_MS,
  getActiveEmyDaySnapshot,
  getEmyDayStateConfig,
} from '@/components/emy/emyDayState';
import { emyLive2DModel } from '@/components/emy/emyLive2DModel';
import {
  EMY_GAZE_TARGETS,
  EMY_REACTION_EMOTIONS,
  resolveEmyReactionState,
} from '@/components/emy/emyReactionControllers';
import { speakEmy, stopEmySpeech } from '@/components/emy/emyVoice';
import { useMascotLiveVoice } from '@/desktop/useMascotLiveVoice';
import {
  createRecordedMascotRecognition,
  mascotAudioBlobToBase64,
} from '@/desktop/mascotRecordedRecognition';
import {
  createEmySpeechRecognition,
  getMicrophoneErrorMessage,
  requestMicrophoneAccess,
} from '@/components/emy/speechRecognition';
import { FolderOpen, Plus, X, Check, Menu, Search, Settings, MessageSquarePlus, UserRound, Heart, ClipboardCheck, ShieldAlert, CalendarCheck, Clock3, Copy, Library, Crown, TrendingUp, Sparkles, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Brain, MessageCircle, Send, Share2, AtSign, RefreshCw, Image as ImageIcon, HelpCircle, Compass, Smile, MessageSquareText, Mic, MicOff, PhoneOff, Volume2, VolumeX, Keyboard } from 'lucide-react';

// Foreground rooms keep transparent windows over the existing sky layer.
// Period selection remains in emyDayState.js, using the device local clock.
const EMY_SCENE_ROOM_BACKGROUNDS = {
  morning: '/emy/scenes/room-v2/room-morning.webp',
  afternoon: '/emy/scenes/room-v2/room-afternoon.webp',
  night: '/emy/scenes/room-v2/room-night.webp',
};
const EMY_SCENE_ROOM_FLOORS = {
  morning: '/emy/scenes/room-v2/floor-morning.webp',
  afternoon: '/emy/scenes/room-v2/floor-afternoon.webp',
  night: '/emy/scenes/room-v2/floor-night.webp',
};

const SCENE_GAZE_RETURN_MS = {
  [EMY_GAZE_TARGETS.RIGHT_PANEL]: 920,
  [EMY_GAZE_TARGETS.INPUT]: 1040,
  [EMY_GAZE_TARGETS.IMAGE]: 1180,
  [EMY_GAZE_TARGETS.LEFT_MENU]: 760,
};

const VOICE_CALL_STATES = {
  IDLE: 'idle',
  LISTENING: 'listening',
  PROCESSING: 'processing',
  SPEAKING: 'speaking',
  MUTED: 'muted',
};

const MOBILE_LIVE_VOICE_INSTRUCTIONS =
  'Mantenha a identidade da Emy: voz macia, próxima e brasileira; soe como uma amiga jovem-adulta falando perto, não como assistente genérica. Fale numa cadência calma e natural, aproximadamente 145 a 155 palavras por minuto. Não acelere respostas curtas, não atropele palavras e não comprima sílabas. Use emoção natural, pequenas risadas, hm pensativo, suspiro leve ou surpresa curta quando fizer sentido, sem exagerar. Esta é uma ligação por voz no celular: converse de forma fluida, responda diretamente ao que o usuário disser e não mencione transcrição, microfone, modelo ou sistema.';

const EMY_SCENE_HISTORY_TITLE_STYLES = {
  morning: {
    color: '#5E4318',
    textShadow: '0 1px 0 rgba(255,244,214,0.82), 0 3px 14px rgba(255,255,255,0.48)',
  },
  afternoon: {
    color: '#172033',
    textShadow: '0 1px 0 rgba(255,255,255,0.72), 0 3px 16px rgba(255,255,255,0.34)',
  },
  night: {
    color: 'rgba(247,248,252,0.94)',
    textShadow: '0 3px 16px rgba(0,0,0,0.58), 0 0 18px rgba(167,139,250,0.18)',
  },
};

const SCENE_HISTORY_OPEN_THRESHOLD = 0.58;
const SCENE_HISTORY_ACTION_FADE_PROGRESS = 0.30;
const SHOW_EMY_SCENE_CHARACTER = true;
const SCENE_MOBILE_LAYOUT_QUERY = '(max-width: 767px)';
const SCENE_COMPACT_DESKTOP_LAYOUT_QUERY = '(min-width: 768px) and (max-height: 820px)';
const SCENE_INTRO_MESSAGES = [
  {
    id: 'default',
    text: 'O que vamos fazer?',
    subtitle: 'Escolha uma opção ou fale comigo.',
    chunks: ['O que', 'O que vamos', 'O que vamos fazer?'],
    pose: 'explaining',
  },
];
const SCENE_INTRO_START_DELAY_MS = 320;
const SCENE_INTRO_CHUNK_DELAY_MS = 430;
const SCENE_INTRO_SUBTITLE_DELAY_MS = 260;
const SCENE_INITIAL_PRIMARY_ACTION_IDS = new Set([
  'reply_message',
  'default_start',
  'default_continue',
]);
const SCENE_INITIAL_TONE_ACTION_IDS = new Set([
  'delicate_message',
  'other_communication',
]);
const EMY_CHAT_LAYOUT = {
  centered: {
    mode: 'centered',
    transform: 'translate3d(clamp(-18px, -3vw, -8px), 0, 0) scale(1.08)',
    width: 'min(98vw, 440px)',
    height: 'clamp(410px, 72vh, 760px)',
    bottom: 'calc(var(--emy-safe-bottom) - 28px)',
    messageLift: {
      withHistory: '-21vh',
      withoutHistory: '-23vh',
    },
    recentHistoryLift: '2vh',
  },
  options: {
    mode: 'options',
    transform: 'translate3d(clamp(-128px, -22vw, -74px), 0, 0) scale(0.86)',
    width: 'min(98vw, 440px)',
    height: 'clamp(410px, 72vh, 760px)',
    bottom: 'calc(var(--emy-safe-bottom) - 28px)',
    messageLift: {
      withHistory: '1vh',
      withoutHistory: '-1vh',
    },
    recentHistoryLift: '0vh',
  },
};
const EMY_DESKTOP_CHARACTER_LAYOUT = {
  centered: {
    mode: 'desktop-centered',
    transform: 'translate3d(clamp(-210px, -16vw, -150px), 0, 0) scale(0.92)',
    width: 'min(34vw, 400px)',
    height: 'clamp(460px, 76dvh, 820px)',
    bottom: 'calc(var(--emy-safe-bottom) + 30px)',
  },
  options: {
    mode: 'desktop-options',
    transform: 'translate3d(clamp(-238px, -18vw, -170px), 0, 0) scale(0.84)',
    width: 'min(34vw, 400px)',
    height: 'clamp(460px, 76dvh, 820px)',
    bottom: 'calc(var(--emy-safe-bottom) + 44px)',
  },
  compactCentered: {
    mode: 'desktop-centered-compact',
    transform: 'translate3d(clamp(-132px, -10vw, -82px), 0, 0) scale(0.78)',
    width: 'min(28vw, 320px)',
    height: 'clamp(360px, 66dvh, 540px)',
    bottom: 'calc(var(--emy-safe-bottom) + 18px)',
  },
  compactOptions: {
    mode: 'desktop-options-compact',
    transform: 'translate3d(clamp(-146px, -11vw, -92px), 0, 0) scale(0.72)',
    width: 'min(28vw, 320px)',
    height: 'clamp(360px, 66dvh, 540px)',
    bottom: 'calc(var(--emy-safe-bottom) + 22px)',
  },
};
const EMY_CHAT_LAYOUT_EASING = 'cubic-bezier(0.22, 0.8, 0.25, 1)';
const AFTERNOON_EMY_POSES = [
  { id: 'default', label: 'Normal' },
  { id: 'thinking', label: 'Pensando' },
  { id: 'idea', label: 'Ideia' },
  { id: 'explaining', label: 'Explicando' },
  { id: 'waving', label: 'Tchauzinho' },
];

const clampSceneHistoryProgress = (value) => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
};

const EMY_HISTORY_FINGER_GAZE_EVENT = 'emy:history-finger-gaze';

function emitSceneHistoryFingerGaze(detail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EMY_HISTORY_FINGER_GAZE_EVENT, { detail }));
}

const DESKTOP_CENTERED_START_STYLE = {
  width: '100%',
  maxWidth: 760,
  marginLeft: 'auto',
  marginRight: 'auto',
};

const CHAT_TOP_SPACE = 98;
const CHAT_EMPTY_TOP_SPACE = 0;
const CHAT_BOTTOM_SPACE = 82;
const CHAT_BOTTOM_SPACE_SPARKS = 70;
const EMY_SIGNUP_WELCOME_PENDING_KEY = 'emy_signup_welcome_pending';
const EMY_SIGNUP_WELCOME_USER_PREFIX = 'emy_signup_welcome_pending:';
const EMY_SIGNUP_WELCOME_SEEN_PREFIX = 'emy_signup_welcome_seen:';
const SIGNUP_WELCOME_RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;

const SIGNUP_WELCOME_ACTIONS = [
  {
    id: 'responder',
    label: 'Responder',
    subtitle: 'Ela mandou algo',
    prompt: 'Me ajuda a responder alguém de um jeito natural e interessante.',
  },
  {
    id: 'puxar_assunto',
    label: 'Começar',
    subtitle: 'Puxar assunto',
    prompt: 'Me dá ideias para puxar assunto de um jeito natural.',
  },
  {
    id: 'continuar',
    label: 'Continuar',
    subtitle: 'Manter papo',
    prompt: 'Me ajuda a continuar essa conversa de forma natural.',
  },
  {
    id: 'flertar',
    label: 'Flertar',
    subtitle: 'Leve e sutil',
    prompt: 'Me dá mensagens para flertar de forma leve e sem forçar.',
  },
];

function createSceneSparkRefinement(id, label, instruction, shortLabel = '') {
  return {
    id,
    label,
    shortLabel: shortLabel || label,
    color: '#C4B5FD',
    instruction,
  };
}

const SCENE_SPARK_REFINEMENT_GROUPS = {
  general: [
    createSceneSparkRefinement('mais_natural', 'Mais natural', 'reescreva de um jeito mais natural, brasileiro e de WhatsApp, mantendo a intencao principal', 'Natural'),
    createSceneSparkRefinement('mais_curta', 'Mais curta', 'encurte mantendo o sentido, a intencao e o ritmo natural da mensagem', 'Curta'),
    createSceneSparkRefinement('mais_direta', 'Mais direta', 'deixe mais direta, clara e sem rodeios, sem ficar seca demais', 'Direta'),
    createSceneSparkRefinement('mais_leve', 'Mais leve', 'deixe mais leve, casual e facil de responder, sem parecer forcado', 'Leve'),
  ],
  romantic: [
    createSceneSparkRefinement('mais_natural', 'Mais natural', 'reescreva de um jeito mais natural, brasileiro e de WhatsApp, mantendo a intencao principal', 'Natural'),
    createSceneSparkRefinement('mais_curta', 'Mais curta', 'encurte mantendo o sentido, a intencao e o ritmo natural da mensagem', 'Curta'),
    createSceneSparkRefinement('mais_flertando', 'Mais flertando', 'deixe com flerte leve e natural, sem cantada pronta e sem exagerar', 'Flertando'),
    createSceneSparkRefinement('mais_ousada', 'Mais ousada', 'deixe mais ousada, mas ainda natural, respeitosa e sem parecer declaracao pesada', 'Ousada'),
    createSceneSparkRefinement('mais_carinhosa', 'Mais carinhosa', 'deixe mais carinhosa e proxima, sem ficar melosa ou intensa demais', 'Carinhosa'),
    createSceneSparkRefinement('mais_sutil', 'Mais sutil', 'deixe mais sutil, deixando espaco para a outra pessoa responder', 'Sutil'),
  ],
  friendship: [
    createSceneSparkRefinement('mais_natural', 'Mais natural', 'reescreva de um jeito mais natural, brasileiro e de WhatsApp, mantendo a intencao principal', 'Natural'),
    createSceneSparkRefinement('mais_curta', 'Mais curta', 'encurte mantendo o sentido, a intencao e o ritmo natural da mensagem', 'Curta'),
    createSceneSparkRefinement('mais_engracada', 'Mais engraçada', 'deixe mais engraçada e leve, com humor brasileiro natural, sem forcar piada', 'Engraçada'),
    createSceneSparkRefinement('mais_direta', 'Mais direta', 'deixe mais direta, clara e sem rodeios, sem ficar seca demais', 'Direta'),
    createSceneSparkRefinement('mais_leve', 'Mais leve', 'deixe mais leve, casual e facil de responder, sem parecer forcado', 'Leve'),
  ],
  professional: [
    createSceneSparkRefinement('mais_profissional', 'Mais profissional', 'deixe mais profissional, educada e objetiva, sem soar fria', 'Profissional'),
    createSceneSparkRefinement('mais_objetiva', 'Mais objetiva', 'deixe mais objetiva e clara, mantendo respeito e contexto', 'Objetiva'),
    createSceneSparkRefinement('mais_curta', 'Mais curta', 'encurte mantendo o sentido, a intencao e o tom profissional', 'Curta'),
    createSceneSparkRefinement('mais_diplomatica', 'Mais diplomática', 'deixe mais diplomatica, cuidadosa e boa para ambiente profissional', 'Diplomática'),
    createSceneSparkRefinement('mais_firme', 'Mais firme', 'deixe mais firme e clara, sem soar agressiva', 'Firme'),
  ],
  delicate: [
    createSceneSparkRefinement('mais_calma', 'Mais calma', 'deixe mais calma, sem pressa e sem tom acusatorio', 'Calma'),
    createSceneSparkRefinement('mais_empatica', 'Mais empática', 'deixe mais empatica, validando o outro sem perder o objetivo', 'Empática'),
    createSceneSparkRefinement('mais_firme', 'Mais firme', 'deixe mais firme e clara, sem soar agressiva', 'Firme'),
    createSceneSparkRefinement('mais_clara', 'Mais clara', 'deixe mais clara e facil de entender, sem aumentar o conflito', 'Clara'),
    createSceneSparkRefinement('menos_acusatoria', 'Menos acusatória', 'tire qualquer tom de acusacao e deixe a mensagem mais cuidadosa', 'Sem acusar'),
  ],
};

const SCENE_SPARK_REFINE_STYLES = SCENE_SPARK_REFINEMENT_GROUPS.general;

function createSignupWelcomeMessage(user, mode = 'sparks') {
  return {
    role: 'assistant',
    content:
      'Oi, bem-vindo à Emy.\nEu te ajudo a responder melhor, puxar assunto ou entender o que alguém quis dizer.\n\nEscolhe por onde quer começar.',
    options: [],
    welcomeActions: SIGNUP_WELCOME_ACTIONS,
    timestamp: new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    mode: mode || 'sparks',
    ownerUserId: user?.id || null,
    welcomeMessage: true,
  };
}

function getSafeErrorDetails(error) {
  return {
    message: error?.message,
    code: error?.code,
    status: error?.status,
    name: error?.name,
  };
}

function logDevError(label, error, level = 'error') {
  if (!import.meta.env.DEV) return;

  const logger = level === 'warn' ? console.warn : console.error;
  logger(label, getSafeErrorDetails(error));
}

function getSignupWelcomeKey(prefix, userId) {
  return `${prefix}${String(userId || '').trim()}`;
}

function getUserCreatedAtMs(user) {
  const raw =
    user?.created_at ||
    user?.createdAt ||
    user?.created_date ||
    user?.auth_user?.created_at ||
    null;
  const value = raw ? new Date(raw).getTime() : Number.NaN;

  return Number.isFinite(value) ? value : null;
}

function shouldShowSignupWelcome(user) {
  if (typeof window === 'undefined' || !user?.id) return false;

  const userId = String(user.id);
  const seenKey = getSignupWelcomeKey(EMY_SIGNUP_WELCOME_SEEN_PREFIX, userId);
  const pendingKey = getSignupWelcomeKey(EMY_SIGNUP_WELCOME_USER_PREFIX, userId);

  try {
    if (window.localStorage.getItem(seenKey) === '1') return false;
    if (window.sessionStorage.getItem(EMY_SIGNUP_WELCOME_PENDING_KEY) === '1') return true;
    if (window.localStorage.getItem(pendingKey)) return true;
  } catch {}

  const createdAtMs = getUserCreatedAtMs(user);
  if (!createdAtMs) return false;

  return Date.now() - createdAtMs >= 0 && Date.now() - createdAtMs <= SIGNUP_WELCOME_RECENT_WINDOW_MS;
}

function markSignupWelcomeConsumed(userId) {
  if (typeof window === 'undefined' || !userId) return;

  const userKey = getSignupWelcomeKey(EMY_SIGNUP_WELCOME_USER_PREFIX, userId);
  const seenKey = getSignupWelcomeKey(EMY_SIGNUP_WELCOME_SEEN_PREFIX, userId);

  try {
    window.sessionStorage.removeItem(EMY_SIGNUP_WELCOME_PENDING_KEY);
    window.localStorage.removeItem(userKey);
    window.localStorage.setItem(seenKey, '1');
  } catch {}
}

const LOCAL_DEFAULT_ADAPTIVE_SPARKS = [
  { id: 'reply_message', title: 'Responder', sceneTitle: 'Responder', subtitle: 'Mensagem recebida', tag: 'Recomendado', tagType: 'purple', recommended: true, prompt: 'Ajude o usuario a responder uma mensagem recebida. Se ele ainda nao enviou a mensagem ou contexto suficiente, peca esse contexto antes de criar respostas prontas.', topicId: 'reply', topicLabel: 'resposta', needsDetail: false },
  { id: 'default_start', title: 'Começar', sceneTitle: 'Começar', subtitle: 'Abrir conversa', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuario a comecar uma conversa com alguem. Se faltar saber quem e a pessoa, relacao, canal ou contexto, peca esse detalhe antes de criar mensagens.', topicId: 'default', topicLabel: 'conversa', needsDetail: false },
  { id: 'default_continue', title: 'Continuar', sceneTitle: 'Continuar', subtitle: 'Proximo caminho', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuario a continuar uma conversa. Se faltar a ultima fala ou o contexto do papo, peca isso antes de criar mensagens.', topicId: 'default', topicLabel: 'conversa', needsDetail: false },
  { id: 'delicate_message', title: 'Delicado', sceneTitle: 'Delicado', subtitle: 'Dizer com cuidado', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuario a dizer algo delicado, serio ou sensivel. Se faltar assunto, relacao ou objetivo, peca esse contexto antes de criar mensagens.', topicId: 'default', topicLabel: 'delicado', needsDetail: false },
  { id: 'other_communication', title: 'Outra', sceneTitle: 'Livre', subtitle: 'Situação livre', tag: '', tagType: '', recommended: false, prompt: 'Pergunte o que o usuario precisa comunicar e para quem, para depois ajudar a encontrar as palavras certas.', topicId: 'default', topicLabel: 'outra situacao', needsDetail: false },
];

const MAX_SCENE_SIDE_ACTIONS = 5;
const SCENE_INITIAL_ACTION_LABELS = {
  default_start: 'Criar',
  delicate_message: 'Suave',
  other_communication: 'Livre',
};
const SCENE_IDEA_POSE_LEAD_MS = 460;
const SCENE_RESPONSE_PRE_IDEA_HOLD_MS = 220;
const SCENE_IDEA_POSE_DURATION_MS = 2600;
const EMY_LOCAL_REACTION_EVENT = 'emy:local-reaction';
const EMY_THINKING_REACTION_DELAY_MS = 900;
const EMY_THINKING_REACTION_CHANCE = 0.55;
const EMY_IDEA_REACTION_CHANCE = 0.7;
const SCENE_VOICE_START_FALLBACK_MS = 1400;
const SCENE_TYPEWRITER_MIN_SYNC_DELAY_MS = 18;
const SCENE_TYPEWRITER_MAX_SYNC_DELAY_MS = 180;
const VOICE_CALL_PARTIAL_SUBMIT_MS = 1200;
const VOICE_CALL_FINAL_SUBMIT_MS = 560;
const EMY_RESPONSE_STUCK_TIMEOUT_MS = 45000;
const SCENE_BODY_FOCUS_DEBOUNCE_MS = 900;

const INSIGHT_HOME_ACTIONS = [
  { id: 'insight_analyze', title: 'Analisar', subtitle: 'Sinais', tag: 'Recomendado', tagType: 'purple', recommended: true, prompt: 'Analise a conversa, interprete sinais, intenção provável, riscos e melhor próximo passo antes de sugerir qualquer resposta.', topicId: 'insight', topicLabel: 'analise', needsDetail: false },
  { id: 'insight_print', title: 'Print', subtitle: 'Interpretar', tag: '', tagType: '', recommended: false, prompt: 'Analise o print da conversa com foco em intenção, sinais emocionais e contexto antes de sugerir qualquer ação.', topicId: 'insight', topicLabel: 'print', needsDetail: false },
  { id: 'insight_interest', title: 'Interesse', subtitle: 'Ler sinais', tag: '', tagType: '', recommended: false, prompt: 'Avalie se a pessoa demonstrou interesse, indiferença ou abertura, explicando os sinais antes de sugerir próximos passos.', topicId: 'insight', topicLabel: 'interesse', needsDetail: false },
  { id: 'insight_meaning', title: 'Significado', subtitle: 'Intenção', tag: '', tagType: '', recommended: false, prompt: 'Interprete o que a pessoa provavelmente quis dizer e quais leituras fazem mais sentido no contexto.', topicId: 'insight', topicLabel: 'significado', needsDetail: false },
  { id: 'insight_timing', title: 'Timing', subtitle: 'Responder?', tag: '', tagType: '', recommended: false, prompt: 'Avalie se vale responder agora, esperar ou mudar a abordagem, explicando o motivo.', topicId: 'insight', topicLabel: 'timing', needsDetail: false },
  { id: 'insight_next_step', title: 'Próximo', subtitle: 'Passo seguro', tag: '', tagType: '', recommended: false, prompt: 'Sugira o próximo passo mais inteligente depois de interpretar a situação.', topicId: 'insight', topicLabel: 'proximo passo', needsDetail: false },
];

const MIND_HOME_ACTIONS = [
  { id: 'mind_vent', title: 'Desabafar', subtitle: 'Falar sem filtro', tag: 'Recomendado', tagType: 'purple', recommended: true, prompt: 'Converse comigo como uma conselheira acolhedora. Ajude o usuário a desabafar, organizar sentimentos e pensar com clareza.', topicId: 'mind', topicLabel: 'desabafo', needsDetail: false },
  { id: 'mind_organize', title: 'Organizar', subtitle: 'Pensamentos', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuário a organizar pensamentos, separar fatos de interpretações e enxergar a situação com calma.', topicId: 'mind', topicLabel: 'pensamentos', needsDetail: false },
  { id: 'mind_now', title: 'Agora', subtitle: 'O que fazer', tag: '', tagType: '', recommended: false, prompt: 'Converse com o usuário para entender o momento e orientar o que fazer agora com cuidado e clareza.', topicId: 'mind', topicLabel: 'agora', needsDetail: false },
  { id: 'mind_better_reply', title: 'Responder', subtitle: 'Melhor', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuário a refletir sobre como responder melhor, antes de escrever uma mensagem pronta.', topicId: 'mind', topicLabel: 'responder melhor', needsDetail: false },
  { id: 'mind_situation', title: 'Entender', subtitle: 'Situação', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuário a entender uma situação emocional ou relacional, refletindo antes de agir.', topicId: 'mind', topicLabel: 'situacao', needsDetail: false },
];

const SCENE_INSIGHT_EMPTY_ACTIONS = [
  { id: 'insight_analyze', title: 'Analisar conversa', sceneTitle: 'Analisar', subtitle: 'Sinais', tag: 'Recomendado', tagType: 'purple', recommended: true, prompt: 'Analise a conversa, interprete sinais, intencao provavel, riscos e melhor proximo passo antes de sugerir qualquer resposta.', topicId: 'insight', topicLabel: 'analise', needsDetail: false },
  { id: 'insight_interest', title: 'Demonstrou interesse?', sceneTitle: 'Interesse', subtitle: 'Ler sinais', tag: '', tagType: '', recommended: false, prompt: 'Avalie se a pessoa demonstrou interesse, indiferenca ou abertura, explicando os sinais antes de sugerir proximos passos.', topicId: 'insight', topicLabel: 'interesse', needsDetail: false },
  { id: 'insight_meaning', title: 'O que isso significa?', sceneTitle: 'Significado', subtitle: 'Intencao', tag: '', tagType: '', recommended: false, prompt: 'Interprete o que isso provavelmente significa e quais leituras fazem mais sentido no contexto.', topicId: 'insight', topicLabel: 'significado', needsDetail: false },
  { id: 'insight_next_step', title: 'Proximo passo', sceneTitle: 'Próximo', subtitle: 'Passo seguro', tag: '', tagType: '', recommended: false, prompt: 'Sugira o proximo passo mais inteligente depois de interpretar a situacao.', topicId: 'insight', topicLabel: 'proximo passo', needsDetail: false },
  { id: 'insight_context', title: 'Adicionar contexto', sceneTitle: 'Contexto', subtitle: 'Mais detalhes', tag: '', tagType: '', recommended: false, prompt: 'Peca o contexto necessario para analisar melhor a situacao antes de sugerir qualquer resposta.', topicId: 'insight', topicLabel: 'contexto', needsDetail: true },
];

const SCENE_MIND_EMPTY_ACTIONS = [
  { id: 'mind_vent', title: 'Desabafar', sceneTitle: 'Desabafar', subtitle: 'Falar sem filtro', tag: 'Recomendado', tagType: 'purple', recommended: true, prompt: 'Converse comigo como uma conselheira acolhedora. Ajude o usuario a desabafar, organizar sentimentos e pensar com clareza.', topicId: 'mind', topicLabel: 'desabafo', needsDetail: false },
  { id: 'mind_organize', title: 'Organizar pensamento', sceneTitle: 'Organizar', subtitle: 'Colocar ordem', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuario a organizar pensamentos, separar fatos de interpretacoes e enxergar a situacao com calma.', topicId: 'mind', topicLabel: 'pensamentos', needsDetail: false },
  { id: 'mind_now', title: 'O que fazer agora?', sceneTitle: 'Agora', subtitle: 'Orientar', tag: '', tagType: '', recommended: false, prompt: 'Converse com o usuario para entender o momento e orientar o que fazer agora com cuidado e clareza.', topicId: 'mind', topicLabel: 'agora', needsDetail: false },
  { id: 'mind_decide', title: 'Me ajuda a decidir', sceneTitle: 'Decidir', subtitle: 'Escolher com calma', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuario a comparar caminhos, entender prioridades e decidir com calma.', topicId: 'mind', topicLabel: 'decisao', needsDetail: false },
  { id: 'mind_anxiety', title: 'Acalmar ansiedade', sceneTitle: 'Acalmar', subtitle: 'Respirar e organizar', tag: '', tagType: '', recommended: false, prompt: 'Ajude o usuario a desacelerar, acolher a ansiedade e escolher um proximo passo simples.', topicId: 'mind', topicLabel: 'ansiedade', needsDetail: false },
];

const SCENE_EMPTY_COPY_BY_MODE = {
  sparks: {
    title: 'O que vamos fazer?',
    subtitle: 'Escolha uma op\u00e7\u00e3o ou fale comigo.',
  },
  insight: {
    title: 'O que voc\u00ea quer entender?',
    subtitle: 'Me manda um print, uma mensagem ou resume o que aconteceu.',
  },
  mind: {
    title: 'Me conta o que est\u00e1 pesando a\u00ed.',
    subtitle: 'Eu te ajudo a organizar isso com calma.',
  },
  fallback: {
    title: 'Como posso te ajudar agora?',
    subtitle: 'Me conta o que aconteceu.',
  },
};

const SPARKS_INSTAGRAM_TONES = [
  'Natural',
  'Charmoso',
  'Engraçado',
  'Misterioso',
  'Ousado',
  'Fofo',
  'Criativo',
  'Aleatório',
];

const SPARKS_INSTAGRAM_ACTIONS = [
  { id: 'instagram_story_reply', title: 'Story', subtitle: 'Responder', prompt: 'Crie respostas para um story do Instagram com base no contexto enviado.', topicId: 'instagram', topicLabel: 'story' },
  { id: 'instagram_highlight_reply', title: 'Destaque', subtitle: 'Gancho', prompt: 'Crie respostas para um destaque do Instagram com base no contexto enviado.', topicId: 'instagram', topicLabel: 'destaque' },
  { id: 'instagram_post_comment', title: 'Post', subtitle: 'Comentar', prompt: 'Crie comentários para uma foto ou post do Instagram com base no contexto enviado.', topicId: 'instagram', topicLabel: 'post' },
  { id: 'ask_instagram', title: 'Perfil', subtitle: 'Pedir Insta', prompt: 'Crie formas naturais de pedir o Instagram da pessoa.', topicId: 'instagram', topicLabel: 'pedir instagram' },
  { id: 'instagram_profile_hook', title: 'Bio', subtitle: 'Puxar papo', prompt: 'Crie mensagens para puxar assunto usando elementos do perfil do Instagram.', topicId: 'instagram', topicLabel: 'perfil' },
  { id: 'instagram_reaction_reply', title: 'Reação', subtitle: 'Responder', prompt: 'Crie respostas para uma reação ou curtida no Instagram.', topicId: 'instagram', topicLabel: 'reacao' },
];

const SPARKS_CONTEXT_OPTION = {
  id: 'add_context',
  title: 'Contexto',
  subtitle: 'Opcional',
  contextChoice: 'with_context',
};

const SPARKS_REPLY_STYLES = [
  'Natural',
  'Leve',
  'Charmosa',
  'Direta',
  'Engraçada',
  'Ousada',
  'Aleatória',
];

const SPARKS_START_STYLES = [
  'Natural',
  'Engraçada',
  'Charmosa',
  'Direta',
  'Ousada',
  'Inteligente',
  'Misteriosa',
  'Aleatória',
];

const SPARKS_INVITE_STYLES = [
  'Natural',
  'Charmosa',
  'Engraçada',
  'Direta',
  'Ousada',
  'Fofo',
  'Criativa',
  'Aleatória',
];

function getSceneToneChoices(tones = []) {
  const safeTones = Array.isArray(tones) ? tones.filter(Boolean) : [];
  const randomTone = safeTones.find((tone) =>
    String(tone || '').toLowerCase().includes('aleat')
  );
  const mainTones = safeTones
    .filter((tone) => tone !== randomTone)
    .slice(0, 3);

  return [...mainTones, randomTone].filter(Boolean);
}

const SCENE_ACTION_ICONS = {
  responder: MessageCircle,
  reply_message: MessageCircle,
  puxar_assunto: Sparkles,
  default_start: Sparkles,
  instagram: AtSign,
  continuar: RefreshCw,
  default_continue: RefreshCw,
  flertar: Heart,
  default_flirt: Heart,
  delicate_message: Compass,
  other_communication: MessageSquarePlus,
  insight_analyze: Search,
  insight_print: ImageIcon,
  insight_interest: Heart,
  insight_meaning: HelpCircle,
  insight_timing: Clock3,
  insight_next_step: Compass,
  mind_vent: MessageSquareText,
  mind_organize: Brain,
  mind_now: Compass,
  mind_better_reply: MessageCircle,
  mind_situation: HelpCircle,
};

function normalizeSceneActionText(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getSceneToneIcon(value = '') {
  const text = normalizeSceneActionText(value);

  if (!text) return null;
  if (text.includes('aleat')) return RefreshCw;
  if (text.includes('charmos') || text.includes('carinhos') || text.includes('flert') || text.includes('romantic')) return Heart;
  if (text.includes('leve') || text.includes('sutil') || text.includes('calm') || text.includes('fofo')) return Compass;
  if (text.includes('curt') || text.includes('objetiv') || text.includes('profissional')) return ClipboardCheck;
  if (text.includes('diret') || text.includes('firme') || text.includes('clara')) return Send;
  if (text.includes('engrac') || text.includes('criativ')) return Sparkles;
  if (text.includes('ousad')) return Crown;
  if (text.includes('misteri')) return HelpCircle;
  if (text.includes('inteligente')) return Brain;
  if (text.includes('diplomat') || text.includes('empatic') || text.includes('sem acusar')) return ShieldAlert;
  if (text.includes('natural')) return MessageCircle;

  return null;
}

function getSceneSparkRefineStyles({ message = {}, relationshipType = '', lastAction = null } = {}) {
  const source = normalizeSceneActionText([
    relationshipType,
    message?.rootActionType,
    message?.rootActionLabel,
    message?.actionType,
    message?.actionLabel,
    message?.originalActionType,
    message?.originalActionLabel,
    message?.rootUserIntent,
    message?.sourceUserMessage,
    message?.content,
    lastAction?.suggestion?.title,
    lastAction?.suggestion?.subtitle,
    lastAction?.suggestion?.prompt,
    lastAction?.choice?.label,
    lastAction?.choice?.actionPrompt,
  ].filter(Boolean).join(' '));

  const professionalHints = [
    'chefe',
    'cliente',
    'trabalho',
    'empresa',
    'profissional',
    'reuniao',
    'equipe',
    'gestor',
    'gestora',
    'colega',
  ];
  const familyHints = ['familia', 'mae', 'pai', 'irma', 'irmao', 'tio', 'tia', 'primo', 'prima'];
  const delicateHints = [
    'desculpa',
    'conflito',
    'briga',
    'cobrar',
    'cobranca',
    'delicado',
    'sensivel',
    'chatead',
    'magoad',
    'firme',
  ];
  const romanticHints = [
    'paquera',
    'crush',
    'ficante',
    'namor',
    'flerte',
    'flert',
    'date',
    'encontro',
    'sair',
    'convite',
    'ousad',
    'carinhos',
    'interesse',
  ];
  const friendshipHints = ['amizade', 'amigo', 'amiga', 'brother', 'colega'];

  if (professionalHints.some((hint) => source.includes(hint))) {
    return SCENE_SPARK_REFINEMENT_GROUPS.professional;
  }

  if (familyHints.some((hint) => source.includes(hint))) {
    return delicateHints.some((hint) => source.includes(hint))
      ? SCENE_SPARK_REFINEMENT_GROUPS.delicate
      : SCENE_SPARK_REFINEMENT_GROUPS.general;
  }

  if (delicateHints.some((hint) => source.includes(hint))) {
    return SCENE_SPARK_REFINEMENT_GROUPS.delicate;
  }

  if (romanticHints.some((hint) => source.includes(hint))) {
    return SCENE_SPARK_REFINEMENT_GROUPS.romantic;
  }

  if (friendshipHints.some((hint) => source.includes(hint))) {
    return SCENE_SPARK_REFINEMENT_GROUPS.friendship;
  }

  return SCENE_SPARK_REFINEMENT_GROUPS.general;
}

function buildNaturalSceneActionFallback(label = '') {
  const text = String(label || '').replace(/\s+/g, ' ').trim();
  if (!text) return 'Quero continuar com a Emy';

  return `Quero ${text.toLowerCase()}`;
}

function getSceneActionVisibleText(action = {}, mode = '') {
  const explicitText = String(
    action.visibleText ||
      action.userVisibleText ||
      action.displayText ||
      action.userVisibleActionText ||
      ''
  ).trim();

  if (explicitText) return explicitText;

  const id = normalizeSceneActionText(action.id || action.actionType || action.topicId || '');
  const text = normalizeSceneActionText(`${action.title || action.label || action.name || ''} ${action.subtitle || action.description || ''}`);
  const currentMode = normalizeSceneActionText(mode || action.mode || action.persona || action.emyMode || '');

  if (id.includes('insight_analyze') || text.includes('analisar conversa')) return 'Quero analisar essa conversa';
  if (id.includes('insight_interest') || text.includes('interesse')) return 'Quero entender se ela demonstrou interesse';
  if (id.includes('insight_meaning') || text.includes('significado') || text.includes('isso significa') || text.includes('quis dizer')) return 'Quero entender o que isso significa';
  if (id.includes('insight_next_step') || text.includes('proximo') || text.includes('passo')) return 'Quero saber o pr\u00f3ximo passo';
  if (id.includes('insight_context') || text.includes('contexto')) return 'Quero adicionar mais contexto';
  if (id.includes('signals') || text.includes('sinais')) return 'Quero ver os sinais principais';
  if (id.includes('ideal_message') || text.includes('responder') || text.includes('mensagem ideal')) return 'Quero uma resposta para essa situa\u00e7\u00e3o';

  if (id.includes('mind_vent') || text.includes('desabafar')) return 'Quero desabafar um pouco';
  if (id.includes('mind_organize') || text.includes('organizar')) return 'Me ajuda a organizar meus pensamentos';
  if (id.includes('mind_now') || text.includes('fazer agora') || text === 'agora') return 'Quero entender o que fazer agora';
  if (id.includes('mind_decide') || text.includes('decidir')) return 'Me ajuda a decidir com calma';
  if (id.includes('mind_anxiety') || text.includes('ansiedade') || text.includes('acalmar')) return 'Me ajuda a acalmar essa ansiedade';

  if (id.includes('reply_message') || text.includes('responder mensagem')) return 'Quero responder uma mensagem';
  if (id.includes('default_start') || id.includes('start') || text.includes('comecar') || text.includes('puxar assunto')) return 'Quero come\u00e7ar uma conversa';
  if (id.includes('instagram_story') || text.includes('story')) return 'Quero responder um story';
  if (id.includes('instagram_highlight') || text.includes('destaque')) return 'Quero responder um destaque';
  if (id.includes('instagram_post') || text.includes('post')) return 'Quero comentar uma foto ou post';
  if (id.includes('ask_instagram') || text.includes('pedir insta')) return 'Quero pedir o Instagram';
  if (id.includes('instagram_profile') || text.includes('perfil') || text.includes('bio')) return 'Quero puxar assunto pelo perfil';
  if (id.includes('instagram_reaction') || text.includes('reacao')) return 'Quero responder uma rea\u00e7\u00e3o';
  if (id.includes('default_continue') || id.includes('continue') || text.includes('continuar')) return 'Quero continuar esse papo';
  if (id.includes('default_flirt') || id.includes('invite') || text.includes('convidar') || text.includes('chamar pra sair')) return 'Quero chamar para sair de um jeito natural';
  if (text.includes('flertar')) return 'Quero uma mensagem mais leve para flertar';

  if (currentMode === 'insight') return buildNaturalSceneActionFallback(action.title || action.label || 'entender melhor');
  if (currentMode === 'mind') return buildNaturalSceneActionFallback(action.title || action.label || 'conversar com calma');

  return buildNaturalSceneActionFallback(action.title || action.label || action.name || '');
}

function getSceneActionInternalPrompt(action = {}, visibleText = '') {
  const explicitPrompt = String(action.internalPrompt || action.actionPrompt || '').trim();
  if (explicitPrompt) return explicitPrompt;

  const id = normalizeSceneActionText(action.id || action.actionType || action.topicId || '');
  const text = normalizeSceneActionText(`${action.title || action.label || action.name || ''} ${action.subtitle || action.description || ''}`);

  if (id.includes('insight_analyze') || text.includes('analisar conversa')) {
    return 'Analise a conversa atual. Mostre sinais observ\u00e1veis, inten\u00e7\u00e3o prov\u00e1vel, significado e pr\u00f3ximo passo seguro. Se faltar contexto, pe\u00e7a o detalhe necess\u00e1rio sem inventar.';
  }
  if (id.includes('insight_interest') || text.includes('interesse')) {
    return 'Avalie se h\u00e1 sinais de interesse, abertura, reciprocidade ou dist\u00e2ncia. Use apenas o contexto dispon\u00edvel e evite afirmar certeza emocional.';
  }
  if (id.includes('insight_meaning') || text.includes('significado') || text.includes('isso significa') || text.includes('quis dizer')) {
    return 'Explique o poss\u00edvel significado da mensagem ou situa\u00e7\u00e3o. Mostre interpreta\u00e7\u00f5es prov\u00e1veis, sem exagerar e sem afirmar certeza.';
  }
  if (id.includes('insight_next_step') || text.includes('proximo') || text.includes('passo')) {
    return 'Sugira o pr\u00f3ximo passo mais seguro e natural para essa situa\u00e7\u00e3o. Seja pr\u00e1tico e evite press\u00e3o.';
  }
  if (id.includes('insight_context') || text.includes('contexto')) {
    return 'Pe\u00e7a ao usu\u00e1rio o contexto mais \u00fatil para melhorar a an\u00e1lise: \u00faltima mensagem, print, resumo do que aconteceu ou objetivo dele.';
  }
  if (id.includes('signals') || text.includes('sinais')) {
    return 'Liste os sinais observ\u00e1veis mais importantes da situa\u00e7\u00e3o. Separe sinais de interesse, dist\u00e2ncia, d\u00favida ou abertura.';
  }
  if (id.includes('ideal_message') || text.includes('responder') || text.includes('mensagem ideal')) {
    return 'Crie uma resposta curta, natural e segura para o usu\u00e1rio enviar nessa situa\u00e7\u00e3o. N\u00e3o explique demais.';
  }
  if (id.includes('mind_vent') || text.includes('desabafar')) {
    return 'Converse como Emy Mind. Acolha o usu\u00e1rio, ajude a nomear o que ele sente e conduza com calma, sem transformar em lista fria.';
  }
  if (id.includes('mind_organize') || text.includes('organizar')) {
    return 'Ajude o usu\u00e1rio a organizar os pensamentos. Separe fatos, sentimentos, possibilidades e um pr\u00f3ximo passo simples.';
  }
  if (id.includes('mind_now') || text.includes('fazer agora') || text === 'agora') {
    return 'Ajude o usu\u00e1rio a entender o que fazer agora. Seja pr\u00e1tico, calmo e direto, sem pressionar.';
  }
  if (id.includes('mind_decide') || text.includes('decidir')) {
    return 'Ajude o usu\u00e1rio a decidir com calma, comparando op\u00e7\u00f5es, riscos leves e o caminho mais saud\u00e1vel.';
  }
  if (id.includes('mind_anxiety') || text.includes('ansiedade') || text.includes('acalmar')) {
    return 'Ajude o usu\u00e1rio a reduzir a ansiedade agora, com acolhimento breve, respira\u00e7\u00e3o e uma a\u00e7\u00e3o pequena.';
  }
  if (id.includes('reply_message') || text.includes('responder mensagem')) {
    return 'Crie mensagens prontas para responder uma mensagem recebida de forma natural, clara e interessante.';
  }
  if (id.includes('default_start') || id.includes('start') || text.includes('comecar') || text.includes('puxar assunto')) {
    return 'Crie mensagens prontas para come\u00e7ar uma conversa leve, natural e interessante.';
  }
  if (id.includes('default_continue') || id.includes('continue') || text.includes('continuar')) {
    return 'Crie mensagens prontas para continuar uma conversa sem deixar o papo morrer e sem parecer for\u00e7ado.';
  }
  if (id.includes('default_flirt') || id.includes('invite') || text.includes('convidar') || text.includes('chamar pra sair')) {
    return 'Crie mensagens prontas para chamar a pessoa para sair de um jeito leve, natural e sem for\u00e7ar.';
  }

  return String(action.prompt || '').trim() || visibleText || buildNaturalSceneActionFallback(action.title || action.label || action.name || '');
}

function getSceneActionIcon(action = {}) {
  const id = normalizeSceneActionText(action.id || action.actionType || '');
  const title = normalizeSceneActionText(`${action.title || action.label || action.name || ''} ${action.subtitle || action.description || ''}`);
  const isToneAction =
    Boolean(action.styleTone || action.instagramTone || action.refinementTone) ||
    title.includes('tom') ||
    title.includes('estilo') ||
    id.includes('mais_') ||
    id.includes('_natural') ||
    id.includes('_leve') ||
    id.includes('_charmos') ||
    id.includes('_diret') ||
    id.includes('_aleat');
  const ToneIcon = isToneAction
    ? getSceneToneIcon([
        action.styleTone,
        action.instagramTone,
        action.shortLabel,
        action.label,
        action.title,
        action.id,
      ].filter(Boolean).join(' '))
    : null;

  if (ToneIcon) return ToneIcon;
  if (SCENE_ACTION_ICONS[id]) return SCENE_ACTION_ICONS[id];
  if (id.includes('context') || title.includes('context')) return Plus;
  if (id.includes('copy') || title.includes('copiar') || title.includes('usar')) return Copy;
  if (id.includes('tone') || title.includes('tom') || title.includes('ajust')) return Sparkles;
  if (id.includes('save') || title.includes('salvar')) return Library;
  if (title.includes('acompanhar') || title.includes('tempo')) return Clock3;
  if (title.includes('sinais') || title.includes('observar') || title.includes('interesse')) return Search;
  if (title.includes('analise') || title.includes('completa') || title.includes('detalhe')) return TrendingUp;
  if (title.includes('evitar') || title.includes('risco') || title.includes('seguranca')) return ShieldAlert;
  if (title.includes('significa') || title.includes('entender')) return HelpCircle;
  if (title.includes('organizar') || title.includes('pensamento')) return Brain;
  if (title.includes('roteiro') || title.includes('check') || title.includes('etapa')) return ClipboardCheck;
  if (title.includes('proximo') || title.includes('passo') || title.includes('caminho')) return Compass;
  if (title.includes('ideal') || title.includes('responder melhor')) return Send;
  if (title.includes('responder')) return MessageCircle;
  if (title.includes('comecar') || title.includes('iniciar')) return Sparkles;
  if (title.includes('começar') || title.includes('puxar')) return Sparkles;
  if (title.includes('instagram')) return AtSign;
  if (title.includes('continuar')) return RefreshCw;
  if (title.includes('flert') || title.includes('sair')) return Heart;
  if (title.includes('print')) return ImageIcon;
  if (title.includes('desabafar')) return MessageSquareText;

  return Sparkles;
}

function truncateSceneText(value = '', maxLength = 150) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trim()}…`;
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isLikelyConfusingUserText(value = '') {
  const raw = String(value || '').trim();
  if (!raw) return false;

  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const compact = normalized.replace(/[^a-z0-9]/g, '');
  const letters = normalized.match(/[a-z]/g) || [];
  const vowels = normalized.match(/[aeiou]/g) || [];

  if (!compact) return true;
  if (letters.length === 0) return true;
  if (/^k{2,}$/i.test(compact)) return false;
  if (/^(oi|ola|olha|ok|sim|nao|bomdia|boatarde|boanoite|tudobem)$/.test(compact)) return false;
  if (/^(.)\1{4,}$/.test(compact)) return true;
  if (/^(asd|asdf|qwe|qwer|zxc|hjkl|fds)+$/i.test(compact)) return true;
  if (compact.length >= 5 && vowels.length === 0) return true;
  if (compact.length >= 8 && vowels.length / Math.max(letters.length, 1) < 0.12) return true;

  return false;
}

function getSceneTypewriterWeight(char = '', nextChar = '') {
  if (/[.!?]/.test(char)) return 3.9;
  if (/[,;:]/.test(char)) return 2.25;
  if (/\s/.test(char)) return 0.62;
  if (/[.!?,;:]/.test(nextChar)) return 1.18;
  return 1;
}

function getSceneTypewriterVisibleTextForProgress(text = '', revealProgress = null) {
  const safeText = String(text || '');
  const numericProgress = Number(revealProgress);

  if (!safeText || !Number.isFinite(numericProgress)) return '';

  const progress = Math.max(0, Math.min(1, numericProgress));
  if (progress <= 0) return '';
  if (progress >= 1) return safeText;

  const totalWeight = safeText.split('').reduce((sum, char, index) => (
    sum + getSceneTypewriterWeight(char, safeText[index + 1] || '')
  ), 0);
  const targetWeight = totalWeight * progress;
  let weight = 0;
  let nextLength = 0;

  while (nextLength < safeText.length && weight < targetWeight) {
    weight += getSceneTypewriterWeight(
      safeText[nextLength],
      safeText[nextLength + 1] || '',
    );
    nextLength += 1;
  }

  return safeText.slice(0, nextLength);
}

function getSceneTypewriterSyncDelay(text = '', revealDurationMs = 0) {
  const safeText = String(text || '');
  const duration = Number(revealDurationMs);

  if (!safeText || !Number.isFinite(duration) || duration <= 0) return null;

  const targetDuration = Math.max(560, duration - 140);
  const totalWeight = safeText.split('').reduce((sum, char, index) => (
    sum + getSceneTypewriterWeight(char, safeText[index + 1] || '')
  ), 0);

  if (!totalWeight) return null;

  return Math.min(
    SCENE_TYPEWRITER_MAX_SYNC_DELAY_MS,
    Math.max(SCENE_TYPEWRITER_MIN_SYNC_DELAY_MS, targetDuration / totalWeight)
  );
}

function getSceneTypewriterDelay(char = '', nextChar = '', syncDelayMs = null) {
  if (Number.isFinite(syncDelayMs) && syncDelayMs > 0) {
    return Math.round(syncDelayMs * getSceneTypewriterWeight(char, nextChar));
  }

  if (/[.!?]/.test(char)) return 300;
  if (/[,;:]/.test(char)) return 170;
  if (/\s/.test(char)) return 42;
  if (/[.!?,;:]/.test(nextChar)) return 70;
  return 64;
}

function estimateSceneTextLines(text = '', charsPerLine = 42) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return 0;

  return Math.max(1, Math.ceil(normalized.length / charsPerLine));
}

function getSceneActiveContentLiftPx(userText = '', assistantText = '') {
  const userLines = estimateSceneTextLines(userText, 48);
  const assistantLines = estimateSceneTextLines(assistantText, 44);
  const extraLift = Math.max(0, userLines - 1) * 16 + Math.max(0, assistantLines - 1) * 22;

  return Math.min(148, extraLift);
}

function invertCssLength(value = '0px') {
  const safeValue = String(value || '').trim();

  if (!safeValue || /^0(?:px|dvh|vh|%)?$/.test(safeValue)) return '0px';

  return safeValue.startsWith('-') ? safeValue.slice(1) : `-${safeValue}`;
}

function scaleCssLength(value = '0px', factor = 1) {
  const safeValue = String(value || '').trim();
  const numericFactor = Number(factor);
  const match = safeValue.match(/^(-?\d+(?:\.\d+)?)([a-z%]+)$/i);

  if (!match || !Number.isFinite(numericFactor)) return safeValue || '0px';

  return `${Number(match[1]) * numericFactor}${match[2]}`;
}

function TypewriterMessageText({
  text = '',
  sequenceKey = '',
  animate = false,
  revealDurationMs = 0,
  revealProgress = null,
  onTypingChange,
  onVisibleTextChange,
}) {
  const [visibleText, setVisibleText] = useState(() => {
    const safeText = String(text || '');
    if (!animate) return safeText;

    return getSceneTypewriterVisibleTextForProgress(safeText, revealProgress);
  });

  useEffect(() => {
    const safeText = String(text || '');

    if (!animate) {
      setVisibleText(safeText);
      onVisibleTextChange?.(safeText);
      onTypingChange?.(false);
      return undefined;
    }

    if (!safeText) {
      setVisibleText('');
      onVisibleTextChange?.('');
      onTypingChange?.(false);
      return undefined;
    }

    const hasPlaybackProgress =
      revealProgress !== null &&
      revealProgress !== undefined &&
      Number.isFinite(Number(revealProgress));
    const numericProgress = Number(revealProgress);
    if (hasPlaybackProgress) {
      const progress = Math.max(0, Math.min(1, numericProgress));
      const nextVisibleText = getSceneTypewriterVisibleTextForProgress(safeText, progress);
      setVisibleText((currentText) => {
        const stableText = nextVisibleText.length >= currentText.length
          ? nextVisibleText
          : currentText;
        onVisibleTextChange?.(stableText);
        return stableText;
      });
      onTypingChange?.(progress > 0 && progress < 1);
      return undefined;
    }

    setVisibleText('');
    onVisibleTextChange?.('');

    let index = 0;
    let timerId;
    let speaking = false;
    let cancelled = false;
    const syncDelayMs = getSceneTypewriterSyncDelay(safeText, revealDurationMs);

    const revealNext = () => {
      if (cancelled) return;

      index = Math.min(index + 1, safeText.length);

      if (!speaking) {
        speaking = true;
        onTypingChange?.(true);
      }

      const currentChar = safeText[index - 1] || '';
      const nextChar = safeText[index] || '';
      const nextVisibleText = safeText.slice(0, index);
      setVisibleText(nextVisibleText);
      onVisibleTextChange?.(nextVisibleText);

      if (index >= safeText.length) {
        onTypingChange?.(false);
        return;
      }

      timerId = window.setTimeout(revealNext, getSceneTypewriterDelay(currentChar, nextChar, syncDelayMs));
    };

    const startTimer = setTimeout(() => {
      revealNext();
    }, syncDelayMs ? 40 : 180);

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      if (timerId) clearTimeout(timerId);
      onTypingChange?.(false);
    };
  }, [animate, onTypingChange, onVisibleTextChange, revealDurationMs, revealProgress, sequenceKey, text]);

  return (
    <>
      {visibleText}
      {animate && visibleText.length < String(text || '').length && (
        <motion.span
          aria-hidden="true"
          className="ml-0.5 inline-block h-[1em] w-[2px] align-[-0.12em]"
          style={{ background: 'rgba(244,246,252,0.72)' }}
          animate={prefersReducedMotion() ? undefined : { opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 0.72, repeat: Infinity }}
        />
      )}
    </>
  );
}

function compactSceneActionTitle(value = '') {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  const normalized = text.toLowerCase();

  if (!text) return '';
  if (normalized.includes('adicionar contexto')) return 'Contexto';
  if (normalized.includes('responder story')) return 'Story';
  if (normalized.includes('responder destaque')) return 'Destaque';
  if (normalized.includes('comentar foto') || normalized.includes('foto/post')) return 'Post';
  if (normalized.includes('pedir instagram')) return 'Perfil';
  if (normalized.includes('puxar assunto pelo perfil')) return 'Bio';
  if (normalized.includes('responder reação') || normalized.includes('responder reacao')) return 'Reação';
  if (normalized.includes('responder mensagem')) return 'Responder';
  if (normalized.includes('começar assunto') || normalized.includes('comecar assunto') || normalized.includes('puxar assunto')) return 'Começar';
  if (normalized.includes('continuar conversa')) return 'Continuar';
  if (normalized.includes('chamar pra sair')) return 'Convidar';
  if (normalized.includes('analisar conversa')) return 'Analisar';
  if (normalized.includes('enviar print')) return 'Print';
  if (normalized.includes('interesse')) return 'Interesse';
  if (normalized.includes('quis dizer') || normalized.includes('isso significa')) return 'Significado';
  if (normalized.includes('responder agora')) return 'Timing';
  if (normalized.includes('próximo passo') || normalized.includes('proximo passo')) return 'Próximo';
  if (normalized.includes('organizar pensamento')) return 'Organizar';
  if (normalized.includes('o que eu faço') || normalized.includes('o que eu faco')) return 'Agora';
  if (normalized.includes('o que fazer agora')) return 'Agora';
  if (normalized.includes('ajuda a decidir')) return 'Decidir';
  if (normalized.includes('acalmar ansiedade')) return 'Acalmar';
  if (normalized.includes('como responder')) return 'Responder';
  if (normalized.includes('entender uma situação') || normalized.includes('entender uma situacao')) return 'Entender';
  if (text.length <= 14) return text;

  return text.split(' ')[0] || text;
}

function getSceneInitialActionTitle(action = {}) {
  const id = String(action.id || '').toLowerCase();
  return SCENE_INITIAL_ACTION_LABELS[id] || action.title || action.label || action.name || '';
}

function compactSceneActionSubtitle(value = '') {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  const normalized = text.toLowerCase();

  if (!text) return '';
  if (normalized.includes('resposta pronta')) return 'Mensagem';
  if (normalized.includes('stories') || normalized.includes('post')) return 'Stories';
  if (normalized.includes('gancho')) return 'Gancho';
  if (normalized.includes('comentar')) return 'Comentar';
  if (normalized.includes('instagram') || normalized.includes('perfil')) return 'Perfil';
  if (normalized.includes('curtida') || normalized.includes('reação') || normalized.includes('reacao')) return 'Reação';
  if (normalized.includes('papo') || normalized.includes('conversa')) return 'Conversa';
  if (normalized.includes('sinais')) return 'Sinais';
  if (normalized.includes('interpretar') || normalized.includes('intenção') || normalized.includes('intencao')) return 'Interpretar';
  if (normalized.includes('passo')) return 'Passo';
  if (normalized.includes('pensamento')) return 'Pensamentos';
  if (normalized.includes('situação') || normalized.includes('situacao')) return 'Situação';
  if (text.length <= 18) return text;

  return text.split(' ').slice(0, 2).join(' ') || text;
}

function getSceneSpeechText(message = {}) {
  const content = String(message?.content || '').trim();

  if (!content) return '';

  return content;
}

function normalizeSceneSideAction(action = {}, fallbackIndex = 0, mode = 'mind') {
  const actionData = typeof action === 'string' ? { label: action } : action;
  const label = String(actionData.title || actionData.label || actionData.name || '').trim();
  const subtitle = String(actionData.subtitle || actionData.description || actionData.text || actionData.prompt || '').trim();

  if (!label && !subtitle) return null;

  return {
    id: String(actionData.id || actionData.actionType || `${mode}_scene_${fallbackIndex}`).trim(),
    title: compactSceneActionTitle(label || subtitle),
    subtitle: compactSceneActionSubtitle(subtitle && subtitle !== label ? subtitle : actionData.prompt || ''),
    mode,
    rawAction: actionData,
    actionType: actionData.actionType || actionData.type || actionData.id || null,
    visibleText: getSceneActionVisibleText(actionData, mode),
    prompt: getSceneActionInternalPrompt(actionData, subtitle || label),
  };
}

function buildMindSceneCards(message = {}) {
  const rawActions = [
    ...(Array.isArray(message?.mindActions) ? message.mindActions : []),
    ...(Array.isArray(message?.quickActions) ? message.quickActions : []),
    ...(Array.isArray(message?.actions) ? message.actions : []),
  ];
  const normalizedActions = rawActions
    .map((action, index) => normalizeSceneSideAction(action, index, 'mind'))
    .filter(Boolean);

  return normalizedActions.slice(0, 5);
}

function getInsightSceneSectionMeta(label = '') {
  const normalized = normalizeSceneActionText(label);

  if (normalized.includes('sinal') || normalized.includes('observar')) {
    return {
      id: 'signals',
      title: 'Sinais',
      subtitle: 'Observar',
      visibleText: 'Quero ver os sinais principais',
      prompt: 'Aprofunde os sinais observáveis dessa análise. Separe sinais de abertura, distância, dúvida ou interesse, sem afirmar certeza emocional.',
    };
  }

  if (normalized.includes('signific') || normalized.includes('interpret') || normalized.includes('intenc')) {
    return {
      id: 'meaning',
      title: 'Significado',
      subtitle: 'Interpretar',
      visibleText: 'Quero entender o que isso significa',
      prompt: 'Aprofunde o possível significado dessa situação. Mostre interpretações prováveis, limites da leitura e o que não dá para concluir.',
    };
  }

  if (normalized.includes('proximo') || normalized.includes('passo') || normalized.includes('caminho')) {
    return {
      id: 'next_step',
      title: 'Próximo',
      subtitle: 'Passo',
      visibleText: 'Quero saber o próximo passo',
      prompt: 'Aprofunde o próximo passo mais seguro e natural para essa situação. Seja prático, leve e sem pressionar.',
    };
  }

  if (normalized.includes('responder') || normalized.includes('mensagem') || normalized.includes('abordagem')) {
    return {
      id: 'ideal_message',
      title: 'Responder',
      subtitle: 'Mensagem',
      visibleText: 'Quero uma resposta para essa situação',
      prompt: 'Crie uma resposta curta, natural e segura para o usuário enviar nessa situação. Não explique demais.',
    };
  }

  if (normalized.includes('evitar') || normalized.includes('risco') || normalized.includes('alerta')) {
    return {
      id: 'avoid',
      title: 'Evitar',
      subtitle: 'Cuidado',
      visibleText: 'Quero saber o que evitar',
      prompt: 'Mostre o que o usuário deve evitar nessa situação, com cuidado e sem exagerar o risco.',
    };
  }

  if (normalized.includes('context')) {
    return {
      id: 'insight_context',
      title: 'Contexto',
      subtitle: 'Detalhes',
      visibleText: 'Quero adicionar mais contexto',
      prompt: 'Peça ao usuário o contexto mais útil para melhorar a análise: última mensagem, print, resumo do que aconteceu ou objetivo dele.',
    };
  }

  if (normalized.includes('resumo') || normalized.includes('analise') || normalized.includes('detalhe')) {
    return {
      id: 'complete_analysis',
      title: 'Análise',
      subtitle: 'Detalhes',
      visibleText: 'Quero ver a análise completa',
      prompt: 'Mostre a análise completa com sinais, significado, risco e próximo passo.',
    };
  }

  return null;
}

function extractInsightSceneSections(value = '') {
  const text = String(value || '').trim();
  if (!text) return [];

  const lines = text
    .split(/\n+/)
    .map((line) => line.replace(/^#{1,6}\s*/, '').replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean);

  const sections = [];
  let current = null;

  lines.forEach((line) => {
    const match = line.match(/^(.{3,42}?)(?:\s*[:：]\s*|\s+[–—-]\s+)(.*)$/);
    const meta = match ? getInsightSceneSectionMeta(match[1]) : null;

    if (meta) {
      if (current) sections.push(current);
      current = {
        label: match[1].trim(),
        body: String(match[2] || '').trim(),
        meta,
      };
      return;
    }

    if (current) {
      current.body = `${current.body} ${line}`.replace(/\s+/g, ' ').trim();
    }
  });

  if (current) sections.push(current);
  return sections;
}

function buildInsightSectionSceneCards(message = {}) {
  const sourceText = [
    message?.content,
    message?.insightDetails,
    message?.previousInsightText,
  ].filter(Boolean).join('\n');

  const seen = new Set();

  return extractInsightSceneSections(sourceText)
    .map((section, index) => {
      const meta = section.meta || getInsightSceneSectionMeta(section.label);
      if (!meta || seen.has(meta.id)) return null;
      seen.add(meta.id);

      const subtitle = compactSceneActionSubtitle(section.body || meta.subtitle);
      const prompt = section.body
        ? `${meta.prompt}\n\nTrecho atual da seção "${meta.title}": ${section.body}`
        : meta.prompt;

      return {
        id: `insight_section_${meta.id}_${index}`,
        title: meta.title,
        subtitle: subtitle || meta.subtitle,
        mode: 'insight',
        actionType: meta.id === 'insight_context' ? 'add_context' : meta.id,
        rawAction: {
          id: meta.id,
          label: meta.title,
          title: meta.title,
          subtitle: meta.subtitle,
          mode: 'insight',
          visibleText: meta.visibleText,
          userVisibleText: meta.visibleText,
          internalPrompt: prompt,
          prompt,
        },
        visibleText: meta.visibleText,
        prompt,
      };
    })
    .filter(Boolean)
    .slice(0, 5);
}

function buildInsightSceneCards(message = {}) {
  const rawActions = [
    ...(Array.isArray(message?.insightActions) ? message.insightActions : []),
    ...(Array.isArray(message?.quickActions) ? message.quickActions : []),
    ...(Array.isArray(message?.actions) ? message.actions : []),
  ];
  const actions = rawActions
    .map((action, index) => normalizeSceneSideAction(action, index, 'insight'))
    .filter(Boolean);
  const sectionCards = buildInsightSectionSceneCards(message);
  const cards = sectionCards.length > 0 ? [...sectionCards] : [...actions];
  const hasContext = message?.insightHasContext === true;
  const explicitlyNoContext = message?.insightHasContext === false;
  const contextState = String(message?.insightContextState || '').trim();
  const needsContext = explicitlyNoContext || contextState === 'without_context' || contextState === 'partial_context';

  if (!hasContext && needsContext) {
    cards.unshift({
      id: 'insight_add_context',
      title: 'Contexto',
      subtitle: 'Melhorar',
      mode: 'insight',
      actionType: 'add_context',
      prompt: 'Use o contexto do usuário para aprofundar a análise da conversa.',
    });
  }

  if (String(message?.insightDetails || message?.previousInsightText || '').trim()) {
    cards.push({
      id: 'insight_complete_analysis',
      title: 'Análise',
      subtitle: 'Detalhes',
      mode: 'insight',
      rawAction: {
        id: 'complete_analysis',
        label: 'Análise completa',
        mode: 'insight',
        prompt: 'Mostre a análise completa com sinais, significado, risco e próximo passo.',
      },
    });
  }

  return cards.slice(0, 5);
}

function buildSceneSideCards(message = {}) {
  if (isEmyCallTranscript(message)) return [];
  const mode = String(message?.mode || '').trim();
  if (mode === 'insight') return buildInsightSceneCards(message);
  if (mode === 'mind') return buildMindSceneCards(message);
  return [];
}

const EMY_FEATURE_VERSION = 'mvp_v1';

const CONVERSATION_TARGET_OPTIONS = {
  woman: {
    gender: 'woman',
    label: 'Ela',
    pronoun: 'ela',
    phrase: 'pra ela',
    backendLabel: 'ela',
  },
  man: {
    gender: 'man',
    label: 'Ele',
    pronoun: 'ele',
    phrase: 'pra ele',
    backendLabel: 'ele',
  },
  neutral: {
    gender: 'neutral',
    label: 'Neutro',
    pronoun: '',
    phrase: 'sem gênero definido',
    backendLabel: 'neutro',
  },
};

function normalizeConversationTargetGender(value, fallback = 'neutral') {
  const raw = typeof value === 'object'
    ? value?.gender || value?.targetGender || value?.value || value?.id
    : value;

  const text = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (['woman', 'female', 'mulher', 'menina', 'ela', 'feminino', 'girl'].includes(text)) {
    return 'woman';
  }

  if (['man', 'male', 'homem', 'menino', 'ele', 'masculino', 'boy'].includes(text)) {
    return 'man';
  }

  if (['neutral', 'neutro', 'neutra', 'any', 'both', 'todos', 'tanto faz', 'tanto_faz', 'pessoa'].includes(text)) {
    return 'neutral';
  }

  return fallback;
}

function getConversationTargetCopy(value) {
  const normalized = normalizeConversationTargetGender(value);
  return CONVERSATION_TARGET_OPTIONS[normalized] || CONVERSATION_TARGET_OPTIONS.neutral;
}

function getConversationTargetFromRecord(conversation) {
  if (!conversation) return 'neutral';

  const localProfile = readLocalConversationProfile(conversation.id);

  return normalizeConversationTargetGender(
    localProfile.targetGender ||
      localProfile.target_gender ||
      conversation.targetGender ||
      conversation.target_gender ||
      conversation.conversationTargetGender ||
      conversation.conversation_target_gender ||
      conversation.target?.gender ||
      conversation.target?.targetGender ||
      conversation.targetLabel ||
      conversation.target_label ||
      'neutral'
  );
}

function buildConversationTargetPayload(value) {
  const copy = getConversationTargetCopy(value);

  return {
    targetGender: copy.gender,
    target_gender: copy.gender,
    targetLabel: copy.backendLabel,
    target_label: copy.backendLabel,
    conversationTarget: copy,
    conversation_target: copy,
    target: {
      gender: copy.gender,
      label: copy.backendLabel,
      pronoun: copy.pronoun,
      phrase: copy.phrase,
    },
  };
}




const CONVERSATION_RELATIONSHIP_OPTIONS = {
  unknown: {
    type: 'unknown',
    label: 'Não definido',
    shortLabel: 'Relação',
    backendLabel: 'indefinido',
    phrase: 'sem tipo de relação definido',
  },
  paquera: {
    type: 'paquera',
    label: 'Paquera',
    shortLabel: 'Paquera',
    backendLabel: 'paquera',
    phrase: 'é uma paquera',
  },
  ficante: {
    type: 'ficante',
    label: 'Ficante',
    shortLabel: 'Ficante',
    backendLabel: 'ficante',
    phrase: 'é ficante',
  },
  namoro: {
    type: 'namoro',
    label: 'Namoro',
    shortLabel: 'Namoro',
    backendLabel: 'namoro',
    phrase: 'é namoro',
  },
  ex: {
    type: 'ex',
    label: 'Ex',
    shortLabel: 'Ex',
    backendLabel: 'ex',
    phrase: 'é ex',
  },
  amizade: {
    type: 'amizade',
    label: 'Amizade',
    shortLabel: 'Amizade',
    backendLabel: 'amizade',
    phrase: 'é amizade',
  },
  outro: {
    type: 'outro',
    label: 'Outro',
    shortLabel: 'Outro',
    backendLabel: 'outro',
    phrase: 'é outro tipo de relação',
  },
};

function normalizeConversationRelationshipType(value, fallback = 'unknown') {
  const raw = typeof value === 'object'
    ? value?.type || value?.relationshipType || value?.value || value?.id || value?.label
    : value;

  const text = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (['paquera', 'crush', 'interesse', 'gosto', 'gostando'].includes(text)) return 'paquera';
  if (['ficante', 'ficando', 'ficar'].includes(text)) return 'ficante';
  if (['namoro', 'namorado', 'namorada', 'relacionamento', 'casal'].includes(text)) return 'namoro';
  if (['ex', 'ex namorado', 'ex namorada', 'ex-namorado', 'ex-namorada'].includes(text)) return 'ex';
  if (['amizade', 'amigo', 'amiga', 'friend'].includes(text)) return 'amizade';
  if (['outro', 'outra', 'other'].includes(text)) return 'outro';
  if (['unknown', 'indefinido', 'nao definido', 'não definido', 'nenhum', ''].includes(text)) return 'unknown';

  return fallback;
}

function getConversationRelationshipCopy(value) {
  const normalized = normalizeConversationRelationshipType(value);
  return CONVERSATION_RELATIONSHIP_OPTIONS[normalized] || CONVERSATION_RELATIONSHIP_OPTIONS.unknown;
}

function getConversationRelationshipFromRecord(conversation) {
  if (!conversation) return 'unknown';

  const localProfile = readLocalConversationProfile(conversation.id);

  return normalizeConversationRelationshipType(
    localProfile.relationshipType ||
      localProfile.relationship_type ||
      conversation.relationshipType ||
      conversation.relationship_type ||
      conversation.relationType ||
      conversation.relation_type ||
      conversation.conversationRelationshipType ||
      conversation.conversation_relationship_type ||
      conversation.conversationRelationship?.type ||
      conversation.conversation_relationship?.type ||
      conversation.relationship?.type ||
      conversation.relationship?.relationshipType ||
      conversation.targetRelationship ||
      conversation.target_relationship ||
      'unknown'
  );
}

function buildConversationRelationshipPayload(value) {
  const copy = getConversationRelationshipCopy(value);

  return {
    relationshipType: copy.type,
    relationship_type: copy.type,
    relationType: copy.type,
    relation_type: copy.type,
    relationshipLabel: copy.backendLabel,
    relationship_label: copy.backendLabel,
    targetRelationship: copy.type,
    target_relationship: copy.type,
    conversationRelationship: copy,
    conversation_relationship: copy,
    relationship: {
      type: copy.type,
      label: copy.backendLabel,
      phrase: copy.phrase,
    },
  };
}



function getLocalConversationProfileKey(conversationId) {
  if (!conversationId) return null;
  return `emy_conversation_profile_${String(conversationId)}`;
}

function readLocalConversationProfile(conversationId) {
  try {
    const key = getLocalConversationProfileKey(conversationId);
    if (!key) return {};

    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalConversationProfile(conversationId, patch = {}) {
  try {
    const key = getLocalConversationProfileKey(conversationId);
    if (!key) return {};

    const current = readLocalConversationProfile(conversationId);
    const next = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(key, JSON.stringify(next));

    window.dispatchEvent(
      new CustomEvent('emy:conversation-profile-updated', {
        detail: {
          conversationId: String(conversationId),
          profile: next,
        },
      })
    );

    return next;
  } catch {
    return {};
  }
}


function getFeatureUserKey(user, name) {
  const id = user?.id || 'guest';
  return `emy_${name}_${id}`;
}

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}


function getMemoryNudgeUserKey(user) {
  const id = user?.id || 'guest';
  return `emy_memory_nudge_seen_${id}`;
}

function getMemoryNudgeFingerprint(memory) {
  return String(memory?.id || memory?.text || memory?.label || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function readSeenMemoryNudges(user) {
  const value = safeReadJson(getMemoryNudgeUserKey(user), []);
  return new Set(Array.isArray(value) ? value.map(String) : []);
}

function writeSeenMemoryNudge(user, memory) {
  const key = getMemoryNudgeUserKey(user);
  const fingerprint = getMemoryNudgeFingerprint(memory);

  if (!fingerprint) return;

  const current = readSeenMemoryNudges(user);
  current.add(fingerprint);

  safeWriteJson(key, Array.from(current).slice(-120));
}


function appendFeatureItem(user, name, item, limit = 80) {
  const key = getFeatureUserKey(user, name);
  const current = safeReadJson(key, []);
  const list = Array.isArray(current) ? current : [];

  const next = [
    {
      ...item,
      id: item?.id || `${Date.now()}_${Math.random().toString(16).slice(2)}`,
      createdAt: item?.createdAt || new Date().toISOString(),
      featureVersion: EMY_FEATURE_VERSION,
    },
    ...list,
  ].slice(0, limit);

  safeWriteJson(key, next);
  return next;
}

function readFeatureList(user, name) {
  const value = safeReadJson(getFeatureUserKey(user, name), []);
  return Array.isArray(value) ? value : [];
}

function buildConversationTimeline(messages = []) {
  const safeMessages = Array.isArray(messages) ? messages : [];
  const userMessages = safeMessages.filter((msg) => msg?.role === 'user');
  const assistantMessages = safeMessages.filter((msg) => msg?.role === 'assistant');

  const firstUser = String(userMessages[0]?.content || '').trim();
  const lastUser = String(userMessages[userMessages.length - 1]?.content || '').trim();
  const lastAssistant = String(assistantMessages[assistantMessages.length - 1]?.content || '').trim();

  const items = [];

  if (firstUser) {
    items.push({
      title: 'Início',
      text: firstUser.length > 96 ? `${firstUser.slice(0, 93).trim()}…` : firstUser,
    });
  }

  if (assistantMessages.length > 0) {
    items.push({
      title: 'A Emy respondeu',
      text: `A conversa já teve ${assistantMessages.length} resposta${assistantMessages.length > 1 ? 's' : ''} da Emy.`,
    });
  }

  if (lastUser && lastUser !== firstUser) {
    items.push({
      title: 'Último ponto seu',
      text: lastUser.length > 96 ? `${lastUser.slice(0, 93).trim()}…` : lastUser,
    });
  }

  if (lastAssistant) {
    items.push({
      title: 'Estado atual',
      text: lastAssistant.length > 96 ? `${lastAssistant.slice(0, 93).trim()}…` : lastAssistant,
    });
  }

  return items;
}

function detectAnxietyText(value = '') {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const cues = [
    'nao respondeu',
    'nao me respondeu',
    'visualizou',
    'visto',
    'vacuo',
    'online',
    'demorou',
    'sumiu',
    'mando outra',
    'sera que mando',
    'ta fria',
    'respondeu seco',
    'nao deu bom dia',
  ];

  return cues.some((cue) => text.includes(cue));
}

function DailyUsageChip({ plan, usedToday, dailyLimit, resetCountdown, credits }) {
  const normalizedPlan = String(plan || 'free').toLowerCase();
  const isFree = normalizedPlan === 'free';
  const isDeluxe = normalizedPlan === 'deluxe';
  const limitNumber = Number(dailyLimit);
  const safeUsed = Math.max(0, Number(usedToday || 0));

  if (isDeluxe) return null;
  if (!Number.isFinite(limitNumber) || limitNumber <= 0) return null;

  const clampedUsed = Math.min(safeUsed, limitNumber);
  const remaining = Math.max(0, limitNumber - clampedUsed);
  const isAtLimit = clampedUsed >= limitNumber;
  const isNearLimit = remaining <= 2;
  const limitText = `${clampedUsed}/${limitNumber}`;
  const accentColor = isAtLimit ? '#F59E0B' : isNearLimit ? '#D4AF37' : '#A78BFA';

  return (
    <motion.div
      initial={{ opacity: 0, y: -5, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className="inline-flex items-center gap-2 rounded-full px-2.5 py-1"
      style={{
        background: 'rgba(11,13,18,0.46)',
        border: '1px solid rgba(255,255,255,0.045)',
        color: isAtLimit ? 'rgba(245,247,251,0.82)' : 'rgba(232,234,240,0.62)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full flex-shrink-0"
        style={{
          background: accentColor,
          boxShadow: `0 0 8px ${isAtLimit ? 'rgba(245,158,11,0.30)' : isNearLimit ? 'rgba(212,175,55,0.26)' : 'rgba(167,139,250,0.24)'}`,
        }}
      />

      <span className="text-[10px] font-semibold whitespace-nowrap">
        {limitText} mensagens hoje
      </span>

      {isFree && Number(credits || 0) > 0 && (
        <>
          <span style={{ color: '#313746' }}>·</span>
          <span className="text-[10px] font-semibold whitespace-nowrap">
            {Number(credits || 0)} créditos
          </span>
        </>
      )}

      {isAtLimit && (
        <>
          <span style={{ color: '#313746' }}>·</span>
          <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: 'rgba(212,175,55,0.82)' }}>
            renova {resetCountdown}
          </span>
        </>
      )}
    </motion.div>
  );
}


function PremiumThinkingIndicator({ mode = 'mind' }) {
  const modeCopy = {
    sparks: {
      label: 'Emy preparando ideias',
      sub: 'Buscando opções naturais',
      color: '#D4AF37',
      Icon: Sparkles,
    },
    insight: {
      label: 'Emy analisando sinais',
      sub: 'Lendo contexto e intenção',
      color: '#A78BFA',
      Icon: Brain,
    },
    mind: {
      label: 'Emy pensando com calma',
      sub: 'Organizando a melhor resposta',
      color: '#C4B5FD',
      Icon: MessageCircle,
    },
  };

  const copy = modeCopy[mode] || modeCopy.mind;
  const Icon = copy.Icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="ml-1 mr-8 mt-2 mb-2"
    >
      <div
        className="relative inline-flex items-center gap-2.5 px-0 py-0"
        style={{
          background: 'transparent',
          border: 'none',
          boxShadow: 'none',
          color: '#E8EAF0',
        }}
      >
        <motion.span
          className="relative flex h-10 w-10 items-center justify-center rounded-full flex-shrink-0 overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(17,19,26,0.74), rgba(11,13,18,0.62))',
            border: `1px solid ${copy.color}33`,
            boxShadow: `0 8px 22px rgba(0,0,0,0.22), inset 0 0 14px ${copy.color}12`,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
          animate={{
            boxShadow: [
              `0 8px 22px rgba(0,0,0,0.22), inset 0 0 14px ${copy.color}10`,
              `0 8px 22px rgba(0,0,0,0.22), inset 0 0 18px ${copy.color}1A`,
              `0 8px 22px rgba(0,0,0,0.22), inset 0 0 14px ${copy.color}10`,
            ],
          }}
          transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Icon size={16} strokeWidth={2.05} style={{ color: copy.color }} />
        </motion.span>

        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span
              className="block text-[12px] font-bold leading-none"
              style={{ color: '#F5F7FB' }}
            >
              {copy.label}
            </span>

            <span className="flex items-center gap-1">
              {[0, 1, 2].map((dot) => (
                <motion.span
                  key={dot}
                  className="h-1 w-1 rounded-full"
                  style={{ background: copy.color }}
                  animate={{ opacity: [0.28, 1, 0.28], y: [0, -2, 0] }}
                  transition={{
                    duration: 0.92,
                    repeat: Infinity,
                    delay: dot * 0.13,
                    ease: 'easeInOut',
                  }}
                />
              ))}
            </span>
          </span>

          <span
            className="mt-1 block text-[10px] leading-none"
            style={{ color: '#737B8D' }}
          >
            {copy.sub}
          </span>
        </span>
      </div>
    </motion.div>
  );
}

function MemoryLearnedToast({ data }) {
  if (!data) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -8, scale: 0.98, filter: 'blur(4px)' }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="absolute left-0 right-0 z-40 flex justify-center px-4"
      style={{
        top: 126,
        pointerEvents: 'none',
      }}
    >
      <div
        className="inline-flex max-w-[92vw] items-center gap-2 rounded-full px-3 py-1.5"
        style={{
          background:
            'linear-gradient(135deg, rgba(21,24,33,0.82), rgba(11,13,18,0.78))',
          border: '1px solid rgba(167,139,250,0.12)',
          boxShadow: '0 10px 26px rgba(0,0,0,0.30), 0 0 18px rgba(122,62,255,0.06)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
        }}
      >
        <Sparkles size={12} strokeWidth={2.1} style={{ color: '#C4B5FD', flexShrink: 0 }} />

        <span className="text-[11px] font-bold whitespace-nowrap" style={{ color: '#F5F7FB' }}>
          Emy aprendeu algo novo
        </span>

        {data?.text && (
          <>
            <span className="text-[10px]" style={{ color: 'rgba(212,175,55,0.65)' }}>·</span>
            <span className="truncate text-[10.5px] font-semibold" style={{ maxWidth: 190, color: '#8E95A8' }}>
              {data.text}
            </span>
          </>
        )}
      </div>
    </motion.div>
  );
}


function MemorySmartNudge({ memory, onUse, onSkip, onNext }) {
  if (!memory?.text && !memory?.label) return null;

  const label = String(memory.label || memory.text || '').trim();
  const preview = label.length > 30 ? `${label.slice(0, 27).trim()}…` : label;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -8, scale: 0.98, filter: 'blur(4px)' }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="absolute left-0 right-0 z-40 flex justify-center px-4 pointer-events-none"
      style={{ top: 94 }}
    >
      <div
        className="pointer-events-auto w-auto max-w-[92vw] rounded-full overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, rgba(21,24,33,0.88), rgba(11,13,18,0.82))',
          border: '1px solid rgba(212,175,55,0.12)',
          boxShadow:
            '0 12px 30px rgba(0,0,0,0.36), 0 0 16px rgba(212,175,55,0.035)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        <div className="h-10 pl-2 pr-1.5 flex items-center gap-2">
          <span
            className="h-7 w-7 rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              background: 'rgba(212,175,55,0.075)',
              border: '1px solid rgba(212,175,55,0.14)',
            }}
          >
            <Sparkles size={13} strokeWidth={2.1} style={{ color: '#D4AF37' }} />
          </span>

          <button
            type="button"
            onClick={onUse}
            className="min-w-0 flex items-center gap-1.5 text-left"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#F5F7FB',
            }}
          >
            <span className="text-[11px] font-black whitespace-nowrap">
              Usar memória
            </span>
            <span
              className="hidden min-[390px]:inline max-w-[142px] truncate text-[10px] font-semibold"
              style={{ color: '#8E95A8' }}
            >
              {preview}
            </span>
          </button>

          <button
            type="button"
            onClick={onNext}
            className="h-7 rounded-full px-2 text-[10px] font-bold flex-shrink-0"
            style={{
              background: 'rgba(255,255,255,0.032)',
              border: '1px solid rgba(255,255,255,0.052)',
              color: '#A0A6B0',
            }}
          >
            Trocar
          </button>

          <button
            type="button"
            onClick={onSkip}
            className="h-7 w-7 rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#6F7686',
            }}
            aria-label="Ignorar memória"
          >
            <X size={13} strokeWidth={2} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}


function EmyPlusToolButton({ item, onClick, locked = false }) {
  const Icon = item.icon;

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.965 }}
      onClick={onClick}
      className="w-full rounded-[18px] px-3 py-3 flex items-center gap-2.5 text-left"
      style={{
        minHeight: 58,
        background: item.featured
          ? 'linear-gradient(135deg, rgba(122,62,255,0.105), rgba(255,255,255,0.026))'
          : locked
          ? 'rgba(212,175,55,0.032)'
          : 'rgba(255,255,255,0.024)',
        border: item.featured
          ? '1px solid rgba(167,139,250,0.15)'
          : locked
          ? '1px solid rgba(212,175,55,0.090)'
          : '1px solid rgba(255,255,255,0.048)',
        color: locked ? 'rgba(212,175,55,0.80)' : '#E8EAF0',
        boxShadow: item.featured ? '0 0 22px rgba(122,62,255,0.045)' : 'none',
      }}
    >
      <span
        className="w-8 h-8 rounded-[13px] flex items-center justify-center flex-shrink-0"
        style={{
          background: locked
            ? 'rgba(212,175,55,0.070)'
            : item.featured
            ? 'rgba(122,62,255,0.090)'
            : 'rgba(255,255,255,0.032)',
          border: locked
            ? '1px solid rgba(212,175,55,0.12)'
            : item.featured
            ? '1px solid rgba(167,139,250,0.13)'
            : '1px solid rgba(255,255,255,0.052)',
          color: locked ? '#D4AF37' : item.color || '#C4B5FD',
        }}
      >
        <Icon size={14.5} strokeWidth={2.1} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="block truncate text-[12.5px] font-black leading-tight">
            {item.label}
          </span>

          {item.badge && (
            <span
              className="rounded-full px-1.5 py-[1px] text-[7.5px] font-black uppercase tracking-[0.12em]"
              style={{
                color: locked ? '#D4AF37' : '#A78BFA',
                background: locked ? 'rgba(212,175,55,0.080)' : 'rgba(122,62,255,0.10)',
                border: locked ? '1px solid rgba(212,175,55,0.12)' : '1px solid rgba(167,139,250,0.12)',
              }}
            >
              {item.badge}
            </span>
          )}
        </span>

        <span
          className="mt-1 block truncate text-[10px] leading-tight"
          style={{ color: locked ? 'rgba(212,175,55,0.48)' : 'rgba(142,149,168,0.72)' }}
        >
          {item.sub}
        </span>
      </span>

      <ChevronRight size={13} strokeWidth={2.2} style={{ color: 'rgba(142,149,168,0.44)' }} />
    </motion.button>
  );
}

function FeatureDock({ onAction, currentPlan }) {
  const [open, setOpen] = useState(false);

  const groups = [
    {
      title: 'Agir agora',
      items: [
        {
          id: 'before_send',
          label: 'Antes de enviar',
          sub: 'Testa se a mensagem ficou boa',
          icon: ClipboardCheck,
          color: '#C4B5FD',
          featured: true,
        },
        {
          id: 'next_movement',
          label: 'Próximo passo',
          sub: 'O que fazer agora, sem enrolar',
          icon: TrendingUp,
          color: '#D4AF37',
          featured: true,
        },
      ],
    },
    {
      title: 'Entender',
      items: [
        {
          id: 'situations',
          label: 'Situações',
          sub: 'Sumiu, respondeu seco, chamar pra sair...',
          icon: Library,
          color: '#A78BFA',
        },
        {
          id: 'timeline',
          label: 'Linha do tempo',
          sub: 'Resumo do que aconteceu',
          icon: Clock3,
          color: '#8E95A8',
        },
      ],
    },
    {
      title: 'Acompanhar',
      items: [
        {
          id: 'checkin',
          label: 'Check-in',
          sub: 'Ajusta a Emy ao seu estado',
          icon: CalendarCheck,
          color: '#C4B5FD',
        },
        {
          id: 'evolution',
          label: 'Minha evolução',
          sub: 'Respostas salvas, resultados e padrões',
          icon: TrendingUp,
          color: '#D4AF37',
        },
      ],
    },
    {
      title: 'Premium',
      items: [
        {
          id: 'deluxe_plan',
          label: 'Plano Deluxe',
          sub: currentPlan === 'deluxe' ? 'Estratégia para esta conversa' : 'Prévia do plano avançado',
          icon: Crown,
          color: '#D4AF37',
          badge: currentPlan === 'deluxe' ? 'ativo' : 'deluxe',
          deluxe: true,
        },
      ],
    },
  ];

  return (
    <div className="relative pointer-events-auto">
      <motion.button
        whileTap={{ scale: 0.94 }}
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="h-8 rounded-full px-2.5 flex items-center gap-1.5 text-[10.5px] font-bold"
        style={{
          background: open
            ? 'linear-gradient(135deg, rgba(122,62,255,0.14), rgba(17,19,26,0.72))'
            : 'rgba(11,13,18,0.44)',
          border: open
            ? '1px solid rgba(167,139,250,0.18)'
            : '1px solid rgba(255,255,255,0.045)',
          color: open ? '#C4B5FD' : 'rgba(232,234,240,0.64)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          boxShadow: open ? '0 14px 34px rgba(0,0,0,0.30)' : 'none',
        }}
      >
        <Sparkles size={12} strokeWidth={2.1} />
        Emy+
      </motion.button>

      <AnimatePresence>
        {open && (
          <>
            <motion.button
              type="button"
              className="fixed inset-0 z-30 cursor-default"
              aria-label="Fechar Emy+"
              style={{ background: 'transparent', border: 'none' }}
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />

            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 7, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -4, scale: 0.98, filter: 'blur(4px)' }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-full z-40 w-[318px] max-w-[calc(100vw-28px)] rounded-[26px] overflow-hidden p-3"
              style={{
                background:
                  'radial-gradient(circle at 20% 0%, rgba(122,62,255,0.12), transparent 34%), linear-gradient(180deg, rgba(17,19,26,0.985), rgba(9,11,16,0.985))',
                border: '1px solid rgba(255,255,255,0.075)',
                boxShadow: '0 20px 54px rgba(0,0,0,0.56), 0 0 26px rgba(122,62,255,0.06)',
                backdropFilter: 'blur(22px)',
                WebkitBackdropFilter: 'blur(22px)',
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="px-2 pt-1 pb-3">
                <p
                  className="text-[9.5px] font-black uppercase tracking-[0.18em]"
                  style={{ color: 'rgba(196,181,253,0.68)' }}
                >
                  Emy+
                </p>
                <p className="mt-1 text-[15px] font-black tracking-[-0.03em]" style={{ color: '#F5F7FB' }}>
                  O que você quer fazer agora?
                </p>
                <p className="mt-1 text-[11px] leading-snug" style={{ color: '#737B8D' }}>
                  Escolhe uma ferramenta. A Emy usa o contexto da conversa atual.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                {groups.map((group) => (
                  <div key={group.title}>
                    <p
                      className="mb-1.5 px-1 text-[9px] font-black uppercase tracking-[0.16em]"
                      style={{ color: '#4A5265' }}
                    >
                      {group.title}
                    </p>

                    <div className="grid grid-cols-1 gap-1.5">
                      {group.items.map((item) => {
                        const locked = item.deluxe && currentPlan !== 'deluxe';

                        return (
                          <EmyPlusToolButton
                            key={item.id}
                            item={item}
                            locked={locked}
                            onClick={() => {
                              setOpen(false);
                              onAction?.(item.id);
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function BottomSheetFrame({ open, onClose, eyebrow, title, subtitle, children, maxWidth = 430 }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[82]"
            style={{
              background: 'rgba(0,0,0,0.58)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-0 right-0 bottom-0 z-[83] px-4 pt-3"
            style={{ paddingBottom: 'calc(16px + var(--emy-safe-bottom))' }}
            initial={{ y: 340, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 340, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className="mx-auto rounded-[30px] overflow-hidden"
              style={{
                maxWidth,
                background:
                  'radial-gradient(circle at 50% -10%, rgba(122,62,255,0.13), transparent 38%), linear-gradient(180deg, rgba(21,24,33,0.985), rgba(9,11,16,0.985))',
                border: '1px solid rgba(255,255,255,0.075)',
                boxShadow: '0 -22px 64px rgba(0,0,0,0.58)',
              }}
            >
              <div className="mx-auto mt-2 h-1 w-10 rounded-full" style={{ background: 'rgba(255,255,255,0.10)' }} />

              <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {eyebrow && (
                    <p
                      className="text-[10px] font-black uppercase tracking-[0.18em]"
                      style={{ color: 'rgba(196,181,253,0.72)' }}
                    >
                      {eyebrow}
                    </p>
                  )}
                  <p className="mt-1 text-[18px] font-black tracking-[-0.03em]" style={{ color: '#FFFFFF' }}>
                    {title}
                  </p>
                  {subtitle && (
                    <p className="text-[12px] mt-1 leading-snug" style={{ color: '#8E95A8' }}>
                      {subtitle}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(255,255,255,0.045)', color: '#8E95A8', border: '1px solid rgba(255,255,255,0.060)' }}
                  aria-label="Fechar"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function BeforeSendSheet({ open, value, onChange, onClose, onSubmit }) {
  const examples = [
    'Menos ansiosa',
    'Mais natural',
    'Mais curta',
  ];

  return (
    <BottomSheetFrame
      open={open}
      onClose={onClose}
      eyebrow="Antes de enviar"
      title="Testa a mensagem antes"
      subtitle="Cola o que você quer mandar. A Emy diz se ficou natural e já melhora."
    >
      <div className="px-5 pb-5">
        <textarea
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder="Ex: será que eu mando isso?..."
          rows={5}
          className="w-full resize-none rounded-[22px] px-4 py-3 text-[14px] outline-none"
          style={{
            background: 'rgba(255,255,255,0.036)',
            border: '1px solid rgba(255,255,255,0.065)',
            color: '#F5F7FB',
          }}
        />

        <div className="mt-2 flex items-center gap-2 overflow-x-auto hide-scrollbar">
  {examples.map((item) => (
    <button
      key={item}
      type="button"
      onClick={() => {
        const extraText = `Deixa ${item.toLowerCase()}.`;
        const nextValue = value ? `${value}\n${extraText}` : extraText;

        onChange?.(nextValue);
      }}
      className="h-8 rounded-full px-3 text-[11px] font-bold whitespace-nowrap"
      style={{
        background: 'rgba(255,255,255,0.032)',
        border: '1px solid rgba(255,255,255,0.055)',
        color: '#8E95A8',
      }}
    >
      {item}
    </button>
  ))}
</div>

        <button
          type="button"
          disabled={!String(value || '').trim()}
          onClick={onSubmit}
          className="mt-4 w-full h-12 rounded-[20px] text-[14px] font-black"
          style={{
            background: String(value || '').trim()
              ? 'linear-gradient(135deg, rgba(122,62,255,0.78), rgba(91,33,182,0.90))'
              : 'rgba(255,255,255,0.045)',
            border: String(value || '').trim()
              ? '1px solid rgba(167,139,250,0.18)'
              : '1px solid rgba(255,255,255,0.055)',
            color: String(value || '').trim() ? '#FFFFFF' : '#4A5265',
          }}
        >
          Analisar mensagem
        </button>
      </div>
    </BottomSheetFrame>
  );
}

function SituationsSheet({ open, onClose, onSelect }) {
  const situations = [
    {
      id: 'sumiu',
      label: 'Sumiu',
      sub: 'não respondeu / visualizou',
      mode: 'mind',
      prompt: 'A pessoa sumiu ou não respondeu. Me ajuda a entender sem agir por impulso e me diga o melhor próximo passo.',
      icon: ShieldAlert,
    },
    {
      id: 'respondeu_seco',
      label: 'Respondeu seco',
      sub: 'frio, curto ou estranho',
      mode: 'insight',
      prompt: 'A pessoa respondeu seco. Analise de forma humana o que pode estar acontecendo e o que eu devo fazer agora.',
      icon: MessageCircle,
    },
    {
      id: 'chamar_sair',
      label: 'Chamar pra sair',
      sub: 'convite leve e natural',
      mode: 'sparks',
      prompt: 'Crie mensagens prontas para chamar essa pessoa para sair de um jeito natural, leve e sem pressão.',
      icon: CalendarCheck,
    },
    {
      id: 'pedir_desculpa',
      label: 'Pedir desculpa',
      sub: 'sem textão dramático',
      mode: 'mind',
      prompt: 'Me ajuda a pedir desculpa de forma simples, madura e natural, sem parecer dramático.',
      icon: Heart,
    },
    {
      id: 'puxar_assunto',
      label: 'Puxar assunto',
      sub: 'sem parecer entrevista',
      mode: 'sparks',
      prompt: 'Me dê mensagens prontas para puxar assunto de um jeito natural, sem pergunta de entrevista.',
      icon: Sparkles,
    },
    {
      id: 'conversa_esfriou',
      label: 'Esfriou',
      sub: 'voltar sem forçar',
      mode: 'mind',
      prompt: 'A conversa esfriou. Me diga como voltar com leveza, sem parecer cobrança.',
      icon: Clock3,
    },
    {
      id: 'ex_voltou',
      label: 'Ex voltou',
      sub: 'cuidado antes de agir',
      mode: 'mind',
      prompt: 'Meu ex voltou a falar. Me ajuda a entender com calma e escolher um próximo passo sem impulso.',
      icon: ShieldAlert,
    },
    {
      id: 'pos_encontro',
      label: 'Pós-encontro',
      sub: 'mensagem depois de sair',
      mode: 'sparks',
      prompt: 'Crie mensagens prontas para mandar depois de um encontro, de forma leve, natural e sem exagero.',
      icon: ClipboardCheck,
    },
  ];

  return (
    <BottomSheetFrame
      open={open}
      onClose={onClose}
      eyebrow="Situações"
      title="O que aconteceu?"
      subtitle="Escolhe o cenário. A Emy já abre no melhor modo para te ajudar."
    >
      <div className="px-4 pb-4 grid grid-cols-2 gap-2">
        {situations.map((item) => {
          const Icon = item.icon;

          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelect?.(item)}
              className="rounded-[20px] px-3 py-3 text-left"
              style={{
                background: 'rgba(255,255,255,0.030)',
                border: '1px solid rgba(255,255,255,0.058)',
                color: '#E8EAF0',
              }}
            >
              <span
                className="h-8 w-8 rounded-[13px] flex items-center justify-center mb-2"
                style={{
                  background: 'rgba(122,62,255,0.070)',
                  border: '1px solid rgba(167,139,250,0.11)',
                  color: '#C4B5FD',
                }}
              >
                <Icon size={14.5} strokeWidth={2.1} />
              </span>
              <span className="block text-[12.5px] font-black leading-tight">
                {item.label}
              </span>
              <span className="mt-1 block text-[10px] leading-snug" style={{ color: '#737B8D' }}>
                {item.sub}
              </span>
            </motion.button>
          );
        })}
      </div>
    </BottomSheetFrame>
  );
}

function DeluxePlanSheet({ open, currentPlan, onClose, onGenerate }) {
  const isDeluxe = currentPlan === 'deluxe';

  return (
    <BottomSheetFrame
      open={open}
      onClose={onClose}
      eyebrow="Plano Deluxe"
      title={isDeluxe ? 'Plano para esta conversa' : 'Prévia do plano avançado'}
      subtitle={
        isDeluxe
          ? 'A Emy usa o contexto atual para montar uma estratégia simples.'
          : 'No Deluxe, a Emy monta uma estratégia por conversa ou projeto.'
      }
    >
      <div className="px-5 pb-5">
        <div
          className="rounded-[24px] p-4"
          style={{
            background: 'rgba(212,175,55,0.060)',
            border: '1px solid rgba(212,175,55,0.13)',
          }}
        >
          {[
            'o que fazer agora',
            'o que evitar',
            'mensagem ideal',
            'se ela responder / se sumir',
          ].map((item) => (
            <div key={item} className="flex items-center gap-2 py-1">
              <Check size={13} strokeWidth={2.2} style={{ color: '#D4AF37' }} />
              <span className="text-[12px] font-semibold" style={{ color: '#DDE1EA' }}>
                {item}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={isDeluxe ? onGenerate : onClose}
          className="mt-4 w-full h-12 rounded-[20px] text-[14px] font-black"
          style={{
            background: isDeluxe
              ? 'linear-gradient(135deg, rgba(212,175,55,0.74), rgba(126,94,20,0.86))'
              : 'rgba(255,255,255,0.045)',
            border: isDeluxe
              ? '1px solid rgba(212,175,55,0.20)'
              : '1px solid rgba(255,255,255,0.060)',
            color: isDeluxe ? '#FFFFFF' : '#8E95A8',
          }}
        >
          {isDeluxe ? 'Gerar plano agora' : 'Disponível no Deluxe'}
        </button>
      </div>
    </BottomSheetFrame>
  );
}

function EvolutionNudge({ insight, onOpen, onClose }) {
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!insight) return undefined;

    const timer = setTimeout(() => {
      closeRef.current?.();
    }, 2600);

    return () => clearTimeout(timer);
  }, [insight?.type, insight?.shortTitle, insight?.title]);

  if (!insight) return null;

  const text = String(insight.shortTitle || insight.title || 'Você evoluiu com a Emy').trim();

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: -10, scale: 0.98, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -8, scale: 0.98, filter: 'blur(4px)' }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="absolute left-0 right-0 z-40 mx-auto px-4 flex justify-center pointer-events-none"
      style={{
        top: 76,
      }}
    >
      <span
        className="pointer-events-auto inline-flex max-w-[88vw] items-center gap-2 rounded-full px-3 py-1.5"
        style={{
          minHeight: 29,
          background:
            'linear-gradient(135deg, rgba(21,24,33,0.80), rgba(11,13,18,0.74))',
          border: '1px solid rgba(167,139,250,0.10)',
          boxShadow: '0 10px 24px rgba(0,0,0,0.32), 0 0 14px rgba(122,62,255,0.045)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          color: '#E8EAF0',
        }}
      >
        <TrendingUp
          size={12}
          strokeWidth={2.1}
          style={{ color: '#C4B5FD', flexShrink: 0 }}
        />

        <span
          className="truncate text-[10.5px] font-bold leading-none"
          style={{ maxWidth: '68vw' }}
        >
          {text}
        </span>

        <span
          className="text-[10.5px] font-bold leading-none"
          style={{ color: 'rgba(212,175,55,0.78)', flexShrink: 0 }}
        >
          →
        </span>
      </span>
    </motion.button>
  );
}

function buildEvolutionInsight({ user, messages, emyMode }) {
  const assistantCount = Array.isArray(messages)
    ? messages.filter((msg) => msg?.role === 'assistant').length
    : 0;

  const saved = safeReadJson(getFeatureUserKey(user, 'favorite_responses'), []);
  const results = safeReadJson(getFeatureUserKey(user, 'strategy_results'), []);
  const checkins = safeReadJson(getFeatureUserKey(user, 'daily_checkins'), []);
  const timeline = safeReadJson(getFeatureUserKey(user, 'timeline_events'), []);

  if (Array.isArray(results) && results.length > 0) {
    return {
      title: 'Você evoluiu em observar antes de agir.',
      shortTitle: 'Você evoluiu em observar antes de agir',
      subtitle: 'A Emy já está montando seu padrão de estratégia.',
      type: 'results',
    };
  }

  if (Array.isArray(checkins) && checkins.length > 0) {
    return {
      title: 'Você evoluiu em conversar com mais calma.',
      shortTitle: 'Você evoluiu em conversar com mais calma',
      subtitle: 'Seus check-ins ajudam a Emy ajustar melhor o tom.',
      type: 'checkin',
    };
  }

  if (Array.isArray(saved) && saved.length > 0) {
    return {
      title: 'Você está entendendo melhor seu estilo.',
      shortTitle: 'Você está entendendo melhor seu estilo',
      subtitle: 'As respostas salvas ajudam a Emy aprender o que combina com você.',
      type: 'saved',
    };
  }

  if (Array.isArray(timeline) && timeline.length > 1) {
    return {
      title: 'A Emy montou uma linha do tempo.',
      shortTitle: 'A Emy montou sua linha do tempo',
      subtitle: 'Você pode ver como a conversa foi evoluindo.',
      type: 'timeline',
    };
  }

  if (assistantCount >= 3 && emyMode === 'sparks') {
    return {
      title: 'Você está treinando mensagens mais naturais.',
      shortTitle: 'Você está treinando mensagens mais naturais',
      subtitle: 'Dá pra acompanhar isso na sua evolução.',
      type: 'sparks',
    };
  }

  if (assistantCount >= 3) {
    return {
      title: 'Você está organizando melhor suas conversas.',
      shortTitle: 'Você está organizando melhor suas conversas',
      subtitle: 'A Emy pode mostrar seu progresso com o tempo.',
      type: 'general',
    };
  }

  return null;
}



function FollowUpPrompt({ onReply, onDismiss }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      className="ml-2 mr-4 mt-2 mb-2"
    >
      <div
        className="rounded-[18px] px-3.5 py-3"
        style={{
          background: 'rgba(17,19,26,0.54)',
          border: '1px solid rgba(255,255,255,0.055)',
        }}
      >
        <p className="text-[13px] font-semibold leading-snug" style={{ color: '#F5F7FB' }}>
          E aí, o que aconteceu depois?
        </p>
        <p className="text-[11px] mt-1 leading-snug" style={{ color: '#737B8D' }}>
          Me conta se respondeu, sumiu ou mudou o clima que eu ajusto o próximo passo.
        </p>

        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onReply}
            className="h-8 rounded-full px-3 text-[11px] font-semibold"
            style={{
              color: '#FFFFFF',
              background: 'rgba(122,62,255,0.18)',
              border: '1px solid rgba(167,139,250,0.16)',
            }}
          >
            Responder
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="h-8 rounded-full px-3 text-[11px] font-semibold"
            style={{
              color: '#8E95A8',
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.045)',
            }}
          >
            Agora não
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function getCreationEventIcon(type = '') {
  const normalizedType = String(type || '').toLowerCase();

  if (normalizedType.includes('tone')) return Sparkles;
  if (normalizedType.includes('context')) return Plus;
  if (normalizedType.includes('generate')) return RefreshCw;
  if (normalizedType.includes('copy')) return Copy;
  if (normalizedType.includes('sent')) return Send;

  return Check;
}

function CreationTimelineEvent({ message, compact = false }) {
  const label = String(message?.sparkActionLabel || 'Evento da criação').trim();
  const text = String(message?.selectedOptionText || '').trim();
  const Icon = getCreationEventIcon(message?.sparkActionType);

  return (
    <div className={`flex justify-center ${compact ? 'my-0.5' : 'my-1.5'}`}>
      <div
        className={`inline-flex max-w-[88%] items-center gap-2 rounded-full ${compact ? 'px-2.5 py-1' : 'px-3 py-1.5'}`}
        style={{
          color: 'rgba(232,235,244,0.74)',
          background: 'rgba(11,13,18,0.28)',
          border: '1px solid rgba(255,255,255,0.050)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
        }}
      >
        <Icon
          size={compact ? 10.5 : 12}
          strokeWidth={2.25}
          style={{
            color:
              message?.sparkActionType === 'tone'
                ? '#C4B5FD'
                : message?.sparkActionType === 'context'
                ? '#D4AF37'
                : 'rgba(232,235,244,0.68)',
            flexShrink: 0,
          }}
        />
        <span className={`${compact ? 'text-[9.5px]' : 'text-[10.5px]'} font-bold leading-none`}>
          {label}
        </span>
        {text && (
          <span
            className={`${compact ? 'max-w-[150px] text-[9.5px]' : 'max-w-[240px] text-[10px]'} truncate font-medium leading-none`}
            style={{ color: 'rgba(142,149,168,0.78)' }}
          >
            {text}
          </span>
        )}
      </div>
    </div>
  );
}

function buildCreationSummaryChips(messages = []) {
  const safeMessages = Array.isArray(messages) ? messages : [];
  const latestSparksMessage = [...safeMessages]
    .reverse()
    .find((msg) => msg?.mode === 'sparks' && (msg?.sparkContext || msg?.rootActionLabel || msg?.actionLabel));

  if (!latestSparksMessage) return [];

  const context = latestSparksMessage?.sparkContext || latestSparksMessage || {};
  const selectedSubAction = context?.selectedInstagramSubAction || latestSparksMessage?.selectedInstagramSubAction || null;
  const chips = [
    context.categoryLabel,
    context.rootActionLabel || context.actionLabel || context.title,
    selectedSubAction?.label,
    context.rootStyleLabel || context.styleLabel || context.originalStyle,
  ]
    .map((chip) => String(chip || '').trim())
    .filter(Boolean);

  return [...new Set(chips)].slice(-4);
}

function CheckInSheet({ open, onClose, onSelect }) {
  const options = [
    { id: 'calmo', label: 'Calmo', sub: 'agir com leveza', dot: '#A78BFA' },
    { id: 'ansioso', label: 'Ansioso', sub: 'não agir no impulso', dot: '#D4AF37' },
    { id: 'duvida', label: 'Com dúvida', sub: 'entender antes de decidir', dot: '#8E95A8' },
    { id: 'saudade', label: 'Com saudade', sub: 'falar sem pesar', dot: '#C4B5FD' },
    { id: 'raiva', label: 'Com raiva', sub: 'baixar a tensão', dot: '#F59E0B' },
    { id: 'melhor', label: 'Quero agir melhor', sub: 'escolher o próximo passo', dot: '#D4AF37' },
  ];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[82]"
            style={{
              background: 'rgba(0,0,0,0.58)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-0 right-0 bottom-0 z-[83] px-4 pt-3"
            style={{ paddingBottom: 'calc(16px + var(--emy-safe-bottom))' }}
            initial={{ y: 320, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 320, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className="mx-auto max-w-md rounded-[30px] overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 50% -10%, rgba(122,62,255,0.14), transparent 38%), linear-gradient(180deg, rgba(21,24,33,0.98), rgba(11,13,18,0.98))',
                border: '1px solid rgba(255,255,255,0.075)',
                boxShadow: '0 -22px 64px rgba(0,0,0,0.58)',
              }}
            >
              <div className="mx-auto mt-2 h-1 w-10 rounded-full" style={{ background: 'rgba(255,255,255,0.10)' }} />

              <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
                <div>
                  <p
                    className="text-[10px] font-bold uppercase tracking-[0.18em]"
                    style={{ color: 'rgba(196,181,253,0.72)' }}
                  >
                    Check-in da Emy
                  </p>
                  <p className="mt-1 text-[18px] font-bold tracking-[-0.02em]" style={{ color: '#FFFFFF' }}>
                    Como você está agora?
                  </p>
                  <p className="text-[12px] mt-1 leading-snug" style={{ color: '#8E95A8' }}>
                    A Emy ajusta o tom antes de te orientar.
                  </p>
                </div>

                <button
                  onClick={onClose}
                  aria-label="Fechar"
                  className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(255,255,255,0.045)', color: '#8E95A8' }}
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              <div className="px-4 pb-4 grid grid-cols-2 gap-2">
                {options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onSelect(option.label)}
                    className="rounded-[19px] px-3 py-3 text-left"
                    style={{
                      background: 'rgba(255,255,255,0.032)',
                      border: '1px solid rgba(255,255,255,0.060)',
                      color: '#E8EAF0',
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: option.dot, boxShadow: `0 0 8px ${option.dot}44` }}
                      />
                      <span className="text-[13px] font-bold">{option.label}</span>
                    </span>
                    <span className="mt-1 block text-[10px] leading-tight" style={{ color: '#737B8D' }}>
                      {option.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function TimelineSheet({ open, onClose, items = [] }) {
  const visibleItems = Array.isArray(items) ? items.slice(-7) : [];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[82]"
            style={{
              background: 'rgba(0,0,0,0.58)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-0 right-0 bottom-0 z-[83] px-4 pt-3"
            style={{ paddingBottom: 'calc(16px + var(--emy-safe-bottom))' }}
            initial={{ y: 340, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 340, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className="mx-auto max-w-md rounded-[30px] overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 50% -10%, rgba(212,175,55,0.09), transparent 40%), linear-gradient(180deg, rgba(21,24,33,0.98), rgba(11,13,18,0.98))',
                border: '1px solid rgba(255,255,255,0.075)',
                boxShadow: '0 -22px 64px rgba(0,0,0,0.58)',
              }}
            >
              <div className="mx-auto mt-2 h-1 w-10 rounded-full" style={{ background: 'rgba(255,255,255,0.10)' }} />

              <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
                <div>
                  <p
                    className="text-[10px] font-bold uppercase tracking-[0.18em]"
                    style={{ color: 'rgba(212,175,55,0.68)' }}
                  >
                    Caminho da conversa
                  </p>
                  <p className="mt-1 text-[18px] font-bold tracking-[-0.02em]" style={{ color: '#FFFFFF' }}>
                    Linha do tempo
                  </p>
                  <p className="text-[12px] mt-1 leading-snug" style={{ color: '#8E95A8' }}>
                    A Emy organiza os passos para você não se perder.
                  </p>
                </div>

                <button
                  onClick={onClose}
                  aria-label="Fechar"
                  className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(255,255,255,0.045)', color: '#8E95A8' }}
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              <div className="px-5 pb-5">
                {visibleItems.length === 0 ? (
                  <div
                    className="rounded-[22px] px-4 py-5 text-center"
                    style={{
                      background: 'rgba(255,255,255,0.026)',
                      border: '1px solid rgba(255,255,255,0.055)',
                    }}
                  >
                    <Clock3 size={20} strokeWidth={1.8} className="mx-auto mb-2" style={{ color: '#A78BFA' }} />
                    <p className="text-[13px] font-semibold" style={{ color: '#E8EAF0' }}>
                      Ainda não há caminho suficiente.
                    </p>
                    <p className="text-[11px] mt-1 leading-snug" style={{ color: '#737B8D' }}>
                      Depois de algumas mensagens, a Emy mostra o resumo do que aconteceu.
                    </p>
                  </div>
                ) : (
                  <div className="relative pl-4">
                    <div
                      className="absolute left-[5px] top-2 bottom-2 w-px"
                      style={{ background: 'linear-gradient(180deg, rgba(167,139,250,0.22), rgba(212,175,55,0.18))' }}
                    />

                    <div className="flex flex-col gap-2">
                      {visibleItems.map((item, index) => (
                        <div key={`${item.title}-${index}`} className="relative rounded-[18px] px-3 py-3" style={{ background: 'rgba(255,255,255,0.028)', border: '1px solid rgba(255,255,255,0.052)' }}>
                          <span
                            className="absolute left-[-14px] top-4 h-2.5 w-2.5 rounded-full"
                            style={{
                              background: index === visibleItems.length - 1 ? '#D4AF37' : '#A78BFA',
                              boxShadow: index === visibleItems.length - 1
                                ? '0 0 10px rgba(212,175,55,0.32)'
                                : '0 0 10px rgba(167,139,250,0.24)',
                            }}
                          />
                          <p className="text-[12px] font-bold leading-tight" style={{ color: '#FFFFFF' }}>
                            {item.title}
                          </p>
                          <p className="text-[11px] mt-1 leading-snug" style={{ color: '#8E95A8' }}>
                            {item.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function AnxietyNudge({ onUse, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      className="mx-auto mt-2 w-fit max-w-[92vw] rounded-full px-3 py-1.5 flex items-center gap-2 pointer-events-auto"
      style={{
        background: 'rgba(17,19,26,0.84)',
        border: '1px solid rgba(212,175,55,0.16)',
        color: '#D4AF37',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      <ShieldAlert size={13} />
      <span className="text-[11px] font-semibold whitespace-nowrap">
        Parece ansiedade falando.
      </span>
      <button className="text-[11px] font-bold" style={{ color: '#FFFFFF' }} onClick={onUse}>
        Me ajuda
      </button>
      <button className="text-[11px]" style={{ color: '#8E95A8' }} onClick={onClose}>
        ×
      </button>
    </motion.div>
  );
}



const isLimitError = (err) => {
  const s = err?.response?.status ?? err?.status ?? 0, d = err?.response?.data ?? err?.data ?? {}, m = String(err?.message ?? ''), dd = String(d?.details ?? '');
  return [402,429].includes(s) || [d?.error, m, dd].some(v => String(v||'').toLowerCase().includes('limit') || [402,429].some(n => String(v||'').includes(n)));
};
const getErrorDetail = (err) => { const d = err?.response?.data ?? err?.data ?? {}; return d?.details || d?.message || d?.error || err?.message || 'Erro desconhecido'; };

async function compressImageBase64(base64, maxWidth = 900, quality = 0.72) {
  if (!base64 || typeof base64 !== 'string') return base64;
  if (!base64.startsWith('data:image')) return base64;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(base64);
    img.src = base64;
  });
}


function getEmyPersonalizationStorageKey(user) {
  return user?.id
    ? `${EMY_PERSONALIZATION_STORAGE_KEY}_${user.id}`
    : EMY_PERSONALIZATION_STORAGE_KEY;
}
function getEmyProfileStorageKey(user) {
  if (!user?.id) return null;
  return `emy_profile_${user.id}`;
}

function getStoredEmyPersonalization(user = null) {
  try {
    const profileKey = getEmyProfileStorageKey(user);

    if (profileKey) {
      const rawProfile = localStorage.getItem(profileKey);
      const profile = rawProfile ? JSON.parse(rawProfile) : {};
      const fromProfile = profile?.emyPersonalization || profile?.personalization;

      if (fromProfile) {
        return normalizeEmyPersonalization(fromProfile);
      }
    }

    const raw =
      localStorage.getItem(getEmyPersonalizationStorageKey(user)) ||
      localStorage.getItem(EMY_PERSONALIZATION_STORAGE_KEY);
    return raw
      ? normalizeEmyPersonalization(JSON.parse(raw))
      : normalizeEmyPersonalization(DEFAULT_EMY_PERSONALIZATION);
  } catch {
    return normalizeEmyPersonalization(DEFAULT_EMY_PERSONALIZATION);
  }
}




function DesktopRailButton({ icon: Icon, label, onClick, active = false }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      className="group relative flex h-11 w-11 items-center justify-center"
      style={{
        background: 'transparent',
        border: 'none',
        color: active ? '#D4AF37' : '#7A8192',
        boxShadow: 'none',
      }}
      aria-label={label}
      title={label}
    >
      {active && (
        <span
          className="absolute left-[3px] h-1.5 w-1.5 rounded-full"
          style={{
            background: '#D4AF37',
            boxShadow: '0 0 8px rgba(212,175,55,0.32)',
          }}
        />
      )}

      <Icon
        size={19}
        strokeWidth={2}
        style={{
          opacity: active ? 1 : 0.72,
          transition: 'opacity 0.18s ease, color 0.18s ease',
        }}
      />
    </motion.button>
  );
}

function DesktopIconRail({ onMenuOpen, onNewChat }) {
  const goTo = (pageName) => {
    try {
      window.location.href = createPageUrl(pageName);
    } catch {
      window.location.href = `/${pageName}`;
    }
  };

  return (
    <aside
      className="hidden lg:flex fixed left-0 top-0 bottom-0 z-30 w-[76px] flex-col items-center justify-between py-4"
      style={{
        background: 'transparent',
        borderRight: 'none',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        boxShadow: 'none',
      }}
    >
      <div className="flex flex-col items-center gap-3">
        <DesktopRailButton icon={Menu} label="Abrir menu" onClick={onMenuOpen} />

        <div
          className="h-5 w-px"
          style={{ background: 'rgba(255,255,255,0.035)' }}
        />

        <DesktopRailButton icon={MessageSquarePlus} label="Nova conversa" onClick={onNewChat} active />
        <DesktopRailButton icon={Search} label="Buscar conversas" onClick={() => goTo('ChatHistory')} />
        <DesktopRailButton icon={FolderOpen} label="Projetos" onClick={() => goTo('Projects')} />
      </div>

      <div className="flex flex-col items-center gap-3">
        <DesktopRailButton icon={Settings} label="Configurações" onClick={() => goTo('Settings')} />
        <DesktopRailButton icon={UserRound} label="Conta" onClick={onMenuOpen} />
      </div>
    </aside>
  );
}

function normalizeLegacySparkText(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function cleanLegacySparkOption(value = '') {
  return String(value || '')
    .replace(/\r/g, '')
    .replace(/\n+/g, ' ')
    .replace(/^[\s"“”'`]+/g, '')
    .replace(/["“”'`]+\s*$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+(essas|essas perguntas|essas mensagens|são leves|sao leves|boas para|boas pra).*$/i, '')
    .trim();
}

function extractLegacySparkOptionsFromText(raw = '') {
  const text = String(raw || '')
    .replace(/\r/g, '')
    .replace(/\n\s*(essas perguntas|essas mensagens|essas opções|são leves|sao leves|boas para|boas pra).*$/i, '');

  if (!text.trim()) return [];

  const matches = Array.from(
    text.matchAll(/(?:^|\n)\s*(\d{1,2})[.)\-:]\s*(["“”']?)([\s\S]*?)(?=(?:\n\s*\d{1,2}[.)\-:]\s*)|$)/g)
  );

  const options = matches
    .map((match) => cleanLegacySparkOption(match[3]))
    .filter((option) => {
      if (!option || option.length < 6) return false;
      if (option.length > 260) return false;
      if (/^https?:\/\//i.test(option)) return false;
      return true;
    });

  const unique = [];
  const seen = new Set();

  options.forEach((option) => {
    const key = normalizeLegacySparkText(option);
    if (!key || seen.has(key)) return;
    seen.add(key);
    unique.push(option);
  });

  return unique;
}

function isLikelyLegacySparksMessage(msg, previousUserText = '', options = []) {
  if (msg?.role !== 'assistant') return false;
  if (!Array.isArray(options) || options.length < 2) return false;
  if (msg?.mode === 'sparks') return true;

  const content = normalizeLegacySparkText(msg?.content || '');
  const previous = normalizeLegacySparkText(previousUserText || '');

  const blockedInsightOrMind =
    content.includes('[score]') ||
    content.includes('[sugestao]') ||
    content.includes('**conclusao') ||
    content.includes('**interpretacao') ||
    content.includes('**proximo passo') ||
    content.includes('leitura real') ||
    content.includes('mensagem pronta');

  if (blockedInsightOrMind) return false;

  const contentLooksLikeOptions = [
    'opcoes',
    'opcoes prontas',
    'sugestoes',
    'sugestoes para',
    'mensagens',
    'mensagens prontas',
    'escolhe',
    'escolha',
    'puxar assunto',
    'quebrar o gelo',
    'iniciar uma conversa',
  ].some((cue) => content.includes(cue));

  const previousLooksLikeSparks = [
    'me de ideias',
    'me dê ideias',
    'puxar assunto',
    'continuar a conversa',
    'flertar',
    'convidar',
    'cantada',
    'mensagens para',
    'respostas para',
    'crie mensagens',
    'criar mensagem',
  ].some((cue) => previous.includes(cue));

  return contentLooksLikeOptions || previousLooksLikeSparks;
}

function buildLegacySparkMessageFromText(msg, previousUserText = '', plan = 'free') {
  const options = extractLegacySparkOptionsFromText(msg?.content || '');

  if (!isLikelyLegacySparksMessage(msg, previousUserText, options)) {
    return null;
  }

  const maxOptions = plan === 'free' ? 3 : 4;
  const limitedOptions = options.slice(0, Math.min(maxOptions, options.length));

  return {
    ...msg,
    mode: 'sparks',
    content: 'Escolhe a que combina mais:',
    legacyRecovered: true,
    options: limitedOptions.map((text, index) => ({
      text,
      tag: index === 0 ? 'Mais natural' : index === 2 ? 'Boa pra continuar' : '',
      tagType: index === 0 ? 'gold' : index === 2 ? 'green' : '',
    })),
  };
}


const EMY_HOME_RETURN_SESSION_KEY = 'emy_home_return_snapshot_v1';

function safeSessionGet(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}

function safeSessionRemove(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}

function normalizeHomeReturnMessages(messages) {
  return Array.isArray(messages)
    ? messages.filter(Boolean).slice(-80)
    : [];
}

function isNextStepRequestText(text = '') {
  const normalized = String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return [
    'melhor proximo passo',
    'qual o proximo passo',
    'qual e o melhor proximo passo',
    'qual seria o proximo',
    'e agora',
    'o que mando depois',
    'oq mando depois',
    'como continuo',
    'por onde eu começo',
    'por onde eu comeco',
    'proximo movimento',
  ].some((cue) => normalized.includes(cue));
}

function getOptionTextsFromActionMessage(message = {}) {
  return (Array.isArray(message?.options) ? message.options : [])
    .map((option) => (typeof option === 'string' ? option : option?.text))
    .map((text) => String(text || '').trim())
    .filter(Boolean)
    .slice(0, 8);
}

function normalizeSparkOptionMarkKey(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSparksOptionText(option = '') {
  return String(typeof option === 'string' ? option : option?.text || '').trim();
}

function getSparksOptionTag(option = '') {
  if (typeof option === 'string') return '';

  return String(option?.tag || option?.badge || option?.tone || option?.style || '').trim();
}

function getSparksOptionActionMark(action = {}) {
  const type = String(action?.type || '').trim();

  if (type === 'refine') {
    return {
      type: 'refined',
      label: `Refinada${action?.refinementLabel ? `: ${action.refinementLabel}` : ''}`,
    };
  }

  if (type === 'sparks_option_sent') {
    return { type: 'used', label: 'Usada' };
  }

  if (type === 'sparks_option_copied') {
    return { type: 'used', label: 'Copiada' };
  }

  if (type === 'sparks_option_selected') {
    return { type: 'selected', label: 'Selecionada' };
  }

  return null;
}

function getSparksTimelineMark(message = {}) {
  const source = `${message?.sparkActionType || ''} ${message?.sparkActionLabel || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (source.includes('refine') || source.includes('ajust') || source.includes('tom')) {
    return { type: 'refined', label: 'Refinada' };
  }

  if (source.includes('sent') || source.includes('envi')) {
    return { type: 'used', label: 'Usada' };
  }

  if (source.includes('copy') || source.includes('copi')) {
    return { type: 'used', label: 'Copiada' };
  }

  if (source.includes('select') || source.includes('escolh')) {
    return { type: 'selected', label: 'Selecionada' };
  }

  return { type: 'used', label: 'Usada' };
}

function markSparksOptionInMessages(messages = [], sourceMessageId = '', optionText = '', mark = null) {
  const optionKey = normalizeSparkOptionMarkKey(optionText);

  if (!sourceMessageId || !optionKey || !mark) return messages;

  return messages.map((message) => {
    if (String(message?.id || '') !== sourceMessageId) return message;

    return {
      ...message,
      sparkOptionMarks: {
        ...(message.sparkOptionMarks || {}),
        [optionKey]: {
          ...mark,
          optionText,
          updatedAt: Date.now(),
        },
      },
    };
  });
}

function buildFocusedSparksOptionContext(action = {}) {
  const selectedOptionText = String(action.selectedOptionText || action.text || '').trim();
  if (!selectedOptionText) return null;

  const previousAssistantOptions = getOptionTextsFromActionMessage(action.message);
  const selectedOptionTag = String(action.selectedOptionTag || action.selectedOptionLabel || action.option?.tag || action.option?.label || '').trim();
  const selectedOptionTagType = String(action.selectedOptionTagType || action.option?.tagType || '').trim();
  const parentGroupId = String(action.parentGroupId || action.groupId || action.sourceGroupId || '').trim();
  const rootActionType = String(action.rootActionType || action.originalActionType || action.actionType || action.message?.rootActionType || '').trim();
  const rootActionLabel = String(action.rootActionLabel || action.originalActionLabel || action.actionLabel || action.message?.rootActionLabel || '').trim();
  const rootStyleLabel = String(action.rootStyleLabel || action.originalStyle || action.styleLabel || action.message?.rootStyleLabel || '').trim();
  const sourceUserMessage = String(action.sourceUserMessage || action.rootSourceMessage || action.originalUserIntent || action.message?.sourceUserMessage || '').trim();

  return {
    selectedOptionText,
    lastFocusedOptionText: selectedOptionText,
    focusedOptionText: selectedOptionText,
    selectedOptionTag,
    selectedOptionTagType,
    parentGroupId,
    parentGroupContext: {
      parentGroupId,
      sourceGroupId: action.sourceGroupId || parentGroupId || null,
      groupId: action.groupId || parentGroupId || null,
      previousAssistantOptions,
    },
    rootActionType,
    rootActionLabel,
    rootStyleLabel,
    sourceUserMessage,
    previousAssistantOptions,
  };
}

const INSIGHT_SHORTCUT_CONTEXT_LABELS = [
  'analisar conversa',
  'ela demonstrou interesse',
  'ela demonstrou interesse?',
  'o que ela quis dizer',
  'o que ela quis dizer?',
  'sinais',
  'quero ver os sinais dessa analise',
  'quero ver os sinais dessa análise',
  'interpretacao',
  'interpretação',
  'quero entender a interpretacao',
  'quero entender a interpretação',
  'proximo passo',
  'próximo passo',
  'qual e o proximo passo',
  'qual é o próximo passo',
  'mensagem ideal',
  'me da uma mensagem ideal',
  'me dá uma mensagem ideal',
  'analise completa',
  'análise completa',
  'quero a analise completa',
  'quero a análise completa',
  'quero ver mais detalhes',
];

function normalizeInsightContextLabel(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[?!.:,;"'`´~^()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isOnlyInsightShortcutContext(value = '') {
  const normalized = normalizeInsightContextLabel(value);
  if (!normalized) return true;

  return INSIGHT_SHORTCUT_CONTEXT_LABELS.some((label) => {
    const normalizedLabel = normalizeInsightContextLabel(label);
    return normalized === normalizedLabel || normalized === `quero ${normalizedLabel}`;
  });
}

function hasConcreteInsightContextText(value = '') {
  const raw = String(value || '').trim();
  const normalized = normalizeInsightContextLabel(raw);
  if (!normalized || isOnlyInsightShortcutContext(raw)) return false;

  const words = normalized.split(/\s+/).filter(Boolean);
  const hasQuotedMessage = /["“”'`]/.test(raw) && words.length >= 4;
  const mentionsCounterpartAction =
    /\b(ela|ele|a pessoa|meu ex|minha ex|ficante|crush|namorad[ao]|amig[ao])\b/.test(normalized) &&
    /\b(disse|falou|mandou|respondeu|perguntou|visualizou|sumiu|curtiu|comentou|chamou|convidou|bloqueou|apagou)\b/.test(normalized);
  const mentionsConversationArtifact =
    /\b(conversa|mensagem|print|screenshot|resumo|contexto|situacao|audio|foto)\b/.test(normalized) &&
    words.length >= 7;

  return hasQuotedMessage || mentionsCounterpartAction || mentionsConversationArtifact || words.length >= 12;
}

function hasPartialInsightContextText(value = '') {
  const raw = String(value || '').trim();
  const normalized = normalizeInsightContextLabel(raw);
  if (!normalized || isOnlyInsightShortcutContext(raw)) return false;
  if (hasConcreteInsightContextText(raw)) return false;

  const words = normalized.split(/\s+/).filter(Boolean);
  const mentionsRelationshipEvent =
    /\b(brigamos|discutimos|terminamos|voltamos|sumiu|visualizou|respondeu|chamou|conversamos|ficamos|encontramos|sai|saimos|ficante|ex|crush|namorad[ao]|amig[ao])\b/.test(normalized);
  const mentionsPartialSituation =
    /\b(ontem|hoje|agora|depois|antes|mensagem|conversa|situacao|clima|interesse|duvida|frio|fria|seco|seca|estranho|estranha)\b/.test(normalized);

  return (words.length >= 2 && mentionsRelationshipEvent) || (words.length >= 4 && mentionsPartialSituation) || words.length >= 5;
}

function buildNoContextInsightActionInstruction(actionId = '', actionLabel = 'Insight') {
  const common = [
    `O usuario escolheu "${actionLabel}", mas ainda nao existe conversa, print, mensagem ou resumo suficiente para analisar.`,
    'Nao finja que analisou uma situacao real. Nao invente sinais, intencoes ou sentimentos.',
  ];

  if (actionId === 'signals' || actionId === 'interest') {
    return [
      ...common,
      'Explique sinais comuns de interesse, reciprocidade, distancia e entusiasmo em blocos curtos.',
      'Finalize perguntando qual desses sinais mais parece com a situacao que o usuario esta vivendo.',
    ].join('\n');
  }

  if (actionId === 'ideal_message') {
    return [
      ...common,
      'Nao gere mensagem ficticia.',
      'Diga que ainda precisa entender a situacao e peça um print, a ultima mensagem ou um resumo rapido.',
    ].join('\n');
  }

  if (actionId === 'next_step' || actionId === 'best_approach' || actionId === 'avoid') {
    return [
      ...common,
      'Explique quais informacoes importam antes de decidir uma estrategia: o que foi dito, tom, ritmo, resposta da outra pessoa e objetivo do usuario.',
      'Finalize pedindo a ultima mensagem ou um resumo curto.',
    ].join('\n');
  }

  if (actionId === 'complete_analysis' || actionId === 'details') {
    return [
      ...common,
      'Explique quais aspectos a Insight normalmente analisa: tom, interesse, reciprocidade, intencao, ritmo, emocoes e possiveis interpretacoes.',
      'Finalize convidando o usuario a enviar a conversa, print ou resumo.',
    ].join('\n');
  }

  return [
    ...common,
    'Ensine como interpretar esse tipo de situacao de forma geral, sem personalizar no vazio.',
    'Finalize pedindo a mensagem, print ou resumo necessario para uma analise personalizada.',
  ].join('\n');
}

function normalizeUsedInsightAction(action = {}) {
  const id = String(action?.id || action?.label || '').trim();
  const label = String(action?.label || id).trim();

  if (!id || !label) return null;

  return {
    id,
    label,
    prompt: String(action?.prompt || '').trim(),
    mode: String(action?.mode || 'insight').trim(),
    usedAt: action?.usedAt || new Date().toISOString(),
  };
}

function markInsightActionUsedInMessages(messages = [], usage = {}) {
  const sourceMessageId = String(usage?.sourceMessageId || '').trim();
  const usedAction = normalizeUsedInsightAction(usage?.action || usage?.insightAction || usage);

  if (!sourceMessageId || !usedAction) return messages;

  return messages.map((message) => {
    if (String(message?.id || '').trim() !== sourceMessageId) return message;

    const previousUsed = Array.isArray(message?.usedInsightActions)
      ? message.usedInsightActions
      : [];
    const withoutDuplicate = previousUsed.filter(
      (action) => String(action?.id || action?.label || '').trim() !== usedAction.id
    );

    return {
      ...message,
      usedInsightActions: [...withoutDuplicate, usedAction],
    };
  });
}

export default function Home() {
  const { user: authUser, session } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const currentConvId = searchParams.get('chat');

  const [messages, setMessages] = useState([]);
  const [api, setApi] = useState(null);
  const [desktopMascotVoicePreview, setDesktopMascotVoicePreview] = useState({ text: '', listening: false });
  const [desktopMascotAssistantReveal, setDesktopMascotAssistantReveal] = useState({});
  const [desktopMascotLiveTurns, setDesktopMascotLiveTurns] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [topMenuExpanded, setTopMenuExpanded] = useState(false);
  const [verticalScreen, setVerticalScreen] = useState('scene');
  const [emyDaySnapshot, setEmyDaySnapshot] = useState(() => getActiveEmyDaySnapshot());
  const emyDayState = emyDaySnapshot.dayState;
  const [desktopMascotOpen, setDesktopMascotOpen] = useState(() => (
    isDesktopMascotNativeRuntime() && readDesktopMascotPreferences().mascotEnabled
  ));
  const [desktopMascotDelegatedVoiceKey, setDesktopMascotDelegatedVoiceKey] = useState('');
  const [isMobileEyeTrackingActive, setIsMobileEyeTrackingActive] = useState(false);
  const buttonRefs = useRef(new Map());
  const handleMobileEyeTrackingMove = useCallback((data) => {
    if (!data?.active) {
      buttonRefs.current.forEach((el) => { if (el) { el.style.transform = ''; el.style.boxShadow = ''; } });
      return;
    }
    window.cancelAnimationFrame(proximityRafRef.current);
    proximityRafRef.current = window.requestAnimationFrame(() => {
      const fingerX = data.x, fingerY = data.y;
      buttonRefs.current.forEach((el) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
        const dist = Math.hypot(fingerX - cx, fingerY - cy);
        if (dist <= 65) { el.style.transform = "translate3d(1px,-0.5px,0) scale(1.012)"; }
        else if (dist <= 115) { el.style.transform = "translate3d(0.5px,0.5px,0) scale(1.008)"; }
        else { el.style.transform = ""; }
      });
    });
  }, []);
  const homeView = verticalScreen === 'history' ? 'chat' : 'scene';
  const emyDayStateConfig = getEmyDayStateConfig(emyLive2DModel.pngRemix, emyDayState);
  const emySceneBackground =
    EMY_SCENE_ROOM_BACKGROUNDS[emyDayState] || emyDayStateConfig.scene || '/emy-chats-room-bg.png';
  const emyDesktopSceneBackground = emyDayStateConfig.sceneDesktop || emySceneBackground;

  useEffect(() => {
    if (!isDesktopMascotNativeRuntime()) return undefined;

    let mounted = true;
    import('@tauri-apps/api/event')
      .then((eventApi) => {
        if (mounted) setApi({ eventApi });
      })
      .catch(() => {
        if (mounted) setApi(null);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isDesktopMascotNativeRuntime()) return undefined;

    let mounted = true;
    const syncMascotStatus = async () => {
      const status = await getDesktopMascotStatus();
      if (mounted) setDesktopMascotOpen(Boolean(status?.mascotOpen));
    };

    syncMascotStatus();
    const unsubscribePrefs = subscribeDesktopMascotPreferences((prefs) => {
      setDesktopMascotOpen(Boolean(prefs?.mascotEnabled));
      syncMascotStatus();
    });
    const unsubscribeStatus = subscribeDesktopMascotStatus((status) => {
      setDesktopMascotOpen(Boolean(status?.mascotOpen));
    });

    window.addEventListener('focus', syncMascotStatus);

    return () => {
      mounted = false;
      unsubscribePrefs();
      unsubscribeStatus();
      window.removeEventListener('focus', syncMascotStatus);
    };
  }, []);

  useEffect(() => {
    if (!isDesktopMascotNativeRuntime()) return undefined;

    let assistant = null;
    let assistantIndex = -1;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index]?.role === 'assistant' && String(messages[index]?.content || '').trim()) {
        assistant = messages[index];
        assistantIndex = index;
        break;
      }
    }

    const assistantKey = assistant
      ? String(
          assistant.id ||
          assistant.messageId ||
          assistant.created_at ||
          `${assistantIndex}:${String(assistant.content || '').trim()}`
        )
      : '';

    if (!desktopMascotPushInitializedRef.current) {
      desktopMascotPushInitializedRef.current = true;
      desktopMascotLastPushedAssistantRef.current = assistantKey;
      return undefined;
    }

    if (!desktopMascotOpen) {
      // While the mascot is disabled, consume the current assistant key so an
      // old answer cannot be replayed/synchronized when the hidden WebView wakes.
      desktopMascotLastPushedAssistantRef.current = assistantKey;
      return undefined;
    }

    if (!assistant || assistantKey === desktopMascotLastPushedAssistantRef.current) return undefined;

    const featureAction = String(assistant.featureAction || '');
    if (assistant.desktopMascotLive || featureAction.startsWith('desktop_mascot')) return undefined;

    let sourceUser = null;
    for (let index = assistantIndex - 1; index >= 0; index -= 1) {
      if (messages[index]?.role === 'user') {
        sourceUser = messages[index];
        break;
      }
    }

    const payload = {
      messageId: assistantKey,
      text: String(assistant.content || '').trim(),
      mode: assistant.mode || 'mind',
      userText: String(sourceUser?.content || '').trim(),
      hasImage: Boolean(sourceUser?.imageBase64 || sourceUser?.imageUrl),
      syncOnly: false,
      speakInMascot: true,
      source: 'main_chat',
    };

    // Once a response is handed to the mascot, keep ownership of that exact
    // response with the mascot even if the mascot is hidden immediately after.
    // Otherwise closing the mascot makes the main chat replay the same voice.
    setDesktopMascotDelegatedVoiceKey(assistantKey);

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(DESKTOP_MASCOT_BROADCAST_CHANNEL);
        channel.postMessage(payload);
        channel.close();
      }
    } catch {}

    import('@tauri-apps/api/event')
      .then(async ({ emitTo, emit }) => {
        try {
          await emitTo('mascot', DESKTOP_MASCOT_PUSH_ASSISTANT_EVENT, payload);
        } catch {
          await emit(DESKTOP_MASCOT_PUSH_ASSISTANT_EVENT, payload);
        }
        desktopMascotLastPushedAssistantRef.current = assistantKey;
      })
      .catch(() => {
        setDesktopMascotDelegatedVoiceKey((current) => (
          current === assistantKey ? '' : current
        ));
      });

    return undefined;
  }, [desktopMascotOpen, messages]);

  useEffect(() => {
    const handleTopNavigationState = (event) => {
      setTopMenuExpanded(Boolean(event.detail?.expanded));
    };

    window.addEventListener('emy:top-navigation-state', handleTopNavigationState);
    return () => window.removeEventListener('emy:top-navigation-state', handleTopNavigationState);
  }, []);

  useEffect(() => {
    const syncEmyDayState = () => {
      const nextDaySnapshot = getActiveEmyDaySnapshot();

      setEmyDaySnapshot((currentDaySnapshot) => {
        if (currentDaySnapshot?.key === nextDaySnapshot.key) return currentDaySnapshot;
        return nextDaySnapshot;
      });
    };

    syncEmyDayState();
    const intervalId = window.setInterval(syncEmyDayState, EMY_DAY_STATE_UPDATE_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (emyDayState !== 'afternoon') {
      setManualAfternoonPoseIndex(0);
    }
  }, [emyDayState]);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousHtmlHeight = html.style.height;
    const previousBodyHeight = body.style.height;

    html.scrollTop = 0;
    body.scrollTop = 0;
    window.scrollTo(0, 0);

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    html.style.height = '100%';
    body.style.height = '100%';

    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
      html.style.height = previousHtmlHeight;
      body.style.height = previousBodyHeight;
    };
  }, []);

  useEffect(() => {
    const handleDesktopMenuRequest = () => setMenuOpen(true);
    window.addEventListener('emy:request-menu-open-from-sidemenu', handleDesktopMenuRequest);
    return () => window.removeEventListener('emy:request-menu-open-from-sidemenu', handleDesktopMenuRequest);
  }, []);

  useEffect(() => {
    const handleMenuButtonClick = (event) => {
      const target = event.target;
      const menuButton = target?.closest?.('button[aria-label="Abrir menu"]');

      if (menuButton) {
        setMenuOpen(true);
      }
    };

    document.addEventListener('click', handleMenuButtonClick, true);

    return () => {
      document.removeEventListener('click', handleMenuButtonClick, true);
    };
  }, []);
  const [emyMode, setEmyMode] = useState('sparks');
  const [activeMode, setActiveMode] = useState(null);
  const [sparksSessionActive, setSparksSessionActive] = useState(false);
  const [sparksInputActive, setSparksInputActive] = useState(false);
  const [welcomeQuickActionsLocked, setWelcomeQuickActionsLocked] = useState(false);
  const [pendingWelcomeContextAction, setPendingWelcomeContextAction] = useState(null);
  const [pendingSceneActionFlow, setPendingSceneActionFlow] = useState(null);
  const [sceneFlowDirection, setSceneFlowDirection] = useState(1);
  const [lastSceneGeneratedAction, setLastSceneGeneratedAction] = useState(null);
  const [chatInputResetKey, setChatInputResetKey] = useState(0);
  const [forceOpenTextKey, setForceOpenTextKey] = useState(0);
  const [pendingContextRequest, setPendingContextRequest] = useState(null);
  const [lastFocusedSparksOption, setLastFocusedSparksOption] = useState(null);
  const [settledSceneSparksMessageIds, setSettledSceneSparksMessageIds] = useState(() => new Set());
  const [selectedSceneSparkIndex, setSelectedSceneSparkIndex] = useState(null);
  const [showActiveResponseTonePanel, setShowActiveResponseTonePanel] = useState(false);
  const [showActiveResponseActionPanel, setShowActiveResponseActionPanel] = useState(false);
  const [showSceneSparksContextPanel, setShowSceneSparksContextPanel] = useState(false);
  const [sceneSparksContextText, setSceneSparksContextText] = useState('');
  const [sceneSparksContextAppliedText, setSceneSparksContextAppliedText] = useState('');
  const [sceneSparksContextPulseActive, setSceneSparksContextPulseActive] = useState(false);
  const [selectedSceneExpandedSparkKey, setSelectedSceneExpandedSparkKey] = useState(null);
  const [showSceneExpandedTonePanel, setShowSceneExpandedTonePanel] = useState(false);
  const [sceneSparkActionMarks, setSceneSparkActionMarks] = useState({});
  const [sceneResponseSequence, setSceneResponseSequence] = useState({ key: '', animate: false });
  const [emySceneIdeaPoseKey, setEmySceneIdeaPoseKey] = useState('');
  const [manualAfternoonPoseIndex, setManualAfternoonPoseIndex] = useState(0);
  const [sceneRevealedActionCount, setSceneRevealedActionCount] = useState(MAX_SCENE_SIDE_ACTIONS);
  const [emySceneTextSpeaking, setEmySceneTextSpeaking] = useState(false);
  const [sceneVisibleAssistantText, setSceneVisibleAssistantText] = useState('');
  const [sceneIdeaLeadReadyKey, setSceneIdeaLeadReadyKey] = useState('');
  const [sceneHistoryExpanded, setSceneHistoryExpanded] = useState(false);
  const [sceneHistoryProgress, setSceneHistoryProgress] = useState(0);
  const [sceneHistoryDragging, setSceneHistoryDragging] = useState(false);
  const [sceneHistoryExiting, setSceneHistoryExiting] = useState(false);
  const [sceneHistoryPullOffset, setSceneHistoryPullOffset] = useState(0);
  const [sceneHistoryDesktopButtonVisible, setSceneHistoryDesktopButtonVisible] = useState(false);
  const [emySceneVoiceSpeaking, setEmySceneVoiceSpeaking] = useState(false);
  const [voiceCallActive, setVoiceCallActive] = useState(false);
  const [voiceCallState, setVoiceCallState] = useState(VOICE_CALL_STATES.IDLE);
  const [voiceCallMuted, setVoiceCallMuted] = useState(false);
  const [voiceCallSpeakerMuted, setVoiceCallSpeakerMuted] = useState(false);
  const [voiceCallOptionsOpen, setVoiceCallOptionsOpen] = useState(false);
  const [sceneAttachMenuOpen, setSceneAttachMenuOpen] = useState(false);
  const [voiceCallTypingTransition, setVoiceCallTypingTransition] = useState(false);
  const voiceCallTypingTransitionTimeoutRef = useRef(0);
  const [voiceCallSpeaking, setVoiceCallSpeaking] = useState(false);
  const [, setVoiceCallNotice] = useState('');
  const [emyVoiceAudio, setEmyVoiceAudio] = useState(null);
  const [sceneVoicePlan, setSceneVoicePlan] = useState(null);
  const [sceneVoiceStartedKey, setSceneVoiceStartedKey] = useState('');
  const [sceneVoiceDurationMs, setSceneVoiceDurationMs] = useState(0);
  const [sceneVoiceProgress, setSceneVoiceProgress] = useState(null);
  const [sparksPresentationStartedKey, setSparksPresentationStartedKey] = useState('');
  const sceneVoiceProgressLastAtRef = useRef(0);
  const sceneVoiceProgressLastValueRef = useRef(0);
  const sceneVoiceFallbackTimeoutRef = useRef(0);
  const sceneIntroMessage = SCENE_INTRO_MESSAGES[0];
  const [sceneIntroText, setSceneIntroText] = useState('');
  const [sceneIntroSubtitleVisible, setSceneIntroSubtitleVisible] = useState(false);
  const [sceneIntroPoseActive, setSceneIntroPoseActive] = useState(false);
  const emySceneSpeaking =
    emySceneVoiceSpeaking ||
    voiceCallSpeaking ||
    sceneIntroPoseActive ||
    (emySceneTextSpeaking && !sceneVoiceStartedKey);
  const sceneAwaitingAssistantRef = useRef(false);
  const sceneFreshRequestInPageRef = useRef(false);
  const sceneIdeaPoseTimeoutRef = useRef(0);
  const sceneIdeaStartTimeoutRef = useRef(0);
  const sceneIdeaLeadTimeoutRef = useRef(0);
  const sceneThinkingReactionTimeoutRef = useRef(0);
  const sceneThinkingReactionPlayedRef = useRef(false);
  const responseStuckTimeoutRef = useRef(0);
  const sceneIntroTimersRef = useRef([]);
  const sceneIntroStartedRef = useRef(false);
  const sceneIntroRunningRef = useRef(false);
  const sceneIntroSpeechActiveRef = useRef(false);
  const voiceCallRecognitionRef = useRef(null);
  const voiceCallRestartTimerRef = useRef(0);
  const voiceCallSubmitTimerRef = useRef(0);
  const voiceCallLastTranscriptRef = useRef('');
  const voiceCallPendingTranscriptRef = useRef('');
  const voiceCallPendingResponseKeyRef = useRef('');
  const voiceCallSpokenResponseKeysRef = useRef(new Set());
  const startVoiceCallListeningRef = useRef(null);
  const voiceCallActiveRef = useRef(false);
  const voiceCallMutedRef = useRef(false);
  const voiceCallProcessingRef = useRef(false);
  const voiceCallSpeakingRef = useRef(false);
  const voiceCallLiveModeRef = useRef(false);

  const mobileLiveVoice = useMascotLiveVoice({
    messages,
    instructions: MOBILE_LIVE_VOICE_INSTRUCTIONS,
    // Mobile must request and keep the real microphone before negotiating WebRTC.
    prewarm: false,
    onUserSpeechStart: () => {
      if (!voiceCallActiveRef.current || voiceCallMutedRef.current) return;
      setVoiceCallNotice('Ouvindo...');
      setVoiceCallState(VOICE_CALL_STATES.LISTENING);
    },
    onUserTranscript: (turn) => {
      if (!voiceCallActiveRef.current || voiceCallMutedRef.current) return;
      const text = String(turn?.text || '').trim();
      if (text) setVoiceCallNotice(text);
    },
    onUserFinal: (turn) => {
      const text = String(turn?.text || '').trim();
      if (!text || !voiceCallActiveRef.current) return false;

      setVoiceCallNotice('');
      setMessages((current) => [
        ...current,
        {
          id: turn?.turnId || `mobile_live_user_${Date.now()}`,
          role: 'user',
          content: text,
          mode: 'mind',
          mobileVoiceCallLive: true,
        },
      ].slice(-120));
      return true;
    },
    onAssistantTranscript: (turn) => {
      if (!voiceCallActiveRef.current) return;
      const text = String(turn?.text || '').trim();
      const turnId = String(turn?.turnId || '').trim();

      if (text && turnId) {
        setMessages((current) => {
          const next = [...current];
          const index = next.findIndex(
            (message) => message?.id === turnId && message?.mobileVoiceCallLive
          );
          const liveMessage = {
            id: turnId,
            role: 'assistant',
            content: text,
            mode: 'mind',
            mobileVoiceCallLive: true,
            mobileVoiceCallStreaming: true,
          };

          if (index >= 0) next[index] = { ...next[index], ...liveMessage };
          else next.push(liveMessage);
          return next.slice(-120);
        });
      }

      voiceCallSpeakingRef.current = true;
      setVoiceCallSpeaking(true);
      setEmySceneVoiceSpeaking(true);
      setVoiceCallState(VOICE_CALL_STATES.SPEAKING);
      setVoiceCallNotice('');
    },
    onAssistantFinal: (turn) => {
      if (!voiceCallActiveRef.current) return;
      const text = String(turn?.text || '').trim();
      const turnId = String(turn?.turnId || '').trim() || `mobile_live_assistant_${Date.now()}`;

      if (text) {
        setMessages((current) => {
          const next = [...current];
          const index = next.findIndex(
            (message) => message?.id === turnId && message?.mobileVoiceCallLive
          );
          const liveMessage = {
            id: turnId,
            role: 'assistant',
            content: text,
            mode: 'mind',
            mobileVoiceCallLive: true,
            mobileVoiceCallStreaming: false,
          };

          if (index >= 0) next[index] = { ...next[index], ...liveMessage };
          else next.push(liveMessage);
          return next.slice(-120);
        });
      }

      voiceCallSpeakingRef.current = false;
      setVoiceCallSpeaking(false);
      setEmySceneVoiceSpeaking(false);
      if (voiceCallActiveRef.current && !voiceCallMutedRef.current) {
        setVoiceCallState(VOICE_CALL_STATES.LISTENING);
      }
    },
    onBargeIn: () => {
      voiceCallSpeakingRef.current = false;
      setVoiceCallSpeaking(false);
      setEmySceneVoiceSpeaking(false);
      if (voiceCallActiveRef.current && !voiceCallMutedRef.current) {
        setVoiceCallState(VOICE_CALL_STATES.LISTENING);
      }
    },
    onError: (error) => {
      if (!voiceCallActiveRef.current) return;
      setVoiceCallNotice(getMicrophoneErrorMessage(error?.name || error?.message));
    },
    onUnavailable: (error) => {
      voiceCallSpeakingRef.current = false;
      setVoiceCallSpeaking(false);
      setEmySceneVoiceSpeaking(false);
      setVoiceCallState(
        voiceCallMutedRef.current ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING
      );
      setVoiceCallNotice(
        getMicrophoneErrorMessage(error?.name || error?.message) ||
        'Não consegui iniciar o áudio da ligação. Tente novamente.'
      );
    },
  });

  const [user, setUser] = useState(() =>
    applyLocalDevPlanOverride(authUser || session?.user || null)
  );
  const [targetGender, setTargetGender] = useState('neutral');
  const [relationshipType, setRelationshipType] = useState('unknown');
  const [currentConvIdState, setCurrentConvId] = useState(currentConvId);
  const [limitModalOpen, setLimitModalOpen] = useState(false);
  const [showCreditWarning, setShowCreditWarning] = useState(false);
  const [showDailyUsagePopup, setShowDailyUsagePopup] = useState(true);
  const [clockNow, setClockNow] = useState(() => new Date());
  const [currentTitle, setCurrentTitle] = useState('');
  const [titleToast, setTitleToast] = useState(null);
  const [memoryLearnedToast, setMemoryLearnedToast] = useState(null);
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  const [editingTitleValue, setEditingTitleValue] = useState('');
  const [adaptiveSparksSuggestions, setAdaptiveSparksSuggestions] = useState([]);
  const [adaptiveSparksLoading, setAdaptiveSparksLoading] = useState(false);
  const [pendingMemoryDetail, setPendingMemoryDetail] = useState(null);
  const emyMemoryPreferences = useEmyMemoryPolicy(user?.id);
  const sparksUseMemories = emyMemoryPreferences.enabled;
  const setSparksUseMemories = emyMemoryPreferences.setEnabled;
  const [memorySelection, setMemorySelection] = useState({ owner: null, text: '', id: null });
  const sparksMemory = memorySelection.owner === user?.id ? memorySelection.text : '';
  const setSparksMemory = useCallback((value, record = null) => {
    setMemorySelection({ owner: user?.id || null, text: String(value || '').trim(), id: record?.id || null });
  }, [user?.id]);
  const [dismissedMemoryNudge, setDismissedMemoryNudge] = useState(false);
  const [memoryNudgeIndex, setMemoryNudgeIndex] = useState(0);
  const [seenMemoryNudgeKeys, setSeenMemoryNudgeKeys] = useState(() => readSeenMemoryNudges(null));
  const [emyPersonalization, setEmyPersonalization] = useState(() =>
    getStoredEmyPersonalization()
  );
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [projectDraftName, setProjectDraftName] = useState('');
  const [projectActionLoading, setProjectActionLoading] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [beforeSendOpen, setBeforeSendOpen] = useState(false);
  const [beforeSendText, setBeforeSendText] = useState('');
  const [situationsOpen, setSituationsOpen] = useState(false);
  const [deluxePlanOpen, setDeluxePlanOpen] = useState(false);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const [dismissedFollowUpKey, setDismissedFollowUpKey] = useState('');
  const [dismissedEvolutionKey, setDismissedEvolutionKey] = useState('');
  const [anxietyNudge, setAnxietyNudge] = useState(null);

  const hasSparksMemory = Boolean(sparksMemory?.trim());
  const activeSparksMemoryText = sparksUseMemories ? String(sparksMemory || '').trim() : '';
  const emyPersonalizationPayload = buildEmyPersonalizationPayload(emyPersonalization);
  const emyPersonalizationExtras = buildEmyPersonalizationExtras(emyPersonalization);
  const userMemories = useEmyMemories(user?.id);
  const selectedMemoryId = sparksMemory
    ? (memorySelection.id || userMemories.find((item) => item.text === sparksMemory)?.id || null) : null;
  const selectedMemoryRevision = userMemories.find((item) => item.id === selectedMemoryId)?.revision || 0;
  useEffect(() => {
    if (!userMemories.loading && !userMemories.error && memorySelection.owner === user?.id && memorySelection.id
      ) {
      const current = userMemories.find((item) => item.id === memorySelection.id);
      if (!current) setMemorySelection({ owner: user?.id || null, text: '', id: null });
      else if (current.text !== memorySelection.text) setMemorySelection((old) => ({ ...old, text: current.text }));
    }
  }, [userMemories, memorySelection.owner, memorySelection.id, memorySelection.text, user?.id]);
  const scrollAnchorRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const scrollContentRef = useRef(null);
  const bottomBarRef = useRef(null);
  const sceneAreaUpperRef = useRef(null);
  const autoScrollUntilRef = useRef(0);
  const suppressContentAutoScrollUntilRef = useRef(0);
  const stickToBottomRef = useRef(true);
  const userScrollIntentUntilRef = useRef(0);
  const [bottomBarHeight, setBottomBarHeight] = useState(96);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardInsetHeight, setKeyboardInsetHeight] = useState(0);
  const [visibleViewportHeight, setVisibleViewportHeight] = useState(() => {
    if (typeof window === 'undefined') return 720;

    return Math.round(window.visualViewport?.height || window.innerHeight || 720);
  });
  const stableViewportHeightRef = useRef(visibleViewportHeight);
  const [sceneIsMobileLayout, setSceneIsMobileLayout] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;

    return window.matchMedia(SCENE_MOBILE_LAYOUT_QUERY).matches;
  });
  const [sceneIsCompactDesktopLayout, setSceneIsCompactDesktopLayout] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;

    return window.matchMedia(SCENE_COMPACT_DESKTOP_LAYOUT_QUERY).matches;
  });
  const [sceneEmyFocusMode, setSceneEmyFocusMode] = useState(false);
  const [sceneBoredSleepStartedAt, setSceneBoredSleepStartedAt] = useState(0);
  const [sceneBoredSleepWakeToken, setSceneBoredSleepWakeToken] = useState(0);
  const [sceneHistoryLookTarget, setSceneHistoryLookTarget] = useState({ active: false, x: 0, y: 0 });
  const [sceneReactionGazeIntent, setSceneReactionGazeIntent] = useState({
    target: EMY_GAZE_TARGETS.CENTER,
    intensity: 0,
    token: 0,
  });
  const loadedConvIdRef = useRef(null);
  const desktopMascotPushInitializedRef = useRef(false);
  const desktopMascotLastPushedAssistantRef = useRef('');
  const swipeStartXRef = useRef(null);
  const swipeStartYRef = useRef(null);
  const swipeCanOpenMenuRef = useRef(false);
  const verticalViewSwipeRef = useRef(null);
  const sceneHistoryPullRef = useRef(null);
  const sceneHistoryExitTimeoutRef = useRef(0);
  const sceneExpandedHistoryRef = useRef(null);
  const creditWarningTimeoutRef = useRef(null);
  const titleToastTimeoutRef = useRef(null);
  const pendingCreditMessageRef = useRef(null);
  const adaptiveSuggestionsLoadedForRef = useRef('');
  const sparksFollowUpTimerRef = useRef(null);
  const sparksFollowUpScheduledRef = useRef(null);
  const sceneSparksContextPulseTimeoutRef = useRef(null);
  const sceneReactionGazeReturnTimeoutRef = useRef(0);
  const sceneReactionGazeTokenRef = useRef(0);
  const sceneBodyInteractionLookBlockUntilRef = useRef(0);
  const activeHomeUserIdRef = useRef(null);
  const activeEmyRequestRef = useRef(0);
  const emyGenerationInFlightRef = useRef(false);
  const lastSceneBodyFocusClickRef = useRef(0);
  const voiceCallPreviousFocusModeRef = useRef(false);

  const triggerSceneGaze = useCallback((target, options = {}) => {
    if (typeof window === 'undefined') return;
    // On mobile, taps must never steer Emy's eyes. Touch is reserved for
    // focus/body interaction; gaze changes come only from her own behavior.
    if (sceneIsMobileLayout) return;

    const nextTarget = target || EMY_GAZE_TARGETS.CENTER;
    const holdMs = Number(options.holdMs ?? SCENE_GAZE_RETURN_MS[nextTarget] ?? 900);
    const intensity = Number(options.intensity ?? 1);
    const token = sceneReactionGazeTokenRef.current + 1;

    sceneReactionGazeTokenRef.current = token;
    setSceneReactionGazeIntent({
      target: nextTarget,
      intensity,
      token,
    });

    if (sceneReactionGazeReturnTimeoutRef.current) {
      window.clearTimeout(sceneReactionGazeReturnTimeoutRef.current);
      sceneReactionGazeReturnTimeoutRef.current = 0;
    }

    if (
      nextTarget === EMY_GAZE_TARGETS.CENTER ||
      nextTarget === EMY_GAZE_TARGETS.USER ||
      holdMs <= 0
    ) {
      return;
    }

    sceneReactionGazeReturnTimeoutRef.current = window.setTimeout(() => {
      if (sceneReactionGazeTokenRef.current !== token) return;

      sceneReactionGazeTokenRef.current = token + 1;
      setSceneReactionGazeIntent({
        target: EMY_GAZE_TARGETS.CENTER,
        intensity: 0,
        token: token + 1,
      });
      sceneReactionGazeReturnTimeoutRef.current = 0;
    }, Math.max(600, Math.min(holdMs, 1200)));
  }, [sceneIsMobileLayout]);

  const openMenuWithGaze = useCallback(() => {
    triggerSceneGaze(EMY_GAZE_TARGETS.LEFT_MENU, { holdMs: 760, intensity: 0.95 });
    setMenuOpen(true);
  }, [triggerSceneGaze]);

  const handleSceneBottomBarPointerDown = useCallback((event) => {
    const target = event.target;

    if (target?.closest?.('textarea, input, [data-emy-input-look-target="input"]')) {
      triggerSceneGaze(EMY_GAZE_TARGETS.INPUT, { holdMs: 1040, intensity: 0.95 });
      return;
    }

    if (target?.closest?.('button')) {
      triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 820, intensity: 0.85 });
    }
  }, [triggerSceneGaze]);

  const invalidateEmyResponse = useCallback((reason = 'navigation') => {
    activeEmyRequestRef.current += 1;
    emyGenerationInFlightRef.current = false;
    setIsTyping(false);

    window.dispatchEvent(
      new CustomEvent('emy:response-invalidated', {
        detail: { reason, requestVersion: activeEmyRequestRef.current },
      })
    );
  }, []);

  const getEmyRequestId = useCallback(() => {
    if (emyGenerationInFlightRef.current) return null;

    emyGenerationInFlightRef.current = true;
    activeEmyRequestRef.current += 1;
    return activeEmyRequestRef.current;
  }, []);

  const isEmyRequestActive = useCallback((requestId) => {
    return Number(requestId) === Number(activeEmyRequestRef.current);
  }, []);

  const releaseEmyRequest = useCallback((requestId) => {
    if (Number(requestId) === Number(activeEmyRequestRef.current)) {
      emyGenerationInFlightRef.current = false;
    }
  }, []);

  const handleCancelEmyResponse = useCallback(() => {
    invalidateEmyResponse('user_cancelled');
  }, [invalidateEmyResponse]);
  const homeReturnRestoredRef = useRef(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setShowDailyUsagePopup(true);
    const timer = setTimeout(() => setShowDailyUsagePopup(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setClockNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleMemoryUpdated = (event) => {
      const action = event?.detail?.action;
      const memoryText = String(event?.detail?.memory?.text || '').trim();

      if (!['created', 'updated'].includes(action)) return;

      setMemoryLearnedToast({
        text: memoryText.length > 34 ? `${memoryText.slice(0, 31).trim()}…` : memoryText,
      });
    };

    window.addEventListener('emy:memories-updated', handleMemoryUpdated);

    return () => {
      window.removeEventListener('emy:memories-updated', handleMemoryUpdated);
    };
  }, []);

  useEffect(() => {
    if (!memoryLearnedToast) return undefined;

    const timer = setTimeout(() => {
      setMemoryLearnedToast(null);
    }, 2400);

    return () => clearTimeout(timer);
  }, [memoryLearnedToast]);

  useEffect(() => {
    return () => {
      if (sparksFollowUpTimerRef.current) {
        clearTimeout(sparksFollowUpTimerRef.current);
        sparksFollowUpTimerRef.current = null;
      }

      if (sceneSparksContextPulseTimeoutRef.current) {
        clearTimeout(sceneSparksContextPulseTimeoutRef.current);
        sceneSparksContextPulseTimeoutRef.current = null;
      }

      if (sceneReactionGazeReturnTimeoutRef.current) {
        clearTimeout(sceneReactionGazeReturnTimeoutRef.current);
        sceneReactionGazeReturnTimeoutRef.current = 0;
      }
    };
  }, []);

  useEffect(() => {
    if (emyMode === 'sparks') return;

    if (sparksFollowUpTimerRef.current) {
      clearTimeout(sparksFollowUpTimerRef.current);
      sparksFollowUpTimerRef.current = null;
      sparksFollowUpScheduledRef.current = null;
    }
  }, [emyMode]);

  useEffect(() => {
    const lastMessage = messages[messages.length - 1];

    if (lastMessage?.role !== 'user') return;
    if (!sparksFollowUpTimerRef.current) return;

    clearTimeout(sparksFollowUpTimerRef.current);
    sparksFollowUpTimerRef.current = null;
    sparksFollowUpScheduledRef.current = null;
  }, [messages.length]);

  useEffect(() => {
    if (!currentConvIdState) return;

    if (sparksFollowUpTimerRef.current) {
      clearTimeout(sparksFollowUpTimerRef.current);
      sparksFollowUpTimerRef.current = null;
      sparksFollowUpScheduledRef.current = null;
    }
  }, [currentConvIdState]);



  // Memory preferences are account-scoped; the legacy global browser key is no longer used.

  const getLocalDateKey = useCallback((value = null) => {
    if (!value) return '';

    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value || '').slice(0, 10);
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }, []);

  const getNextDailyReset = useCallback(() => {
    const next = new Date();
    next.setHours(24, 0, 0, 0);
    return next;
  }, []);

  const formatResetCountdown = useCallback((targetDate, nowDate = new Date()) => {
    const diff = Math.max(0, targetDate.getTime() - nowDate.getTime());

    const totalSeconds = Math.floor(diff / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');

    return `${hours}:${minutes}:${seconds}`;
  }, []);

  const normalizeUserForState = useCallback((freshUser, previousUser = {}) => {
    return {
      ...previousUser,
      ...freshUser,
      credits:
        typeof freshUser?.credits !== 'undefined'
          ? Number(freshUser.credits ?? 0)
          : Number(previousUser?.credits ?? 0),
      plan:
        typeof freshUser?.plan !== 'undefined'
          ? freshUser.plan || 'free'
          : previousUser?.plan || 'free',
      messages_today:
        typeof freshUser?.messages_today !== 'undefined'
          ? Number(freshUser.messages_today ?? 0)
          : Number(previousUser?.messages_today ?? 0),
      last_reset_at:
        typeof freshUser?.last_reset_at !== 'undefined'
          ? freshUser.last_reset_at || null
          : previousUser?.last_reset_at || null,
    };
  }, []);

  const ensureCurrentUser = useCallback(async () => {
  if (user?.id) return user;

  try {
    const fresh = await emyApi.auth.me();

    const normalized = normalizeUserForState(applyLocalDevPlanOverride(fresh), user || {});
    setUser(normalized);

    return normalized;
  } catch (err) {
    logDevError('[ensureCurrentUser] erro ao buscar usuário', err);
    return null;
  }
}, [user, normalizeUserForState]);

  const generateTitle = useCallback(generateTitleFn, []);

  const conversationBelongsToUser = useCallback((conv, currentUser) => {
    if (!conv || !currentUser) return false;

    const userId = String(currentUser.id || '');
    const msgs = Array.isArray(conv.messages) ? conv.messages : [];

    return (
      String(conv.user_id || '') === userId ||
      String(conv.userId || '') === userId ||
      msgs.some((msg) => {
        return (
          String(msg.ownerUserId || '') === userId ||
          String(msg.user_id || '') === userId ||
          String(msg.userId || '') === userId
        );
      })
    );
  }, []);


  const normalizeConversationTitleText = useCallback((value = '') => {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }, []);

  const isGenericAutomaticTitle = useCallback(
    (value = '') => {
      const text = normalizeConversationTitleText(value);

      if (!text) return true;

      const exactTitles = new Set([
        'nova conversa',
        'primeira conversa',
        'oi',
        'ola',
        'e ai',
        'opa',
        'fala',
        'fala tudo',
        'fala tudo bem',
        'bom dia',
        'boa tarde',
        'boa noite',
        'tudo bem',
        'tudo bom',
        'saudacao',
        'saudacao casual',
        'cumprimento',
        'cumprimento casual',
        'roteiro',
        'desabafar',
        'o que faco agora',
        'como responder',
        'entender situacao',
        'conversa dificil',
        'pedir desculpa',
        'sem assunto',
        'fazer falar mais',
        'voltar assunto',
        'acalmar clima',
        'perguntar sem pressao',
        'sinais de interesse',
        'organizar sentimentos',
        'jeito carinhoso',
      ]);

      if (exactTitles.has(text)) return true;

      const genericFragments = [
        'desabafo e apoio emocional',
        'desabafo sobre incomodos',
        'analise de conversa detalhada',
        'mantendo o interesse',
        'iniciar conversa leve',
        'inicio de conversa leve',
        'conversa leve e descontraida',
        'estrategia de conversa emy',
        'estrategia de conversa',
        'plano de conversa',
        'ajuda para responder',
        'mensagem automatica',
        'conselho sobre relacionamento',
      ];

      return genericFragments.some((fragment) => text.includes(fragment));
    },
    [normalizeConversationTitleText]
  );

  const getRealUserTitleSource = useCallback(
    (items = [], fallback = '') => {
      const messagesList = Array.isArray(items) ? items : [];

      const candidates = messagesList.filter((msg) => msg?.role === 'user');

      for (const msg of candidates) {
        const content = String(msg?.content || '').trim();
        const normalized = normalizeConversationTitleText(content);

        if (!content) continue;
        if (msg?.isAutomaticMindAction || msg?.automaticMindAction) continue;
        if (msg?.automaticMindActionLabel) continue;
        if (isGenericAutomaticTitle(content)) continue;
        if (normalized.length < 10) continue;

        return content;
      }

      const fallbackText = String(fallback || '').trim();

      if (
        fallbackText &&
        fallbackText.length >= 10 &&
        !isGenericAutomaticTitle(fallbackText)
      ) {
        return fallbackText;
      }

      return '';
    },
    [isGenericAutomaticTitle, normalizeConversationTitleText]
  );

  const cleanGeneratedConversationTitle = useCallback(
    (value = '') => {
      const clean = normalizeConversationTitle(value, '')
        .replace(/["']/g, '')
        .replace(/[.!?]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .substring(0, 45);

      if (!clean || isGenericAutomaticTitle(clean)) return '';

      return clean;
    },
    [isGenericAutomaticTitle]
  );

  const buildConversationPayload = useCallback(
    ({ finalMessages, emyMessage, userText, customTitle = null, currentUser }) => {
      const owner = currentUser || user;

      const cleanMessagesForSave = finalMessages.map((msg) => {
  const { imageBase64, ...cleanMsg } = msg;

  const rawImageUrl = cleanMsg.imageUrl || null;

  const safeImageUrl =
    typeof rawImageUrl === 'string' && rawImageUrl.startsWith('data:image')
      ? null
      : rawImageUrl;

  return {
    ...cleanMsg,
    imageUrl: safeImageUrl,
    ownerUserId: owner?.id,
    user_id: owner?.id,
    userId: owner?.id,
  };
});

      const realUserTitleSource = getRealUserTitleSource(finalMessages, userText);
      const manualTitle = normalizeConversationTitle(customTitle, '');
      const currentTitleValue = normalizeConversationTitle(currentTitle, '');
      const existingTitle = manualTitle || (!isGenericAutomaticTitle(currentTitleValue) ? currentTitleValue : '');

      const backendTitle = cleanGeneratedConversationTitle(
        emyMessage?.conversationTitle || emyMessage?.title || ''
      );

      const generatedTitle = realUserTitleSource
        ? cleanGeneratedConversationTitle(
            generateTitle(realUserTitleSource, emyMessage?.content)
          )
        : '';

      const aiTitle = existingTitle || generatedTitle || backendTitle || 'Nova conversa';
      const title = normalizeConversationTitle(aiTitle).substring(0, 45);

      return {
        title,
        user_id: owner?.id,
        userId: owner?.id,
        ...buildConversationTargetPayload(targetGender),
        ...buildConversationRelationshipPayload(relationshipType),
        messages: cleanMessagesForSave,
        last_message_preview: String(emyMessage?.content || '').substring(0, 80),
      };
    },
    [
      user,
      generateTitle,
      currentTitle,
      getRealUserTitleSource,
      isGenericAutomaticTitle,
      cleanGeneratedConversationTitle,
      targetGender,
      relationshipType,
    ]
  );

  const getDailyLimit = useCallback((plan) => {
    if (plan === 'free') return 10;
    if (plan === 'plus') return 50;
    if (plan === 'premium') return 120;
    if (plan === 'deluxe') return 250;
    return 10;
  }, []);

  const getCreditWarning = useCallback((credits) => {
    const value = Number(credits || 0);

    if (value <= 0) return 'Você ficou sem créditos';
    if (value === 1) return 'Último crédito';
    if (value <= 3) return `Faltam apenas ${value} créditos`;
    if (value <= 10) return 'Poucos créditos restantes';

    return null;
  }, []);

  const isMemoryCommandText = useCallback((value = '') => {
    const text = String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

    const patterns = [
      'adicione a memoria',
      'adicione na memoria',
      'adiciona a memoria',
      'adiciona na memoria',
      'adicionar a memoria',
      'adicionar na memoria',
      'salve na memoria',
      'salva na memoria',
      'salvar na memoria',
      'guarde na memoria',
      'guarda na memoria',
      'guardar na memoria',
      'coloque na memoria',
      'coloca na memoria',
      'colocar na memoria',
      'use na memoria',
      'usar na memoria',
      'lembre disso',
      'lembra disso',
      'memorize isso',
      'memoriza isso',
      'lembre que',
      'guarde que',
    ];

    return patterns.some((pattern) => text.includes(pattern));
  }, []);


const isMindConversationPlanRequest = useCallback((v, h) => _extIsMindPlan(v, h, emyMode), [emyMode]);
const buildMindConversationPlanPayload = useCallback((v, h) => _extBuildMindPlan(v, h), []);
const getLocalArchivedConversationIds = useCallback(() => _getLocalArchived(), []);
const isConversationArchived = useCallback((conv) => _isConvArchived(conv), []);

  useEffect(() => {
    const nextAuthUser = authUser || session?.user || null;
    if (!nextAuthUser?.id) return;

    setUser((previousUser) =>
      normalizeUserForState(applyLocalDevPlanOverride(nextAuthUser), previousUser || {})
    );
  }, [
    authUser,
    session?.user,
    authUser?.id,
    authUser?.created_at,
    session?.user?.id,
    session?.user?.created_at,
    normalizeUserForState,
  ]);

  // Legacy top-of-chat daily-limit banner removed. The current limit/credit
  // experience is handled by the newer input/modal flow.
  const triggerLimitHint = useCallback(() => {}, []);

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      try {
        const res = await emyApi.entities.Conversation.list?.({
          sort: '-updated_at',
          userId: user.id,
        });
        const all = Array.isArray(res) ? res : [];

        const localArchivedIds = getLocalArchivedConversationIds();

        const filtered = all.filter((conv) => {
          return (
            conversationBelongsToUser(conv, user) &&
            !isConversationArchived(conv) &&
            !localArchivedIds.has(String(conv.id))
          );
        });

        return filtered;
      } catch (err) {
        logDevError('[conversations] erro ao buscar', err);
        return [];
      }
    },
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      try {
        if (!emyApi.entities.Project?.list) return [];
        const res = await emyApi.entities.Project.list({
          sort: '-updated_at',
          userId: user.id,
        });
        return Array.isArray(res) ? res : [];
      } catch (err) {
        logDevError('[projects] erro ao buscar', err);
        return [];
      }
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      return await emyApi.entities.Conversation.update(id, data);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['conversations', user?.id],
      });
    },
    onError: (err) => {
      logDevError('[saveMutation] erro ao salvar conversa', err);
    },
  });

  const showConversationTitleToast = useCallback((label, title) => {
  const cleanTitle = normalizeConversationTitle(title, '');

  if (!cleanTitle) return;

  setTitleToast({
    label,
    title: cleanTitle,
  });

  if (titleToastTimeoutRef.current) {
    clearTimeout(titleToastTimeoutRef.current);
  }

  titleToastTimeoutRef.current = setTimeout(() => {
  setTitleToast(null);
}, 2200);
}, []);

  useEffect(() => {
    if (!user?.id || typeof window === 'undefined') return;
    if (!shouldShowSignupWelcome(user)) return;

    markSignupWelcomeConsumed(user.id);
    showConversationTitleToast('Bem-vindo', 'Sua Emy está pronta para te ajudar');

      setCurrentTitle((previousTitle) => previousTitle || 'Primeira conversa');
      setEmyMode('sparks');
      setActiveMode(null);
      setSparksSessionActive(true);
      setSparksInputActive(false);
      setMessages((previousMessages) => {
        if (previousMessages.length > 0) return previousMessages;

        return [createSignupWelcomeMessage(user, emyMode)];
      });
      setWelcomeQuickActionsLocked(true);
  }, [
    emyMode,
    showConversationTitleToast,
    user,
    user?.id,
    user?.created_at,
    user?.createdAt,
    user?.created_date,
    user?.auth_user?.created_at,
  ]);

  useEffect(() => {
    if (!welcomeQuickActionsLocked) return;

    const userAlreadyStarted = messages.some((message) => message?.role === 'user');
    const stillHasWelcome = messages.some((message) => message?.welcomeMessage);

    if (userAlreadyStarted || !stillHasWelcome) {
      setWelcomeQuickActionsLocked(false);
    }
  }, [messages, welcomeQuickActionsLocked]);

  useEffect(() => {
    if (!Array.isArray(messages) || messages.length === 0) return;
    if (messages.some((message) => message?.role === 'user')) return;

    const firstAssistantIndex = messages.findIndex((message) => message?.role === 'assistant');
    if (firstAssistantIndex < 0) return;

    const firstAssistant = messages[firstAssistantIndex];
    const content = String(firstAssistant?.content || '').toLowerCase();
    const looksLikeFirstWelcome =
      firstAssistant?.welcomeMessage ||
      String(currentTitle || '').toLowerCase().includes('primeira conversa') ||
      (content.includes('bem-vindo') && content.includes('puxar assunto'));

    if (!looksLikeFirstWelcome) return;

    const hasWelcomeActions =
      Array.isArray(firstAssistant?.welcomeActions) && firstAssistant.welcomeActions.length > 0;

    setEmyMode('sparks');
    setActiveMode(null);
    setSparksSessionActive(true);
    setSparksInputActive(false);
    setWelcomeQuickActionsLocked(true);

    if (hasWelcomeActions) return;

    setMessages((previousMessages) =>
      previousMessages.map((message, index) => {
        if (index !== firstAssistantIndex) return message;

        const welcomeMessage = createSignupWelcomeMessage(user, 'sparks');

        return {
          ...message,
          content: welcomeMessage.content,
          mode: 'sparks',
          welcomeMessage: true,
          welcomeActions: welcomeMessage.welcomeActions,
        };
      })
    );
  }, [currentTitle, messages]);


const handleTargetGenderChange = useCallback(
  (nextGender) => {
    const normalized = normalizeConversationTargetGender(nextGender);
    const copy = getConversationTargetCopy(normalized);

    setTargetGender(normalized);

    if (currentConvIdState) {
      writeLocalConversationProfile(currentConvIdState, {
        ...buildConversationTargetPayload(normalized),
      });
    }

    queryClient.setQueriesData(
      { queryKey: ['conversations'] },
      (old = []) => {
        if (!Array.isArray(old)) return old;

        return old.map((conv) => {
          if (String(conv.id) !== String(currentConvIdState)) return conv;

          return {
            ...conv,
            ...buildConversationTargetPayload(normalized),
          };
        });
      }
    );

    if (currentConvIdState) {
      saveMutation.mutate({
        id: currentConvIdState,
        data: buildConversationTargetPayload(normalized),
      });
    }

    if (copy.gender === 'neutral') {
      showConversationTitleToast('Pessoa definida', 'A Emy vai evitar ele/ela nesta conversa');
    } else {
      showConversationTitleToast('Pessoa definida', `A Emy vai responder pensando ${copy.phrase}`);
    }
  },
  [
    currentConvIdState,
    queryClient,
    saveMutation,
    showConversationTitleToast,
  ]
);




const handleRelationshipTypeChange = useCallback(
  (nextType) => {
    const normalized = normalizeConversationRelationshipType(nextType);
    const copy = getConversationRelationshipCopy(normalized);

    setRelationshipType(normalized);

    if (currentConvIdState) {
      writeLocalConversationProfile(currentConvIdState, {
        ...buildConversationRelationshipPayload(normalized),
      });
    }

    queryClient.setQueriesData(
      { queryKey: ['conversations'] },
      (old = []) => {
        if (!Array.isArray(old)) return old;

        return old.map((conv) => {
          if (String(conv.id) !== String(currentConvIdState)) return conv;

          return {
            ...conv,
            ...buildConversationRelationshipPayload(normalized),
          };
        });
      }
    );

    if (currentConvIdState) {
      saveMutation.mutate({
        id: currentConvIdState,
        data: buildConversationRelationshipPayload(normalized),
      });
    }

    if (copy.type === 'unknown') {
      showConversationTitleToast('Relação definida', 'A Emy vai manter o tom mais neutro');
    } else {
      showConversationTitleToast('Relação definida', `A Emy vai considerar que ${copy.phrase}`);
    }
  },
  [
    currentConvIdState,
    queryClient,
    saveMutation,
    showConversationTitleToast,
  ]
);

const openTitleEditor = useCallback(() => {
  setEditingTitleValue(currentTitle || '');
  setIsEditingTitle(true);
}, [currentTitle]);

const saveEditedTitle = useCallback(async () => {
  const cleanTitle = String(editingTitleValue || '').trim().substring(0, 45);

  if (!cleanTitle) return;

  setCurrentTitle(cleanTitle);
  setIsEditingTitle(false);

  showConversationTitleToast('Conversa renomeada', cleanTitle);

  queryClient.setQueriesData(
  { queryKey: ['conversations'] },
    (old = []) => {
      const safeOld = Array.isArray(old) ? old : [];

      return safeOld.map((conv) => {
        if (String(conv.id) !== String(currentConvIdState)) return conv;

        return {
          ...conv,
          title: cleanTitle,
          titleManuallyEdited: true,
          title_manually_edited: true,
        };
      });
    }
  );

  if (currentConvIdState) {
    saveMutation.mutate({
      id: currentConvIdState,
      data: {
        title: cleanTitle,
        titleManuallyEdited: true,
        title_manually_edited: true,
      },
    });
  }
}, [
  editingTitleValue,
  currentConvIdState,
  queryClient,
  user?.id,
  saveMutation,
  showConversationTitleToast,
]);

  const buildConversationShareText = useCallback(() => {
    const title = String(currentTitle || 'Conversa com a Emy').trim();
    const body = (Array.isArray(messages) ? messages : [])
      .map((message) => {
        const role = message?.role === 'user' ? 'Você' : 'Emy';
        const content = String(message?.content || '').trim();

        if (!content) return '';

        return `${role}: ${content}`;
      })
      .filter(Boolean)
      .join('\n\n');

    return body ? `${title}\n\n${body}` : '';
  }, [currentTitle, messages]);

  const handleShareConversation = useCallback(async () => {
    const text = buildConversationShareText();

    if (!text.trim()) {
      showConversationTitleToast('Nada para compartilhar', 'Comece uma conversa primeiro');
      return;
    }

    const title = currentTitle || 'Conversa com a Emy';

    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text,
        });

        return;
      }

      await navigator.clipboard.writeText(text);
      showConversationTitleToast('Conversa copiada', 'Pronta para compartilhar');
    } catch (err) {
      try {
        await navigator.clipboard.writeText(text);
        showConversationTitleToast('Conversa copiada', 'Pronta para compartilhar');
      } catch {
        showConversationTitleToast('Não consegui compartilhar', 'Tente novamente');
      }
    }
  }, [buildConversationShareText, currentTitle, showConversationTitleToast]);

  const handleArchiveCurrentConversation = useCallback(async () => {
    const id = currentConvIdState;

    if (!id) {
      showConversationTitleToast('Conversa ainda não salva', 'Envie uma mensagem primeiro');
      return;
    }

    try {
      const archivedAt = new Date().toISOString();

      try {
        await emyApi.entities.Conversation.update(id, {
          archived: true,
          is_archived: true,
          archived_at: archivedAt,
        });
      } catch (updateErr) {
        logDevError('[Home] não consegui marcar arquivada no servidor', updateErr, 'warn');
      }

      try {
        const key = 'emy_archived_conversation_ids';
        const raw = localStorage.getItem(key);
        const ids = raw ? JSON.parse(raw) : [];
        const nextIds = Array.from(new Set([...(Array.isArray(ids) ? ids.map(String) : []), String(id)]));
        localStorage.setItem(key, JSON.stringify(nextIds));
      } catch {}

      queryClient.setQueriesData({ queryKey: ['conversations'] }, (old = []) => {
        if (!Array.isArray(old)) return old;
        return old.filter((conversation) => String(conversation.id) !== String(id));
      });

      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      await queryClient.invalidateQueries({
        queryKey: ['conversations', user?.id],
      });

      window.dispatchEvent(
        new CustomEvent('emy:conversation-archived', {
          detail: { id },
        })
      );

      showConversationTitleToast('Conversa arquivada', 'Saiu das conversas recentes');
      setMenuOpen(false);
    } catch (err) {
      logDevError('[Home] erro ao arquivar conversa', err);
      showConversationTitleToast('Erro ao arquivar', 'Tente novamente');
    }
  }, [
    currentConvIdState,
    queryClient,
    user?.id,
    showConversationTitleToast,
  ]);

  const openProjectPicker = useCallback(() => {
    if (!currentConvIdState) {
      showConversationTitleToast('Conversa ainda não salva', 'Envie uma mensagem primeiro');
      return;
    }

    setProjectDraftName('');
    setProjectPickerOpen(true);
  }, [currentConvIdState, showConversationTitleToast]);

  const handleAddConversationToProject = useCallback(
    async (project) => {
      if (!project?.id || !currentConvIdState) return;

      setProjectActionLoading(true);

      try {
        const currentIds = Array.isArray(project.conversation_ids)
          ? project.conversation_ids.map(String)
          : [];

        const nextIds = Array.from(new Set([...currentIds, String(currentConvIdState)]));

        await emyApi.entities.Project.update(project.id, {
          conversation_ids: nextIds,
        });

        await queryClient.invalidateQueries({ queryKey: ['projects', user?.id] });

        setProjectPickerOpen(false);
        showConversationTitleToast('Adicionada ao projeto', project.name || 'Projeto');
      } catch (err) {
        logDevError('[Home] erro ao adicionar conversa ao projeto', err);
        showConversationTitleToast('Erro ao adicionar', 'Tente novamente');
      } finally {
        setProjectActionLoading(false);
      }
    },
    [currentConvIdState, queryClient, showConversationTitleToast]
  );

  const handleCreateProjectWithConversation = useCallback(async () => {
    const cleanName = String(projectDraftName || '').trim();

    if (!cleanName || !currentConvIdState) return;

    setProjectActionLoading(true);

    try {
      await emyApi.entities.Project.create({
        name: cleanName.substring(0, 48),
        conversation_ids: [String(currentConvIdState)],
        icon_emoji: '\uD83D\uDCC1',
        icon_color: '#8E95A8',
      });

      await queryClient.invalidateQueries({ queryKey: ['projects', user?.id] });

      setProjectDraftName('');
      setProjectPickerOpen(false);
      showConversationTitleToast('Projeto criado', cleanName.substring(0, 48));
    } catch (err) {
      logDevError('[Home] erro ao criar projeto', err);
      showConversationTitleToast('Erro ao criar projeto', 'Tente novamente');
    } finally {
      setProjectActionLoading(false);
    }
  }, [
    projectDraftName,
    currentConvIdState,
    queryClient,
    showConversationTitleToast,
  ]);

  const handleHeaderAction = useCallback(
    (action) => {
      const type = action?.type;

      if (type === 'copied_chat') {
        showConversationTitleToast('Conversa copiada', 'Pronta para colar');
        return;
      }

      if (type === 'share_chat') {
        handleShareConversation();
        return;
      }

      if (type === 'edit_title') {
        if (!currentConvIdState && messages.length === 0) {
          showConversationTitleToast('Conversa ainda não salva', 'Envie uma mensagem primeiro');
          return;
        }

        openTitleEditor();
        return;
      }

      if (type === 'add_to_project') {
        openProjectPicker();
        return;
      }

      if (type === 'archive_chat') {
        handleArchiveCurrentConversation();
        return;
      }

      if (type === 'restart') {
        handleClearCurrentConversation({ reason: 'restart' });
        return;
      }

      if (type === 'clear') {
        handleClearCurrentConversation();
      }
    },
    [
      currentConvIdState,
      messages.length,
      handleArchiveCurrentConversation,
      handleShareConversation,
      openProjectPicker,
      openTitleEditor,
      showConversationTitleToast,
      user,
    ]
  );


  const saveHomeReturnSnapshot = useCallback(
    (reason = 'navigation') => {
      const hasContent =
        normalizeHomeReturnMessages(messages).length > 0 ||
        Boolean(currentConvIdState) ||
        Boolean(String(currentTitle || '').trim());

      if (!hasContent) return;

      const snapshot = {
        version: 1,
        reason,
        savedAt: Date.now(),
        expiresAt: Date.now() + 2 * 60 * 60 * 1000,
        messages: normalizeHomeReturnMessages(messages),
        currentConvIdState: currentConvIdState || null,
        loadedConvId: loadedConvIdRef.current || null,
        currentTitle: currentTitle || '',
        emyMode,
        activeMode,
        sparksSessionActive,
        sparksInputActive,
        pendingMemoryDetail: pendingMemoryDetail || null,
        adaptiveSparksSuggestions: Array.isArray(adaptiveSparksSuggestions)
          ? adaptiveSparksSuggestions.slice(0, 12)
          : [],
        targetGender: normalizeConversationTargetGender(targetGender),
        relationshipType: normalizeConversationRelationshipType(relationshipType),
      };

      safeSessionSet(EMY_HOME_RETURN_SESSION_KEY, JSON.stringify(snapshot));
    },
    [
      activeMode,
      adaptiveSparksSuggestions,
      currentConvIdState,
      currentTitle,
      emyMode,
      messages,
      pendingMemoryDetail,
      sparksInputActive,
      sparksSessionActive,
      relationshipType,
    ]
  );

  const clearHomeReturnSnapshot = useCallback(() => {
    safeSessionRemove(EMY_HOME_RETURN_SESSION_KEY);
  }, []);

  const handleClearCurrentConversation = useCallback((options = {}) => {
    const isRestart = options?.reason === 'restart';
    const hasContent =
      messages.length > 0 ||
      Boolean(currentConvIdState) ||
      Boolean(String(currentTitle || '').trim());

    if (!hasContent) {
      showConversationTitleToast(
        isRestart ? 'Conversa pronta' : 'Conversa vazia',
        isRestart ? 'Você já está no início' : 'Nada para limpar'
      );
      return;
    }

    const shouldClear =
      typeof window === 'undefined' ||
      window.confirm(
        isRestart
          ? 'Reiniciar esta conversa? As mensagens deste chat serão removidas.'
          : 'Limpar esta conversa? As mensagens deste chat serão removidas.'
      );

    if (!shouldClear) return;

    const clearedTitle = 'Nova conversa';
    const clearPayload = {
      title: clearedTitle,
      messages: [],
      last_message_preview: '',
      lastMessagePreview: '',
      titleManuallyEdited: false,
      title_manually_edited: false,
      mode: emyMode,
    };

    invalidateEmyResponse('clear_chat');
    clearHomeReturnSnapshot();
    setMessages([]);
    setCurrentTitle('');
    setTitleToast(null);
    setIsEditingTitle(false);
    setEditingTitleValue('');
    setPendingMemoryDetail(null);
    setPendingContextRequest(null);
    setPendingWelcomeContextAction(null);
    setPendingSceneActionFlow(null);
    setLastSceneGeneratedAction(null);
    setSparksSessionActive(false);
    setSparksInputActive(false);
    setActiveMode(null);
    setAdaptiveSparksSuggestions([]);
    setSparksMemory('');
    setLastFocusedSparksOption(null);
    setMemoryNudgeIndex(0);
    setChatInputResetKey((prev) => prev + 1);

    if (!currentConvIdState) {
      loadedConvIdRef.current = null;
      setCurrentConvId(null);
      window.history.replaceState({}, '', window.location.pathname);
      showConversationTitleToast(
        isRestart ? 'Conversa reiniciada' : 'Conversa limpa',
        'Pronta para recomeçar'
      );
      return;
    }

    loadedConvIdRef.current = currentConvIdState;

    queryClient.setQueriesData(
      { queryKey: ['conversations'] },
      (old = []) => {
        if (!Array.isArray(old)) return old;

        return old.map((conv) => {
          if (String(conv.id) !== String(currentConvIdState)) return conv;

          return {
            ...conv,
            ...clearPayload,
            updated_at: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        });
      }
    );

    saveMutation.mutate({
      id: currentConvIdState,
      data: clearPayload,
    });

    showConversationTitleToast(
      isRestart ? 'Conversa reiniciada' : 'Conversa limpa',
      'Mensagens removidas'
    );
  }, [
    clearHomeReturnSnapshot,
    currentConvIdState,
    currentTitle,
    emyMode,
    invalidateEmyResponse,
    messages.length,
    queryClient,
    saveMutation,
    showConversationTitleToast,
  ]);

  useEffect(() => {
    const nextUserId = String(user?.id || '').trim();
    const previousUserId = String(activeHomeUserIdRef.current || '').trim();

    if (!nextUserId) return;

    if (previousUserId && previousUserId !== nextUserId) {
      invalidateEmyResponse('user_changed');
      clearHomeReturnSnapshot();
      setMessages([]);
      setCurrentTitle('');
      setTitleToast(null);
      setMemoryLearnedToast(null);
      setIsEditingTitle(false);
      setEditingTitleValue('');
      setAdaptiveSparksSuggestions([]);
      setPendingMemoryDetail(null);
      setSparksMemory('');
      setLastFocusedSparksOption(null);
      setTargetGender('neutral');
      setRelationshipType('unknown');
      setCurrentConvId(null);
      loadedConvIdRef.current = null;
      setSparksSessionActive(false);
      setSparksInputActive(false);
      setActiveMode(null);
      setMenuOpen(false);
      queryClient.removeQueries({ queryKey: ['conversations'] });
      queryClient.removeQueries({ queryKey: ['projects'] });
      window.history.replaceState({}, '', window.location.pathname);
    }

    activeHomeUserIdRef.current = nextUserId;
  }, [user?.id, clearHomeReturnSnapshot, invalidateEmyResponse, queryClient]);

  useEffect(() => {
    if (homeReturnRestoredRef.current) return;
    if (currentConvId) return;

    const raw = safeSessionGet(EMY_HOME_RETURN_SESSION_KEY);
    if (!raw) return;

    try {
      const snapshot = JSON.parse(raw);

      if (!snapshot || Number(snapshot.expiresAt || 0) < Date.now()) {
        safeSessionRemove(EMY_HOME_RETURN_SESSION_KEY);
        return;
      }

      const savedMessages = normalizeHomeReturnMessages(snapshot.messages);

      const hasContent =
        savedMessages.length > 0 ||
        Boolean(snapshot.currentConvIdState) ||
        Boolean(String(snapshot.currentTitle || '').trim());

      if (!hasContent) return;

      homeReturnRestoredRef.current = true;

      setMessages(savedMessages);
      setCurrentTitle(normalizeConversationTitle(snapshot.currentTitle, ''));
      setTitleToast(null);
      setIsEditingTitle(false);
      setEditingTitleValue(normalizeConversationTitle(snapshot.currentTitle, ''));
      setPendingMemoryDetail(snapshot.pendingMemoryDetail || null);
      setEmyMode(snapshot.emyMode || 'sparks');
      setActiveMode(snapshot.activeMode || null);
      setSparksSessionActive(Boolean(snapshot.sparksSessionActive));
      setSparksInputActive(Boolean(snapshot.sparksInputActive));
      setTargetGender(normalizeConversationTargetGender(snapshot.targetGender || 'neutral'));
      setRelationshipType(normalizeConversationRelationshipType(snapshot.relationshipType || 'unknown'));

      if (Array.isArray(snapshot.adaptiveSparksSuggestions)) {
        setAdaptiveSparksSuggestions(snapshot.adaptiveSparksSuggestions);
      }

      const restoredConvId = snapshot.currentConvIdState || null;
      setCurrentConvId(restoredConvId);
      loadedConvIdRef.current = snapshot.loadedConvId || restoredConvId || null;

      if (restoredConvId) {
        const nextUrl = `${window.location.pathname}?chat=${encodeURIComponent(restoredConvId)}`;
        window.history.replaceState({}, '', nextUrl);
      }

      // Não usar scrollToBottom aqui.
      // Esse efeito fica antes da função scrollToBottom ser criada no arquivo,
      // então chamar ela aqui causa:
      // ReferenceError: Cannot access 'scrollToBottom' before initialization.
      setTimeout(() => {
        const container = scrollContainerRef.current;
        if (container) {
          container.scrollTop = container.scrollHeight;
        }
      }, 140);
    } catch {
      safeSessionRemove(EMY_HOME_RETURN_SESSION_KEY);
    }
  }, [currentConvId]);

  useEffect(() => {
    const hasContent =
      normalizeHomeReturnMessages(messages).length > 0 ||
      Boolean(currentConvIdState) ||
      Boolean(String(currentTitle || '').trim());

    if (!hasContent) return;

    saveHomeReturnSnapshot('autosave');
  }, [
    currentConvIdState,
    currentTitle,
    emyMode,
    activeMode,
    sparksSessionActive,
    sparksInputActive,
    messages,
    pendingMemoryDetail,
    adaptiveSparksSuggestions,
    saveHomeReturnSnapshot,
  ]);


  useEffect(() => {
    invalidateEmyResponse('route_change');
    setCurrentConvId(currentConvId);
  }, [currentConvId, invalidateEmyResponse]);

  useEffect(() => {
  const handleConversationUpdated = (event) => {
    const detail = event?.detail || {};

    if (!detail?.id) return;

    queryClient.setQueriesData(
      { queryKey: ['conversations'] },
      (old = []) => {
        if (!Array.isArray(old)) return old;

        return old.map((conv) => {
          if (String(conv.id) !== String(detail.id)) return conv;

          return {
            ...conv,
            ...detail,
          };
        });
      }
    );

    if (
      String(detail.id) === String(currentConvIdState) &&
      typeof detail.title !== 'undefined'
    ) {
      setCurrentTitle(normalizeConversationTitle(detail.title, ''));
    }
  };

  window.addEventListener('emy:conversation-updated', handleConversationUpdated);

  return () => {
    window.removeEventListener(
      'emy:conversation-updated',
      handleConversationUpdated
    );
  };
}, [currentConvIdState, queryClient]);

  useEffect(() => {
    setEmyPersonalization(getStoredEmyPersonalization(user));
  }, [user?.id]);

  useEffect(() => {
    const handlePersonalizationUpdated = (event) => {
      setEmyPersonalization(
        normalizeEmyPersonalization(event?.detail || getStoredEmyPersonalization(user))
      );
    };

    const handleStorageChange = (event) => {
      if (event.key === EMY_PERSONALIZATION_STORAGE_KEY) {
        setEmyPersonalization(getStoredEmyPersonalization(user));
      }
    };

    window.addEventListener('emy:personalization-updated', handlePersonalizationUpdated);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('emy:personalization-updated', handlePersonalizationUpdated);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [user?.id]);


  useEffect(() => {
  const plan = String(user?.plan || 'free').toLowerCase();
  const credits = Number(user?.credits || 0);
  const usedToday = Number(user?.messages_today || 0);
  const dailyLimit = getDailyLimit(plan);
  const isFreePlan = plan === 'free';
  const hasFreeMessagesLeft =
    isFreePlan &&
    Number.isFinite(dailyLimit) &&
    usedToday < dailyLimit;

  // Se o usuário ainda tem mensagens grátis hoje,
  // NÃO deve aparecer alerta de "sem créditos".
  if (hasFreeMessagesLeft) {
    setShowCreditWarning(false);

    if (creditWarningTimeoutRef.current) {
      clearTimeout(creditWarningTimeoutRef.current);
    }

    return;
  }

  const warning = getCreditWarning(credits);

  if (!warning) {
    setShowCreditWarning(false);

    if (creditWarningTimeoutRef.current) {
      clearTimeout(creditWarningTimeoutRef.current);
    }

    return;
  }

  setShowCreditWarning(true);

  if (creditWarningTimeoutRef.current) {
    clearTimeout(creditWarningTimeoutRef.current);
  }

  creditWarningTimeoutRef.current = setTimeout(() => {
    setShowCreditWarning(false);
  }, 4000);

  return () => {
    if (creditWarningTimeoutRef.current) {
      clearTimeout(creditWarningTimeoutRef.current);
    }
  };
}, [
  user?.credits,
  user?.plan,
  user?.messages_today,
  getCreditWarning,
  getDailyLimit,
]);

  useEffect(() => {
  return () => {
    if (creditWarningTimeoutRef.current) {
      clearTimeout(creditWarningTimeoutRef.current);
    }

    if (titleToastTimeoutRef.current) {
      clearTimeout(titleToastTimeoutRef.current);
    }
  };
}, []);

  const handleChatTouchStart = useCallback(
  (event) => {
    if (isMobileEyeTrackingActive) return;
    if (!event.currentTarget?.contains?.(event.target)) return;

    const touch = event.touches?.[0];
    const container = scrollContainerRef.current;

    if (!touch || !container) return;

    const startX = touch.clientX;
    const startY = touch.clientY;

    swipeStartXRef.current = startX;
    swipeStartYRef.current = startY;
    userScrollIntentUntilRef.current = Date.now() + 900;
    verticalViewSwipeRef.current = {
      x: startX,
      y: startY,
      view: homeView,
      scrollTop: container.scrollTop,
      scrollBottom: container.scrollHeight - container.scrollTop - container.clientHeight,
    };

    swipeCanOpenMenuRef.current = startX <= 42 && !menuOpen;

  },
  [homeView, menuOpen]
);

const handleChatTouchMove = useCallback((event) => {
  if (isMobileEyeTrackingActive) return;
  userScrollIntentUntilRef.current = Date.now() + 900;
}, []);

const handleChatTouchEnd = useCallback((event) => {
  const trackingActive = isMobileEyeTrackingActive;
  const startX = swipeStartXRef.current;
  const startY = swipeStartYRef.current;
  const touchEnded = event.changedTouches?.[0];

  if (!trackingActive && startX !== null && startY !== null && touchEnded) {
    const deltaX = touchEnded.clientX - startX;
    const deltaY = touchEnded.clientY - startY;
    const mostlyVertical = Math.abs(deltaY) > Math.abs(deltaX) * 1.2;
    const movedUp = deltaY < -74;

    if (mostlyVertical && movedUp && verticalScreen === 'history') {
      event.stopPropagation();
      setVerticalScreen('scene');
    }
  }

  if (!trackingActive) {
    if (startX !== null && startY !== null && swipeCanOpenMenuRef.current) {
      if (touchEnded) {
        const deltaX = touchEnded.clientX - startX;
        const deltaY = touchEnded.clientY - startY;

        const movedRight = deltaX > 72;
        const mostlyHorizontal = Math.abs(deltaX) > Math.abs(deltaY) * 1.35;

        if (movedRight && mostlyHorizontal) {
          triggerSceneGaze(EMY_GAZE_TARGETS.LEFT_MENU, { holdMs: 760, intensity: 0.95 });
          setMenuOpen(true);
        }
      }
    }
  }

  swipeStartXRef.current = null;
  swipeStartYRef.current = null;
  swipeCanOpenMenuRef.current = false;
  verticalViewSwipeRef.current = null;
}, [triggerSceneGaze, verticalScreen]);

const handleSceneHistoryTouchStart = useCallback((event) => {
  if (isMobileEyeTrackingActive) return;
  const gestureSurface = event.target?.closest?.('[data-emy-scene-history-gesture="true"]');

  if (!gestureSurface) {
    sceneHistoryPullRef.current = null;
    return;
  }

  const touch = event.touches?.[0];

  if (!touch) return;

  sceneHistoryPullRef.current = {
    x: touch.clientX,
    y: touch.clientY,
    progress: sceneHistoryExpanded ? 1 : 0,
  };
}, [sceneHistoryExpanded]);

const handleSceneHistorySurfacePress = useCallback((event) => {
  const target = event.target;
  const interactiveTextTarget = target?.closest?.(
    'input, textarea, select, [contenteditable="true"], [data-emy-allow-input-focus="true"]'
  );

  if (interactiveTextTarget) return;

  const activeElement = typeof document === 'undefined' ? null : document.activeElement;

  if (
    activeElement instanceof HTMLElement &&
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement.tagName)
  ) {
    activeElement.blur();
  }
}, []);

const handleSceneHistoryTouchMove = useCallback((event) => {
  if (isMobileEyeTrackingActive) return;
  const start = sceneHistoryPullRef.current;
  const touch = event.touches?.[0];

  if (!start || !touch || verticalScreen !== 'scene') return;

  const deltaX = touch.clientX - start.x;
  const deltaY = touch.clientY - start.y;
  const mostlyVertical = Math.abs(deltaY) > Math.abs(deltaX) * 1.15;
  const hasIntentionalPull = Math.abs(deltaY) > 8;

  if (!mostlyVertical || !hasIntentionalPull) return;

  setSceneHistoryDragging(true);
  // Follow the user's finger during the vertical chat/history swipe without
  // routing through React state. EmyLive2DCharacter samples this ref on its own
  // animation frame, so only the irises move and the PNG stack stays mounted.
  emitSceneHistoryFingerGaze({
    active: true,
    x: touch.clientX,
    y: touch.clientY,
    intensity: 0.92,
  });
  setSceneHistoryLookTarget((current) => current.active ? { active: false, x: 0, y: 0 } : current);

  if (!sceneHistoryExpanded) {
    const viewportHeight = typeof window === 'undefined' ? 720 : window.innerHeight;
    const pullLimitDown = Math.min(560, Math.max(280, viewportHeight * 0.70));
    const pullStrength = deltaY > 0 ? 0.94 : 0.38;
    const pull = Math.max(-44, Math.min(pullLimitDown, deltaY * pullStrength));
    const progress = clampSceneHistoryProgress(pull / pullLimitDown);
    setSceneHistoryProgress(progress);
    setSceneHistoryPullOffset(pull);
    return;
  }

  const expandedHistoryElement = sceneExpandedHistoryRef.current;
  const expandedHistoryScrollTop = expandedHistoryElement?.scrollTop || 0;
  const expandedHistoryAtTop = expandedHistoryScrollTop <= 16;
  const expandedHistoryAtBottom = expandedHistoryElement
    ? expandedHistoryScrollTop + expandedHistoryElement.clientHeight >= expandedHistoryElement.scrollHeight - 16
    : true;

  if ((deltaY > 0 && expandedHistoryAtTop) || (deltaY < 0 && expandedHistoryAtBottom)) {
    const viewportHeight = typeof window === 'undefined' ? 720 : window.innerHeight;
    const pullLimit = Math.min(120, Math.max(58, viewportHeight * 0.15));
    const pull = Math.max(-pullLimit, Math.min(pullLimit, deltaY * 0.48));
    const closingProgress = Math.abs(pull) / pullLimit;
    setSceneHistoryProgress(clampSceneHistoryProgress(1 - closingProgress));
    setSceneHistoryPullOffset(pull);
  }
}, [sceneHistoryExpanded, verticalScreen]);

const openSceneHistory = useCallback(() => {
  emitSceneHistoryFingerGaze({ active: false });
  if (sceneHistoryExitTimeoutRef.current) {
    window.clearTimeout(sceneHistoryExitTimeoutRef.current);
    sceneHistoryExitTimeoutRef.current = 0;
  }

  setSceneHistoryExiting(false);
  setSceneHistoryDragging(false);
  setSceneHistoryLookTarget({ active: false, x: 0, y: 0 });
  setSceneHistoryPullOffset(0);
  setSceneHistoryProgress(1);
  setSceneHistoryExpanded(true);
}, []);

const closeSceneHistory = useCallback(() => {
  emitSceneHistoryFingerGaze({ active: false });
  if (sceneHistoryExitTimeoutRef.current) {
    window.clearTimeout(sceneHistoryExitTimeoutRef.current);
    sceneHistoryExitTimeoutRef.current = 0;
  }

  setSceneHistoryDragging(false);
  setSceneHistoryLookTarget({ active: false, x: 0, y: 0 });
  setSceneHistoryPullOffset(0);
  setSceneHistoryProgress(1);
  setSceneHistoryExpanded(false);
  setSceneHistoryExiting(true);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      setSceneHistoryProgress(0);
    });
  });

  sceneHistoryExitTimeoutRef.current = window.setTimeout(() => {
    setSceneHistoryExiting(false);
    sceneHistoryExitTimeoutRef.current = 0;
  }, 360);
}, []);

const handleSceneHistoryTouchEnd = useCallback((event) => {
  emitSceneHistoryFingerGaze({ active: false });
  if (isMobileEyeTrackingActive) {
    sceneHistoryPullRef.current = null;
    return;
  }
  const start = sceneHistoryPullRef.current;
  const touch = event.changedTouches?.[0];

  sceneHistoryPullRef.current = null;

  if (!start || !touch || verticalScreen !== 'scene') {
    setSceneHistoryPullOffset(0);
    setSceneHistoryDragging(false);
    setSceneHistoryLookTarget({ active: false, x: 0, y: 0 });
    setSceneHistoryProgress(sceneHistoryExpanded ? 1 : 0);
    return;
  }

  const deltaX = touch.clientX - start.x;
  const deltaY = touch.clientY - start.y;
  const mostlyVertical = Math.abs(deltaY) > Math.abs(deltaX) * 1.25;
  const pulledUp = deltaY < -56;
  const pulledDown = deltaY > 56;
  const pulledTowardSceneHistory = pulledUp || pulledDown;

  const expandedHistoryElement = sceneExpandedHistoryRef.current;
  const expandedHistoryScrollTop = expandedHistoryElement?.scrollTop || 0;
  const expandedHistoryAtTop = expandedHistoryScrollTop <= 16;
  const expandedHistoryAtBottom = expandedHistoryElement
    ? expandedHistoryScrollTop + expandedHistoryElement.clientHeight >= expandedHistoryElement.scrollHeight - 16
    : true;

  if (
    mostlyVertical &&
    sceneHistoryExpanded &&
    ((pulledDown && expandedHistoryAtTop) || (pulledUp && expandedHistoryAtBottom))
  ) {
    event.stopPropagation();
    closeSceneHistory();
    return;
  }

  if (
    mostlyVertical &&
    !sceneHistoryExpanded &&
    pulledTowardSceneHistory &&
    sceneHistoryProgress >= SCENE_HISTORY_OPEN_THRESHOLD
  ) {
    event.stopPropagation();
    openSceneHistory();
    return;
  }

  setSceneHistoryPullOffset(0);
  setSceneHistoryDragging(false);
  setSceneHistoryLookTarget({ active: false, x: 0, y: 0 });
  setSceneHistoryProgress(sceneHistoryExpanded ? 1 : 0);
}, [closeSceneHistory, openSceneHistory, sceneHistoryExpanded, sceneHistoryProgress, verticalScreen]);

  const isNearBottom = useCallback(() => {
    const container = scrollContainerRef.current;

    if (!container) return true;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;

    return distanceFromBottom < 56;
  }, []);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    requestAnimationFrame(() => {
      const container = scrollContainerRef.current;

      if (!container) return;

      container.scrollTo({
        top: container.scrollHeight + 9999,
        behavior,
      });
    });
  }, []);

  const normalizeSparkOptions = useCallback((options = []) => {
    if (!Array.isArray(options)) return [];

    return options
      .map((option, index) => {
        if (typeof option === 'string') {
          return {
            text: option,
            tag: index === 0 ? 'Melhor opção' : '',
            tagType: index === 0 ? 'purple' : '',
          };
        }

        return {
          ...option,
          text: String(option?.text || '').trim(),
          tag: String(option?.tag || '').trim(),
          tagType: String(option?.tagType || '').trim(),
        };
      })
      .filter((option) => option.text);
  }, []);

  const normalizeAdaptiveSparksSuggestions = useCallback((items = []) => {
    if (!Array.isArray(items)) return [];

    return items
      .map((item, index) => ({
        id: String(item?.id || `adaptive_${index}`),
        title: String(item?.title || 'Criar mensagem personalizada').trim(),
        subtitle: String(item?.subtitle || '').trim(),
        tag: String(item?.tag || '').trim(),
        tagType: String(item?.tagType || '').trim(),
        recommended: Boolean(item?.recommended || index === 0),
        prompt: String(item?.prompt || item?.adaptivePrompt || '').trim(),
        topicId: String(item?.topicId || 'default').trim(),
        topicLabel: String(item?.topicLabel || '').trim(),
        needsDetail: Boolean(item?.needsDetail),
        detailQuestion: String(item?.detailQuestion || '').trim(),
        baseMemoryText: String(item?.baseMemoryText || item?.memoryText || '').trim(),
        memoryText: String(item?.memoryText || item?.baseMemoryText || '').trim(),
      }))
      .filter((item) => item.title);
  }, []);

  const buildFrontendSparkFallbackOptions = useCallback((text = '', options = {}) => buildSparkFallback(text, options), []);

  const refreshAdaptiveSparksSuggestions = useCallback(
    async ({ force = false } = {}) => {
      const currentUser = await ensureCurrentUser();

      if (!currentUser?.id) {
        setAdaptiveSparksSuggestions(LOCAL_DEFAULT_ADAPTIVE_SPARKS);
        return LOCAL_DEFAULT_ADAPTIVE_SPARKS;
      }

      const selectedMemoryText = sparksUseMemories ? String(sparksMemory || '').trim() : '';

      if (!selectedMemoryText) {
        setAdaptiveSparksSuggestions(LOCAL_DEFAULT_ADAPTIVE_SPARKS);
        adaptiveSuggestionsLoadedForRef.current = `${currentUser.id}:${currentUser.plan || 'free'}:neutral`;
        return LOCAL_DEFAULT_ADAPTIVE_SPARKS;
      }

      const cacheKey = `${currentUser.id}:${currentUser.plan || 'free'}:memory-v2:${selectedMemoryId}:${selectedMemoryRevision}`;

      if (!force && adaptiveSuggestionsLoadedForRef.current === cacheKey) {
        return adaptiveSparksSuggestions;
      }

      setAdaptiveSparksLoading(true);

      try {
        const res = await emyApi.functions.invoke('emyChat', {
          userId: currentUser.id,
          adaptiveAction: 'adaptive_sparks_suggestions',
          action: 'adaptive_sparks_suggestions',
          ...buildMemoryRequest({ enabled: sparksUseMemories, selectedMemoryId, conversationId: currentConvIdState || null }),
        });

        const data =
          typeof res.data === 'string'
            ? JSON.parse(res.data)
            : res.data;

        const suggestions = normalizeAdaptiveSparksSuggestions(
          data?.suggestions || data?.quickActions || []
        );

        const nextSuggestions =
          suggestions.length > 0 ? suggestions : LOCAL_DEFAULT_ADAPTIVE_SPARKS;

        setAdaptiveSparksSuggestions(nextSuggestions);
        adaptiveSuggestionsLoadedForRef.current = cacheKey;

        return nextSuggestions;
      } catch (err) {
        logDevError('[adaptiveSparks] erro ao buscar sugestões', err);
        setAdaptiveSparksSuggestions(LOCAL_DEFAULT_ADAPTIVE_SPARKS);
        return LOCAL_DEFAULT_ADAPTIVE_SPARKS;
      } finally {
        setAdaptiveSparksLoading(false);
      }
    },
    [
      ensureCurrentUser,
      normalizeAdaptiveSparksSuggestions,
      adaptiveSparksSuggestions,
      sparksUseMemories,
      sparksMemory,
      selectedMemoryId,
      selectedMemoryRevision,
      currentConvIdState,
    ]
  );

  useEffect(() => {
    if (emyMode !== 'sparks') return;
    if (messages.length > 0) return;
    if (!user?.id) return;

    refreshAdaptiveSparksSuggestions();
  }, [
    emyMode,
    messages.length,
    user?.id,
    user?.plan,
    refreshAdaptiveSparksSuggestions,
    sparksUseMemories,
  ]);

  useEffect(() => {
    if (emyMode !== 'sparks') {
      setPendingMemoryDetail(null);
    }
  }, [emyMode]);

  const sideMenuConversations = useMemo(() => {
    if (!Array.isArray(conversations)) return [];

    if (!currentConvIdState) return conversations;

    const targetPayload = buildConversationTargetPayload(targetGender);
    const relationshipPayload = buildConversationRelationshipPayload(relationshipType);

    return conversations.map((conv) => {
      if (String(conv.id) !== String(currentConvIdState)) return conv;

      return {
        ...conv,
        ...targetPayload,
        ...relationshipPayload,
      };
    });
  }, [
    conversations,
    currentConvIdState,
    targetGender,
    relationshipType,
  ]);

  useEffect(() => {
  if (!currentConvIdState) {
    return;
  }

  if (!Array.isArray(conversations) || conversations.length === 0) {
    return;
  }

  // Enquanto a Emy está respondendo, NÃO sobrescreve o chat local.
// Isso impede as opções da Sparks de aparecerem e sumirem.
if (isTyping) {
  return;
}

const selectedConversation = conversations.find((conv) => {
  return String(conv.id) === String(currentConvIdState);
});

if (!selectedConversation) {
  const localArchivedIds = getLocalArchivedConversationIds();
  const hasSignupWelcomeMessage = messages.some((message) => message?.welcomeMessage);

  if (hasSignupWelcomeMessage && !loadedConvIdRef.current) {
    return;
  }

  // Se a conversa atual foi arquivada, ela saiu da lista,
  // mas não devemos limpar o chat da tela.
  if (localArchivedIds.has(String(currentConvIdState))) {
    return;
  }

  // Só limpa se a conversa realmente foi apagada ou não pertence ao usuário.
  invalidateEmyResponse('conversation_removed');
  clearHomeReturnSnapshot();
  setMessages([]);
  setCurrentTitle('');
  setTitleToast(null);
  setIsEditingTitle(false);
  setEditingTitleValue('');
  setPendingMemoryDetail(null);
  setTargetGender('neutral');
  setRelationshipType('unknown');
  loadedConvIdRef.current = null;
  setCurrentConvId(null);
  setSparksSessionActive(false);
  setSparksInputActive(false);
  setActiveMode(null);

  window.history.replaceState({}, '', window.location.pathname);

  return;
}

  const savedMessages = Array.isArray(selectedConversation.messages)
  ? selectedConversation.messages
  : [];

const isChangingConversation =
  String(loadedConvIdRef.current || '') !== String(currentConvIdState || '');

const selectedTitle = normalizeConversationTitle(selectedConversation.title, '');
const currentTitleValue = normalizeConversationTitle(currentTitle, '');
const selectedTargetGender = getConversationTargetFromRecord(selectedConversation);
const selectedRelationshipType = getConversationRelationshipFromRecord(selectedConversation);

// Importante:
// Não ressincroniza Pessoa/Relação toda vez que targetGender/relationshipType mudam,
// porque isso fazia a escolha voltar para Neutro / Não definido enquanto a conversa
// ainda estava sendo salva no banco. Só carregamos esses campos ao abrir/trocar conversa.
if (isChangingConversation) {
  setTargetGender(selectedTargetGender);
  setRelationshipType(selectedRelationshipType);
}

if (selectedTitle !== currentTitleValue) {
  setCurrentTitle(selectedTitle);
}

if (isChangingConversation && selectedTitle) {
  showConversationTitleToast(
  'Conversa aberta',
  `“${selectedTitle}”`
);
}

// Se for a MESMA conversa e já existem mensagens locais iguais ou mais novas,
// não sobrescreve.
// Mas se o usuário clicou em OUTRA conversa antiga, precisa carregar.
if (!isChangingConversation && messages.length >= savedMessages.length) {
  return;
}

if (Array.isArray(selectedConversation.messages)) {
  const fixedMessages = selectedConversation.messages.map((msg, index, arr) => {
    const previousUserMessage = [...arr]
      .slice(0, index)
      .reverse()
      .find((m) => m?.role === 'user');

    const hasOptions = Array.isArray(msg?.options) && msg.options.length > 0;

    if (msg?.role === 'assistant' && hasOptions) {
      return {
        ...msg,
        mode: msg?.mode || 'sparks',
        options: normalizeSparkOptions(msg.options),
      };
    }

    const recoveredLegacySparks = buildLegacySparkMessageFromText(
      msg,
      previousUserMessage?.content || '',
      currentPlan
    );

    if (recoveredLegacySparks) {
      return recoveredLegacySparks;
    }

    const isAssistantSparks =
      msg?.role === 'assistant' &&
      (
        msg?.mode === 'sparks' ||
        String(msg?.content || '').toLowerCase().includes('escolhe a que combina')
      );

    if (!isAssistantSparks) {
      return msg;
    }

    return {
      ...msg,
      mode: 'sparks',
      content: msg?.content || 'Escolhe a que combina mais:',
      options: buildFrontendSparkFallbackOptions(previousUserMessage?.content || '').slice(
        0,
        currentPlan === 'free' ? 3 : 4
      ),
    };
  });

  setMessages(fixedMessages);
  loadedConvIdRef.current = currentConvIdState;

  setTimeout(() => {
    scrollToBottom('auto');
  }, 150);
} else {
  setMessages([]);
  loadedConvIdRef.current = currentConvIdState;
}

setMenuOpen(false);
}, [
  currentConvIdState,
  conversations,
  scrollToBottom,
  isTyping,
  messages.length,
  buildFrontendSparkFallbackOptions,
  currentTitle,
  showConversationTitleToast,
  getLocalArchivedConversationIds,
]);

  const keepAutoScrollAlive = useCallback(
  (duration = 1400) => {
    autoScrollUntilRef.current = Date.now() + duration;

    const tick = () => {
      if (Date.now() < userScrollIntentUntilRef.current) return;
      if (!stickToBottomRef.current && !isTyping) return;

      scrollToBottom('auto');

      if (Date.now() < autoScrollUntilRef.current) {
        requestAnimationFrame(tick);
      }
    };

    requestAnimationFrame(tick);
  },
  [scrollToBottom, isTyping]
);

const startAutoScroll = useCallback(
  () => {
    stickToBottomRef.current = true;
    keepAutoScrollAlive(1600);

    const scrollIfIdle = (behavior) => {
      if (Date.now() < userScrollIntentUntilRef.current) return;
      scrollToBottom(behavior);
    };

    setTimeout(() => scrollIfIdle('smooth'), 40);
    setTimeout(() => scrollIfIdle('auto'), 180);
    setTimeout(() => scrollIfIdle('auto'), 420);
    setTimeout(() => scrollIfIdle('auto'), 760);
    setTimeout(() => scrollIfIdle('smooth'), 1200);
  },
  [scrollToBottom, keepAutoScrollAlive]
);

useEffect(() => {
  const updateKeyboardState = () => {
    if (typeof window === 'undefined') return;
    const viewportHeight = Number(window.visualViewport?.height || window.innerHeight || 0);
    const baselineHeight = Math.max(1, Number(stableViewportHeightRef.current || viewportHeight || 720));
    const keyboardGap = Math.max(0, baselineHeight - viewportHeight);

    const nextKeyboardOpen = keyboardGap > 120;
    // Android shrinks both innerHeight and visualViewport while the IME is up.
    // Compare against the last keyboard-closed height, not innerHeight itself.
    setVisibleViewportHeight((prev) => {
      const activeTag = String(document?.activeElement?.tagName || '').toUpperCase();
      const textInputFocused = activeTag === 'TEXTAREA' || activeTag === 'INPUT';
      if (nextKeyboardOpen || textInputFocused) return prev;
      const nextHeight = Math.round(viewportHeight || baselineHeight || prev || 720);
      stableViewportHeightRef.current = nextHeight;
      return Math.abs(prev - nextHeight) < 2 ? prev : nextHeight;
    });
    // Defer the "keyboard closed" state until Android has finished restoring
    // the viewport. Otherwise every PNG-heavy scene branch reflows during the
    // back-button animation and looks like it reloads.
    if (nextKeyboardOpen) {
      // Keep the document itself pinned. Chromium otherwise scrolls the whole
      // WebView to reveal the focused textarea, which makes every PNG layer
      // appear to reload/move even though the React nodes never unmount.
      try {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      } catch {}
      setKeyboardInsetHeight((prev) => {
        const nextInset = Math.max(0, Math.round(keyboardGap));
        return Math.abs(prev - nextInset) < 2 ? prev : nextInset;
      });
      setKeyboardOpen(true);
    } else {
      window.clearTimeout(window.__emyKeyboardCloseTimer);
      window.__emyKeyboardCloseTimer = window.setTimeout(() => {
        setKeyboardOpen(false);
        setKeyboardInsetHeight(0);
      }, 180);
    }
  };

  updateKeyboardState();

  window.visualViewport?.addEventListener?.('resize', updateKeyboardState);
  window.visualViewport?.addEventListener?.('scroll', updateKeyboardState);
  window.addEventListener('resize', updateKeyboardState);

  return () => {
    window.visualViewport?.removeEventListener?.('resize', updateKeyboardState);
    window.visualViewport?.removeEventListener?.('scroll', updateKeyboardState);
    window.removeEventListener('resize', updateKeyboardState);
    window.clearTimeout(window.__emyKeyboardCloseTimer);
  };
}, []);

useEffect(() => {
  const applyNativeKeyboardInsets = (event) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const root = document.documentElement;
    if (!root.classList.contains('is-capacitor') || !root.classList.contains('is-android')) return;
    // Android WebView exposes a reliable visualViewport. Use the native IME
    // inset only as a fallback because some edge-to-edge devices report it as
    // an absolute bottom coordinate instead of the keyboard height.
    if (window.visualViewport) return;

    const eventIme = Number(event?.detail?.imeBottom);
    const cssIme = Number.parseFloat(
      window.getComputedStyle(root).getPropertyValue('--emy-native-ime-bottom') || '0'
    );
    const imeBottom = Number.isFinite(eventIme) ? eventIme : (Number.isFinite(cssIme) ? cssIme : 0);
    const nextKeyboardOpen = imeBottom > 80;

    window.clearTimeout(window.__emyKeyboardCloseTimer);
    if (nextKeyboardOpen) {
      setKeyboardInsetHeight(Math.max(0, Math.round(imeBottom)));
      setKeyboardOpen(true);
    } else {
      window.__emyKeyboardCloseTimer = window.setTimeout(() => {
        setKeyboardInsetHeight(0);
        setKeyboardOpen(false);
      }, 120);
    }
  };

  applyNativeKeyboardInsets();
  window.addEventListener('emy:native-insets', applyNativeKeyboardInsets);
  return () => {
    window.removeEventListener('emy:native-insets', applyNativeKeyboardInsets);
  };
}, []);

useEffect(() => {
  const bottomBar = bottomBarRef.current;

  if (!bottomBar) return;

  const updateHeight = () => {
    const rect = bottomBar.getBoundingClientRect();
    const nextHeight = Math.ceil(rect.height || 96);

    setBottomBarHeight((prev) => {
      // With the mobile keyboard open, the composer grows upward. Do not feed
      // that temporary textarea height back into the scene/reply layout, or
      // every new text line reserves another invisible strip over replies.
      if (
        keyboardOpen ||
        ['TEXTAREA', 'INPUT'].includes(String(document?.activeElement?.tagName || '').toUpperCase())
      ) return prev;
      if (Math.abs(prev - nextHeight) < 2) return prev;
      suppressContentAutoScrollUntilRef.current = Date.now() + 360;
      return nextHeight;
    });
  };

  updateHeight();

  const observer = new ResizeObserver(updateHeight);
  observer.observe(bottomBar);

  return () => observer.disconnect();
}, [emyMode, sparksSessionActive, sparksInputActive, chatInputResetKey, keyboardOpen]);

useEffect(() => {
  const handleInputResized = () => {
    const bottomBar = bottomBarRef.current;

    if (bottomBar) {
      const rect = bottomBar.getBoundingClientRect();
      const nextHeight = Math.ceil(rect.height || 96);

      setBottomBarHeight((prev) => {
        if (
        keyboardOpen ||
        ['TEXTAREA', 'INPUT'].includes(String(document?.activeElement?.tagName || '').toUpperCase())
      ) return prev;
        if (Math.abs(prev - nextHeight) < 2) return prev;
        return nextHeight;
      });
    }

    if (
      Date.now() >= userScrollIntentUntilRef.current &&
      !sparksInputActive &&
      (stickToBottomRef.current || isNearBottom())
    ) {
      requestAnimationFrame(() => scrollToBottom('auto'));
    }
  };

  window.addEventListener('emy:input-resized', handleInputResized);

  return () => {
    window.removeEventListener('emy:input-resized', handleInputResized);
  };
}, [isNearBottom, scrollToBottom, sparksInputActive, keyboardOpen]);

useEffect(() => {
  if (messages.length === 0) return;

  startAutoScroll();
}, [messages.length, isTyping, startAutoScroll]);

useEffect(() => {
  const container = scrollContainerRef.current;
  const content = scrollContentRef.current;

  if (!container || !content) return;

  const handleScroll = () => {
    stickToBottomRef.current = isNearBottom();
  };

  handleScroll();

  container.addEventListener('scroll', handleScroll, { passive: true });

  const observer = new ResizeObserver(() => {
    if (Date.now() < suppressContentAutoScrollUntilRef.current) return;
    if (Date.now() < userScrollIntentUntilRef.current) return;

    const lastMessage = messages[messages.length - 1];
    const latestIsAssistant = lastMessage?.role === 'assistant';
    const shouldFollow =
      messages.length > 0 &&
      (isTyping || latestIsAssistant || Date.now() < autoScrollUntilRef.current) &&
      stickToBottomRef.current;

    if (shouldFollow) {
      requestAnimationFrame(() => {
        scrollToBottom('auto');
      });
    }
  });

  observer.observe(content);

  const handleTypewriterResize = () => {
    const lastMessage = messages[messages.length - 1];
    const latestIsAssistant = lastMessage?.role === 'assistant';

    if (
      messages.length > 0 &&
      (isTyping || latestIsAssistant || Date.now() < autoScrollUntilRef.current) &&
      stickToBottomRef.current &&
      Date.now() >= userScrollIntentUntilRef.current
    ) {
      scrollToBottom('auto');
    }
  };

  window.addEventListener('emy:message-resized', handleTypewriterResize);

  return () => {
    container.removeEventListener('scroll', handleScroll);
    observer.disconnect();
    window.removeEventListener('emy:message-resized', handleTypewriterResize);
  };
}, [messages, isTyping, isNearBottom, scrollToBottom]);

  const sendToEmy = createSendToEmy({ messages, setMessages, setIsTyping, setUser, setLimitModalOpen, emyMode, setEmyMode, setSparksSessionActive, setSparksInputActive, setChatInputResetKey, setPendingMemoryDetail, setActiveMode, triggerLimitHint, getDailyLimit, getLocalDateKey, isMemoryCommandText, scrollToBottom, startAutoScroll, normalizeSparkOptions, buildFrontendSparkFallbackOptions, buildConversationPayload, ensureCurrentUser, targetGender, relationshipType, currentTitle, showConversationTitleToast, setCurrentTitle, isGenericAutomaticTitle, currentConvIdState, saveMutation, queryClient, setCurrentConvId, loadedConvIdRef, pendingCreditMessageRef, refreshAdaptiveSparksSuggestions, user, sparksMemory, selectedMemoryId, memoryLearningEnabled: emyMemoryPreferences.learningEnabled, sparksUseMemories, emyPersonalization: emyPersonalizationPayload, getEmyRequestId, isEmyRequestActive, releaseEmyRequest });
  const sendToEmyRef = useRef(sendToEmy);
  const emyPersonalizationPayloadRef = useRef(emyPersonalizationPayload);

  useEffect(() => {
    sendToEmyRef.current = sendToEmy;
  }, [sendToEmy]);

  useEffect(() => {
    emyPersonalizationPayloadRef.current = emyPersonalizationPayload;
  }, [emyPersonalizationPayload]);

  useEffect(() => {
    if (!isDesktopMascotNativeRuntime()) return undefined;

    let cancelled = false;
    let unlistenMascotSend = null;
    let unlistenMascotCancel = null;
    let unlistenMascotVoicePreview = null;
    let unlistenMascotAssistantReveal = null;
    let unlistenMascotLiveTurn = null;
    const mascotRequests = new Map();

    import('@tauri-apps/api/event').then(async ({ emit, listen }) => {
      if (cancelled) return;

      unlistenMascotVoicePreview = await listen(DESKTOP_MASCOT_VOICE_PREVIEW_EVENT, (event) => {
        const payload = event?.payload || {};
        setDesktopMascotVoicePreview({
          text: String(payload.text || '').trim(),
          listening: Boolean(payload.listening),
        });
      });
      if (cancelled) { unlistenMascotVoicePreview?.(); return; }

      unlistenMascotAssistantReveal = await listen(DESKTOP_MASCOT_ASSISTANT_REVEAL_EVENT, (event) => {
        const payload = event?.payload || {};
        const messageId = String(payload.messageId || '').trim();
        const text = String(payload.text || '').trim();
        if (!messageId || !text) return;
        setDesktopMascotAssistantReveal((current) => ({ ...current, [messageId]: text }));
      });
      if (cancelled) {
        unlistenMascotVoicePreview?.();
        unlistenMascotAssistantReveal?.();
        return;
      }

      unlistenMascotLiveTurn = await listen(DESKTOP_MASCOT_LIVE_TURN_EVENT, (event) => {
        const payload = event?.payload || {};
        const role = payload.role === 'assistant' ? 'assistant' : payload.role === 'user' ? 'user' : '';
        const turnId = String(payload.turnId || '').trim();
        const text = String(payload.text || '').trim();
        const final = Boolean(payload.final);
        const cancelledTurn = Boolean(payload.cancelled);
        if (!role || !turnId || (!text && !cancelledTurn)) return;
        const id = `desktop_live_${role}_${turnId}`;
        if (cancelledTurn) {
          setDesktopMascotLiveTurns((current) => current.filter((item) => item?.id !== id));
          if (role === 'user') setDesktopMascotVoicePreview({ text: '', listening: false });
          return;
        }
        const message = {
          id,
          role,
          content: text,
          timestamp: final ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
          mode: 'mind',
          featureAction: 'desktop_mascot_live',
          desktopMascotLive: true,
          interrupted: Boolean(payload.interrupted),
        };

        if (final) {
          setMessages((current) => {
            const index = current.findIndex((item) => item?.id === id);
            if (index < 0) return [...current, message];
            return current.map((item, itemIndex) => itemIndex === index ? { ...item, ...message } : item);
          });
          setDesktopMascotLiveTurns((current) => current.filter((item) => item?.id !== id));
          if (role === 'user') setDesktopMascotVoicePreview({ text: '', listening: false });
          return;
        }

        setDesktopMascotLiveTurns((current) => {
          const index = current.findIndex((item) => item?.id === id);
          if (index < 0) return [...current, message];
          return current.map((item, itemIndex) => itemIndex === index ? { ...item, ...message } : item);
        });
      });
      if (cancelled) {
        unlistenMascotVoicePreview?.();
        unlistenMascotAssistantReveal?.();
        unlistenMascotLiveTurn?.();
        return;
      }

      unlistenMascotCancel = await listen(DESKTOP_MASCOT_CANCEL_EVENT, (event) => {
        const request = mascotRequests.get(event?.payload?.requestId);
        if (!request) return;
        request.controller.abort();
        if (request.version !== undefined && isEmyRequestActive(request.version)) {
          handleCancelEmyResponse();
        }
      });
      if (cancelled) { unlistenMascotCancel(); return; }

      unlistenMascotSend = await listen(DESKTOP_MASCOT_SEND_EVENT, async (event) => {
        const payload = event?.payload || {};
        const requestId = String(payload.requestId || '').trim();
        const text = String(payload.text || '').trim();
        const imageBase64 = String(payload.imageBase64 || '').trim();
        const imageData = imageBase64 ? { imageBase64 } : null;

        if (!requestId || (!text && !imageData)) return;

        if (emyGenerationInFlightRef.current || mascotRequests.size > 0) {
          await emit(DESKTOP_MASCOT_SEND_ACK_EVENT, { requestId, accepted: false });
          return;
        }
        const request = { controller: new AbortController(), version: undefined };
        mascotRequests.set(requestId, request);
        setDesktopMascotVoicePreview({ text: '', listening: false });

        let resultSent = false;
        let resultSending = false;
        const emitMascotResult = async (assistantMessage, mode = 'mind') => {
          const answer = String(assistantMessage?.content || '').trim();
          if (
            !answer ||
            resultSent ||
            resultSending ||
            request.controller.signal.aborted
          ) {
            return false;
          }

          resultSending = true;
          try {
            await emit(DESKTOP_MASCOT_SEND_RESULT_EVENT, {
              requestId,
              ok: true,
              answer,
              mode: mode || assistantMessage?.mode || 'mind',
              assistantMessageId: assistantMessage?.id || null,
            });
            resultSent = true;

            // Once the mascot has its answer this bridge request must no longer
            // block the next mascot turn. The old sendToEmy call may continue
            // persistence in the background.
            mascotRequests.delete(requestId);
            return true;
          } finally {
            resultSending = false;
          }
        };

        try {
          await emit(DESKTOP_MASCOT_SEND_ACK_EVENT, { requestId, accepted: true });
          request.controller.signal.throwIfAborted();
          const resultPromise = sendToEmyRef.current?.(text, imageData, {
            overrideMode: 'mind',
            signal: request.controller.signal,
            releaseOnAssistantReady: true,
            onAssistantReady: ({ assistantMessage, mode }) => {
              void emitMascotResult(assistantMessage, mode);
            },
            payloadExtras: {
              message: buildDesktopMascotPrompt(text, { hasScreen: Boolean(imageData) }),
              source: 'desktop_mascot',
              featureAction: imageData ? 'desktop_mascot_screen' : 'desktop_mascot_message',
              desktopMascot: true,
              desktopMascotScreen: Boolean(imageData),
              emyPersonalization: buildDesktopMascotPersonalization(emyPersonalizationPayloadRef.current),
            },
          });
          request.version = activeEmyRequestRef.current;
          const result = await resultPromise;
          request.controller.signal.throwIfAborted();
          const assistantMessage =
            result?.assistantMessage ||
            [...(Array.isArray(result?.finalMessages) ? result.finalMessages : [])]
              .reverse()
              .find((message) => message?.role === 'assistant');
          const answer = String(assistantMessage?.content || '').trim();

          if (!answer) {
            if (!resultSent) throw new Error('A Emy nao retornou uma resposta para o mascote.');
          } else if (!resultSent) {
            await emitMascotResult(
              assistantMessage,
              result?.mode || assistantMessage?.mode || 'mind',
            );
          }
        } catch (error) {
          if (!resultSent) {
            await emit(DESKTOP_MASCOT_SEND_RESULT_EVENT, {
              requestId,
              ok: false,
              error: error?.message || 'Nao consegui enviar pelo chat principal.',
            });
          }
        } finally {
          mascotRequests.delete(requestId);
        }
      });
      if (cancelled) unlistenMascotSend();
    }).catch(() => {});

    return () => {
      cancelled = true;
      if (typeof unlistenMascotSend === 'function') unlistenMascotSend();
      if (typeof unlistenMascotCancel === 'function') unlistenMascotCancel();
      if (typeof unlistenMascotVoicePreview === 'function') unlistenMascotVoicePreview();
      if (typeof unlistenMascotAssistantReveal === 'function') unlistenMascotAssistantReveal();
      if (typeof unlistenMascotLiveTurn === 'function') unlistenMascotLiveTurn();
      mascotRequests.forEach((request) => request.controller.abort());
    };
  }, [handleCancelEmyResponse, isEmyRequestActive]);

  useEffect(() => {
    const key = 'emy_pending_situation_prompt';

    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;

      const data = JSON.parse(raw);
      localStorage.removeItem(key);

      const prompt = String(data?.prompt || '').trim();
      const mode = data?.mode || 'mind';

      if (!prompt) return;

      setEmyMode(mode);
      setActiveMode(null);

      setTimeout(() => {
        sendToEmy(prompt, null, {
          overrideMode: mode,
          payloadExtras: {
            ...emyPersonalizationExtras,
            featureAction: 'situation_library',
            situationId: data?.id || null,
            situationLabel: data?.label || null,
          },
        });
      }, 180);
    } catch {
      try {
        localStorage.removeItem(key);
      } catch {}
    }
  }, [sendToEmy, emyPersonalizationExtras]);


  const { handleAdaptiveSparksSuggestionClick } = useAdaptiveSparksSend({ sendToEmy });

  const handleAdaptiveSparksContextRequest = useCallback((suggestion, choice) => {
    if (!suggestion || !choice) return;

    setPendingContextRequest({ suggestion, choice });
    const actionMode = suggestion.mode || suggestion.persona || suggestion.emyMode || emyMode || 'sparks';
    setEmyMode(actionMode);
    setActiveMode(null);
    setSparksSessionActive(true);
    setSparksInputActive(true);
    setForceOpenTextKey((value) => value + 1);

    setTimeout(() => {
      scrollToBottom('smooth');
    }, 120);
  }, [emyMode, scrollToBottom]);

  const handleSceneActionGenerate = useCallback((action) => {
    if (!action) return;

    const requestMode = String(action.mode || action.parentAction?.mode || emyMode || 'sparks').trim();
    const prompt = String(action.prompt || action.parentAction?.prompt || action.title || '').trim();
    const actionTitle = String(action.sourceActionTitle || action.parentActionTitle || action.parentAction?.title || action.title || '').trim();
    const actionSubtitle = String(action.sourceActionSubtitle || action.subtitle || '').trim();
    const styleLabel = String(action.instagramTone || action.styleTone || '').trim();
    const actionForText = {
      ...action,
      title: actionTitle || action.title,
      subtitle: actionSubtitle || action.subtitle,
      prompt,
    };
    const visibleText = getSceneActionVisibleText(actionForText, requestMode);
    const internalPrompt = getSceneActionInternalPrompt(actionForText, visibleText);
    const suggestion = {
      ...action,
      title: actionTitle || action.title,
      subtitle: actionSubtitle,
      mode: requestMode,
      visibleText,
      userVisibleText: visibleText,
      displayText: visibleText,
      internalPrompt,
      prompt: internalPrompt,
    };
    const choice = {
      id: `${action.id || 'scene_action'}_auto`,
      label: styleLabel,
      tone: action.instagramTone || action.styleTone || '',
      instruction: internalPrompt,
      internalPrompt,
      actionPrompt: internalPrompt,
      visibleText,
      userVisibleText: visibleText,
      displayText: visibleText,
      withoutContext: true,
      noCustomContext: true,
      noUserContext: true,
      contextMode: 'without_context',
      forceGenerateOptions: true,
      contextPlaceholder: 'Conte mais detalhes...',
    };

    setPendingSceneActionFlow(null);
    setPendingContextRequest(null);
    setPendingWelcomeContextAction(null);
    setLastSceneGeneratedAction({ suggestion, choice });
    setEmyMode(requestMode);
    setActiveMode(null);
    setSparksSessionActive(requestMode === 'sparks');
    setSparksInputActive(false);

    if (requestMode === 'sparks') {
      handleAdaptiveSparksSuggestionClick(suggestion, choice, '');
      return;
    }

    sendToEmy(visibleText, null, {
      overrideMode: requestMode,
      payloadExtras: {
        ...emyPersonalizationExtras,
        source: 'scene_empty_action',
        featureAction: `${requestMode}_empty_chat_action`,
        actionId: action.id || null,
        actionType: action.id || null,
        actionLabel: actionTitle || '',
        actionTitle: actionTitle || '',
        actionSubtitle: actionSubtitle || '',
        visibleText,
        userVisibleText: visibleText,
        internalPrompt,
        prompt: internalPrompt,
        message: internalPrompt,
        activeEmy: requestMode,
        selectedEmy: requestMode,
        currentPersona: requestMode,
        personaId: requestMode,
        forceResponseMode: requestMode,
        ...(requestMode === 'insight'
          ? {
              insightContextState: 'without_context',
              insightHasContext: false,
            }
          : {}),
      },
    });
  }, [
    emyMode,
    emyPersonalizationExtras,
    handleAdaptiveSparksSuggestionClick,
    sendToEmy,
  ]);

  const handleAddOptionalSceneContext = useCallback(() => {
    if (!lastSceneGeneratedAction?.suggestion || !lastSceneGeneratedAction?.choice) return;

    handleAdaptiveSparksContextRequest(lastSceneGeneratedAction.suggestion, {
      ...lastSceneGeneratedAction.choice,
      contextOnly: true,
      label: 'Contexto',
      contextPlaceholder: 'Conte mais detalhes...',
    });
  }, [handleAdaptiveSparksContextRequest, lastSceneGeneratedAction]);

  const handleCancelPendingContext = useCallback(() => {
    setPendingContextRequest(null);
    setPendingWelcomeContextAction(null);
    setPendingSceneActionFlow(null);
    setShowSceneSparksContextPanel(false);
    setShowActiveResponseActionPanel(false);
    setSceneSparksContextText('');
    setSceneSparksContextAppliedText('');
    setSceneSparksContextPulseActive(false);
    setSparksInputActive(false);
  }, []);

  const pushMainChatUserToMascot = useCallback((text, imageData = null) => {
    if (!desktopMascotOpen || !isDesktopMascotNativeRuntime()) return;

    const cleanText = String(text || '').trim();
    if (!cleanText) return;

    const payload = {
      kind: 'user',
      messageId: `main_chat_user_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      text: cleanText,
      hasImage: Boolean(imageData?.imageBase64 || imageData?.imageUrl),
      source: 'main_chat',
    };

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(DESKTOP_MASCOT_BROADCAST_CHANNEL);
        channel.postMessage(payload);
        channel.close();
      }
    } catch {}

    import('@tauri-apps/api/event')
      .then(async ({ emitTo, emit }) => {
        try {
          await emitTo('mascot', DESKTOP_MASCOT_PUSH_USER_EVENT, payload);
        } catch {
          await emit(DESKTOP_MASCOT_PUSH_USER_EVENT, payload);
        }
      })
      .catch(() => {});
  }, [desktopMascotOpen]);

  const handleSend = (text, imageData) => {
    const structuredInput =
      text && typeof text === 'object' && !Array.isArray(text)
        ? text
        : null;

    const visibleText = structuredInput
      ? String(structuredInput.visibleText || structuredInput.label || structuredInput.title || structuredInput.prompt || '').trim()
      : text;

    const activeEmyMode = String(emyMode || 'mind').trim();

    pushMainChatUserToMascot(visibleText, imageData);

    if (structuredInput) {
      const internalPrompt = String(
        structuredInput.internalPrompt ||
        structuredInput.prompt ||
        structuredInput.message ||
        visibleText ||
        ''
      ).trim();

      sendToEmy(visibleText, imageData, {
        overrideMode: activeEmyMode,
        payloadExtras: {
          ...emyPersonalizationExtras,
          source: structuredInput.source || 'empty_chat_action',
          featureAction: `${activeEmyMode}_empty_chat_action`,
          actionId: structuredInput.actionId || structuredInput.id || null,
          actionType: structuredInput.actionId || structuredInput.id || null,
          actionLabel: structuredInput.label || structuredInput.title || visibleText,
          actionTitle: structuredInput.label || structuredInput.title || visibleText,
          actionSubtitle: structuredInput.subtitle || structuredInput.description || '',
          visibleText,
          userVisibleText: visibleText,
          userVisibleActionText: visibleText,
          internalPrompt,
          prompt: internalPrompt,
          message: internalPrompt,
          baseMessage: visibleText,
          activeEmy: activeEmyMode,
          selectedEmy: activeEmyMode,
          currentPersona: activeEmyMode,
          personaId: activeEmyMode,
          forceResponseMode: activeEmyMode,
          ...(activeEmyMode === 'insight'
            ? {
                insightContextState: 'without_context',
                insightHasContext: false,
              }
            : {}),
        },
      });

      return;
    }

    const hasImage = !!(imageData && imageData.imageBase64);

    if (sceneSparkContextInputMode && !hasImage) {
      const contextText = String(text || '').trim();

      if (contextText) {
        setSceneSparksContextText(contextText);
        handleApplySceneSparksContext(contextText);
      }

      return;
    }

    if (pendingWelcomeContextAction && !hasImage) {
      const contextText = String(text || '').trim();

      if (contextText) {
        const action = pendingWelcomeContextAction;
        setPendingWelcomeContextAction(null);
        setWelcomeQuickActionsLocked(false);
        setSparksSessionActive(true);
        setSparksInputActive(false);
        handleSparksQuickAction(action, contextText);
      }

      return;
    }

    if (pendingContextRequest && !hasImage) {
      const contextText = String(text || '').trim();

      if (contextText) {
        const { suggestion, choice } = pendingContextRequest;
        const requestMode = String(suggestion?.mode || emyMode || 'sparks').trim();
        const prompt = String(
          choice?.internalPrompt ||
          choice?.actionPrompt ||
          suggestion?.prompt ||
          suggestion?.adaptivePrompt ||
          suggestion?.title ||
          ''
        ).trim();
        const internalPrompt = prompt
          ? `${prompt}\n\nContexto do usuário: "${contextText}"`
          : contextText;

        setPendingContextRequest(null);
        setSparksSessionActive(requestMode === 'sparks');
        setSparksInputActive(false);

        if (requestMode === 'sparks') {
          handleAdaptiveSparksSuggestionClick(suggestion, choice, contextText);
        } else {
          sendToEmy(contextText, null, {
            overrideMode: requestMode,
            payloadExtras: {
              ...emyPersonalizationExtras,
              source: 'scene_empty_action',
              featureAction: `${requestMode}_empty_chat_action`,
              actionId: suggestion?.id || null,
              actionType: suggestion?.id || null,
              actionLabel: suggestion?.title || '',
              actionTitle: suggestion?.title || '',
              actionSubtitle: suggestion?.subtitle || '',
              visibleText: contextText,
              userVisibleText: contextText,
              internalPrompt,
              prompt: internalPrompt,
              message: internalPrompt,
              activeEmy: requestMode,
              selectedEmy: requestMode,
              currentPersona: requestMode,
              personaId: requestMode,
              forceResponseMode: requestMode,
              ...(requestMode === 'insight'
                ? {
                    insightContextState: 'with_context',
                    insightHasContext: true,
                  }
                : {}),
            },
          });
        }
      }

      return;
    }

    setLastSceneGeneratedAction(null);

    const anxietyDetected = !hasImage && detectAnxietyText(text);

    if (anxietyDetected) {
      setAnxietyNudge({
        text,
        createdAt: Date.now(),
      });
    }

    const latestMessage = messages[messages.length - 1];

    if (latestMessage?.featurePrompt === 'before_send' && !hasImage) {
      sendToEmy(text, imageData, {
        overrideMode: 'mind',
        payloadExtras: {
          ...emyPersonalizationExtras,
          featureAction: 'before_send',
          beforeSendText: text,
          anxietyDetected,
        },
      });

      return;
    }

    if (latestMessage?.sparksAutoFollowUp && !hasImage) {
      appendFeatureItem(user, 'timeline_events', {
        title: 'Você respondeu ao acompanhamento',
        text,
        mode: 'mind',
        conversationId: currentConvIdState || null,
        type: 'sparks_auto_followup_response',
      }, 120);

      sendToEmy(text, imageData, {
        overrideMode: 'mind',
        payloadExtras: {
          ...emyPersonalizationExtras,
          featureAction: 'sparks_auto_followup_response',
          previousSparksText: latestMessage.baseOptionText || '',
          followUpReason: latestMessage.followUpReason || 'used_option',
          anxietyDetected,
        },
      });

      return;
    }

    if (pendingMemoryDetail && !hasImage) {
      sendToEmy(text, imageData, {
        overrideMode: 'sparks',
        payloadExtras: {
          ...emyPersonalizationExtras,
          adaptiveAction: 'complete_memory_detail',
          action: 'complete_memory_detail',
          pendingMemoryDetail,
          topicId: pendingMemoryDetail.topicId,
          topicLabel: pendingMemoryDetail.topicLabel,
          baseMemoryText: pendingMemoryDetail.baseMemoryText,
          prompt: pendingMemoryDetail.prompt,
          detailAnswer: text,
        },
      });
      return;
    }

    const focusedNextStepContext =
      !hasImage && isNextStepRequestText(text) && lastFocusedSparksOption?.selectedOptionText
        ? lastFocusedSparksOption
        : null;

    if (focusedNextStepContext) {
      sendToEmy(text, imageData, {
        overrideMode: 'sparks',
        payloadExtras: {
          ...emyPersonalizationExtras,
          ...focusedNextStepContext,
          followUpIntent: 'next_step',
          action: 'next_step',
          adaptiveAction: 'next_step',
          featureAction: 'next_step',
          message: `O usuario perguntou pelo melhor proximo passo agora. Use como base principal esta opcao em foco: "${focusedNextStepContext.selectedOptionText}". Gere proximas mensagens coerentes com essa opcao, sem criar assunto aleatorio.`,
          userVisibleActionText: text,
        },
      });
      return;
    }

    const automaticMindActionPayload = _extGetMindAction(text, hasImage);

    if (automaticMindActionPayload) {
      sendToEmy(text, imageData, {
        overrideMode: 'mind',
        payloadExtras: {
          ...emyPersonalizationExtras,
          ...automaticMindActionPayload,
        },
      });
      return;
    }

    const detectedIntentMode = detectUserIntent(text, hasImage);
    const wantsConversationPlan = isMindConversationPlanRequest(text, hasImage);

    let selectedMode = emyMode || 'mind';

    if (wantsConversationPlan) {
      selectedMode = 'mind';
    } else if (emyMode === 'mind') {
      selectedMode = 'mind';
    } else if (emyMode === 'sparks') {
      selectedMode = 'sparks';
    } else if (detectedIntentMode) {
      selectedMode = detectedIntentMode;
    }

    const selectedModePayloadExtras = {
      activeEmy: selectedMode,
      selectedEmy: selectedMode,
      currentPersona: selectedMode,
      personaId: selectedMode,
      forceResponseMode: selectedMode,
      freeTextMode: selectedMode,
      ...(selectedMode === 'insight'
        ? {
            insightContextState: 'with_context',
            insightHasContext: true,
            concreteInsightContext: text,
            originalUserMessage: text,
          }
        : {}),
    };

    sendToEmy(text, imageData, {
      overrideMode: selectedMode,
      payloadExtras: wantsConversationPlan
        ? {
            ...emyPersonalizationExtras,
            ...buildMindConversationPlanPayload(text, hasImage),
            ...selectedModePayloadExtras,
            anxietyDetected,
          }
        : {
            ...emyPersonalizationExtras,
            ...selectedModePayloadExtras,
            anxietyDetected,
        },
    });
  };

  const clearVoiceCallRestartTimer = useCallback(() => {
    if (!voiceCallRestartTimerRef.current) return;

    window.clearTimeout(voiceCallRestartTimerRef.current);
    voiceCallRestartTimerRef.current = 0;
  }, []);

  const clearVoiceCallSubmitTimer = useCallback(() => {
    if (!voiceCallSubmitTimerRef.current) return;

    window.clearTimeout(voiceCallSubmitTimerRef.current);
    voiceCallSubmitTimerRef.current = 0;
  }, []);

  const stopVoiceCallRecognition = useCallback((method = 'abort') => {
    clearVoiceCallRestartTimer();
    clearVoiceCallSubmitTimer();

    const recognition = voiceCallRecognitionRef.current;
    voiceCallRecognitionRef.current = null;

    if (!recognition) return;

    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;

    try {
      if (method === 'stop') recognition.stop();
      else recognition.abort();
    } catch {}
  }, [clearVoiceCallRestartTimer, clearVoiceCallSubmitTimer]);

  const queueVoiceCallListening = useCallback((delay = 220) => {
    clearVoiceCallRestartTimer();

    if (
      voiceCallLiveModeRef.current ||
      !voiceCallActiveRef.current ||
      voiceCallMutedRef.current ||
      voiceCallProcessingRef.current ||
      voiceCallSpeakingRef.current
    ) {
      return;
    }

    voiceCallRestartTimerRef.current = window.setTimeout(() => {
      voiceCallRestartTimerRef.current = 0;
      startVoiceCallListeningRef.current?.();
    }, delay);
  }, [clearVoiceCallRestartTimer]);

  const sendVoiceCallTranscript = useCallback(async (rawTranscript = '') => {
    const transcript = String(rawTranscript || '').replace(/\s+/g, ' ').trim();
    if (transcript) {
      api?.eventApi?.emit(DESKTOP_MASCOT_MIC_TRANSCRIPT_EVENT, { text: transcript, final: true }).catch(() => {});
    }

    if (
      !transcript ||
      !voiceCallActiveRef.current ||
      voiceCallProcessingRef.current ||
      voiceCallSpeakingRef.current ||
      transcript === voiceCallLastTranscriptRef.current
    ) {
      if (voiceCallActiveRef.current && !voiceCallMutedRef.current) {
        queueVoiceCallListening(240);
      }
      return;
    }

    voiceCallLastTranscriptRef.current = transcript;
    voiceCallPendingTranscriptRef.current = transcript;
    voiceCallPendingResponseKeyRef.current = '';
    voiceCallProcessingRef.current = true;
    setVoiceCallNotice('');
    setVoiceCallState(VOICE_CALL_STATES.PROCESSING);

    if (!isExplicitScreenRequest(transcript)) {
      handleSend(transcript, null);
      return;
    }

    stopVoiceCallRecognition('abort');
    setVoiceCallNotice('Capturando sua tela...');

    try {
      const capture = await captureCurrentScreenForEmy();
      const imageBase64 = String(capture?.imageBase64 || '').trim();
      if (!imageBase64) throw new Error('screen_capture_failed');

      setVoiceCallNotice('');
      handleSend(transcript, {
        imageBase64,
        source: 'voice_call_screen',
      });
    } catch (error) {
      console.warn('[EmyVoiceCall] screen capture failed', error?.message || error);
      voiceCallProcessingRef.current = false;
      voiceCallPendingTranscriptRef.current = '';
      voiceCallPendingResponseKeyRef.current = '';
      voiceCallLastTranscriptRef.current = '';
      setVoiceCallNotice('Não consegui capturar sua tela agora.');
      setVoiceCallState(voiceCallMutedRef.current ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING);
      if (voiceCallActiveRef.current && !voiceCallMutedRef.current) {
        queueVoiceCallListening(320);
      }
    }
  }, [handleSend, queueVoiceCallListening, stopVoiceCallRecognition]);

  useEffect(() => {
    if (!api?.eventApi?.listen) return undefined;
    let unlisten;
    api.eventApi.listen(DESKTOP_MASCOT_MIC_COMMAND_EVENT, async (event) => {
      const action = event?.payload?.action;
      if (action === 'start') {
        voiceCallActiveRef.current = true;
        voiceCallMutedRef.current = false;
        setVoiceCallActive(true);
        setVoiceCallMuted(false);
        await api.eventApi.emit(DESKTOP_MASCOT_MIC_STATE_EVENT, { enabled: true, status: 'starting' }).catch(() => {});
        queueVoiceCallListening(0);
      } else if (action === 'stop') {
        voiceCallActiveRef.current = false;
        stopVoiceCallRecognition();
        setVoiceCallActive(false);
        await api.eventApi.emit(DESKTOP_MASCOT_MIC_STATE_EVENT, { enabled: false, status: 'off' }).catch(() => {});
      }
    }).then((fn) => { unlisten = fn; }).catch(() => {});
    return () => { unlisten?.(); };
  }, [api, queueVoiceCallListening, stopVoiceCallRecognition]);

  const startVoiceCallListening = useCallback(async () => {
    if (
      !voiceCallActiveRef.current ||
      voiceCallMutedRef.current ||
      voiceCallProcessingRef.current ||
      voiceCallSpeakingRef.current ||
      voiceCallRecognitionRef.current
    ) {
      return;
    }

    const browserRecognition = createEmySpeechRecognition({
      lang: 'pt-BR',
      continuous: true,
      interimResults: true,
      maxAlternatives: 1,
    });
    const usingRecordedFallback = !browserRecognition;
    const recognition = browserRecognition || createRecordedMascotRecognition({
      transcribe: async (blob, mimeType) => {
        const audioBase64 = await mascotAudioBlobToBase64(blob);
        const { data } = await emyApi.functions.invoke('emy-transcribe', {
          audioBase64,
          mimeType,
        });
        const text = String(data?.text || '').trim();
        if (!text) throw new Error(data?.error || 'transcription-empty');
        return text;
      },
      createPreviewRecognition: null,
      isAssistantSpeaking: () => voiceCallSpeakingRef.current,
    });

    if (!recognition) {
      setVoiceCallNotice('Reconhecimento de voz indispon\u00edvel neste dispositivo.');
      setVoiceCallState(VOICE_CALL_STATES.IDLE);
      return;
    }

    let finalTranscript = '';
    let interimTranscript = '';
    let lastError = '';
    let submitted = false;

    const submitCapturedTranscript = () => {
      if (submitted) return;

      const transcript = finalTranscript.trim() || interimTranscript.trim();
      if (!transcript) return;

      submitted = true;
      clearVoiceCallSubmitTimer();

      try {
        recognition.stop();
      } catch {}

      sendVoiceCallTranscript(transcript);
    };

    const scheduleCapturedTranscriptSubmit = (delay) => {
      clearVoiceCallSubmitTimer();
      voiceCallSubmitTimerRef.current = window.setTimeout(() => {
        voiceCallSubmitTimerRef.current = 0;
        submitCapturedTranscript();
      }, delay);
    };

    recognition.onstart = () => {
      if (!voiceCallActiveRef.current || voiceCallMutedRef.current) return;
      setVoiceCallNotice('');
      setVoiceCallState(VOICE_CALL_STATES.LISTENING);
    };

    recognition.onresult = (event) => {
      let nextInterimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const spoken = event.results[i]?.[0]?.transcript || '';
        if (event.results[i]?.isFinal) {
          finalTranscript = `${finalTranscript} ${spoken}`.trim();
        } else {
          nextInterimTranscript = `${nextInterimTranscript} ${spoken}`.trim();
        }
      }

      if (nextInterimTranscript) {
        interimTranscript = nextInterimTranscript;
      }

      if (finalTranscript.trim()) {
        scheduleCapturedTranscriptSubmit(VOICE_CALL_FINAL_SUBMIT_MS);
      } else if (interimTranscript.trim()) {
        scheduleCapturedTranscriptSubmit(VOICE_CALL_PARTIAL_SUBMIT_MS);
      }
    };

    recognition.onerror = (event) => {
      lastError = String(event?.error || '');

      if (lastError === 'aborted') return;

      if (
        lastError === 'not-allowed' ||
        lastError === 'service-not-allowed' ||
        lastError === 'audio-capture'
      ) {
        setVoiceCallNotice(getMicrophoneErrorMessage(lastError));
        setVoiceCallState(VOICE_CALL_STATES.IDLE);
        return;
      }

      if (lastError !== 'no-speech') {
        setVoiceCallNotice(getMicrophoneErrorMessage(lastError));
      }
    };

    recognition.onend = () => {
      if (voiceCallRecognitionRef.current === recognition) {
        voiceCallRecognitionRef.current = null;
      }

      if (submitted) return;
      clearVoiceCallSubmitTimer();

      const transcript = finalTranscript.trim() || interimTranscript.trim();

      if (transcript) {
        sendVoiceCallTranscript(transcript);
        return;
      }

      const shouldRestart =
        voiceCallActiveRef.current &&
        !voiceCallMutedRef.current &&
        !voiceCallProcessingRef.current &&
        !voiceCallSpeakingRef.current &&
        !['not-allowed', 'service-not-allowed', 'audio-capture'].includes(lastError);

      if (shouldRestart) {
        queueVoiceCallListening(lastError === 'no-speech' ? 260 : 180);
      }
    };

    voiceCallRecognitionRef.current = recognition;

    try {
      // Recorded fallback owns a persistent getUserMedia stream itself.
      if (!usingRecordedFallback) {
        await requestMicrophoneAccess();
      }
      await recognition.start();
    } catch (error) {
      voiceCallRecognitionRef.current = null;
      clearVoiceCallSubmitTimer();
      const errorName = String(error?.name || error?.message || '');
      setVoiceCallNotice(getMicrophoneErrorMessage(errorName));

      if (errorName.toLowerCase().includes('insecurecontext')) {
        setVoiceCallState(
          voiceCallMutedRef.current ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING
        );
        return;
      }

      queueVoiceCallListening(320);
    }
  }, [clearVoiceCallSubmitTimer, queueVoiceCallListening, sendVoiceCallTranscript]);

  useEffect(() => {
    startVoiceCallListeningRef.current = startVoiceCallListening;
  }, [startVoiceCallListening]);

  const handleStartVoiceCall = useCallback(() => {
    // Open the call UI immediately from the tap. Microphone permission is
    // requested by the live/fallback audio engines themselves. Waiting for a
    // separate getUserMedia() here made mobile taps look like they did nothing
    // (and blocked LAN HTTP testing before the call UI could even open).
    if (desktopMascotOpen || voiceCallActiveRef.current) return;

    if (voiceCallTypingTransitionTimeoutRef.current) {
      window.clearTimeout(voiceCallTypingTransitionTimeoutRef.current);
      voiceCallTypingTransitionTimeoutRef.current = 0;
    }
    setVoiceCallOptionsOpen(false);
    setVoiceCallTypingTransition(false);
    stopVoiceCallRecognition();
    stopEmySpeech();
    setMenuOpen(false);
    setTopMenuExpanded(false);
    setSceneHistoryExpanded(false);
    setSceneHistoryDragging(false);
    setSceneHistoryExiting(false);
    setSceneHistoryPullOffset(0);
    setSceneHistoryProgress(0);
    setVoiceCallNotice('Conectando...');
    setVoiceCallSpeakerMuted(false);
    setVoiceCallMuted(false);
    setVoiceCallSpeaking(false);
    setEmySceneVoiceSpeaking(false);
    setVoiceCallState(VOICE_CALL_STATES.PROCESSING);

    voiceCallLiveModeRef.current = true;
    voiceCallActiveRef.current = true;
    voiceCallMutedRef.current = false;
    voiceCallProcessingRef.current = false;
    voiceCallSpeakingRef.current = false;
    voiceCallPendingTranscriptRef.current = '';
    voiceCallPendingResponseKeyRef.current = '';
    voiceCallLastTranscriptRef.current = '';
    voiceCallSpokenResponseKeysRef.current.clear();

    voiceCallPreviousFocusModeRef.current = sceneEmyFocusMode;
    setSceneEmyFocusMode(true);
    setVoiceCallActive(true);
    setVerticalScreen('scene');

    void mobileLiveVoice.enable().then((started) => {
      if (!voiceCallActiveRef.current) return;

      if (!started) {
        voiceCallLiveModeRef.current = false;
        setVoiceCallState(
          voiceCallMutedRef.current ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING
        );
        if (!voiceCallMutedRef.current) {
          void startVoiceCallListeningRef.current?.();
        }
        return;
      }

      setVoiceCallNotice('');
      setVoiceCallState(
        voiceCallMutedRef.current ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING
      );
    });
  }, [desktopMascotOpen, mobileLiveVoice.enable, sceneEmyFocusMode, sceneIsMobileLayout, stopVoiceCallRecognition]);

  const handleEndVoiceCall = useCallback(() => {
    if (voiceCallTypingTransitionTimeoutRef.current) {
      window.clearTimeout(voiceCallTypingTransitionTimeoutRef.current);
      voiceCallTypingTransitionTimeoutRef.current = 0;
    }
    setVoiceCallOptionsOpen(false);
    setVoiceCallTypingTransition(false);
    voiceCallActiveRef.current = false;
    voiceCallMutedRef.current = false;
    voiceCallProcessingRef.current = false;
    voiceCallSpeakingRef.current = false;
    voiceCallLiveModeRef.current = false;
    voiceCallPendingTranscriptRef.current = '';
    voiceCallPendingResponseKeyRef.current = '';
    voiceCallLastTranscriptRef.current = '';
    voiceCallSpokenResponseKeysRef.current.clear();
    void mobileLiveVoice.disable();
    stopVoiceCallRecognition();
    stopEmySpeech();
    if (typeof window !== 'undefined') {
      window.speechSynthesis?.cancel?.();
    }
    setVoiceCallActive(false);
    setVoiceCallMuted(false);
    setVoiceCallSpeaking(false);
    setVoiceCallNotice('');
    setVoiceCallState(VOICE_CALL_STATES.IDLE);
    setEmySceneVoiceSpeaking(false);
    setEmyVoiceAudio(null);
    setSceneEmyFocusMode(voiceCallPreviousFocusModeRef.current);
  }, [mobileLiveVoice.disable, stopVoiceCallRecognition]);

  const handleReturnFromVoiceCallToTyping = useCallback(() => {
    if (!voiceCallActiveRef.current || voiceCallTypingTransitionTimeoutRef.current) return;
    // Keep the keyboard shortcut mounted while its capsule expands to the left.
    // Only switch to the normal composer after the width animation has finished.
    setVoiceCallTypingTransition(true);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    voiceCallTypingTransitionTimeoutRef.current = window.setTimeout(() => {
      voiceCallTypingTransitionTimeoutRef.current = 0;
      if (!voiceCallActiveRef.current) return;
      handleEndVoiceCall();
      // Let ChatInput mount and finish its mode initialization before asking
      // it to open the text field. Otherwise a later mode effect wins.
      window.setTimeout(() => {
        if (!voiceCallActiveRef.current) {
          setForceOpenTextKey((current) => current + 1);
        }
      }, 80);
    }, reducedMotion ? 80 : 340);
  }, [handleEndVoiceCall]);

  useEffect(() => () => {
    if (voiceCallTypingTransitionTimeoutRef.current) {
      window.clearTimeout(voiceCallTypingTransitionTimeoutRef.current);
      voiceCallTypingTransitionTimeoutRef.current = 0;
    }
  }, []);

  useEffect(() => {
    if (!desktopMascotOpen || !voiceCallActive) return;
    handleEndVoiceCall();
  }, [desktopMascotOpen, handleEndVoiceCall, voiceCallActive]);

  const handleToggleVoiceCallMute = useCallback(() => {
    setVoiceCallMuted((current) => {
      const nextMuted = !current;

      voiceCallMutedRef.current = nextMuted;

      if (voiceCallLiveModeRef.current) {
        mobileLiveVoice.setInputMuted(nextMuted);
        setVoiceCallState(
          nextMuted ? VOICE_CALL_STATES.MUTED : (
            voiceCallSpeakingRef.current
              ? VOICE_CALL_STATES.SPEAKING
              : VOICE_CALL_STATES.LISTENING
          )
        );
      } else if (nextMuted) {
        stopVoiceCallRecognition();
        if (!voiceCallSpeakingRef.current) {
          setVoiceCallState(VOICE_CALL_STATES.MUTED);
        }
      } else if (
        voiceCallActiveRef.current &&
        !voiceCallProcessingRef.current &&
        !voiceCallSpeakingRef.current
      ) {
        setVoiceCallState(VOICE_CALL_STATES.LISTENING);
        void startVoiceCallListeningRef.current?.();
      }

      return nextMuted;
    });
  }, [mobileLiveVoice.setInputMuted, stopVoiceCallRecognition]);

  useEffect(() => {
    voiceCallActiveRef.current = voiceCallActive;
  }, [voiceCallActive]);

  useEffect(() => {
    voiceCallMutedRef.current = voiceCallMuted;
  }, [voiceCallMuted]);

  useEffect(() => {
    voiceCallProcessingRef.current = voiceCallState === VOICE_CALL_STATES.PROCESSING || isTyping;
  }, [isTyping, voiceCallState]);

  useEffect(() => {
    voiceCallSpeakingRef.current = voiceCallSpeaking || emySceneVoiceSpeaking;
  }, [emySceneVoiceSpeaking, voiceCallSpeaking]);

  useEffect(() => {
    if (voiceCallLiveModeRef.current) return;
    if (!voiceCallActive || voiceCallPendingTranscriptRef.current) return;

    if (
      voiceCallState === VOICE_CALL_STATES.PROCESSING &&
      !isTyping &&
      !voiceCallSpeakingRef.current
    ) {
      setVoiceCallState(voiceCallMuted ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING);
      if (!voiceCallMuted) queueVoiceCallListening(220);
    }

    if (
      voiceCallState === VOICE_CALL_STATES.SPEAKING &&
      voiceCallSpeaking &&
      !emySceneSpeaking
    ) {
      voiceCallSpeakingRef.current = false;
      setVoiceCallSpeaking(false);
      setVoiceCallState(voiceCallMuted ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING);
      if (!voiceCallMuted) queueVoiceCallListening(240);
    }
  }, [
    emySceneSpeaking,
    isTyping,
    queueVoiceCallListening,
    voiceCallActive,
    voiceCallMuted,
    voiceCallSpeaking,
    voiceCallState,
  ]);

  useEffect(() => () => {
    voiceCallActiveRef.current = false;
    voiceCallLiveModeRef.current = false;
    void mobileLiveVoice.disable();
    stopVoiceCallRecognition();
    stopEmySpeech();
  }, [mobileLiveVoice.disable, stopVoiceCallRecognition]);

  const normalizeSparksActionType = useCallback((action = {}) => {
    const source = String([
      action.rootActionType,
      action.originalActionType,
      action.actionType,
      action.id,
      action.topicId,
      action.label,
      action.title,
      action.prompt,
    ].filter(Boolean).join(' '))
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (source.includes('reply') || source.includes('responder') || source.includes('resposta')) return 'reply_message';
    if (source.includes('compliment') || source.includes('praise') || source.includes('elogio') || source.includes('elogiar')) return 'praise';
    if (source.includes('instagram_story_reply') || (source.includes('instagram') && source.includes('story'))) return 'instagram_story_reply';
    if (source.includes('instagram_highlight_reply') || source.includes('destaque')) return 'instagram_highlight_reply';
    if (source.includes('instagram_post_comment') || source.includes('comentar foto') || source.includes('foto/post') || source.includes('post')) return 'instagram_post_comment';
    if (source.includes('instagram_profile_hook') || source.includes('perfil')) return 'instagram_profile_hook';
    if (source.includes('instagram_reaction_reply') || source.includes('reacao') || source.includes('reação') || source.includes('curtida')) return 'instagram_reaction_reply';
    if (source.includes('ask_instagram') || source.includes('pedir_instagram') || source.includes('instagram') || source.includes('insta')) return 'ask_instagram';
    if (source.includes('revive') || source.includes('rekindle') || source.includes('reacender') || source.includes('esfriou')) return 'rekindle';
    if (source.includes('good_morning') || source.includes('bom_dia') || source.includes('bom dia')) return 'good_morning';
    if (source.includes('post_date') || source.includes('after_date') || source.includes('pos_encontro') || source.includes('pos encontro') || source.includes('pós encontro') || source.includes('pós-encontro')) return 'post_date';
    if (source.includes('apologize') || source.includes('apology') || source.includes('pedir_desculpa') || source.includes('desculpa')) return 'apologize';
    if (source.includes('soft_flirt') || source.includes('light_flirt') || source.includes('flertar_leve') || source.includes('flerte leve')) return 'light_flirt';
    if (source.includes('date_idea') || source.includes('ideia_de_encontro') || source.includes('ideia de encontro')) return 'date_idea';
    if (source.includes('ask_out') || source.includes('convidar') || source.includes('chamar') || source.includes('sair') || source.includes('convite')) return 'ask_out';
    if (source.includes('keep_interest') || source.includes('continuar') || source.includes('manter') || source.includes('interesse')) return 'keep_interest';
    if (source.includes('more_bold') || source.includes('ousad') || source.includes('bold') || source.includes('atitude')) return 'more_bold';
    if (source.includes('start_subject') || source.includes('puxar_assunto') || source.includes('comecar') || source.includes('começar') || source.includes('assunto')) return 'start_subject';

    return String(action.id || action.actionType || 'custom_sparks_action').trim() || 'custom_sparks_action';
  }, []);

  const handleSparksQuickAction = useCallback(
    (action, manualContext = '', contextMode = '') => {
      if (!action) return;

      const prompt = String(action.prompt || '').trim();
      const label = String(action.label || action.title || 'Criar mensagem').trim();
      const contextText = String(manualContext || '').trim();
      const isWithoutContext = !contextText && contextMode === 'without_context';
      const visibleText = contextText ? `${label} · Contexto\n${contextText}` : prompt || label;
      const internalPrompt = contextText
        ? `${prompt || label}

Contexto personalizado obrigatorio do usuario: "${contextText}".
Use esse contexto como assunto central das mensagens prontas.
Nao ignore esse contexto e nao gere abertura generica.`
        : isWithoutContext
        ? `${prompt || label}

O usuario escolheu SEM CONTEXTO.
Gere mensagens genericas e naturais para essa acao, sem inventar assunto especifico.
Nao mencione filme, serie, escola, encontro, story, foto, viagem, restaurante, trabalho ou algo que o usuario nao informou.
Se precisar de gancho, use abertura neutra de conversa.`
        : prompt || label;
      const actionType = normalizeSparksActionType(action);
      const styleLabel = String(action.styleLabel || action.style || action.selectedStyle?.label || 'Natural').trim();
      const selectedStyle = action.selectedStyle || {
        id: String(action.style || 'natural'),
        label: styleLabel,
      };
      const memoryContext = activeSparksMemoryText;
      const selectedMemory = memoryContext
        ? { text: memoryContext, memory_text: memoryContext }
        : null;
      sendToEmy(visibleText, null, {
        overrideMode: 'sparks',
        payloadExtras: {
          ...emyPersonalizationExtras,
          adaptiveAction: 'generate_from_quick_action',
          action: 'generate_from_quick_action',
          quickActionId: action.id || null,
          quickActionLabel: label,
          actionType,
          actionLabel: label,
          originalActionType: actionType,
          originalActionLabel: label,
          originalMode: 'sparks',
          originalStyle: styleLabel,
          originalUserIntent: internalPrompt,
          rootActionType: actionType,
          rootActionLabel: label,
          rootStyleLabel: styleLabel,
          selectedStyle,
          styleLabel,
          rootUserIntent: internalPrompt,
          rootSourceMessage: visibleText,
          actionPrompt: internalPrompt,
          sourceUserMessage: visibleText,
          prompt: internalPrompt,
          message: internalPrompt,
          customContext: contextText,
          manualContext: contextText,
          contextText,
          context: contextText,
          hasCustomContext: Boolean(contextText),
          contextMode: isWithoutContext ? 'without_context' : contextText ? 'with_context' : '',
          withoutContext: isWithoutContext,
          noCustomContext: isWithoutContext,
          noUserContext: isWithoutContext,
          targetGender,
          relationshipType,
          memoryContext,
          selectedMemoryText: memoryContext,
          selectedMemory,
          selectedMemories: selectedMemory ? [selectedMemory] : [],
          activeMemory: selectedMemory,
          memoryMode: memoryContext ? 'single' : 'none',
          ignoreMemories: !memoryContext,
          useMemories: Boolean(memoryContext),
          memoryEnabled: Boolean(memoryContext),
        },
      });
    },
    [activeSparksMemoryText, targetGender, relationshipType, emyPersonalizationExtras, normalizeSparksActionType, sendToEmy]
  );

  const handleManualSparksInput = useCallback(() => {
  setEmyMode('sparks');
  setActiveMode(null);
  setPendingMemoryDetail(null);
  setSparksSessionActive(false);
  setSparksInputActive(true);
  setForceOpenTextKey((prev) => prev + 1);

  setTimeout(() => {
    scrollToBottom('smooth');
  }, 80);
}, [scrollToBottom]);

  const handleModeSelect = _useModeSelect({ messages, setMessages, setIsTyping, setActiveMode, startAutoScroll, buildConversationPayload, ensureCurrentUser, currentConvIdState, saveMutation, queryClient, setCurrentConvId, loadedConvIdRef, isMindConversationPlanRequest, buildMindConversationPlanPayload, sendToEmy, targetGender, currentTitle, showConversationTitleToast, setCurrentTitle });

  const refineWithEmy = useRefineWithEmy({ sendToEmy });

  const scheduleSparksFollowUp = useCallback(
    ({ reason = 'used_option', text = '' } = {}) => {
      if (emyMode !== 'sparks') return;

      const conversationKey = currentConvIdState || currentTitle || 'new_chat';
      const storageKey = `emy_sparks_followup_last_${user?.id || 'guest'}_${conversationKey}`;
      const now = Date.now();

      try {
        const last = Number(localStorage.getItem(storageKey) || 0);

        // Evita a Emy ficar insistente.
        // No máximo 1 acompanhamento a cada 10 minutos por conversa.
        if (last && now - last < 10 * 60 * 1000) return;
      } catch {}

      if (sparksFollowUpTimerRef.current) {
        clearTimeout(sparksFollowUpTimerRef.current);
        sparksFollowUpTimerRef.current = null;
      }

      sparksFollowUpScheduledRef.current = {
        reason,
        text,
        conversationKey,
        scheduledAt: now,
      };

      sparksFollowUpTimerRef.current = setTimeout(() => {
        const scheduled = sparksFollowUpScheduledRef.current;
        sparksFollowUpTimerRef.current = null;
        sparksFollowUpScheduledRef.current = null;

        if (!scheduled) return;

        try {
          localStorage.setItem(storageKey, String(Date.now()));
        } catch {}

        const followUpText =
          reason === 'refine'
            ? 'E aí, essa versão melhorou a conversa? Me conta o que ela respondeu.'
            : 'E aí, o que ela disse? Me conta como ela respondeu que eu te ajudo no próximo passo.';

        const followUpMessage = {
          id: `emy_sparks_auto_followup_${Date.now()}`,
          role: 'assistant',
          mode: 'mind',
          content: followUpText,
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          localOnly: true,
          followUpPrompt: true,
          sparksAutoFollowUp: true,
          followUpReason: reason,
          baseOptionText: text,
        };

        appendFeatureItem(user, 'timeline_events', {
          title: 'A Emy acompanhou a estratégia',
          text: 'A Emy perguntou o que aconteceu depois da mensagem sugerida.',
          mode: 'sparks',
          conversationId: currentConvIdState || null,
          type: 'sparks_auto_followup',
        }, 120);

        setMessages((prev) => {
          const alreadyHasRecent = prev
            .slice(-4)
            .some((msg) => msg?.sparksAutoFollowUp === true);

          if (alreadyHasRecent) return prev;

          return [...prev, followUpMessage];
        });

        try {
          if (
            typeof window !== 'undefined' &&
            typeof Notification !== 'undefined' &&
            document?.hidden &&
            Notification.permission === 'granted'
          ) {
            new Notification('Emy', {
              body: 'E aí, o que ela disse?',
            });
          }
        } catch {}

        if (!sparksInputActive) {
          setTimeout(() => scrollToBottom('smooth'), 100);
        }
      }, 60 * 1000);
    },
    [
      currentConvIdState,
      currentTitle,
      emyMode,
      scrollToBottom,
      setMessages,
      sparksInputActive,
      user,
    ]
  );

  const handleBubbleAction = async (action) => {
    const focusedOptionContext = buildFocusedSparksOptionContext(action);
    if (focusedOptionContext) {
      setLastFocusedSparksOption(focusedOptionContext);
    }

    const sparkOptionActionMark = getSparksOptionActionMark(action);
    const sourceSparksMessageId = String(
      action?.message?.id ||
        action?.parentMessageId ||
        action?.sourceMessageId ||
        action?.messageId ||
        ''
    ).trim();
    const sourceSparksOptionText = String(
      action?.selectedOptionText ||
        action?.text ||
        focusedOptionContext?.selectedOptionText ||
        ''
    ).trim();

    if (sourceSparksMessageId && sourceSparksOptionText && sparkOptionActionMark) {
      setMessages((currentMessages) =>
        markSparksOptionInMessages(
          currentMessages,
          sourceSparksMessageId,
          sourceSparksOptionText,
          sparkOptionActionMark
        )
      );
    }

    const settlesSceneSparks = [
      'sparks_option_copied',
      'refine',
    ].includes(action?.type);

    if (sourceSparksMessageId && settlesSceneSparks) {
      setSettledSceneSparksMessageIds((current) => {
        const next = new Set(current);
        next.add(sourceSparksMessageId);
        return next;
      });
    }

    if (action.type === 'insight_action') {
      const insightAction = action.insightAction || {};
      const actionId = String(insightAction.id || '').trim();
      const actionLabel = String(insightAction.label || 'Insight').trim();
      const targetMode = 'insight';
      const sourceMessage = action.message || {};
      const sourceMessageId = String(
        action.sourceMessageId ||
          insightAction.sourceMessageId ||
          sourceMessage.id ||
          ''
      ).trim();
      const sourceUserMessageId = String(
        action.sourceUserMessageId ||
          insightAction.sourceUserMessageId ||
          sourceMessage.sourceUserMessageId ||
          ''
      ).trim();
      const sourceUserMessage = sourceUserMessageId
        ? messages.find((msg) => msg?.id === sourceUserMessageId)
        : null;
      const sourceUserMessageText = String(sourceUserMessage?.content || '').trim();
      const sourceHasImage = Boolean(
        sourceUserMessage?.imageBase64 ||
          sourceUserMessage?.imageUrl ||
          sourceMessage.imageBase64 ||
          sourceMessage.imageUrl
      );
      const previousInsightText = String(
        actionId === 'details' || actionId === 'complete_analysis'
          ? sourceMessage.insightDetails || sourceMessage.previousInsightText || sourceMessage.content || ''
          : sourceMessage.previousInsightText || sourceMessage.content || ''
      ).trim();
      const rawOriginalUserMessage = String(
        sourceMessage.originalUserMessage ||
          sourceUserMessageText ||
          ''
      ).trim();
      const fallbackConcreteUserMessage = sourceUserMessageId
        ? null
        : [...messages].reverse().find((msg) => msg?.role === 'user' && hasConcreteInsightContextText(msg?.content));
      const originalUserMessage = hasConcreteInsightContextText(rawOriginalUserMessage) || sourceHasImage
        ? rawOriginalUserMessage
        : String(fallbackConcreteUserMessage?.content || '').trim();
      const hasPartialInsightContext = Boolean(
        sourceMessage.insightContextState === 'partial_context' ||
          hasPartialInsightContextText(sourceUserMessageText) ||
          hasPartialInsightContextText(rawOriginalUserMessage) ||
          hasPartialInsightContextText(originalUserMessage)
      );
      const hasInsightContext = Boolean(
        sourceMessage.insightHasContext === true ||
          sourceMessage.insightContextState === 'with_context' ||
          sourceHasImage ||
          hasConcreteInsightContextText(sourceUserMessageText) ||
          hasConcreteInsightContextText(rawOriginalUserMessage) ||
          hasConcreteInsightContextText(originalUserMessage)
      );
      const insightContextState = hasInsightContext
        ? 'with_context'
        : hasPartialInsightContext
          ? 'partial_context'
          : 'without_context';
      const concreteInsightContext = [
        sourceHasImage ? 'O usuario enviou uma imagem/print para analise.' : '',
        hasConcreteInsightContextText(sourceUserMessageText) ? `Mensagem de origem do usuario: ${sourceUserMessageText}` : '',
        !hasInsightContext && hasPartialInsightContextText(sourceUserMessageText) ? `Contexto parcial do usuario: ${sourceUserMessageText}` : '',
        hasConcreteInsightContextText(rawOriginalUserMessage) && rawOriginalUserMessage !== sourceUserMessageText
          ? `Contexto original do usuario: ${rawOriginalUserMessage}`
          : '',
        !hasInsightContext && hasPartialInsightContextText(rawOriginalUserMessage) && rawOriginalUserMessage !== sourceUserMessageText
          ? `Contexto parcial original: ${rawOriginalUserMessage}`
          : '',
      ].filter(Boolean).join('\n');
      const visibleText =
        insightAction.visibleText ||
        (actionId === 'details' || actionId === 'complete_analysis'
          ? 'Quero ver mais detalhes'
          : actionLabel);
      const insightActionUsage = {
        sourceMessageId,
        action: normalizeUsedInsightAction({
          id: actionId,
          label: actionLabel,
          prompt: insightAction.prompt || insightAction.internalPrompt || '',
          mode: insightAction.mode || 'insight',
        }),
      };
      const insightContext = [
        sourceMessageId ? `sourceMessageId: ${sourceMessageId}` : '',
        sourceUserMessageId ? `sourceUserMessageId: ${sourceUserMessageId}` : '',
        (hasInsightContext || hasPartialInsightContext) && originalUserMessage ? `Pergunta original do usuario: ${originalUserMessage}` : '',
        (hasInsightContext || hasPartialInsightContext) && concreteInsightContext ? concreteInsightContext : '',
        (hasInsightContext || hasPartialInsightContext) && previousInsightText ? `Resposta Insight de origem: ${previousInsightText}` : '',
      ].filter(Boolean).join('\n\n');
      const internalPrompt = [
        `Aprofundamento de Insight escolhido: ${actionLabel}.`,
        insightAction.internalPrompt || insightAction.prompt || '',
        insightContext ? `Contexto da analise de origem:\n${insightContext}` : '',
        hasInsightContext
          ? 'Responda somente ao aprofundamento solicitado, preservando a mesma situacao analisada. Nao reinicie o assunto e nao repita toda a analise anterior.'
          : hasPartialInsightContext
            ? 'Existe contexto parcial, mas ainda faltam dados importantes. Mostre o que ja deu para entender, o que ainda falta e peça a proxima informacao necessaria. Nao finja uma analise completa.'
            : buildNoContextInsightActionInstruction(actionId, actionLabel),
        actionId === 'ideal_message'
          ? hasInsightContext
            ? 'Entregue somente uma mensagem pronta curta, natural e adequada ao contexto. Nao explique antes.'
            : 'Nao entregue mensagem pronta sem contexto real.'
          : 'Responda como Insight curto, estruturado, visual e acionavel.',
      ].filter(Boolean).join('\n\n');

      setEmyMode(targetMode);
      setActiveMode(null);
      setPendingMemoryDetail(null);
      setSparksSessionActive(false);
      setSparksInputActive(false);
      setMessages((prev) => markInsightActionUsedInMessages(prev, insightActionUsage));

      sendToEmy(visibleText, null, {
        overrideMode: targetMode,
        payloadExtras: {
          ...emyPersonalizationExtras,
          action: 'insight_action',
          adaptiveAction: 'insight_action',
          insightActionId: actionId,
          insightActionLabel: actionLabel,
          insightActionUsage,
          sourceMessageId,
          sourceUserMessageId,
          insightContext,
          concreteInsightContext,
          insightContextState,
          insightHasContext: hasInsightContext,
          previousInsightText,
          originalUserMessage,
          prompt: internalPrompt,
          message: internalPrompt,
          featureAction: 'insight_action',
          userVisibleActionText: visibleText,
        },
      });

      return;
    }

    if (action.type === 'welcome_quick_action') {
      const welcomeAction = action.action || null;

      setEmyMode('sparks');
      setActiveMode(null);
      setPendingMemoryDetail(null);
      setSparksSessionActive(true);

      if (action.contextMode === 'with_context') {
        setPendingWelcomeContextAction(welcomeAction);
        setWelcomeQuickActionsLocked(false);
        setSparksInputActive(true);
        setForceOpenTextKey((value) => value + 1);
      } else {
        setPendingWelcomeContextAction(null);
        setWelcomeQuickActionsLocked(false);
        setSparksInputActive(false);
        handleSparksQuickAction(welcomeAction, '', 'without_context');
      }

      setTimeout(() => {
        scrollToBottom('smooth');
      }, 90);

      return;
    }

    if (action.type === 'refine') {
      await refineWithEmy(action.baseMessage, action.style, action);

      scheduleSparksFollowUp({
        reason: 'refine',
        text: action.baseMessage,
      });

      return;
    }

    if (
      action.type === 'sparks_option_selected' ||
      action.type === 'sparks_option_copied' ||
      action.type === 'sparks_option_sent'
    ) {
      scheduleSparksFollowUp({
        reason:
          action.type === 'sparks_option_copied'
            ? 'copy'
            : action.type === 'sparks_option_sent'
            ? 'sent'
            : 'selected',
        text: action.text,
      });

      return;
    }

    if (action.type === 'favorite_response') {
      appendFeatureItem(user, 'favorite_responses', {
        text: action.text,
        mode: action.message?.mode || emyMode,
        conversationId: currentConvIdState || null,
        title: currentTitle || 'Conversa com a Emy',
      }, 120);

      showConversationTitleToast('Resposta salva', 'Ficou nas favoritas');
      return;
    }

    if (action.type === 'strategy_result') {
      appendFeatureItem(user, 'strategy_results', {
        resultId: action.result?.id,
        resultLabel: action.result?.label,
        text: action.text,
        mode: action.message?.mode || emyMode,
        conversationId: currentConvIdState || null,
      }, 120);

      const resultLabel = String(action.result?.label || '').toLowerCase();
      const visibleResultText = resultLabel.includes('seco')
        ? 'Ela respondeu meio seca. O que eu faço agora?'
        : resultLabel.includes('não') || resultLabel.includes('nao') || resultLabel.includes('sumiu')
        ? 'Ela ainda não respondeu. Melhor esperar ou mandar algo?'
        : resultLabel.includes('bem') || resultLabel.includes('puxou') || resultLabel.includes('certo')
        ? 'Ela respondeu bem. Qual é o próximo passo?'
        : resultLabel.includes('assunto')
        ? 'Ela mudou de assunto. Como eu continuo?'
        : 'Me ajuda a decidir o próximo passo.';

      sendToEmy(
        visibleResultText,
        null,
        {
          overrideMode: 'mind',
          payloadExtras: {
            ...emyPersonalizationExtras,
            message: `Resultado da estratégia: ${action.result?.label}. A mensagem usada foi: ${action.text}. Me ajude com o próximo melhor movimento.`,
            featureAction: 'strategy_result',
            strategyResult: action.result,
            previousAssistantText: action.text,
            userVisibleActionText: visibleResultText,
          },
        }
      );

      return;
    }

    if (action.type === 'what_happened_next') {
      const followUpMessage = {
        role: 'assistant',
        mode: 'mind',
        content: 'Me conta o que aconteceu depois: ela respondeu, sumiu ou mudou o clima? Com isso eu ajusto o próximo passo sem você agir no impulso.',
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        localOnly: true,
        followUpPrompt: true,
      };

      setMessages((prev) => [...prev, followUpMessage]);
      setForceOpenTextKey((prev) => prev + 1);
      setTimeout(() => scrollToBottom('smooth'), 90);
      return;
    }

    if (action.type === 'next_movement') {
      const safeMessages = Array.isArray(messages) ? messages : [];
      const latestMessage = safeMessages[safeMessages.length - 1] || null;
      const latestAssistantMessage = [...safeMessages].reverse().find((msg) => msg?.role === 'assistant') || null;
      const clickedText = String(action.text || focusedOptionContext?.selectedOptionText || '').trim();

      const lastNextMovementTexts = safeMessages
        .filter((msg) => msg?.role === 'assistant' && msg?.featureAction === 'next_movement')
        .map((msg) => String(msg.content || '').trim())
        .filter(Boolean)
        .slice(-3);

      const alreadyAskedNextWithoutNewInfo =
        latestMessage?.role === 'assistant' &&
        latestAssistantMessage?.featureAction === 'next_movement';

      if (alreadyAskedNextWithoutNewInfo) {
        const guardMessage = {
          role: 'assistant',
          mode: 'mind',
          content:
            'Ainda não tenho uma informação nova pra mudar o próximo passo. Se nada aconteceu depois disso, mantém o plano anterior e não manda outra no impulso.\n\nMe conta: ela respondeu, visualizou ou ficou quieta?',
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          localOnly: true,
          featureAction: 'next_movement_guard',
        };

        setMessages((prev) => [...prev, guardMessage]);
        setForceOpenTextKey((prev) => prev + 1);
        setTimeout(() => scrollToBottom('smooth'), 90);
        return;
      }

      appendFeatureItem(user, 'timeline_events', {
        title: 'Próximo movimento pedido',
        text: clickedText || 'A Emy analisou o próximo passo.',
        mode: action.message?.mode || emyMode,
        conversationId: currentConvIdState || null,
        type: 'next_movement',
      }, 120);

      const visibleNextMoveText = 'Qual é o melhor próximo passo agora?';

      const previousNextBlock = lastNextMovementTexts.length
        ? `\n\nVocê já respondeu antes com isso:\n${lastNextMovementTexts
            .map((item, index) => `${index + 1}. ${item.slice(0, 420)}`)
            .join('\n')}\n\nNão repita essas mesmas frases. Se não tiver informação nova suficiente, diga que precisa saber o que aconteceu depois.`
        : '';

      sendToEmy(
        visibleNextMoveText,
        null,
        {
          overrideMode: focusedOptionContext?.selectedOptionText ? 'sparks' : 'mind',
          payloadExtras: {
            ...emyPersonalizationExtras,
            ...(focusedOptionContext || {}),
            followUpIntent: focusedOptionContext?.selectedOptionText ? 'next_step' : 'next_movement',
            action: focusedOptionContext?.selectedOptionText ? 'next_step' : 'next_movement',
            adaptiveAction: focusedOptionContext?.selectedOptionText ? 'next_step' : 'next_movement',
            message: focusedOptionContext?.selectedOptionText
              ? `O usuario pediu o melhor proximo passo usando esta opcao em foco: "${focusedOptionContext.selectedOptionText}". Gere proximas mensagens coerentes com essa opcao. Nao crie assunto aleatorio.${previousNextBlock}`
              : `Me diga o próximo movimento mais inteligente para esta conversa. Seja direto, humano e sem parecer relatório. Use a última situação real da conversa, não apenas a última resposta da Emy.${previousNextBlock}`,
            featureAction: 'next_movement',
            previousAssistantText: clickedText,
            previousNextMovementTexts: lastNextMovementTexts,
            userVisibleActionText: visibleNextMoveText,
          },
        }
      );

      return;
    }

    if (action.type === 'action') {
      const actionText =
        action.action === 'more_ideas'
          ? 'Gere mais 5 ideias criativas de mensagens.'
          : 'Crie a resposta perfeita para enviar.';

      sendToEmy(action.label || actionText);
    }
  };

  const handleShareSceneSparkOption = useCallback(async ({ option, index, message } = {}) => {
    const text = String(option?.text || '').trim();

    if (!text) {
      showConversationTitleToast('Nada para compartilhar', 'Escolha uma resposta primeiro');
      return;
    }

    let shared = false;

    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ text });
        shared = true;
      } else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showConversationTitleToast('Resposta copiada', 'Pronta para colar no WhatsApp');
        shared = true;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;

      try {
        await navigator.clipboard?.writeText(text);
        showConversationTitleToast('Resposta copiada', 'Pronta para colar no WhatsApp');
        shared = true;
      } catch {
        showConversationTitleToast('Não consegui compartilhar', 'Tente copiar a resposta');
      }
    }

    if (!shared) return;

    setSceneSparkActionMarks((current) => ({
      ...current,
      [index]: { type: 'sent', label: 'Usada' },
    }));
    handleBubbleAction?.({
      type: 'sparks_option_sent',
      text,
      option,
      message,
      parentMessageId: message?.id,
    });
  }, [handleBubbleAction, showConversationTitleToast]);

  const handleNewChat = () => {
    invalidateEmyResponse('new_chat');
    clearHomeReturnSnapshot();
    setMessages([]);
    setCurrentTitle('');
    setTitleToast(null);
    setIsEditingTitle(false);
    setEditingTitleValue('');
    setPendingMemoryDetail(null);
    setPendingWelcomeContextAction(null);
    setShowActiveResponseTonePanel(false);
    setShowSceneSparksContextPanel(false);
    setSceneSparksContextText('');
    setSceneSparksContextAppliedText('');
    setSceneSparksContextPulseActive(false);
    setSelectedSceneSparkIndex(null);
    setTargetGender('neutral');
    setRelationshipType('unknown');
    loadedConvIdRef.current = null;
    setCurrentConvId(null);
    setSparksSessionActive(false);
    setSparksInputActive(false);
    setActiveMode(null);
    setAdaptiveSparksSuggestions([]);
    setSparksMemory('');
    setLastFocusedSparksOption(null);
    setMemoryNudgeIndex(0);
    setMenuOpen(false);

    navigate(createPageUrl('Home'), { replace: true });

    queryClient.invalidateQueries({
      queryKey: ['conversations', user?.id],
    });
  };

  const handleExitSparks = () => {
    invalidateEmyResponse('exit_sparks');
    clearHomeReturnSnapshot();
    setMessages([]);
    setCurrentTitle('');
    setTitleToast(null);
    setIsEditingTitle(false);
    setEditingTitleValue('');
    setPendingMemoryDetail(null);
    setTargetGender('neutral');
  setRelationshipType('unknown');
          loadedConvIdRef.current = null;
    setCurrentConvId(null);
    setSparksSessionActive(false);
    setSparksInputActive(false);
    setActiveMode(null);
    setShowSceneSparksContextPanel(false);
    setShowActiveResponseActionPanel(false);
    setSceneSparksContextText('');
    setSceneSparksContextAppliedText('');
    setSceneSparksContextPulseActive(false);

    window.history.replaceState({}, '', window.location.pathname);
  };

  const handleEmyModeChange = useCallback((mode) => {
    const nextMode = mode || 'sparks';

    setEmyMode(nextMode);
    setActiveMode(null);
    setPendingSceneActionFlow(null);
    setPendingContextRequest(null);
    setPendingWelcomeContextAction(null);
    setLastSceneGeneratedAction(null);
    setSelectedSceneSparkIndex(null);
    setShowActiveResponseTonePanel(false);
    setShowActiveResponseActionPanel(false);
    setShowSceneSparksContextPanel(false);
    setSceneSparksContextText('');
    setSceneSparksContextAppliedText('');
    setSceneSparksContextPulseActive(false);
    setSceneSparkActionMarks({});
    setSceneFlowDirection(1);
    setSparksSessionActive(nextMode === 'sparks');
    setSparksInputActive(false);
    setVerticalScreen('scene');
  }, []);

  useEffect(() => {
  const syncUser = async () => {
    try {
      const fresh = await emyApi.auth.me();

      const today = getLocalDateKey(new Date());
      const lastReset = getLocalDateKey(fresh?.last_reset_at);

      let fixedUser = normalizeUserForState(applyLocalDevPlanOverride(fresh), {});

      if (lastReset !== today) {
        const resetAt = new Date().toISOString();

        try {
          await emyApi.auth.updateMe({
            messages_today: 0,
            last_reset_at: resetAt,
          });

          fixedUser = {
            ...fixedUser,
            messages_today: 0,
            last_reset_at: resetAt,
          };

        } catch (resetErr) {
        }
      }

      setUser((prev) => normalizeUserForState(applyLocalDevPlanOverride(fixedUser), prev));

      window.dispatchEvent(
        new CustomEvent('emy:user-updated', {
          detail: fixedUser,
        })
      );
    } catch (err) {
    }
  };

  syncUser();

  const handleFocus = () => {
    syncUser();
  };

  const handleUserUpdated = (event) => {
    if (event?.detail) {
      const nextUser = applyLocalDevPlanOverride(event.detail);

      setUser((prev) => ({
        ...prev,
        ...nextUser,
        credits: Number(nextUser.credits ?? prev?.credits ?? 0),
        plan: nextUser.plan || prev?.plan || 'free',
        messages_today: Number(nextUser.messages_today ?? prev?.messages_today ?? 0),
        last_reset_at: nextUser.last_reset_at ?? prev?.last_reset_at ?? null,
      }));
    } else {
      syncUser();
    }
  };

  window.addEventListener('focus', handleFocus);
  window.addEventListener('emy:user-updated', handleUserUpdated);

  return () => {
    window.removeEventListener('focus', handleFocus);
    window.removeEventListener('emy:user-updated', handleUserUpdated);
  };
}, [getLocalDateKey, normalizeUserForState]);

  useEffect(() => {
  const handleConversationArchived = (event) => {
    const detail = event?.detail || {};
    const archivedId = detail?.id;

    if (!archivedId) return;

    try {
      const key = 'emy_archived_conversation_ids';
      const raw = localStorage.getItem(key);
      const ids = raw ? JSON.parse(raw) : [];

      const nextIds = Array.from(
        new Set([...ids.map(String), String(archivedId)])
      );

      localStorage.setItem(key, JSON.stringify(nextIds));
    } catch (err) {
      logDevError('[Home] erro ao salvar conversa arquivada localmente', err);
    }

    queryClient.setQueriesData(
      { queryKey: ['conversations'] },
      (old = []) => {
        if (!Array.isArray(old)) return old;

        return old.filter((conv) => String(conv.id) !== String(archivedId));
      }
    );

    // Se a conversa arquivada é a conversa aberta,
    // mantém o chat visível e apenas fecha o menu.
    if (String(currentConvIdState) === String(archivedId)) {
      setMenuOpen(false);
      showConversationTitleToast('Conversa arquivada', 'Saiu das conversas recentes');
    }
  };

  window.addEventListener('emy:conversation-archived', handleConversationArchived);

  return () => {
    window.removeEventListener(
      'emy:conversation-archived',
      handleConversationArchived
    );
  };
}, [currentConvIdState, queryClient, showConversationTitleToast]);


  const currentPlan = String(user?.plan || 'free').toLowerCase();
  const currentDailyLimit = getDailyLimit(currentPlan);
  const usedToday = Number(user?.messages_today || 0);

  const isFreePlan = currentPlan === 'free';
  const safeUsedToday = isFreePlan ? Math.min(usedToday, currentDailyLimit) : usedToday;
  const remainingDailyMessages = Number.isFinite(currentDailyLimit)
    ? Math.max(0, currentDailyLimit - safeUsedToday)
    : Infinity;
  const hasCreditsAvailable = Number(user?.credits || 0) > 0;
  const usageInputBlocked =
    remainingDailyMessages <= 0 &&
    !hasCreditsAvailable;
  const limitInputPlaceholder = hasCreditsAvailable
    ? 'Use creditos para continuar'
    : 'Seu limite foi atingido';
  const dailyResetCountdown = formatResetCountdown(getNextDailyReset(), clockNow);

  const handleBeforeSendSubmit = useCallback(() => {
    const text = String(beforeSendText || '').trim();

    if (!text) return;

    setBeforeSendOpen(false);
    setBeforeSendText('');

    sendToEmy(text, null, {
      overrideMode: 'mind',
      payloadExtras: {
        ...emyPersonalizationExtras,
        featureAction: 'before_send',
        beforeSendText: text,
      },
    });
  }, [beforeSendText, emyPersonalizationExtras, sendToEmy]);

  const handleSituationSelect = useCallback(
    (situation) => {
      if (!situation?.prompt) return;

      setSituationsOpen(false);
      setEmyMode(situation.mode || 'mind');
      setActiveMode(null);

      if (situation.mode === 'sparks') {
        setSparksSessionActive(true);
        setSparksInputActive(false);
      } else {
        setSparksSessionActive(false);
        setSparksInputActive(false);
      }

      setTimeout(() => {
        sendToEmy(situation.prompt, null, {
          overrideMode: situation.mode || 'mind',
          payloadExtras: {
            ...emyPersonalizationExtras,
            featureAction: 'situation_library',
            situationId: situation.id || null,
            situationLabel: situation.label || null,
          },
        });
      }, 160);
    },
    [emyPersonalizationExtras, sendToEmy]
  );

  const handleDeluxePlanGenerate = useCallback(() => {
    if (currentPlan !== 'deluxe') {
      showConversationTitleToast('Plano Deluxe', 'Disponível no Deluxe');
      setDeluxePlanOpen(false);
      return;
    }

    setDeluxePlanOpen(false);

    appendFeatureItem(user, 'timeline_events', {
      title: 'Plano Deluxe pedido',
      text: currentTitle || 'Plano criado para a conversa atual.',
      type: 'deluxe_action_plan',
      conversationId: currentConvIdState || null,
    }, 120);

    sendToEmy(
      'Crie um plano Deluxe para esta conversa. Quero: agora, evita, mensagem ideal, se responder, se sumir. Seja humano, direto e sem parecer relatório.',
      null,
      {
        overrideMode: 'mind',
        payloadExtras: {
          ...emyPersonalizationExtras,
          featureAction: 'deluxe_action_plan',
        },
      }
    );
  }, [
    currentConvIdState,
    currentPlan,
    currentTitle,
    emyPersonalizationExtras,
    sendToEmy,
    showConversationTitleToast,
    user,
  ]);

  const handleFeatureAction = useCallback(
    (feature) => {
      if (feature === 'before_send') {
        setBeforeSendOpen(true);
        return;
      }

      if (feature === 'next_movement') {
        appendFeatureItem(user, 'next_movements', {
          title: 'Próximo passo pedido',
          text: currentTitle || 'A Emy analisou o próximo movimento da conversa.',
          type: 'next_movement',
          conversationId: currentConvIdState || null,
        }, 120);

        const latestAssistant = [...messages]
          .reverse()
          .find((msg) => msg?.role === 'assistant' && !msg?.localOnly);

        const contextText = String(latestAssistant?.content || '').trim();

        sendToEmy(
          'Me diga o próximo movimento mais inteligente para esta conversa. Seja direto e natural.',
          null,
          {
            overrideMode: 'mind',
            payloadExtras: {
              ...emyPersonalizationExtras,
              featureAction: 'next_movement',
              previousAssistantText: contextText,
            },
          }
        );

        return;
      }

      if (feature === 'checkin') {
        setCheckInOpen(true);
        return;
      }

      if (feature === 'situations') {
        setSituationsOpen(true);
        return;
      }

      if (feature === 'timeline') {
        setTimelineOpen(true);
        return;
      }

      if (feature === 'evolution') {
        saveHomeReturnSnapshot('evolution');
        navigate(createPageUrl('MyEvolution'));
        return;
      }

      if (feature === 'deluxe_plan') {
        setDeluxePlanOpen(true);
        return;
      }
    },
    [
      currentConvIdState,
      currentPlan,
      currentTitle,
      emyPersonalizationExtras,
      messages,
      navigate,
      saveHomeReturnSnapshot,
      scrollToBottom,
      sendToEmy,
      showConversationTitleToast,
    ]
  );

  const handleCheckInSelect = useCallback(
    (mood) => {
      appendFeatureItem(user, 'daily_checkins', {
        mood,
        date: getLocalDateKey(new Date()),
      }, 80);

      setCheckInOpen(false);

      sendToEmy(
        `Check-in diário: hoje estou ${String(mood || '').toLowerCase()}. Me ajude a agir melhor nas conversas hoje.`,
        null,
        {
          overrideMode: 'mind',
          payloadExtras: {
            ...emyPersonalizationExtras,
            featureAction: 'daily_checkin',
            checkInMood: mood,
          },
        }
      );
    },
    [emyPersonalizationExtras, getLocalDateKey, sendToEmy, user]
  );


const displayMessages = messages.map((msg, index, arr) => {
  const previousUserMessage = [...arr]
    .slice(0, index)
    .reverse()
    .find((item) => item?.role === 'user');

  const hasOptions = Array.isArray(msg?.options) && msg.options.length > 0;

  if (msg?.role === 'assistant' && hasOptions) {
    return {
      ...msg,
      mode: msg?.mode || 'sparks',
      content: msg?.content || 'Escolhe a que combina mais:',
      options: normalizeSparkOptions(msg.options),
    };
  }

  const recoveredLegacySparks = buildLegacySparkMessageFromText(
    msg,
    previousUserMessage?.content || '',
    currentPlan
  );

  if (recoveredLegacySparks) {
    return {
      ...recoveredLegacySparks,
      options: normalizeSparkOptions(recoveredLegacySparks.options),
    };
  }

  return msg;
});

const hasVisibleSparksOptions = displayMessages.some(
  (msg) => msg?.role === 'assistant' && Array.isArray(msg?.options) && msg.options.length > 0
);
const currentTitleIsGeneric = isGenericAutomaticTitle(currentTitle);


  useEffect(() => {
    if (!user?.id) return;

    setSeenMemoryNudgeKeys(readSeenMemoryNudges(user));
  }, [user?.id]);


const smartMemoryCandidate = useMemo(() => {
  const list = Array.isArray(userMemories)
    ? userMemories
    : Array.isArray(userMemories?.memories)
    ? userMemories.memories
    : [];

  const valid = list
    .map((memory) => {
      if (typeof memory === 'string') {
        const text = memory.trim();
        return text ? { id: text, label: text, text } : null;
      }

      const text = String(
        memory?.text ||
          memory?.content ||
          memory?.label ||
          memory?.title ||
          ''
      ).trim();

      if (!text) return null;

      return {
        ...memory,
        id: memory?.id || text,
        label: String(memory?.label || text).trim(),
        text,
      };
    })
    .filter(Boolean)
    .filter((memory) => {
      const key = getMemoryNudgeFingerprint(memory);
      return key && !seenMemoryNudgeKeys.has(key);
    });

  if (valid.length === 0) return null;

  return valid[Math.abs(memoryNudgeIndex) % valid.length];
}, [userMemories, memoryNudgeIndex, seenMemoryNudgeKeys]);

const shouldShowSmartMemoryNudge =
  Boolean(smartMemoryCandidate?.text) &&
  emyMode === 'sparks' &&
  !hasSparksMemory &&
  !dismissedMemoryNudge &&
  !isTyping &&
  !sparksInputActive &&
  displayMessages.length === 0;

const markMemoryNudgeSeen = useCallback((memory) => {
  if (!memory?.text && !memory?.label) return;

  writeSeenMemoryNudge(user, memory);

  const key = getMemoryNudgeFingerprint(memory);
  if (key) {
    setSeenMemoryNudgeKeys((current) => {
      const next = new Set(current);
      next.add(key);
      return next;
    });
  }
}, [user]);


const activateSuggestedMemory = useCallback(() => {
  if (!smartMemoryCandidate?.text) return;

  setSparksMemory(smartMemoryCandidate.text, smartMemoryCandidate);
  setSparksUseMemories(true);
  setDismissedMemoryNudge(true);
  markMemoryNudgeSeen(smartMemoryCandidate);

  try {
    localStorage.setItem('emy_sparks_use_memories', 'true');
  } catch {}

  showConversationTitleToast('Memória ativada', 'A Emy vai usar isso nas próximas ideias');
}, [
  smartMemoryCandidate,
  setSparksMemory,
  setSparksUseMemories,
  showConversationTitleToast,
  markMemoryNudgeSeen,
]);


useEffect(() => {
  if (!shouldShowSmartMemoryNudge || !smartMemoryCandidate) return undefined;

  const timer = setTimeout(() => {
    markMemoryNudgeSeen(smartMemoryCandidate);
    setDismissedMemoryNudge(true);
  }, 4200);

  return () => clearTimeout(timer);
}, [
  shouldShowSmartMemoryNudge,
  smartMemoryCandidate,
  markMemoryNudgeSeen,
]);


const baseSyncedDisplayMessages = displayMessages.filter((msg) => (
  !msg?.sparkActionLog &&
  !msg?.localOnly &&
  !msg?.followUpPrompt &&
  !msg?.sparksAutoFollowUp
));
const desktopMascotVoicePreviewText = String(desktopMascotVoicePreview?.text || '').trim()
  || (desktopMascotVoicePreview?.listening ? '…' : '');
const committedDisplayIds = new Set(baseSyncedDisplayMessages.map((message) => String(message?.id || '')));
const desktopMascotLiveDisplayMessages = desktopMascotLiveTurns.filter((message) => (
  String(message?.content || '').trim() && !committedDisplayIds.has(String(message?.id || ''))
));
const hasDesktopMascotLiveUserPreview = desktopMascotLiveDisplayMessages.some((message) => message?.role === 'user');
const syncedDisplayMessages = [
  ...baseSyncedDisplayMessages.map((msg) => {
    const messageId = String(msg?.id || '');
    const revealText = msg?.role === 'assistant'
      ? String(desktopMascotAssistantReveal?.[messageId] || '').trim()
      : '';
    const isMascotAssistant =
      msg?.role === 'assistant' &&
      ['desktop_mascot_message', 'desktop_mascot_screen'].includes(
        String(msg?.featureAction || ''),
      );

    if (isMascotAssistant) {
      return {
        ...msg,
        content: revealText || '…',
        desktopMascotSynchronizedReveal: true,
      };
    }

    return revealText
      ? { ...msg, content: revealText, desktopMascotSynchronizedReveal: true }
      : msg;
  }),
  ...desktopMascotLiveDisplayMessages,
  ...(!hasDesktopMascotLiveUserPreview && desktopMascotVoicePreviewText ? [{
    id: 'desktop_mascot_voice_preview',
    role: 'user',
    content: desktopMascotVoicePreviewText,
    timestamp: '',
    desktopMascotVoicePreview: true,
  }] : []),
];

const latestMessage = syncedDisplayMessages[syncedDisplayMessages.length - 1];
const latestAssistantMessage = [...syncedDisplayMessages].reverse().find((msg) => msg?.role === 'assistant');

const showTopFeatureDock =
  messages.length > 0 ||
  emyMode !== 'sparks' ||
  sparksSessionActive ||
  activeMode;
const followUpKey = `${messages.length}_${latestAssistantMessage?.content || ''}`.slice(0, 140);
const shouldShowFollowUpPrompt =
  Boolean(latestAssistantMessage) &&
  !isTyping &&
  messages.length > 1 &&
  dismissedFollowUpKey !== followUpKey &&
  !latestAssistantMessage?.followUpPrompt;

const conversationTimeline = buildConversationTimeline(messages);

const evolutionInsight = buildEvolutionInsight({
  user,
  messages,
  emyMode,
});

const evolutionNudgeKey = evolutionInsight
  ? `${currentConvIdState || 'new'}_${evolutionInsight.type}`
  : '';

const shouldShowEvolutionNudge =
  Boolean(evolutionInsight) &&
  !isTyping &&
  messages.length >= 5 &&
  dismissedEvolutionKey !== evolutionNudgeKey &&
  !timelineOpen &&
  !checkInOpen &&
  !projectPickerOpen;

const hasAssistantMessage = syncedDisplayMessages.some((msg) => msg?.role === 'assistant');
const isWaitingFirstSparksReply =
  isTyping &&
  emyMode === 'sparks' &&
  messages.length > 0 &&
  !hasAssistantMessage;

const latestIsSparks =
  latestMessage?.role === 'assistant' &&
  (
    latestMessage?.mode === 'sparks' ||
    (Array.isArray(latestMessage?.options) && latestMessage.options.length > 0)
  );

const chatBottomSpace = latestIsSparks
  ? CHAT_BOTTOM_SPACE_SPARKS
  : CHAT_BOTTOM_SPACE;

const isEmptyChatState = messages.length === 0;
const scrollTopSpacer = isEmptyChatState ? CHAT_EMPTY_TOP_SPACE : CHAT_TOP_SPACE;

/*
  O espaço inferior precisa compensar a barra fixa de digitação.
  Ele fica no fim real do conteúdo, não no scrollContainer inteiro.
  Assim a tela vazia não cria um scroll enorme e a última linha não fica atrás do input.
*/
const bottomSpacerHeight = isEmptyChatState
  ? 8
  : Math.max(chatBottomSpace, bottomBarHeight + 10);
const emptyBottomOffset = Math.max(bottomBarHeight || 0, 92);
const isFullChatView = homeView === 'chat';
const isSceneView = !isFullChatView;
const voiceCallOverlayActive = voiceCallActive;
const conversationTurns = buildEmySceneConversationTurns(syncedDisplayMessages);
const activeConversationTurns = sceneIsMobileLayout
  ? conversationTurns.slice(desktopMascotVoicePreviewText ? -2 : -1)
  : conversationTurns;
const activeConversationKey = activeConversationTurns
  .map((turn) => `${turn.user?.id || turn.userIndex}:${turn.assistant?.id || turn.assistantIndex}`)
  .join('|');
const latestActiveTurn = activeConversationTurns[activeConversationTurns.length - 1] || {};
const activeUserIndex = latestActiveTurn.userIndex ?? -1;
const activeAssistantIndex = latestActiveTurn.assistantIndex ?? -1;
const activeUserMessage = latestActiveTurn.user || null;
const activeAssistantMessage = latestActiveTurn.assistant || null;
const activeAssistantBehavior = useMemo(
  () => normalizeEmyBehavior(activeAssistantMessage?.behavior),
  [activeAssistantMessage?.behavior],
);
const activeUserImageSrc = activeUserMessage?.imageUrl || activeUserMessage?.imageBase64 || '';
const activeAssistantImageSrc = activeAssistantMessage?.imageUrl || activeAssistantMessage?.imageBase64 || '';
const activeAssistantOptions = Array.isArray(activeAssistantMessage?.options)
  ? activeAssistantMessage.options
      .map((option) => ({
        text: String(typeof option === 'string' ? option : option?.text || '').trim(),
        tag: String(typeof option === 'string' ? '' : option?.tag || option?.tone || option?.style || '').trim(),
      }))
      .filter((option) => option.text)
      .slice(0, currentPlan === 'free' ? 3 : 4)
  : [];
const showSceneAddContextButton = Boolean(lastSceneGeneratedAction && !pendingContextRequest);
const visibleActiveAssistantOptions = activeAssistantOptions.slice(
  0,
  showSceneAddContextButton ? MAX_SCENE_SIDE_ACTIONS - 1 : MAX_SCENE_SIDE_ACTIONS
);
const activeAssistantMode = String(activeAssistantMessage?.mode || emyMode || '').trim();
const activeSceneSideCards = activeAssistantMessage
  ? buildSceneSideCards(activeAssistantMessage)
  : [];
const visibleActiveSceneSideCards = activeSceneSideCards.slice(
  0,
  showSceneAddContextButton ? MAX_SCENE_SIDE_ACTIONS - 1 : MAX_SCENE_SIDE_ACTIONS
);
const activeAssistantSequenceKey = activeAssistantMessage
  ? String(
      activeAssistantMessage.id ||
        activeAssistantMessage.messageId ||
        activeAssistantMessage.created_at ||
        `${activeAssistantIndex}:${activeAssistantMessage.content || ''}:${activeAssistantOptions.length}`
    )
  : '';
const activeAssistantSpeechText = activeAssistantMessage ? getSceneSpeechText(activeAssistantMessage) : '';
const activeAssistantMascotSyncKey = activeAssistantMessage
  ? String(
      activeAssistantMessage.id ||
      activeAssistantMessage.messageId ||
      activeAssistantMessage.created_at ||
      `${activeAssistantIndex}:${String(activeAssistantMessage.content || '').trim()}`
    )
  : '';
const activeAssistantVoiceInMascot =
  Boolean(activeAssistantMessage?.mobileVoiceCallLive) ||
  (
    isDesktopMascotNativeRuntime() && (
      desktopMascotOpen ||
      (
        Boolean(activeAssistantMascotSyncKey) &&
        desktopMascotDelegatedVoiceKey === activeAssistantMascotSyncKey
      ) ||
      activeAssistantMessage?.desktopMascotLive ||
      activeAssistantMessage?.featureAction === 'desktop_mascot_message' ||
      activeAssistantMessage?.featureAction === 'desktop_mascot_screen'
    )
  );
const activeSceneActionTotal = activeAssistantMessage
  ? activeAssistantMode === 'sparks'
    ? visibleActiveAssistantOptions.length + (showSceneAddContextButton ? 1 : 0)
    : visibleActiveSceneSideCards.length
  : 0;
const shouldAnimateSceneResponse =
  sceneResponseSequence.key === activeAssistantSequenceKey &&
  sceneResponseSequence.animate;
// A fresh assistant message exists for one render before the sequence effect
// adopts its key. Treat that render as pending; otherwise the full answer
// flashes on screen before TTS preparation begins.
const sceneFreshResponsePriming =
  Boolean(activeAssistantSequenceKey) &&
  sceneAwaitingAssistantRef.current &&
  sceneFreshRequestInPageRef.current &&
  sceneResponseSequence.key !== activeAssistantSequenceKey;
const shouldHoldSceneResponseForIdeaPose =
  shouldAnimateSceneResponse &&
  Boolean(activeAssistantSequenceKey) &&
  sceneIdeaLeadReadyKey !== activeAssistantSequenceKey;
const sceneVoiceHasVisibleProgress =
  sceneVoiceStartedKey === activeAssistantSequenceKey &&
  Number.isFinite(Number(sceneVoiceProgress)) &&
  Number(sceneVoiceProgress) > 0;
const shouldHoldSceneResponseForVoice =
  Boolean(activeAssistantSequenceKey) &&
  sceneResponseSequence.animate &&
  !activeAssistantVoiceInMascot &&
  !isTyping &&
  !shouldHoldSceneResponseForIdeaPose &&
  Boolean(activeAssistantSpeechText) &&
  !sceneVoiceHasVisibleProgress;
const shouldHoldSceneResponseForReveal =
  sceneFreshResponsePriming ||
  shouldHoldSceneResponseForIdeaPose ||
  shouldHoldSceneResponseForVoice;
const shouldRunSceneTypewriter =
  Boolean(activeAssistantSequenceKey) &&
  sceneResponseSequence.animate &&
  !isTyping &&
  !shouldHoldSceneResponseForReveal &&
  !activeAssistantVoiceInMascot &&
  sceneVoiceStartedKey === activeAssistantSequenceKey;
const activeAssistantVisibleText =
  sceneFreshResponsePriming
    ? ''
    : sceneResponseSequence.animate && !activeAssistantVoiceInMascot
      ? shouldHoldSceneResponseForReveal
        ? ''
        : shouldRunSceneTypewriter
          ? sceneVisibleAssistantText
          : sceneVoiceStartedKey === activeAssistantSequenceKey
            ? sceneVisibleAssistantText
            : ''
      : activeAssistantSpeechText;
const sceneAssistantTextProgress =
  activeAssistantSpeechText.length > 0
    ? Math.max(0, Math.min(1, activeAssistantVisibleText.length / activeAssistantSpeechText.length))
    : 1;
const sceneShouldStartReplyOptions =
  shouldAnimateSceneResponse &&
  activeAssistantMode === 'sparks' &&
  !shouldHoldSceneResponseForReveal &&
  !isTyping &&
  sceneVoiceStartedKey === activeAssistantSequenceKey &&
  Number.isFinite(Number(sceneVoiceProgress)) &&
  Number(sceneVoiceProgress) >= 0.82;
const sceneAssistantResponseInProgress =
  isTyping ||
  shouldHoldSceneResponseForReveal ||
  (shouldRunSceneTypewriter &&
    activeAssistantVisibleText.length < activeAssistantSpeechText.length &&
    !sceneShouldStartReplyOptions);
const emyScenePerformance = useEmyPerformance({
  behavior: activeAssistantBehavior,
  messageKey: activeAssistantSequenceKey,
  conversationKey: activeConversationKey,
  enabled: shouldAnimateSceneResponse && verticalScreen === 'scene' &&
    !sceneHistoryExpanded && !sceneHistoryExiting && !isTyping &&
    !(isDesktopMascotNativeRuntime() && ['desktop_mascot_message', 'desktop_mascot_screen'].includes(activeAssistantMessage?.featureAction)),
  presenting: sceneAssistantResponseInProgress || emySceneSpeaking,
  availablePoses: emyDayStateConfig.poses,
});
const { phase: sceneIdlePhase, reset: resetSceneIdle, lastWakeAtRef: sceneLastWakeAtRef } = useEmyIdleCycle({
  enabled: SHOW_EMY_SCENE_CHARACTER && verticalScreen === 'scene' && !sceneHistoryExpanded && !sceneHistoryExiting,
  busy: sceneAssistantResponseInProgress || emySceneSpeaking ||
    isMobileEyeTrackingActive || menuOpen || voiceCallActive || Boolean(pendingContextRequest) || selectedSceneSparkIndex != null,
  conversationKey: activeConversationKey,
  messageKey: activeAssistantSequenceKey,
  readingGraceMs: getEmyReadingGraceMs(activeAssistantSpeechText),
});
const sceneEmyBored = sceneIdlePhase === 'bored' || sceneIdlePhase === 'lazy';
const sceneEmyLazy = sceneIdlePhase === 'lazy';
const sceneEmyBoredSleeping = sceneEmyBored && sceneBoredSleepStartedAt > 0;

useEffect(() => {
  if (!sceneEmyBored) {
    setSceneBoredSleepStartedAt(0);
    return undefined;
  }

  const timer = window.setTimeout(() => setSceneBoredSleepStartedAt(Date.now()), 12000);
  return () => window.clearTimeout(timer);
}, [sceneEmyBored, sceneBoredSleepWakeToken]);
const sceneMobileAnalyzingMediaSrc =
  sceneIsMobileLayout && activeUserImageSrc && sceneAssistantResponseInProgress
    ? activeUserImageSrc
    : '';
const revealedActiveAssistantOptions = shouldAnimateSceneResponse
  ? shouldHoldSceneResponseForReveal
    ? []
    : visibleActiveAssistantOptions.slice(0, sceneRevealedActionCount)
  : visibleActiveAssistantOptions;
const revealedActiveSceneSideCards = shouldAnimateSceneResponse
  ? shouldHoldSceneResponseForReveal
    ? []
    : visibleActiveSceneSideCards.slice(0, sceneRevealedActionCount)
  : visibleActiveSceneSideCards;
const sceneHasReplyOptions =
  Boolean(activeAssistantMessage) &&
  activeAssistantMode === 'sparks' &&
  revealedActiveAssistantOptions.length > 0;
const sceneMobileSparkSelectionLockedPreview =
  sceneIsMobileLayout &&
  selectedSceneSparkIndex !== null &&
  selectedSceneSparkIndex !== undefined &&
  Boolean(revealedActiveAssistantOptions[selectedSceneSparkIndex]);
const sceneMobileHasSelectedSpark =
  sceneIsMobileLayout &&
  selectedSceneSparkIndex !== null &&
  selectedSceneSparkIndex !== undefined;
const sceneMobileContextPanelAvailable =
  sceneIsMobileLayout &&
  activeConversationTurns.length > 0 &&
  !sceneHistoryDesktopButtonVisible &&
  !sceneMobileHasSelectedSpark &&
  !sceneMobileSparkSelectionLockedPreview &&
  Boolean(
    sceneMobileAnalyzingMediaSrc ||
      activeAssistantImageSrc ||
      (activeAssistantMessage && activeAssistantMode !== 'sparks')
  );
const sceneHasRightContextPanel =
  !voiceCallActive &&
  (sceneHasReplyOptions || sceneMobileHasSelectedSpark || sceneMobileContextPanelAvailable);
const sceneChatLayoutMode = sceneHasRightContextPanel ? 'options' : 'centered';
const sceneUiOverlayOpen = menuOpen || topMenuExpanded || voiceCallActive || sceneAttachMenuOpen;
const canUseSceneEmyFocus =
  verticalScreen === 'scene' &&
  !sceneHistoryExpanded &&
  !sceneHistoryExiting;
const sceneEmyFocusActive = (sceneEmyFocusMode || sceneEmyBored) && canUseSceneEmyFocus;
// Âncora vertical fixada: foco só altera escala + x, nunca y
const sceneCharacterLayoutMode = sceneEmyFocusActive ? 'centered' : sceneChatLayoutMode;
const sceneChatLayout = EMY_CHAT_LAYOUT[sceneChatLayoutMode] || EMY_CHAT_LAYOUT.centered;
const desktopCharacterLayoutKey = sceneCharacterLayoutMode === 'options'
  ? (sceneIsCompactDesktopLayout ? 'compactOptions' : 'options')
  : (sceneIsCompactDesktopLayout ? 'compactCentered' : 'centered');
const baseSceneCharacterLayout =
  sceneIsMobileLayout
    ? EMY_CHAT_LAYOUT[sceneCharacterLayoutMode] || EMY_CHAT_LAYOUT.centered
    : EMY_DESKTOP_CHARACTER_LAYOUT[desktopCharacterLayoutKey] || EMY_DESKTOP_CHARACTER_LAYOUT.centered;
const stableSceneHeightPx = Math.max(1, Math.round(visibleViewportHeight || 720));
const stableSceneDvhPx = (amount) => (stableSceneHeightPx * Number(amount || 0)) / 100;
const stableSceneClampPx = (min, amount, max) =>
  `${Math.max(min, Math.min(max, stableSceneDvhPx(amount)))}px`;
const stabilizeSceneViewportUnits = (value) => {
  if (!sceneIsMobileLayout || typeof value !== 'string') return value;
  return value.replace(/(-?\d+(?:\.\d+)?)(?:dvh|vh)/g, (_, amount) => `${stableSceneDvhPx(amount).toFixed(2)}px`);
};
const stableMobileCharacterHeightPx = Math.max(
  410,
  Math.min(760, Math.round(stableSceneHeightPx * 0.72))
);
const stableBaseSceneCharacterLayout = sceneIsMobileLayout
  ? { ...baseSceneCharacterLayout, height: `${stableMobileCharacterHeightPx}px` }
  : baseSceneCharacterLayout;
const sceneCharacterLayout =
  sceneEmyBored
    ? {
        ...stableBaseSceneCharacterLayout,
        // Preserve the exact Remix pose proportions. Move the complete pose as
        // one unit only, until the authored forearms rest on the input capsule.
        transform: `${stableBaseSceneCharacterLayout.transform} translate3d(0, ${sceneIsMobileLayout ? '168px' : '154px'}, 0)`,
      }
    : stableBaseSceneCharacterLayout;
const sceneShouldReduceMotion = prefersReducedMotion();
const sceneChatLayoutTransition = sceneShouldReduceMotion
  ? 'transform 80ms ease, opacity 120ms ease'
  : `transform 420ms ${EMY_CHAT_LAYOUT_EASING}, opacity 220ms ease`;
const activeMessageIndexes = new Set(
  activeConversationTurns
    .flatMap((turn) => [turn.userIndex, turn.assistantIndex])
    .filter((index) => index >= 0)
);
const historyMessages = syncedDisplayMessages.filter((_, index) => !activeMessageIndexes.has(index));
const hasHistoryMessages = historyMessages.length > 0;
const fullChatMessages = syncedDisplayMessages;
const latestFullChatAssistant = [...fullChatMessages].reverse().find((message) => message?.role === 'assistant') || null;
const latestFullChatAssistantKey = latestFullChatAssistant
  ? String(
      latestFullChatAssistant.id ||
        latestFullChatAssistant.messageId ||
        latestFullChatAssistant.created_at ||
        ''
    )
  : '';
const latestFullChatAssistantIsSparks = Boolean(
  latestFullChatAssistant &&
  (latestFullChatAssistant.mode === 'sparks' ||
    (Array.isArray(latestFullChatAssistant.options) && latestFullChatAssistant.options.length > 0))
);
const shouldGateLatestSparksPresentation =
  latestFullChatAssistantIsSparks &&
  Boolean(latestFullChatAssistantKey) &&
  sparksPresentationStartedKey !== latestFullChatAssistantKey;
const hasFullChatMessages = fullChatMessages.length > 0;
const sceneExpandedMessages = syncedDisplayMessages;
const hasSceneExpandedMessages = sceneExpandedMessages.some((msg) => (
  msg?.sparkActionLog ||
  String(msg?.content || '').trim() ||
  (Array.isArray(msg?.options) && msg.options.length > 0)
));
const sceneExpandedTitle = normalizeConversationTitle(currentTitle, '') || 'Conversa atual';
const sceneExpandedTitleStyle =
  EMY_SCENE_HISTORY_TITLE_STYLES[emyDayState] || EMY_SCENE_HISTORY_TITLE_STYLES.afternoon;
const sceneSparkTimelineMarks = useMemo(() => {
  const marks = {};

  sceneExpandedMessages.forEach((message) => {
    if (!message?.sparkActionLog) return;

    const optionKey = normalizeSparkOptionMarkKey(message.selectedOptionText);
    if (!optionKey) return;

    marks[optionKey] = getSparksTimelineMark(message);
  });

  return marks;
}, [sceneExpandedMessages]);
const creationSummaryChips = buildCreationSummaryChips(displayMessages);
const sceneRecentHistory = historyMessages.slice(-6);
const baseSceneEmptyActions = emyMode === 'insight'
  ? SCENE_INSIGHT_EMPTY_ACTIONS
  : emyMode === 'mind'
    ? SCENE_MIND_EMPTY_ACTIONS
    : [
        ...(adaptiveSparksSuggestions.length > 0 ? adaptiveSparksSuggestions : []),
        ...LOCAL_DEFAULT_ADAPTIVE_SPARKS,
      ];
const sceneEmptyActions = baseSceneEmptyActions.map((action) => ({
  ...action,
  title: compactSceneActionTitle(action.sceneTitle || action.title || action.label || action.name || ''),
  subtitle: '',
  mode: action.mode || emyMode,
})).filter((action, index, actions) => {
  const key = String(action.id || action.title || index).toLowerCase();
  return actions.findIndex((item, itemIndex) => (
    String(item.id || item.title || itemIndex).toLowerCase() === key
  )) === index;
}).slice(0, MAX_SCENE_SIDE_ACTIONS);
const sceneEmptyCopy = SCENE_EMPTY_COPY_BY_MODE[emyMode] || SCENE_EMPTY_COPY_BY_MODE.fallback;
const shouldShowSceneExpandedEmptyState = !hasSceneExpandedMessages;
const sceneExpandedDisplayTitle = shouldShowSceneExpandedEmptyState
  ? sceneEmptyCopy.title
  : sceneExpandedTitle;
const shouldShowSceneEmptyState = isEmptyChatState && activeConversationTurns.length === 0;
const isSceneFlowStep = Boolean(pendingSceneActionFlow);
const createSceneContextOption = (action = {}) => ({
  ...SPARKS_CONTEXT_OPTION,
  id: `${action.id || 'scene_action'}_context`,
  mode: action.mode || 'sparks',
  prompt: action.prompt,
  sourceAction: action,
  sourceActionTitle: action.sourceActionTitle || action.parentAction?.title || action.title,
  sourceActionSubtitle: action.sourceActionSubtitle || action.subtitle,
});
const sceneFlowActions = pendingSceneActionFlow?.step === 'instagram_action'
  ? SPARKS_INSTAGRAM_ACTIONS.slice(0, MAX_SCENE_SIDE_ACTIONS).map((action) => ({
      ...action,
      mode: 'sparks',
      parentAction: pendingSceneActionFlow.action,
    }))
  : pendingSceneActionFlow?.step === 'instagram_tone'
    ? [
        createSceneContextOption(pendingSceneActionFlow.subAction),
        ...getSceneToneChoices(SPARKS_INSTAGRAM_TONES).map((tone) => ({
        ...pendingSceneActionFlow.subAction,
        id: `${pendingSceneActionFlow.subAction.id}_${tone.toLowerCase()}`,
        title: tone,
        subtitle: 'Tom',
        sourceActionTitle: pendingSceneActionFlow.subAction.title,
        sourceActionSubtitle: pendingSceneActionFlow.subAction.subtitle,
        prompt: `${pendingSceneActionFlow.subAction.prompt}\n\nTom obrigatório da resposta: ${tone}.`,
        instagramTone: tone,
        mode: 'sparks',
        parentAction: pendingSceneActionFlow.action,
      })),
      ]
    : pendingSceneActionFlow?.step === 'style'
      ? [
          createSceneContextOption(pendingSceneActionFlow.action),
          ...getSceneToneChoices(pendingSceneActionFlow.styles).map((style) => ({
          ...pendingSceneActionFlow.action,
          id: `${pendingSceneActionFlow.action.id}_${style.toLowerCase()}`,
          title: style,
          subtitle: 'Estilo',
          sourceActionTitle: pendingSceneActionFlow.action.title,
          sourceActionSubtitle: pendingSceneActionFlow.action.subtitle,
          prompt: `${pendingSceneActionFlow.action.prompt}\n\nEstilo obrigatório: ${style}.`,
          styleTone: style,
          mode: 'sparks',
        })),
        ]
      : sceneEmptyActions;
const visibleSceneFlowActions = sceneFlowActions.slice(0, MAX_SCENE_SIDE_ACTIONS);
const isSceneCompactToneChoiceLayout =
  sceneIsMobileLayout &&
  verticalScreen === 'scene' &&
  emyMode === 'sparks' &&
  (pendingSceneActionFlow?.step === 'style' || pendingSceneActionFlow?.step === 'instagram_tone');
const sceneCompactToneActions = isSceneCompactToneChoiceLayout
  ? visibleSceneFlowActions.filter((action) => action.contextChoice !== 'with_context').slice(0, 4)
  : [];
const sceneCompactContextAction = isSceneCompactToneChoiceLayout
  ? visibleSceneFlowActions.find((action) => action.contextChoice === 'with_context') || null
  : null;
const isSparksInitialEmptyState =
  shouldShowSceneEmptyState &&
  emyMode === 'sparks' &&
  !pendingSceneActionFlow;
const sceneInitialSparksActionPool = isSparksInitialEmptyState
  ? [
      ...sceneEmptyActions,
      ...LOCAL_DEFAULT_ADAPTIVE_SPARKS.map((action) => ({
        ...action,
        title: compactSceneActionTitle(action.sceneTitle || action.title || action.label || action.name || ''),
        subtitle: '',
        mode: 'sparks',
      })),
    ]
  : sceneEmptyActions;
const sceneInitialPrimaryActions = isSparksInitialEmptyState
  ? Array.from(SCENE_INITIAL_PRIMARY_ACTION_IDS)
      .map((id) => sceneInitialSparksActionPool.find((action) => String(action.id || '').toLowerCase() === id))
      .filter(Boolean)
  : [];
const sceneInitialToneActions = isSparksInitialEmptyState
  ? Array.from(SCENE_INITIAL_TONE_ACTION_IDS)
      .map((id) => sceneInitialSparksActionPool.find((action) => String(action.id || '').toLowerCase() === id))
      .filter(Boolean)
  : [];
const sceneInitialActionsDocked =
  (isSparksInitialEmptyState || isSceneCompactToneChoiceLayout) && sceneIsMobileLayout;
const sceneActiveUsesHeadBoundary =
  sceneIsMobileLayout &&
  verticalScreen === 'scene' &&
  sceneEmyFocusActive &&
  sceneHasReplyOptions &&
  !sceneHistoryDesktopButtonVisible &&
  activeConversationTurns.length > 0;
const activeConversationHeight = activeConversationTurns.length === 0
  ? sceneIsMobileLayout
    ? `calc(${stableSceneHeightPx}px - var(--emy-safe-top) - ${bottomBarHeight}px - 112px)`
    : `calc(100dvh - var(--emy-safe-top) - ${bottomBarHeight}px - 112px)`
  : sceneActiveUsesHeadBoundary
    ? sceneHasReplyOptions
      ? `min(${Math.round(stableSceneHeightPx * 0.34)}px, 282px)`
      : `min(${Math.round(stableSceneHeightPx * 0.30)}px, 248px)`
  : sceneHasRightContextPanel
    ? sceneIsMobileLayout
      ? `min(${Math.round(stableSceneHeightPx * 0.66)}px, calc(${stableSceneHeightPx}px - var(--emy-safe-top) - ${bottomBarHeight}px - 76px))`
      : `min(66dvh, calc(100dvh - var(--emy-safe-top) - ${bottomBarHeight}px - 76px))`
    : sceneIsMobileLayout
      ? `min(${Math.round(stableSceneHeightPx * 0.48)}px, calc(${stableSceneHeightPx}px - var(--emy-safe-top) - ${bottomBarHeight}px - 112px))`
      : `min(48dvh, calc(100dvh - var(--emy-safe-top) - ${bottomBarHeight}px - 112px))`;
const sceneLayoutBottomBarHeight = bottomBarHeight;
const sceneActiveConversationBottomOffset = sceneActiveUsesHeadBoundary
  ? `calc(${sceneLayoutBottomBarHeight}px + var(--emy-safe-bottom) + ${Math.max(248, Math.min(336, Math.round(stableSceneHeightPx * 0.35)))}px)`
  : sceneHistoryDesktopButtonVisible
    ? `calc(${sceneLayoutBottomBarHeight}px + var(--emy-safe-bottom) + 58px)`
    : `calc(${sceneLayoutBottomBarHeight}px + var(--emy-safe-bottom) + 16px)`;
const sceneInitialActionsTopOffset = isSparksInitialEmptyState
  ? sceneInitialActionsDocked
    ? 0
    : sceneIsMobileLayout
      ? stableSceneClampPx(220, 34, 330)
      : 'clamp(220px, 34dvh, 330px)'
  : sceneIsMobileLayout
    ? stableSceneClampPx(118, 17, 154)
    : 'clamp(118px, 17dvh, 154px)';
const sceneResponseActionsTopOffset = sceneHasRightContextPanel
  ? sceneIsMobileLayout
    ? `${Math.max(108, Math.min(148, Math.round(stableSceneHeightPx * 0.15)))}px`
    : 'clamp(108px, 15dvh, 148px)'
  : sceneIsMobileLayout
    ? `${Math.max(26, Math.min(38, Math.round(stableSceneHeightPx * 0.04)))}px`
    : 'clamp(26px, 4dvh, 38px)';
const sceneInitialActionCardMinHeight = sceneIsMobileLayout
  ? stableSceneClampPx(48, 6.4, 54)
  : 'clamp(48px, 6.4dvh, 54px)';
const sceneResponseActionCardMinHeight = sceneIsMobileLayout
  ? stableSceneClampPx(44, 6.2, 52)
  : 'clamp(44px, 6.2dvh, 52px)';
const sceneInteractionGridColumns = sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0
  ? 'minmax(0, 1fr)'
  : sceneHasRightContextPanel
    ? 'minmax(0, 42%) minmax(0, 58%)'
    : 'minmax(0, 1fr)';
const sceneInteractionGridRows = sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0
  ? 'auto'
  : activeConversationTurns.length === 0
    ? 'auto minmax(0, 1fr)'
    : 'minmax(0, auto) minmax(0, 1fr)';
const sceneSidePanelGridColumn = sceneHasRightContextPanel ? 2 : 1;
const sceneSidePanelGridRow = sceneHasRightContextPanel
  ? '1 / span 2'
  : activeConversationTurns.length === 0
    ? 2
    : 2;
const sceneSideItemClass = sceneHistoryDesktopButtonVisible
  ? 'mr-auto w-full'
  : sceneHasRightContextPanel
    ? 'ml-auto w-[92%]'
    : 'mx-auto w-full max-w-[340px]';
const sceneMobileReplyAreaClamped =
  sceneIsMobileLayout && sceneHasRightContextPanel && !sceneHistoryDesktopButtonVisible;
const sceneReplyOptionsPanelMaxHeightPx = Math.max(
  180,
  Math.floor((visibleViewportHeight || 720) - bottomBarHeight - 158)
);
const sceneReplyOptionsPanelMaxHeight =
  sceneMobileReplyAreaClamped
    ? `min(100%, ${Math.round(stableSceneHeightPx * 0.58)}px, ${sceneReplyOptionsPanelMaxHeightPx}px)`
    : `min(58dvh, calc(100dvh - var(--emy-safe-top) - var(--emy-safe-bottom) - ${bottomBarHeight}px - 158px))`;
const sceneActiveContentLiftPx = activeConversationTurns.length > 0
  ? getSceneActiveContentLiftPx(
      String(activeUserMessage?.content || '').slice(0, 220),
      String(activeAssistantVisibleText || '').slice(0, 320)
    )
  : 0;
const sceneActiveHeadGuardPx =
  sceneActiveUsesHeadBoundary
    ? 56
    : 0;
const sceneActiveTotalLiftPx =
  (sceneActiveUsesHeadBoundary ? Math.min(sceneActiveContentLiftPx, 96) : sceneActiveContentLiftPx) +
  sceneActiveHeadGuardPx;
const sceneActiveBaseLift = stabilizeSceneViewportUnits(
  hasHistoryMessages
    ? sceneChatLayout.messageLift.withHistory
    : sceneChatLayout.messageLift.withoutHistory
);
const sceneActiveMessageGap = sceneHasRightContextPanel
  ? sceneIsMobileLayout
    ? stableSceneClampPx(9, 1.4, 13)
    : 'clamp(9px, 1.4dvh, 13px)'
  : sceneIsMobileLayout
    ? stableSceneClampPx(11, 1.7, 15)
    : 'clamp(11px, 1.7dvh, 15px)';
const sceneActiveVisualLiftCompensation = `calc(${sceneActiveTotalLiftPx}px + ${scaleCssLength(invertCssLength(sceneActiveBaseLift), sceneActiveUsesHeadBoundary ? 1 : 0.86)})`;
const sceneActiveBlockLift = `translateY(calc(${sceneActiveBaseLift} - ${sceneActiveTotalLiftPx}px))`;
const sceneHistoryMessageGap = sceneActiveMessageGap;
const sceneHistoryPullTransform = `translateY(${sceneHistoryPullOffset}px)`;
const sceneHistoryRevealProgress = clampSceneHistoryProgress(
  sceneHistoryExpanded ? 1 : sceneHistoryProgress
);
const sceneCharacterRevealProgress = sceneHistoryExiting ? 0 : sceneHistoryRevealProgress;
const sceneHistorySurfaceVisible =
  verticalScreen === 'scene' &&
  (sceneHistoryExpanded || sceneHistoryExiting || sceneHistoryRevealProgress > 0.025);
const sceneHistoryPreviewMessages = sceneExpandedMessages;
const currentAssistantPresentationKey = activeAssistantSequenceKey;
const currentAssistantVoiceStarted =
  Boolean(currentAssistantPresentationKey) && sceneVoiceStartedKey === currentAssistantPresentationKey;
const currentAssistantVoiceProgress = currentAssistantVoiceStarted && Number.isFinite(sceneVoiceProgress)
  ? Math.max(0, Math.min(1, sceneVoiceProgress))
  : 0;
const currentAssistantOptionRevealCount = currentAssistantVoiceProgress >= 0.78
  ? Math.min(
      MAX_SCENE_SIDE_ACTIONS,
      1 + Math.floor((currentAssistantVoiceProgress - 0.78) / 0.055)
    )
  : 0;
const sceneHistorySurfaceOpacity = sceneHistoryExpanded || sceneHistoryExiting
  ? sceneHistoryExiting
    ? clampSceneHistoryProgress(sceneHistoryRevealProgress / 0.72)
    : 1
  : clampSceneHistoryProgress((sceneHistoryRevealProgress - 0.12) / 0.38);
const sceneHistorySurfaceTransform = sceneHistoryExpanded
  ? sceneHistoryPullTransform
  : sceneIsMobileLayout
    ? `translate3d(0, ${stableSceneDvhPx((1 - sceneHistoryRevealProgress) * -28).toFixed(2)}px, 0)`
    : `translate3d(0, calc(${(1 - sceneHistoryRevealProgress) * -28}dvh), 0)`;
const sceneActiveBlockTransform = activeConversationTurns.length === 0
  ? sceneHistoryPullTransform
  : `${sceneActiveBlockLift} ${sceneHistoryPullTransform}`;
const sceneHistoryRecentLift = stabilizeSceneViewportUnits(sceneChatLayout.recentHistoryLift);
const sceneHistoryBottomOffset = `calc(${sceneActiveConversationBottomOffset} + ${activeConversationHeight} + ${sceneHistoryMessageGap} + ${sceneActiveVisualLiftCompensation} + ${sceneHistoryRecentLift})`;
const sceneHistoryStackTransform =
  `translate3d(0, calc(-50% + ${sceneHistoryRevealProgress * 50}%), 0)`;
const sceneHistoryPullSecondaryOpacity =
  sceneHistoryRevealProgress > 0
    ? Math.max(0, 1 - sceneHistoryRevealProgress / SCENE_HISTORY_ACTION_FADE_PROGRESS)
    : 1;
const shouldDampenSceneSecondaryContent =
  verticalScreen === 'scene' &&
  !sceneHistoryExpanded &&
  !sceneHistoryDesktopButtonVisible &&
  sceneHistoryRevealProgress > 0;
const sceneActiveConversationOpacity =
  sceneHistoryDesktopButtonVisible || sceneHistoryExpanded
    ? 1
    : Math.max(0, 1 - sceneHistoryRevealProgress / 0.22);
const sceneActionMorphTransform =
  shouldDampenSceneSecondaryContent
    ? `translateX(${-Math.round(sceneHistoryRevealProgress * 118)}px) scale(${Math.max(0.92, 1 - sceneHistoryRevealProgress * 0.08)})`
    : undefined;
const sceneFocusActionsTransform = isSceneCompactToneChoiceLayout && !sceneHasReplyOptions
  ? sceneIsMobileLayout
    ? `translateY(${Math.max(24, Math.min(36, Math.round(stableSceneHeightPx * 0.04)))}px)`
    : 'translateY(clamp(24px, 4dvh, 36px))'
  : sceneEmyFocusActive
    ? sceneHasRightContextPanel
      ? sceneIsMobileLayout
        ? `translateY(${Math.max(-226, Math.min(-174, Math.round(stableSceneHeightPx * -0.29)))}px) scale(0.98)`
        : 'translateY(clamp(-226px, -29dvh, -174px)) scale(0.98)'
      : undefined
    : undefined;
const sceneActionContainerTransform = [
  sceneActionMorphTransform,
  sceneFocusActionsTransform,
].filter(Boolean).join(' ') || undefined;
const sceneCharacterOpacity = isFullChatView
  ? 0
  : 1;
const sceneCharacterTransform = sceneIsMobileLayout
  ? `translate3d(0, ${Math.round(sceneCharacterRevealProgress * stableSceneHeightPx)}px, 0)`
  : `translate3d(0, calc(${sceneCharacterRevealProgress * 100}dvh), 0)`;

// Center the entire response/refine stack on the visible character, not on
// the message grid, her head, or the transparent margins of the PNG canvas.
const sceneReplyTracksVisibleEmy =
  sceneIsMobileLayout && verticalScreen === 'scene' &&
  !sceneHistoryExpanded && !sceneHistoryExiting && sceneHistoryRevealProgress <= 0.001 &&
  !sceneEmyFocusActive && !voiceCallOverlayActive && !desktopMascotOpen &&
  (sceneHasReplyOptions || sceneMobileHasSelectedSpark) && activeConversationTurns.length > 0;
const sceneReplyAlignmentRef = useSceneReplyAlignment({
  enabled: sceneReplyTracksVisibleEmy,
  characterAreaRef: sceneAreaUpperRef,
  stableHeight: stableSceneHeightPx,
  bottomBarHeight,
  layoutKey: `${activeConversationKey}:${sceneCharacterLayoutMode}:${emyDayState}`,
});

const clearSceneIntroTimers = useCallback(() => {
  if (typeof window === 'undefined') return;

  sceneIntroTimersRef.current.forEach((timerId) => {
    window.clearTimeout(timerId);
  });
  sceneIntroTimersRef.current = [];
}, []);

const finishSceneIntro = useCallback(() => {
  clearSceneIntroTimers();
  sceneIntroRunningRef.current = false;
  setSceneIntroText(sceneIntroMessage.text);
  setSceneIntroSubtitleVisible(true);
  setSceneIntroPoseActive(false);
}, [clearSceneIntroTimers, sceneIntroMessage.text]);

useEffect(() => {
  if (!isSparksInitialEmptyState || verticalScreen !== 'scene') {
    clearSceneIntroTimers();
    sceneIntroRunningRef.current = false;
    setSceneIntroPoseActive(false);
    return undefined;
  }

  if (sceneIntroStartedRef.current) {
    return undefined;
  }

  sceneIntroStartedRef.current = true;

  if (prefersReducedMotion()) {
    finishSceneIntro();
    return undefined;
  }

  clearSceneIntroTimers();
  sceneIntroRunningRef.current = true;
  setSceneIntroText('');
  setSceneIntroSubtitleVisible(false);
  setSceneIntroPoseActive(false);

  const startTimer = window.setTimeout(() => {
    setSceneIntroPoseActive(true);

    sceneIntroMessage.chunks.forEach((chunk, index) => {
      const chunkTimer = window.setTimeout(() => {
        setSceneIntroText(chunk);
      }, index * SCENE_INTRO_CHUNK_DELAY_MS);
      sceneIntroTimersRef.current.push(chunkTimer);
    });

    const subtitleTimer = window.setTimeout(() => {
      setSceneIntroSubtitleVisible(true);
    }, sceneIntroMessage.chunks.length * SCENE_INTRO_CHUNK_DELAY_MS + SCENE_INTRO_SUBTITLE_DELAY_MS);

    const poseTimer = window.setTimeout(() => {
      sceneIntroRunningRef.current = false;
      setSceneIntroPoseActive(false);
    }, sceneIntroMessage.chunks.length * SCENE_INTRO_CHUNK_DELAY_MS + SCENE_INTRO_SUBTITLE_DELAY_MS + 360);

    sceneIntroTimersRef.current.push(subtitleTimer, poseTimer);
  }, SCENE_INTRO_START_DELAY_MS);

  sceneIntroTimersRef.current.push(startTimer);

  return () => {
    clearSceneIntroTimers();
    sceneIntroRunningRef.current = false;
    setSceneIntroPoseActive(false);
  };
}, [
  clearSceneIntroTimers,
  finishSceneIntro,
  isSparksInitialEmptyState,
  sceneIntroMessage.chunks,
  sceneIntroMessage.text,
  verticalScreen,
]);

useEffect(() => {
  setSelectedSceneSparkIndex(null);
  setShowActiveResponseTonePanel(false);
  setSelectedSceneExpandedSparkKey(null);
  setShowSceneExpandedTonePanel(false);
  setSceneSparkActionMarks({});
  setSceneHistoryProgress(0);
  setSceneHistoryDragging(false);
  setSceneHistoryLookTarget({ active: false, x: 0, y: 0 });
  setSceneHistoryExpanded(false);
}, [activeConversationKey]);

useEffect(() => {
  if (sceneHistoryExpanded) return;

  setSelectedSceneExpandedSparkKey(null);
  setShowSceneExpandedTonePanel(false);
}, [sceneHistoryExpanded]);

useEffect(() => {
  if (sceneHistoryDragging || sceneHistoryExiting) return;

  setSceneHistoryProgress(sceneHistoryExpanded ? 1 : 0);
}, [sceneHistoryDragging, sceneHistoryExpanded, sceneHistoryExiting]);

useEffect(() => () => {
  if (sceneHistoryExitTimeoutRef.current) {
    window.clearTimeout(sceneHistoryExitTimeoutRef.current);
  }
}, []);

useEffect(() => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

  const mediaQuery = window.matchMedia(SCENE_COMPACT_DESKTOP_LAYOUT_QUERY);
  const updateCompactDesktopLayout = () => {
    setSceneIsCompactDesktopLayout(mediaQuery.matches);
  };

  updateCompactDesktopLayout();
  mediaQuery.addEventListener?.('change', updateCompactDesktopLayout);

  return () => {
    mediaQuery.removeEventListener?.('change', updateCompactDesktopLayout);
  };
}, []);

useEffect(() => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

  const mediaQuery = window.matchMedia(SCENE_MOBILE_LAYOUT_QUERY);
  const updateSceneMobileLayout = () => {
    setSceneIsMobileLayout(mediaQuery.matches);
  };

  updateSceneMobileLayout();
  mediaQuery.addEventListener?.('change', updateSceneMobileLayout);

  return () => {
    mediaQuery.removeEventListener?.('change', updateSceneMobileLayout);
  };
}, []);

useEffect(() => {
  if (!sceneEmyFocusMode || canUseSceneEmyFocus) return;

  setSceneEmyFocusMode(false);
}, [canUseSceneEmyFocus, sceneEmyFocusMode]);

useEffect(() => {
  if (!voiceCallActive || sceneEmyFocusMode) return;
  setSceneEmyFocusMode(true);
}, [sceneEmyFocusMode, voiceCallActive]);

useEffect(() => {
  if (voiceCallActive) return;
  setSceneEmyFocusMode(false);
}, [activeConversationKey, voiceCallActive]);

// Inactivity is coordinated by useEmyIdleCycle, independently of voice and mode.

useEffect(() => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

  const mediaQuery = window.matchMedia('(hover: hover), (pointer: fine)');
  const updateDesktopButtonVisibility = () => {
    setSceneHistoryDesktopButtonVisible(mediaQuery.matches);
  };

  updateDesktopButtonVisibility();
  mediaQuery.addEventListener?.('change', updateDesktopButtonVisibility);

  return () => {
    mediaQuery.removeEventListener?.('change', updateDesktopButtonVisibility);
  };
}, []);

useEffect(() => {
  if (!sceneHistoryExpanded) return;

  requestAnimationFrame(() => {
    const element = sceneExpandedHistoryRef.current;
    if (!element) return;

    element.scrollTop = element.scrollHeight;
  });
}, [sceneExpandedMessages.length, sceneHistoryExpanded]);

useEffect(() => {
  if (!sceneHistorySurfaceVisible || sceneHistoryExpanded) return;

  requestAnimationFrame(() => {
    const element = sceneExpandedHistoryRef.current;
    if (!element) return;

    element.scrollTop = element.scrollHeight;
  });
}, [sceneHistoryPreviewMessages.length, sceneHistorySurfaceVisible, sceneHistoryExpanded, sceneHistoryRevealProgress]);

useEffect(() => {
  if (isTyping && activeUserIndex >= 0 && activeAssistantIndex < 0) {
    sceneAwaitingAssistantRef.current = true;
    sceneFreshRequestInPageRef.current = true;
    setSceneRevealedActionCount(0);
  }
}, [activeAssistantIndex, activeUserIndex, isTyping]);

useEffect(() => {
  if (responseStuckTimeoutRef.current) {
    window.clearTimeout(responseStuckTimeoutRef.current);
    responseStuckTimeoutRef.current = 0;
  }

  if (!isTyping || activeUserIndex < 0 || activeAssistantIndex >= 0) {
    return undefined;
  }

  const watchedRequestId = activeEmyRequestRef.current;

  responseStuckTimeoutRef.current = window.setTimeout(() => {
    if (watchedRequestId && !isEmyRequestActive(watchedRequestId)) return;

    const fallbackMode = String(emyMode || 'mind').trim() || 'mind';
    const fallbackMessage = {
      id: `assistant-timeout-${Date.now()}`,
      role: 'assistant',
      content: getSafeChatErrorMessage({
        mode: fallbackMode,
        errorType: 'timeout',
        hasImage: Boolean(activeUserImageSrc),
      }),
      options: [],
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      mode: fallbackMode,
      fallbackUsed: true,
      fallbackReason: 'timeout',
      ownerUserId: user?.id || 'local',
    };

    sceneAwaitingAssistantRef.current = false;
    invalidateEmyResponse('response_timeout');
    setSceneResponseSequence({ key: '', animate: false });
    setEmySceneIdeaPoseKey('');
    setSceneIdeaLeadReadyKey('');
    setSceneRevealedActionCount(MAX_SCENE_SIDE_ACTIONS);
    setMessages((currentMessages) => {
      const safeMessages = Array.isArray(currentMessages) ? currentMessages : [];
      let latestUserIndex = -1;

      for (let index = safeMessages.length - 1; index >= 0; index -= 1) {
        if (safeMessages[index]?.role === 'user') {
          latestUserIndex = index;
          break;
        }
      }

      const hasAssistantAfterLatestUser =
        latestUserIndex >= 0 &&
        safeMessages.slice(latestUserIndex + 1).some((message) => message?.role === 'assistant');

      if (hasAssistantAfterLatestUser) return safeMessages;

      return [...safeMessages, fallbackMessage];
    });
    startAutoScroll?.();
    window.setTimeout(() => scrollToBottom('smooth'), 120);
    responseStuckTimeoutRef.current = 0;
  }, EMY_RESPONSE_STUCK_TIMEOUT_MS);

  return () => {
    if (responseStuckTimeoutRef.current) {
      window.clearTimeout(responseStuckTimeoutRef.current);
      responseStuckTimeoutRef.current = 0;
    }
  };
}, [
  activeAssistantIndex,
  activeUserImageSrc,
  activeUserIndex,
  emyMode,
  invalidateEmyResponse,
  isEmyRequestActive,
  isTyping,
  scrollToBottom,
  startAutoScroll,
  user?.id,
]);

useEffect(() => {
  if (!activeAssistantSequenceKey) {
    setSceneResponseSequence({ key: '', animate: false });
    if (!isTyping) setSceneRevealedActionCount(MAX_SCENE_SIDE_ACTIONS);
    return;
  }

  // Only a request created in this page session may animate/speak.
  // Persisted history loaded after F5 must render silently and must never
  // regenerate TTS (or spend voice tokens again).
  const shouldAnimate =
    sceneAwaitingAssistantRef.current &&
    sceneFreshRequestInPageRef.current;
  sceneAwaitingAssistantRef.current = false;
  sceneFreshRequestInPageRef.current = false;
  setSceneResponseSequence({ key: activeAssistantSequenceKey, animate: shouldAnimate });
  setSceneRevealedActionCount(shouldAnimate ? 0 : MAX_SCENE_SIDE_ACTIONS);
}, [activeAssistantSequenceKey, isTyping]);

useEffect(() => {
  if (sceneIdeaStartTimeoutRef.current) {
    window.clearTimeout(sceneIdeaStartTimeoutRef.current);
    sceneIdeaStartTimeoutRef.current = 0;
  }
  if (sceneIdeaPoseTimeoutRef.current) {
    window.clearTimeout(sceneIdeaPoseTimeoutRef.current);
    sceneIdeaPoseTimeoutRef.current = 0;
  }
  if (sceneIdeaLeadTimeoutRef.current) {
    window.clearTimeout(sceneIdeaLeadTimeoutRef.current);
    sceneIdeaLeadTimeoutRef.current = 0;
  }

  if (!activeAssistantSequenceKey || !sceneResponseSequence.animate) {
    setEmySceneIdeaPoseKey('');
    setSceneIdeaLeadReadyKey('');
    return undefined;
  }

  setEmySceneIdeaPoseKey('');
  setSceneIdeaLeadReadyKey('');

  // A directed reaction replaces the legacy idea pose, never the reveal completion.
  if (activeAssistantBehavior) {
    setSceneIdeaLeadReadyKey(activeAssistantSequenceKey);
    return undefined;
  }

  const ideaStartDelay = prefersReducedMotion() ? 0 : SCENE_RESPONSE_PRE_IDEA_HOLD_MS;
  const ideaLeadDelay = prefersReducedMotion() ? 0 : SCENE_IDEA_POSE_LEAD_MS;
  const ideaPoseDuration = prefersReducedMotion() ? 0 : SCENE_IDEA_POSE_DURATION_MS;

  const startIdeaPose = () => {
    setEmySceneIdeaPoseKey(activeAssistantSequenceKey);

    if (ideaLeadDelay <= 0) {
      setSceneIdeaLeadReadyKey(activeAssistantSequenceKey);
    } else {
      sceneIdeaLeadTimeoutRef.current = window.setTimeout(() => {
        setSceneIdeaLeadReadyKey(activeAssistantSequenceKey);
        sceneIdeaLeadTimeoutRef.current = 0;
      }, ideaLeadDelay);
    }

    if (ideaPoseDuration <= 0) return;

    sceneIdeaPoseTimeoutRef.current = window.setTimeout(() => {
      setEmySceneIdeaPoseKey((currentKey) => (
        currentKey === activeAssistantSequenceKey ? '' : currentKey
      ));
      sceneIdeaPoseTimeoutRef.current = 0;
    }, ideaPoseDuration);
  };

  if (ideaStartDelay <= 0) {
    startIdeaPose();
  } else {
    sceneIdeaStartTimeoutRef.current = window.setTimeout(() => {
      sceneIdeaStartTimeoutRef.current = 0;
      startIdeaPose();
    }, ideaStartDelay);
  }

  return () => {
    if (sceneIdeaStartTimeoutRef.current) {
      window.clearTimeout(sceneIdeaStartTimeoutRef.current);
      sceneIdeaStartTimeoutRef.current = 0;
    }
    if (sceneIdeaPoseTimeoutRef.current) {
      window.clearTimeout(sceneIdeaPoseTimeoutRef.current);
      sceneIdeaPoseTimeoutRef.current = 0;
    }
    if (sceneIdeaLeadTimeoutRef.current) {
      window.clearTimeout(sceneIdeaLeadTimeoutRef.current);
      sceneIdeaLeadTimeoutRef.current = 0;
    }
  };
}, [activeAssistantSequenceKey, sceneResponseSequence.animate, activeAssistantBehavior]);

useEffect(() => {
  if (!activeAssistantSequenceKey) {
    setSceneRevealedActionCount(MAX_SCENE_SIDE_ACTIONS);
    return undefined;
  }

  // Keep Sparks actions hidden until the actual audio playback reaches the
  // final stretch. Text reveal is driven by the same playback progress.
  if (
    activeAssistantMode === 'sparks' &&
    sceneResponseSequence.animate &&
    !activeAssistantVoiceInMascot &&
    !sceneShouldStartReplyOptions
  ) {
    setSceneRevealedActionCount(0);
    return undefined;
  }

  if (sceneAssistantResponseInProgress && !sceneShouldStartReplyOptions) {
    setSceneRevealedActionCount(0);
    return undefined;
  }

  if (!sceneResponseSequence.animate) {
    setSceneRevealedActionCount(MAX_SCENE_SIDE_ACTIONS);
    return undefined;
  }

  if (activeSceneActionTotal <= 0) {
    return undefined;
  }

  let intervalId;
  const startDelay = sceneShouldStartReplyOptions ? 80 : 360;
  const revealInterval = sceneShouldStartReplyOptions ? 170 : 150;
  const startTimer = setTimeout(() => {
    setSceneRevealedActionCount((current) => Math.max(current, 1));
    intervalId = setInterval(() => {
      setSceneRevealedActionCount((current) => {
        const next = Math.min(current + 1, activeSceneActionTotal);
        if (next >= activeSceneActionTotal && intervalId) clearInterval(intervalId);
        return next;
      });
    }, revealInterval);
  }, startDelay);

  return () => {
    clearTimeout(startTimer);
    if (intervalId) clearInterval(intervalId);
  };
}, [
  activeAssistantSequenceKey,
  activeAssistantMode,
  activeAssistantVoiceInMascot,
  activeSceneActionTotal,
  sceneAssistantResponseInProgress,
  sceneResponseSequence.animate,
  sceneShouldStartReplyOptions,
]);

useEffect(() => {
  const clearSceneVoiceFallback = () => {
    if (sceneVoiceFallbackTimeoutRef.current) {
      window.clearTimeout(sceneVoiceFallbackTimeoutRef.current);
      sceneVoiceFallbackTimeoutRef.current = 0;
    }
  };

  clearSceneVoiceFallback();

  // The mascot owns playback for these messages; the main chat keeps the history.
  if (activeAssistantVoiceInMascot) {
    setEmySceneVoiceSpeaking(false);
    setEmyVoiceAudio(null);
    setSceneVoiceStartedKey(activeAssistantSequenceKey);
    setSceneVoiceDurationMs(0);
    setSceneVoicePlan(null);
    return undefined;
  }

  const shouldSpeakSceneResponse =
    Boolean(activeAssistantSequenceKey) &&
    sceneResponseSequence.key === activeAssistantSequenceKey &&
    sceneResponseSequence.animate &&
    Boolean(activeAssistantSpeechText) &&
    !isTyping &&
    !shouldHoldSceneResponseForIdeaPose;
  const shouldSpeakVoiceCallResponse =
    voiceCallActiveRef.current &&
    Boolean(voiceCallPendingTranscriptRef.current) &&
    Boolean(activeAssistantSequenceKey) &&
    Boolean(activeAssistantSpeechText) &&
    !isTyping &&
    !shouldHoldSceneResponseForIdeaPose;
  const speechText = shouldSpeakSceneResponse || shouldSpeakVoiceCallResponse
    ? activeAssistantSpeechText
    : '';

  if (!speechText) {
    setEmySceneVoiceSpeaking(false);
    setSceneVoiceStartedKey('');
    setSceneVoiceDurationMs(0);
    setSceneVoicePlan(null);
    if (
      voiceCallActiveRef.current &&
      voiceCallPendingTranscriptRef.current &&
      activeAssistantSequenceKey &&
      !isTyping &&
      !shouldHoldSceneResponseForIdeaPose &&
      !activeAssistantSpeechText
    ) {
      voiceCallPendingTranscriptRef.current = '';
      voiceCallPendingResponseKeyRef.current = activeAssistantSequenceKey;
      voiceCallProcessingRef.current = false;
      setVoiceCallState(voiceCallMutedRef.current ? VOICE_CALL_STATES.MUTED : VOICE_CALL_STATES.LISTENING);
      queueVoiceCallListening(240);
    }
    return undefined;
  }

  let cancelled = false;
  const voiceCallResponseKey = shouldSpeakVoiceCallResponse ? activeAssistantSequenceKey : '';

  if (
    voiceCallResponseKey &&
    voiceCallSpokenResponseKeysRef.current.has(voiceCallResponseKey)
  ) {
    return undefined;
  }

  const finishVoiceCallSpeech = () => {
    if (!voiceCallResponseKey) return;

    voiceCallPendingTranscriptRef.current = '';
    voiceCallPendingResponseKeyRef.current = voiceCallResponseKey;
    voiceCallProcessingRef.current = false;
    voiceCallSpeakingRef.current = false;
    setVoiceCallSpeaking(false);

    if (!voiceCallActiveRef.current) return;

    if (voiceCallMutedRef.current) {
      setVoiceCallState(VOICE_CALL_STATES.MUTED);
      return;
    }

    setVoiceCallState(VOICE_CALL_STATES.LISTENING);
    queueVoiceCallListening(240);
  };

  setEmySceneVoiceSpeaking(false);
  setEmyVoiceAudio(null);
  setSceneVoiceStartedKey('');
  setSceneVoiceDurationMs(0);
  setSceneVoiceProgress(0);
  setSceneVoicePlan(null);

  // Do not reveal the assistant text before audio actually starts.
  // If voice generation fails, onError releases the text without audio.
  speakEmy(speechText, {
    mode: activeAssistantMode || emyMode,
    context: voiceCallResponseKey ? 'voice-call' : 'scene',
    emotion: activeAssistantBehavior?.emotion || (voiceCallResponseKey ? EMY_REACTION_EMOTIONS.AFFECTIONATE : undefined),
    onVoicePlan: (voicePlan) => {
      if (!cancelled) setSceneVoicePlan(voicePlan);
    },
    onAudioReady: (audioElement) => {
      if (!cancelled) setEmyVoiceAudio(audioElement);
    },
    onStart: ({ durationMs } = {}) => {
      if (!cancelled) {
        clearSceneVoiceFallback();
        setSceneVoiceStartedKey(activeAssistantSequenceKey);
        if (activeAssistantMode === 'sparks') {
          setSparksPresentationStartedKey(activeAssistantSequenceKey);
        }
        window.dispatchEvent(new CustomEvent('emy:sparks-voice-sync', {
          detail: { messageId: activeAssistantMessage?.id || '', started: true, progress: 0 },
        }));
        setSceneVoiceDurationMs(Number.isFinite(durationMs) ? durationMs : 0);
        sceneVoiceProgressLastAtRef.current = 0;
        sceneVoiceProgressLastValueRef.current = 0;
        setSceneVoiceProgress(0);
        setEmySceneVoiceSpeaking(true);
        if (voiceCallResponseKey) {
          voiceCallSpokenResponseKeysRef.current.add(voiceCallResponseKey);
          voiceCallPendingResponseKeyRef.current = voiceCallResponseKey;
          voiceCallProcessingRef.current = false;
          voiceCallSpeakingRef.current = true;
          setVoiceCallSpeaking(true);
          setVoiceCallState(VOICE_CALL_STATES.SPEAKING);
        }
      }
    },
    onProgress: ({ progress, audibleSettled } = {}) => {
      if (cancelled || !Number.isFinite(progress)) return;

      const nextProgress = Math.max(0, Math.min(1, progress));

      if (audibleSettled) {
        // The audible speech is already over. Finish the text reveal at the
        // same moment instead of leaving the final words crawling letter by
        // letter while the audio stream settles.
        sceneVoiceProgressLastAtRef.current =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
        sceneVoiceProgressLastValueRef.current = 1;
        setSceneVoiceProgress(1);
        setEmySceneVoiceSpeaking(false);
        if (voiceCallResponseKey) {
          voiceCallSpeakingRef.current = false;
          setVoiceCallSpeaking(false);
        }
        return;
      }
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsed = now - sceneVoiceProgressLastAtRef.current;
      const advanced = nextProgress - sceneVoiceProgressLastValueRef.current;

      if (nextProgress < 1 && elapsed < 120 && advanced < 0.018) return;

      sceneVoiceProgressLastAtRef.current = now;
      sceneVoiceProgressLastValueRef.current = nextProgress;
      setSceneVoiceProgress(nextProgress);
      window.dispatchEvent(new CustomEvent('emy:sparks-voice-sync', {
        detail: { messageId: activeAssistantMessage?.id || '', started: true, progress: nextProgress },
      }));
    },
    onEnd: () => {
      if (!cancelled) {
        setSceneVoiceProgress(1);
        window.dispatchEvent(new CustomEvent('emy:sparks-voice-sync', {
          detail: { messageId: activeAssistantMessage?.id || '', started: true, progress: 1 },
        }));
        clearSceneVoiceFallback();
        setEmySceneVoiceSpeaking(false);
        setEmyVoiceAudio(null);
        setSceneVoicePlan(null);
        finishVoiceCallSpeech();
      }
    },
    onError: (error) => {
      if (!cancelled) {
        clearSceneVoiceFallback();
        setSceneVoiceStartedKey(activeAssistantSequenceKey);
        if (activeAssistantMode === 'sparks') {
          setSparksPresentationStartedKey(activeAssistantSequenceKey);
          setSceneRevealedActionCount(MAX_SCENE_SIDE_ACTIONS);
        }
        setEmySceneVoiceSpeaking(false);
        setEmyVoiceAudio(null);
        setSceneVoicePlan(null);
        setSceneVoiceDurationMs(0);
        setSceneVoiceProgress(1);
        finishVoiceCallSpeech();

        if (import.meta.env.DEV) {
          console.warn('[emy-voice] scene speech skipped', error);
        }
      }
    },
  });

  return () => {
    cancelled = true;
    clearSceneVoiceFallback();
    setEmySceneVoiceSpeaking(false);
    setEmyVoiceAudio(null);
    setSceneVoicePlan(null);
    setSceneVoiceDurationMs(0);
    setSceneVoiceProgress(null);
    if (voiceCallResponseKey) {
      voiceCallSpeakingRef.current = false;
      setVoiceCallSpeaking(false);
    }
    setSceneVoiceStartedKey((currentKey) => (
      currentKey === activeAssistantSequenceKey ? '' : currentKey
    ));
    stopEmySpeech();
  };
}, [
  activeAssistantSpeechText,
  activeAssistantSequenceKey,
  activeAssistantVoiceInMascot,
  activeAssistantMode,
  activeAssistantBehavior,
  emyMode,
  isTyping,
  queueVoiceCallListening,
  shouldHoldSceneResponseForIdeaPose,
]);

const emySceneIdeaPoseActive =
  Boolean(activeAssistantSequenceKey) &&
  emySceneIdeaPoseKey === activeAssistantSequenceKey &&
  shouldAnimateSceneResponse;
const emySceneWaitingForAssistant =
  isTyping && activeUserIndex >= 0 && activeAssistantIndex < 0;
const emyScenePreparingIdeaReveal =
  shouldHoldSceneResponseForIdeaPose && !emySceneIdeaPoseActive;
const emySceneThinking =
  emySceneWaitingForAssistant || emyScenePreparingIdeaReveal;
const emySceneConfused =
  emySceneWaitingForAssistant && isLikelyConfusingUserText(activeUserMessage?.content);

useEffect(() => {
  if (sceneThinkingReactionTimeoutRef.current) {
    window.clearTimeout(sceneThinkingReactionTimeoutRef.current);
    sceneThinkingReactionTimeoutRef.current = 0;
  }

  if (!emySceneWaitingForAssistant || voiceCallActive || emySceneVoiceSpeaking) {
    sceneThinkingReactionPlayedRef.current = false;
    return undefined;
  }

  sceneThinkingReactionPlayedRef.current = false;
  sceneThinkingReactionTimeoutRef.current = window.setTimeout(() => {
    sceneThinkingReactionTimeoutRef.current = 0;
    if (sceneThinkingReactionPlayedRef.current || Math.random() > EMY_THINKING_REACTION_CHANCE) return;
    sceneThinkingReactionPlayedRef.current = true;
    window.dispatchEvent(new CustomEvent(EMY_LOCAL_REACTION_EVENT, {
      detail: { category: 'thinking' },
    }));
  }, EMY_THINKING_REACTION_DELAY_MS);

  return () => {
    if (sceneThinkingReactionTimeoutRef.current) {
      window.clearTimeout(sceneThinkingReactionTimeoutRef.current);
      sceneThinkingReactionTimeoutRef.current = 0;
    }
  };
}, [emySceneWaitingForAssistant, voiceCallActive, emySceneVoiceSpeaking]);

useEffect(() => {
  if (!emySceneIdeaPoseActive || voiceCallActive || emySceneVoiceSpeaking) return;
  if (Math.random() > EMY_IDEA_REACTION_CHANCE) return;

  window.dispatchEvent(new CustomEvent(EMY_LOCAL_REACTION_EVENT, {
    detail: { category: 'idea' },
  }));
}, [emySceneIdeaPoseActive, voiceCallActive, emySceneVoiceSpeaking]);

const manualAfternoonPose =
  emyDayState === 'afternoon'
    ? AFTERNOON_EMY_POSES[manualAfternoonPoseIndex]?.id || 'default'
    : 'default';
const emySceneVoiceEmotion =
  emySceneVoiceSpeaking && sceneVoicePlan?.live2d?.emotion
    ? sceneVoicePlan.live2d.emotion
    : '';
const emySceneVoicePose =
  emySceneVoiceSpeaking && sceneVoicePlan?.live2d?.poseState
    ? sceneVoicePlan.live2d.poseState
    : '';
const sceneReactionViewportWidth =
  typeof window === 'undefined'
    ? 390
    : Math.round(window.visualViewport?.width || window.innerWidth || 390);
const emyDirectedEmotion = sceneEmyLazy ? EMY_REACTION_EMOTIONS.SLEEPY
  : sceneEmyBored ? EMY_REACTION_EMOTIONS.ANNOYED
    : emyScenePerformance?.emotion || (activeAssistantBehavior ? EMY_REACTION_EMOTIONS.NEUTRAL : emySceneVoiceEmotion);
const emySceneReaction = resolveEmyReactionState({
  emotion: emyDirectedEmotion || (emySceneIdeaPoseActive
    ? EMY_REACTION_EMOTIONS.HAPPY
    : EMY_REACTION_EMOTIONS.NEUTRAL),
  emotionIntensity: emyScenePerformance?.intensity ?? (emySceneVoiceEmotion
    ? sceneVoicePlan?.intensity || 0.5
    : emySceneIdeaPoseActive
      ? 0.72
      : 0.42),
  gazeTarget: resolveEmyGazeIntent({
    performance: emyScenePerformance,
    uiTarget: sceneReactionGazeIntent.target,
    manualTracking: isMobileEyeTrackingActive,
    resting: sceneEmyBored,
  }),
  gazeIntensity: sceneReactionGazeIntent.target !== EMY_GAZE_TARGETS.CENTER
    ? sceneReactionGazeIntent.intensity : emyScenePerformance?.intensity ?? 0.6,
  viewportWidth: sceneReactionViewportWidth,
  viewportHeight: visibleViewportHeight,
  mode: activeAssistantMode || emyMode,
  visualThinking:
    emySceneThinking ||
    shouldHoldSceneResponseForVoice ||
    (!activeAssistantBehavior && activeAssistantMode === 'insight' && sceneAssistantResponseInProgress),
  // While a reply is loading, keep the current body/hair rig mounted.
  // The thinking visual/gaze still runs, but avoiding the body pose swap prevents
  // Android WebView from briefly dropping the hair layers during image decode.
  poseThinking:
    emyScenePreparingIdeaReveal ||
    (!activeAssistantBehavior && activeAssistantMode === 'insight' && sceneAssistantResponseInProgress && !emySceneWaitingForAssistant),
  confused: emySceneConfused,
  idea: emySceneIdeaPoseActive && !activeAssistantBehavior,
  bored: sceneEmyBored && canUseSceneEmyFocus && Boolean(
    emyLive2DModel.pngRemix?.globalPoses?.bored || emyDayStateConfig.poses?.bored
  ),
  behaviorPose: sceneEmyBored ? 'default' : emyScenePerformance?.pose || '',
  introPose: isSparksInitialEmptyState && sceneIntroPoseActive
    ? sceneIntroMessage.pose || 'explaining'
    : '',
  manualPose: emySceneVoicePose || manualAfternoonPose,
});
const emyScenePoseState = emySceneReaction.poseState;
const emySceneVisualState = emySceneReaction.visualState;
const emySceneLookTarget = sceneHistoryLookTarget.active
  ? sceneHistoryLookTarget
  : emySceneReaction.gaze;
const currentManualAfternoonPose =
  AFTERNOON_EMY_POSES[manualAfternoonPoseIndex] || AFTERNOON_EMY_POSES[0];
const nextManualAfternoonPose =
  AFTERNOON_EMY_POSES[(manualAfternoonPoseIndex + 1) % AFTERNOON_EMY_POSES.length] ||
  AFTERNOON_EMY_POSES[0];
const canShowAfternoonPoseButton =
  SHOW_EMY_SCENE_CHARACTER &&
  verticalScreen === 'scene' &&
  emyDayState === 'afternoon' &&
  !sceneEmyFocusActive &&
  !sceneHistoryExpanded &&
  !sceneHistoryExiting &&
  !keyboardOpen;
const handleCycleAfternoonPose = () => {
  setManualAfternoonPoseIndex((currentIndex) => (currentIndex + 1) % AFTERNOON_EMY_POSES.length);
};

const handleSceneEmyBodyInteract = useCallback(() => {
  if (!canUseSceneEmyFocus) return;

  if (sceneEmyBoredSleeping) {
    setSceneBoredSleepStartedAt(0);
    setSceneBoredSleepWakeToken((token) => token + 1);
    window.setTimeout(() => {
      resetSceneIdle();
      setSceneEmyFocusMode(false);
    }, 850);
    return;
  }

  const now = Date.now();
  if (now - lastSceneBodyFocusClickRef.current < SCENE_BODY_FOCUS_DEBOUNCE_MS) return;

  lastSceneBodyFocusClickRef.current = now;
  const wakingFromIdle = sceneEmyBored || now - sceneLastWakeAtRef.current < 700;
  resetSceneIdle();

  sceneBodyInteractionLookBlockUntilRef.current = Date.now() + 1100;
  // Body taps only change focus/layout. They must not force a gaze direction;
  // gaze continues to follow the normal conversation/action state.
  // A normal body tap must always toggle focus, including while Emy is
  // thinking, typing or speaking. Only the explicit sleeping-idle branch above
  // consumes the tap as a wake-up action.
  setSceneEmyFocusMode((currentFocusMode) => wakingFromIdle && sceneEmyBored ? false : !currentFocusMode);
}, [canUseSceneEmyFocus, sceneEmyBored, sceneEmyBoredSleeping, resetSceneIdle, sceneLastWakeAtRef]);

const handleSceneBodyPointerDownCapture = useCallback((event) => {
  if (!canUseSceneEmyFocus || verticalScreen !== 'scene' || sceneUiOverlayOpen) return;
  if (event.button !== undefined && event.button !== 0) return;
  if (
    event.target?.closest?.(
      'button, input, textarea, select, a, [role="button"], [data-emy-interactive="true"], [data-emy-composer="true"]'
    )
  ) {
    return;
  }

  const characterElement = sceneAreaUpperRef.current?.querySelector?.('[data-emy-live2d-character="true"]');
  const rect = characterElement?.getBoundingClientRect?.();

  if (!rect?.width || !rect?.height) return;

  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;

  // Focus hitbox follows the visible body, not the empty area above her head.
  // Keep it intentionally generous on mobile because transparent Live2D bounds
  // are larger than the painted character.
  const inBody =
    x >= 0.12 &&
    x <= 0.88 &&
    y >= 0.30 &&
    y <= 0.98;

  if (!inBody) return;

  // The Live2D character owns the body click. Keeping a second capture-level
  // toggle here caused focus to flip twice (enter -> exit), which looked like
  // Emy only moving vertically while thinking/speaking.
  return;
}, [canUseSceneEmyFocus, sceneUiOverlayOpen, verticalScreen]);

const handleSceneFlowActionClick = (action) => {
  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 900, intensity: 0.95 });

  if (sceneIntroRunningRef.current) {
    finishSceneIntro();
  }

  const actionId = String(action.id || '').toLowerCase();

  if (action.contextChoice === 'with_context') {
    const sourceAction = action.sourceAction || action;
    setPendingSceneActionFlow(null);
    handleAdaptiveSparksContextRequest(
      {
        ...sourceAction,
        title: action.sourceActionTitle || sourceAction.title,
        subtitle: action.sourceActionSubtitle || sourceAction.subtitle,
        mode: action.mode || sourceAction.mode || 'sparks',
      },
      {
        id: `${sourceAction.id || 'scene_action'}_context`,
        label: 'Contexto',
        contextOnly: true,
        internalPrompt: action.prompt || sourceAction.prompt,
        actionPrompt: action.prompt || sourceAction.prompt,
        contextPlaceholder: 'Conte mais detalhes...',
      }
    );
    return;
  }

  if (!pendingSceneActionFlow && emyMode === 'sparks' && actionId === 'reply_message') {
    setSceneFlowDirection(1);
    setPendingSceneActionFlow({ step: 'style', action, styles: SPARKS_REPLY_STYLES });
    return;
  }

  if (!pendingSceneActionFlow && emyMode === 'sparks' && actionId === 'instagram') {
    setSceneFlowDirection(1);
    setPendingSceneActionFlow({ step: 'instagram_action', action });
    return;
  }

  if (pendingSceneActionFlow?.step === 'instagram_action') {
    setSceneFlowDirection(1);
    setPendingSceneActionFlow({
      step: 'instagram_tone',
      action: pendingSceneActionFlow.action,
      subAction: action,
    });
    return;
  }

  if (!pendingSceneActionFlow && emyMode === 'sparks' && actionId === 'default_start') {
    setSceneFlowDirection(1);
    setPendingSceneActionFlow({ step: 'style', action, styles: SPARKS_START_STYLES });
    return;
  }

  if (!pendingSceneActionFlow && emyMode === 'sparks' && actionId === 'default_flirt') {
    setSceneFlowDirection(1);
    setPendingSceneActionFlow({ step: 'style', action, styles: SPARKS_INVITE_STYLES });
    return;
  }

  if (!pendingSceneActionFlow && emyMode === 'sparks' && actionId === 'default_continue') {
    setSceneFlowDirection(1);
    setPendingSceneActionFlow({ step: 'style', action, styles: SPARKS_REPLY_STYLES });
    return;
  }

  setPendingSceneActionFlow(null);
  handleSceneActionGenerate(action);
};

const handleSceneFlowBack = () => {
  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 760, intensity: 0.82 });
  setSceneFlowDirection(-1);

  if (pendingSceneActionFlow?.step === 'instagram_tone') {
    setPendingSceneActionFlow({
      step: 'instagram_action',
      action: pendingSceneActionFlow.action,
    });
    return;
  }

  setPendingSceneActionFlow(null);
};

const appendConfirmedSceneSparkDecision = useCallback(() => {}, []);

const selectedSceneSparkOption = selectedSceneSparkIndex !== null && selectedSceneSparkIndex !== undefined
  ? activeAssistantOptions[selectedSceneSparkIndex] || null
  : null;
const selectedSceneSparkMark = selectedSceneSparkIndex !== null && selectedSceneSparkIndex !== undefined
  ? sceneSparkActionMarks[selectedSceneSparkIndex] || null
  : null;
const selectedSceneSparkStyleLabel = String(
  selectedSceneSparkMark?.toneLabel ||
    selectedSceneSparkOption?.tag ||
    activeAssistantMessage?.rootStyleLabel ||
    activeAssistantMessage?.styleLabel ||
    activeAssistantMessage?.originalStyle ||
    ''
).trim();
const selectedSceneSparkHasContext = Boolean(
  activeAssistantMessage?.hasCustomContext ||
    activeAssistantMessage?.customContext ||
    activeAssistantMessage?.manualContext ||
    activeAssistantMessage?.contextText
);
const activeSceneSparkRefineStyles = getSceneSparkRefineStyles({
  message: activeAssistantMessage,
  relationshipType,
  lastAction: lastSceneGeneratedAction,
});
const selectedActiveSceneSparkIndex =
  selectedSceneSparkIndex !== null &&
  selectedSceneSparkIndex !== undefined &&
  (activeAssistantOptions[selectedSceneSparkIndex] || revealedActiveAssistantOptions[selectedSceneSparkIndex])
    ? selectedSceneSparkIndex
    : -1;
const selectedActiveSceneSparkOption =
  selectedActiveSceneSparkIndex >= 0
    ? activeAssistantOptions[selectedActiveSceneSparkIndex] || revealedActiveAssistantOptions[selectedActiveSceneSparkIndex]
    : null;
const activeSceneSparkSelectionLocked = sceneIsMobileLayout && selectedActiveSceneSparkIndex >= 0 && Boolean(selectedActiveSceneSparkOption);
const showSceneSparkInlineCopyButtons = !sceneIsMobileLayout;
const visibleSceneSparkResponseItems = activeSceneSparkSelectionLocked
  ? [{ option: selectedActiveSceneSparkOption, index: selectedActiveSceneSparkIndex }]
  : revealedActiveAssistantOptions.map((option, index) => ({ option, index }));
const sceneMobileCompactContextPanelActive =
  sceneMobileContextPanelAvailable &&
  !sceneMobileHasSelectedSpark &&
  !activeSceneSparkSelectionLocked &&
  !sceneEmyFocusActive;
const sceneMobileCompactSparkItem =
  activeAssistantMode === 'sparks'
    ? visibleSceneSparkResponseItems[0] || null
    : null;
const sceneMobileCompactPanelMode = sceneMobileAnalyzingMediaSrc
  ? 'media'
  : activeAssistantImageSrc
    ? 'image'
    : activeAssistantMode === 'sparks'
      ? 'sparks'
      : activeAssistantMode === 'insight'
        ? 'insight'
        : 'mind';
const sceneMobileCompactPanelTitle =
  sceneMobileCompactPanelMode === 'media'
    ? 'Analisando'
    : sceneMobileCompactPanelMode === 'image'
      ? 'Imagem'
      : sceneMobileCompactPanelMode === 'sparks'
        ? 'Resposta'
        : sceneMobileCompactPanelMode === 'insight'
          ? 'Insight'
          : 'Emy';
const sceneMobileCompactPanelText = truncateSceneText(
  sceneMobileCompactSparkItem?.option?.text || activeAssistantVisibleText || activeAssistantSpeechText,
  sceneMobileCompactPanelMode === 'insight' ? 138 : 118
);
const sceneMobileCompactActionCards =
  sceneMobileCompactPanelMode === 'sparks'
    ? []
    : revealedActiveSceneSideCards.slice(0, 2);
const selectedSceneSparkToneLabel = String(selectedSceneSparkMark?.toneLabel || '').trim();
const visibleActiveSceneSparkRefineStyles = activeSceneSparkRefineStyles;
const selectedSceneSparkStackMaxHeight = sceneReplyOptionsPanelMaxHeight;
const sceneSparkContextInputMode =
  sceneIsMobileLayout && activeSceneSparkSelectionLocked && showSceneSparksContextPanel;
const sceneSparkContextGlowActive =
  sceneSparkContextInputMode || sceneSparksContextPulseActive;
const sceneActiveResponseActionPanelOpen =
  sceneIsMobileLayout &&
  showActiveResponseActionPanel &&
  sceneHasReplyOptions &&
  !activeSceneSparkSelectionLocked;
const sceneActiveResponseActionPanelActions = sceneActiveResponseActionPanelOpen
  ? (
      pendingSceneActionFlow
        ? visibleSceneFlowActions
        : sceneEmptyActions.filter((action) => {
            const id = String(action.id || '').toLowerCase();
            return SCENE_INITIAL_PRIMARY_ACTION_IDS.has(id) || SCENE_INITIAL_TONE_ACTION_IDS.has(id);
          })
    ).slice(0, MAX_SCENE_SIDE_ACTIONS)
  : [];
const sceneReplyControlsShouldScroll =
  sceneHasReplyOptions && !sceneActiveResponseActionPanelOpen;
const sceneCenterAnswerCards = sceneReplyTracksVisibleEmy && !activeSceneSparkSelectionLocked &&
  !sceneActiveResponseActionPanelOpen && !showActiveResponseTonePanel &&
  !showSceneSparksContextPanel && revealedActiveAssistantOptions.length > 0;
const sceneShowAllAnswerCards =
  sceneCenterAnswerCards && revealedActiveAssistantOptions.length <= 4;
const sceneHistoryGestureEnabled =
  verticalScreen === 'scene' &&
  !sceneHistoryExpanded &&
  !sceneHistoryDesktopButtonVisible &&
  sceneRecentHistory.length > 0 &&
  !sceneActiveResponseActionPanelOpen &&
  !isSceneCompactToneChoiceLayout;

useEffect(() => {
  if (sceneHasReplyOptions && !activeSceneSparkSelectionLocked) return;

  setShowActiveResponseActionPanel(false);
}, [activeSceneSparkSelectionLocked, sceneHasReplyOptions]);

useEffect(() => {
  if (!sceneIsMobileLayout || verticalScreen !== 'scene') return;
  if (Date.now() < sceneBodyInteractionLookBlockUntilRef.current) return;

  if (sceneMobileAnalyzingMediaSrc) {
    triggerSceneGaze(EMY_GAZE_TARGETS.IMAGE, { holdMs: 1180, intensity: 1.05 });
    return;
  }

  if (activeAssistantImageSrc) {
    triggerSceneGaze(EMY_GAZE_TARGETS.IMAGE, { holdMs: 960, intensity: 0.95 });
    return;
  }

  if (sceneHasReplyOptions || sceneMobileCompactContextPanelActive || activeSceneSparkSelectionLocked) {
    triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, {
      holdMs: activeAssistantMode === 'insight' ? 1120 : 920,
      intensity: activeAssistantMode === 'insight' ? 0.82 : 1,
    });
  }
}, [
  activeAssistantImageSrc,
  activeAssistantMode,
  activeAssistantSequenceKey,
  activeSceneSparkSelectionLocked,
  sceneHasReplyOptions,
  sceneIsMobileLayout,
  sceneMobileAnalyzingMediaSrc,
  sceneMobileCompactContextPanelActive,
  triggerSceneGaze,
  verticalScreen,
]);

useEffect(() => {
  if (!sceneSparkContextInputMode) return;

  triggerSceneGaze(EMY_GAZE_TARGETS.INPUT, { holdMs: 1180, intensity: 0.95 });
}, [sceneSparkContextInputMode, triggerSceneGaze]);

const shouldShowActiveSceneSparkControls = Boolean(
  activeConversationTurns.length > 0 &&
    activeAssistantMessage &&
    activeAssistantMode === 'sparks' &&
    (activeSceneSparkSelectionLocked || revealedActiveAssistantOptions.length > 0)
);
const ensureActiveSceneSparkSelection = () => {
  if (!revealedActiveAssistantOptions.length) {
    showConversationTitleToast('Escolha uma resposta', 'A Emy precisa de uma opção para refinar');
    return null;
  }

  const index = selectedActiveSceneSparkIndex >= 0 ? selectedActiveSceneSparkIndex : 0;
  const option = revealedActiveAssistantOptions[index];

  if (!option?.text) {
    showConversationTitleToast('Escolha uma resposta', 'A Emy precisa de uma opção para refinar');
    return null;
  }

  if (selectedActiveSceneSparkIndex < 0) {
    setSelectedSceneSparkIndex(index);
    setSceneSparkActionMarks((current) => ({
      ...current,
      [index]: current[index] || { type: 'selected', label: 'Selecionada' },
    }));
  }

  return { index, option };
};
const handleSelectActiveSceneSparkOption = (index) => {
  const option = revealedActiveAssistantOptions[index];

  if (!option?.text) return;

  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 980, intensity: 1 });
  setSelectedSceneSparkIndex(index);
  setShowActiveResponseTonePanel(true);
  setShowActiveResponseActionPanel(false);
  setShowSceneSparksContextPanel(false);
  setSceneSparksContextText('');
  setSceneSparksContextAppliedText('');
  setSceneSparksContextPulseActive(false);
  setSceneSparkActionMarks((current) => ({
    ...current,
    [index]: current[index] || { type: 'selected', label: 'Selecionada' },
  }));
};
const handleBackActiveSceneSparkSelection = () => {
  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 760, intensity: 0.82 });
  setSelectedSceneSparkIndex(null);
  setShowActiveResponseTonePanel(false);
  setShowActiveResponseActionPanel(false);
  setShowSceneSparksContextPanel(false);
  setSceneSparksContextText('');
  setSceneSparksContextAppliedText('');
  setSceneSparksContextPulseActive(false);
};
const handleToggleActiveSceneRefinePanel = () => {
  if (!ensureActiveSceneSparkSelection()) return;
  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 880, intensity: 0.92 });
  setShowActiveResponseActionPanel(false);
  setShowSceneSparksContextPanel(false);
  setSceneSparksContextText('');
  setShowActiveResponseTonePanel((value) => !value);
};
const handleToggleActiveResponseActionPanel = () => {
  triggerSceneGaze(
    sceneEmyFocusActive ? EMY_GAZE_TARGETS.INPUT : EMY_GAZE_TARGETS.RIGHT_PANEL,
    { holdMs: 900, intensity: 0.92 }
  );

  const nextOpen = !showActiveResponseActionPanel;
  setShowActiveResponseActionPanel(nextOpen);
  setShowActiveResponseTonePanel(false);
  setShowSceneSparksContextPanel(false);
  setSceneSparksContextText('');

  if (nextOpen) {
    setPendingSceneActionFlow(null);
  }
};
const handleBackActiveResponseActionPanel = () => {
  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 760, intensity: 0.82 });

  if (pendingSceneActionFlow) {
    handleSceneFlowBack();
    return;
  }

  setShowActiveResponseActionPanel(false);
};
const handleSceneActiveResponseActionClick = (action) => {
  const actionId = String(action?.id || '').toLowerCase();
  const opensFollowUpStep =
    (!pendingSceneActionFlow &&
      emyMode === 'sparks' &&
      ['reply_message', 'instagram', 'default_start', 'default_flirt', 'default_continue'].includes(actionId)) ||
    pendingSceneActionFlow?.step === 'instagram_action';

  handleSceneFlowActionClick(action);

  if (!opensFollowUpStep) {
    setShowActiveResponseActionPanel(false);
  }
};
const handleRefineActiveSceneSparkOption = (tone) => {
  const selection = ensureActiveSceneSparkSelection();
  if (!selection) return;

  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 940, intensity: 1 });
  const toneLabel = tone.shortLabel || tone.label || 'Natural';
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('emy:scene-refinement-selected', {
      detail: {
        id: tone.id,
        label: toneLabel,
        optionIndex: selection.index,
      },
    }));
  }

  setShowActiveResponseTonePanel(false);
  setShowActiveResponseActionPanel(false);
  setSceneSparkActionMarks((current) => ({
    ...current,
    [selection.index]: { type: 'tone', label: `Resposta + ${toneLabel}`, toneLabel },
  }));
  handleBubbleAction?.({
    type: 'refine',
    baseMessage: selection.option.text,
    selectedOptionText: selection.option.text,
    selectedOptionLabel: selection.option.tag || `Opcao ${selection.index + 1}`,
    refinementLabel: tone.label,
    refinementTone: tone.id,
    text: selection.option.text,
    option: selection.option,
    message: activeAssistantMessage,
    parentMessageId: activeAssistantMessage?.id,
    rootActionType: activeAssistantMessage?.rootActionType,
    rootActionLabel: activeAssistantMessage?.rootActionLabel,
    rootStyleLabel: activeAssistantMessage?.rootStyleLabel,
    rootUserIntent: activeAssistantMessage?.rootUserIntent,
    rootSourceMessage: activeAssistantMessage?.rootSourceMessage,
    sourceUserMessage: activeAssistantMessage?.sourceUserMessage,
    style: tone,
  });
};
const handleShareActiveSceneSparkOption = () => {
  const selection = ensureActiveSceneSparkSelection();
  if (!selection) return;

  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 760, intensity: 0.82 });
  setShowActiveResponseActionPanel(false);
  void handleShareSceneSparkOption({
    option: selection.option,
    index: selection.index,
    message: activeAssistantMessage,
  });
};
const handleSceneSideCardClick = (card) => {
  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 900, intensity: 0.95 });

  const cardVisibleText = getSceneActionVisibleText(card.rawAction || card, card.mode || activeAssistantMode);
  const cardInternalPrompt = getSceneActionInternalPrompt(card.rawAction || card, cardVisibleText);
  const isContextCard = card.actionType === 'add_context' ||
    normalizeSceneActionText(`${card.id || ''} ${card.title || ''}`).includes('context');

  if (isContextCard) {
    setPendingContextRequest({
      suggestion: {
        id: card.id,
        title: card.title,
        subtitle: card.subtitle,
        mode: card.mode || activeAssistantMode,
        visibleText: cardVisibleText,
        userVisibleText: cardVisibleText,
        displayText: cardVisibleText,
        prompt: cardInternalPrompt,
        internalPrompt: cardInternalPrompt,
      },
      choice: {
        id: `${card.id}_context`,
        label: 'Contexto',
        visibleText: cardVisibleText,
        userVisibleText: cardVisibleText,
        displayText: cardVisibleText,
        internalPrompt: cardInternalPrompt,
        actionPrompt: cardInternalPrompt,
        contextPlaceholder: 'Conte o contexto para a Emy analisar...',
      },
    });
    setSparksInputActive(true);
    setForceOpenTextKey((value) => value + 1);
    return;
  }

  if (card.mode === 'insight') {
    handleBubbleAction?.({
      type: 'insight_action',
      insightAction: {
        ...(card.rawAction || {}),
        id: card.rawAction?.id || card.id,
        label: card.rawAction?.label || card.title,
        visibleText: cardVisibleText,
        userVisibleText: cardVisibleText,
        internalPrompt: cardInternalPrompt,
        prompt: cardInternalPrompt,
        mode: 'insight',
      },
      message: activeAssistantMessage,
    });
    return;
  }

  sendToEmy(cardVisibleText, null, {
    overrideMode: 'mind',
    payloadExtras: {
      ...emyPersonalizationExtras,
      featureAction: 'mind_scene_card',
      actionId: card.id,
      actionLabel: card.title,
      actionTitle: card.title,
      actionSubtitle: card.subtitle,
      visibleText: cardVisibleText,
      userVisibleText: cardVisibleText,
      message: cardInternalPrompt,
      internalPrompt: cardInternalPrompt,
      prompt: cardInternalPrompt,
      activeEmy: 'mind',
      selectedEmy: 'mind',
      currentPersona: 'mind',
      personaId: 'mind',
      forceResponseMode: 'mind',
    },
  });
};
const handleOpenSceneSparksContextPanel = () => {
  const selection = ensureActiveSceneSparkSelection();
  if (!selection) return;

  triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 920, intensity: 1 });

  if (sceneIsMobileLayout) {
    const nextOpen = !showSceneSparksContextPanel;

    setPendingContextRequest(null);
    setPendingWelcomeContextAction(null);
    setPendingSceneActionFlow(null);
    setShowActiveResponseActionPanel(false);
    setShowActiveResponseTonePanel(true);
    setSceneSparksContextAppliedText('');
    setSceneSparksContextPulseActive(false);
    setSelectedSceneSparkIndex(selection.index);
    setShowSceneSparksContextPanel(nextOpen);

    if (nextOpen) {
      setSceneSparksContextText('');
      setSparksInputActive(true);
      setForceOpenTextKey((value) => value + 1);
    } else {
      setSceneSparksContextText('');
      setSparksInputActive(false);
    }

    return;
  }

  setShowActiveResponseTonePanel(false);
  setShowSceneSparksContextPanel((value) => !value);
};
const handleApplySceneSparksContext = (contextOverride = '') => {
  const contextText = String(contextOverride || sceneSparksContextText || '').trim();

  if (!contextText) {
    showConversationTitleToast('Contexto vazio', 'Conta um detalhe para a Emy usar');
    return;
  }

  const fallbackActionLabel = String(
    activeAssistantMessage?.rootActionLabel ||
      activeAssistantMessage?.actionLabel ||
      activeAssistantMessage?.originalActionLabel ||
      'Melhorar respostas'
  ).trim();
  const fallbackActionPrompt = String(
    activeAssistantMessage?.rootUserIntent ||
      activeAssistantMessage?.sourceUserMessage ||
      activeAssistantMessage?.rootSourceMessage ||
      activeAssistantMessage?.content ||
      'Gere novas respostas usando o contexto adicional.'
  ).trim();
  const selection = selectedActiveSceneSparkIndex >= 0 && selectedActiveSceneSparkOption
    ? { index: selectedActiveSceneSparkIndex, option: selectedActiveSceneSparkOption }
    : ensureActiveSceneSparkSelection();
  const selectedResponseText = String(selection?.option?.text || '').trim();
  const selectedContextPrompt = selectedResponseText
    ? `${fallbackActionPrompt}

Resposta selecionada para refinar: "${selectedResponseText}".
Contexto adicional do usuário: "${contextText}".
Gere novas opções mantendo a intenção da resposta selecionada e aplicando esse contexto.`
    : fallbackActionPrompt;
  const sceneContextAction =
    lastSceneGeneratedAction?.suggestion && lastSceneGeneratedAction?.choice
      ? lastSceneGeneratedAction
      : activeAssistantMessage
        ? {
            suggestion: {
              id: activeAssistantMessage?.rootActionType || activeAssistantMessage?.actionType || 'scene_sparks_context',
              title: fallbackActionLabel,
              subtitle: activeAssistantMessage?.rootStyleLabel || activeAssistantMessage?.styleLabel || '',
              mode: 'sparks',
              prompt: selectedContextPrompt,
              topicId: activeAssistantMessage?.topicId || activeAssistantMessage?.rootActionType || 'sparks',
              topicLabel: fallbackActionLabel,
            },
            choice: {
              id: `${activeAssistantMessage?.id || 'scene_sparks'}_context`,
              label: 'Contexto',
              actionPrompt: selectedContextPrompt,
              internalPrompt: selectedContextPrompt,
              forceGenerateOptions: true,
              contextOnly: true,
            },
          }
        : null;

  if (!sceneContextAction?.suggestion || !sceneContextAction?.choice) {
    showConversationTitleToast('Contexto indisponível', 'Gere respostas primeiro');
    return;
  }

  handleAdaptiveSparksSuggestionClick(
    {
      ...sceneContextAction.suggestion,
      prompt: selectedContextPrompt,
      adaptivePrompt: selectedContextPrompt,
    },
    {
      ...sceneContextAction.choice,
      contextOnly: true,
      label: 'Contexto',
      actionPrompt: selectedContextPrompt,
      internalPrompt: selectedContextPrompt,
      selectedOptionText: selectedResponseText,
      baseMessage: selectedResponseText,
      suppressVisibleUserMessage: sceneIsMobileLayout && Boolean(selectedResponseText),
      timelineEvents: sceneIsMobileLayout && selectedResponseText
        ? [{ type: 'context', label: 'Contexto aplicado' }]
        : [],
      contextMode: 'with_context',
      withoutContext: false,
      noCustomContext: false,
      noUserContext: false,
      customContext: contextText,
      manualContext: contextText,
      temporaryContext: contextText,
      contextText,
      contextPlaceholder: 'Ex: é meu chefe e eu já pedi isso ontem...',
    },
    contextText
  );
  setShowSceneSparksContextPanel(false);
  setSceneSparksContextText('');
  setSparksInputActive(false);

  if (sceneIsMobileLayout && selectedResponseText) {
    setSceneSparksContextAppliedText(contextText);
    setSceneSparksContextPulseActive(true);

    if (sceneSparksContextPulseTimeoutRef.current) {
      clearTimeout(sceneSparksContextPulseTimeoutRef.current);
    }

    sceneSparksContextPulseTimeoutRef.current = setTimeout(() => {
      setSceneSparksContextPulseActive(false);
      sceneSparksContextPulseTimeoutRef.current = null;
    }, 320);
  } else {
    setSelectedSceneSparkIndex(null);
  }
};

useEffect(() => {
  if (sceneSparksContextPulseTimeoutRef.current) {
    clearTimeout(sceneSparksContextPulseTimeoutRef.current);
    sceneSparksContextPulseTimeoutRef.current = null;
  }

  setSelectedSceneSparkIndex(null);
  setShowActiveResponseTonePanel(false);
  setShowSceneSparksContextPanel(false);
  setSceneSparksContextText('');
  setSceneSparksContextAppliedText('');
  setSceneSparksContextPulseActive(false);
}, [activeAssistantSequenceKey]);

const chatContentStyle = isEmptyChatState
  ? {
      minHeight: sceneIsMobileLayout
        ? `calc(${stableSceneHeightPx}px - var(--emy-safe-top) - ${emptyBottomOffset}px)`
        : `calc(100dvh - var(--emy-safe-top) - ${emptyBottomOffset}px)`,
      paddingTop: isFullChatView ? 'calc(var(--emy-safe-top) + 106px)' : 'calc(var(--emy-safe-top) + 112px)',
      paddingBottom: emptyBottomOffset,
      display: 'flex',
      alignItems: 'center',
      justifyContent: isFullChatView ? 'center' : 'flex-start',
      boxSizing: 'border-box',
    }
  : {
      paddingTop: isFullChatView ? 'calc(var(--emy-safe-top) + 22px)' : 'calc(var(--emy-safe-top) + 56px)',
      paddingBottom: 0,
    };
return (
    <div
      data-emy-home-view={homeView}
      data-emy-feed-swipe-surface="true"
      onTouchStart={handleChatTouchStart}
      onTouchMove={handleChatTouchMove}
      onTouchEnd={handleChatTouchEnd}
      onTouchCancel={handleChatTouchEnd}
      className="relative w-full flex flex-col overflow-hidden"
      style={{
        position: sceneIsMobileLayout ? 'fixed' : 'relative',
        top: sceneIsMobileLayout ? 0 : undefined,
        left: sceneIsMobileLayout ? 0 : undefined,
        right: sceneIsMobileLayout ? 0 : undefined,
        height: sceneIsMobileLayout ? `${stableSceneHeightPx}px` : '100dvh',
        minHeight: sceneIsMobileLayout ? `${stableSceneHeightPx}px` : '100dvh',
        backgroundColor: '#080A0F',
        overflow: 'clip',
        transition: 'background-color 220ms ease',
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        style={{
          zIndex: 0,
          opacity: isFullChatView && sceneIsMobileLayout ? 0 : 1,
          transition: 'opacity 160ms ease',
          isolation: 'isolate',
          contain: sceneIsMobileLayout ? 'layout paint' : undefined,
          willChange: sceneIsMobileLayout ? 'transform, opacity' : undefined,
          transform: sceneIsMobileLayout ? 'translateZ(0)' : undefined,
        }}
      >
        <EmyDynamicDayBackground
          daySnapshot={emyDaySnapshot}
          reducedMotion={sceneShouldReduceMotion}
          variant={sceneIsMobileLayout ? 'mobile' : 'desktop'}
          stableHeight={sceneIsMobileLayout ? visibleViewportHeight : undefined}
        />

        <div
          className="absolute left-0 top-0 w-full md:hidden"
          style={{
            // Keep the room stack tied to the pre-keyboard viewport so the old
            // history room never slides into view when Android opens the IME.
            height: `${Math.max(1, visibleViewportHeight) * 2}px`,
            zIndex: 2,
            transform: sceneHistoryStackTransform,
            transition: sceneHistoryDragging
              ? 'none'
              : sceneHistoryPullOffset === 0
              ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none',
            willChange: sceneHistoryDragging ? 'transform' : undefined,
          }}
        >
          <div
            className="absolute left-0 flex w-full flex-col overflow-hidden"
            data-emy-room-frame="true"
            data-emy-room-period={emyDayState}
            style={{
              top: `${Math.max(1, visibleViewportHeight)}px`,
              height: `${Math.max(1, visibleViewportHeight)}px`,
            }}
          >
            <div
              data-emy-room-artwork="true"
              style={{
                // Fit the complete source width; never crop curtains or stretch windows.
                flex: '0 0 auto',
                width: '100%',
                aspectRatio: '551 / 941',
                backgroundImage: `url(${emySceneBackground})`,
                backgroundSize: '100% auto',
                backgroundPosition: 'center top',
                backgroundRepeat: 'no-repeat',
              }}
            />
            <div
              data-emy-room-floor="true"
              style={{
                // Fill tall phones below the artwork, without covering transparent windows.
                flex: '1 1 auto',
                minHeight: 0,
                width: '100%',
                backgroundColor: '#332219',
                backgroundImage: `linear-gradient(180deg, transparent, rgba(0,0,0,0.30)), url(${EMY_SCENE_ROOM_FLOORS[emyDayState] || EMY_SCENE_ROOM_FLOORS.afternoon})`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            />
          </div>
        </div>

        <div
          className="absolute left-0 top-0 hidden w-full md:block"
          style={{
            height: '200dvh',
            zIndex: 2,
            transform: sceneHistoryStackTransform,
            transition: sceneHistoryDragging
              ? 'none'
              : sceneHistoryPullOffset === 0
              ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none',
            willChange: 'transform',
          }}
        >
          <div
            className="absolute left-0 top-[100dvh] h-[100dvh] w-full"
            style={{
              backgroundImage: `url(${emyDesktopSceneBackground})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center bottom',
              filter: 'none',
            }}
          />
        </div>
      </div>

      {SHOW_EMY_SCENE_CHARACTER && !desktopMascotOpen && (
        <div
        className="absolute inset-0 pointer-events-none"
        style={{
          zIndex: 1,
          opacity: sceneCharacterOpacity,
          transform: sceneCharacterTransform,
          transition: sceneHistoryDragging || sceneHistoryExiting
            ? 'none'
            : 'opacity 220ms ease, transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
          // Keep the composite layer alive on mobile so closing the keyboard
          // does not tear down/re-rasterize all character PNG layers.
          willChange: sceneIsMobileLayout ? 'transform, opacity' : (sceneHistoryDragging ? 'transform, opacity' : undefined),
          contain: sceneIsMobileLayout ? 'layout paint' : undefined,
          transformStyle: sceneIsMobileLayout ? 'preserve-3d' : undefined,
        }}
      >
          <div className="relative mx-auto h-full w-full max-w-[760px]">
            <div
              className="absolute inset-0"
              data-emy-chat-layout={sceneCharacterLayout.mode}
              data-scene-area-bound="upper"
              ref={sceneAreaUpperRef}
              onContextMenu={sceneIsMobileLayout && verticalScreen === 'scene' ? (e) => e.preventDefault() : undefined}
              style={{
                userSelect: sceneIsMobileLayout && verticalScreen === 'scene' ? 'none' : undefined,
                WebkitUserSelect: sceneIsMobileLayout && verticalScreen === 'scene' ? 'none' : undefined,
                WebkitTouchCallout: sceneIsMobileLayout && verticalScreen === 'scene' ? 'none' : undefined,
                transform: sceneCharacterLayout.transform,
                transformOrigin: 'center bottom',
                transition: sceneHistoryDragging || sceneHistoryExiting ? 'none' : sceneChatLayoutTransition,
                willChange: sceneHasRightContextPanel ? 'transform' : undefined,
              }}
            >
              {sceneEmyBoredSleeping && (
                <div
                  className="pointer-events-none absolute select-none"
                  aria-hidden="true"
                  style={{
                    left: sceneIsMobileLayout ? '66%' : '62%',
                    top: sceneIsMobileLayout ? '43%' : '39%',
                    width: sceneIsMobileLayout ? 88 : 96,
                    height: 92,
                    zIndex: 20,
                  }}
                >
                  {[
                    { text: 'z', left: 2, top: 56, size: 18, delay: '0s' },
                    { text: 'Z', left: 24, top: 34, size: 25, delay: '.35s' },
                    { text: 'Z', left: 52, top: 4, size: 34, delay: '.7s' },
                  ].map((item, index) => (
                    <span
                      key={index}
                      style={{
                        position: 'absolute',
                        left: item.left,
                        top: item.top,
                        fontSize: item.size,
                        lineHeight: 1,
                        fontWeight: 800,
                        color: 'rgba(186, 218, 255, .98)',
                        textShadow: '0 0 7px rgba(91,160,255,.95), 0 0 16px rgba(91,160,255,.55)',
                        animation: `emyBoredSleepZ 1.8s ${item.delay} ease-in-out infinite`,
                      }}
                    >
                      {item.text}
                    </span>
                  ))}
                </div>
              )}
              <EmyLive2DCharacter
                speaking={emySceneSpeaking}
                emyMode={emyMode}
                poseState={emyScenePoseState}
                visualState={emySceneVisualState}
                boredSleeping={sceneEmyBoredSleeping}
                audioElement={emyVoiceAudio}
                bodyInteractEnabled={
                  canUseSceneEmyFocus &&
                  !sceneUiOverlayOpen &&
                  !sceneHistoryDragging &&
                  sceneHistoryRevealProgress <= 0.001
                }
                onBodyInteract={handleSceneEmyBodyInteract}
                externalLookTarget={emySceneLookTarget}
                onMobileEyeTrackingChange={setIsMobileEyeTrackingActive}
                onMobileEyeTrackingMove={handleMobileEyeTrackingMove}
                bodyInteractConsumedRef={{ current: false }}
                style={{
                  left: '50%',
                  bottom: sceneCharacterLayout.bottom,
                  width: sceneCharacterLayout.width,
                  height: sceneCharacterLayout.height,
                  transform: 'translateX(-50%)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            isFullChatView && sceneIsMobileLayout
              ? 'linear-gradient(180deg, rgba(11,13,18,0.96) 0%, rgba(8,10,15,0.98) 54%, rgba(6,8,12,1) 100%), radial-gradient(ellipse at 50% 0%, rgba(122,62,255,0.055) 0%, transparent 46%)'
              : 'transparent',
          zIndex: 0,
          opacity: isFullChatView && sceneIsMobileLayout ? 1 : 0,
          transition: 'background 220ms ease, opacity 160ms ease',
        }}
      />

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          zIndex: 0,
          opacity: 0,
          background:
            'linear-gradient(180deg, rgba(6,8,12,1) 0%, rgba(8,10,15,0.94) 42%, rgba(11,13,18,0.56) 74%, rgba(11,13,18,0.22) 100%), radial-gradient(ellipse at 50% 0%, rgba(122,62,255,0.055) 0%, transparent 46%)',
          transition: 'opacity 160ms ease',
        }}
      />

      <div
        className="relative z-10 h-full w-full max-w-[760px] mx-auto overflow-hidden"
        onPointerDownCapture={handleSceneBodyPointerDownCapture}
        style={{
          background: 'transparent',
          boxShadow: 'none',
        }}
      >

        <AnimatePresence>
  {titleToast && (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{
        duration: 0.22,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="absolute left-0 right-0 z-40 flex justify-center px-4"
      style={{
        top: 'calc(var(--emy-safe-top) + 88px)',
        pointerEvents: 'none',
      }}
    >
      <div
        className="inline-flex max-w-[92vw] items-center gap-1.5 rounded-full px-3 py-1.5"
        style={{
          background: 'rgba(11,13,18,0.74)',
          border: '1px solid rgba(255,255,255,0.075)',
          boxShadow: '0 10px 26px rgba(0,0,0,0.26)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <span
          className="text-[10.5px] font-semibold whitespace-nowrap"
          style={{ color: 'rgba(196,181,253,0.78)' }}
        >
          {titleToast.label}
        </span>

        <span
          className="text-[10px]"
          style={{ color: 'rgba(212,175,55,0.65)' }}
        >
          ·
        </span>

        <span
          className="truncate text-[11px] font-semibold"
          style={{
            maxWidth: '210px',
            color: 'rgba(245,247,251,0.88)',
          }}
        >
          {titleToast.title}
        </span>
      </div>
    </motion.div>
  )}
</AnimatePresence>

      <AnimatePresence>
        {memoryLearnedToast && <MemoryLearnedToast data={memoryLearnedToast} />}
      </AnimatePresence>

      <SideMenu
        isOpen={menuOpen}
        onOpen={openMenuWithGaze}
        onClose={() => setMenuOpen(false)}
        onNewChat={handleNewChat}
        onChangePassword={() => {}}
        conversations={sideMenuConversations}
        projects={projects}
        activeProjectId={null}
        currentConvId={currentConvIdState}
        messagesToday={safeUsedToday}
        dailyLimit={currentDailyLimit}
        resetCountdown={dailyResetCountdown}
      />

      <div
  ref={scrollContainerRef}
  data-emy-feed-swipe-surface="true"
  onTouchStart={handleChatTouchStart}
  onTouchMove={handleChatTouchMove}
  onTouchEnd={handleChatTouchEnd}
  onTouchCancel={handleChatTouchEnd}
  className="absolute left-0 right-0 top-0 overflow-y-auto hide-scrollbar"
  style={{
    zIndex: 18,
    height: sceneIsMobileLayout ? `${stableSceneHeightPx}px` : '100dvh',
    background: sceneIsMobileLayout
      ? 'linear-gradient(180deg, rgba(8,10,15,0.99) 0%, rgba(10,12,18,0.995) 100%)'
      : 'transparent',
    transform: verticalScreen === 'history' ? 'translate3d(0, 0, 0)' : 'translate3d(0, -104%, 0)',
    transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
    paddingBottom: 0,
    overflowX: 'hidden',
    overflowY: 'auto',
    touchAction: 'pan-y',
    overscrollBehavior: 'contain',
    clipPath: 'inset(0 0 0 0)',
    boxShadow: verticalScreen === 'history' && sceneIsMobileLayout ? '0 24px 80px rgba(0,0,0,0.48)' : 'none',
  }}
>
        <div
          style={{
            height: isEmptyChatState ? 0 : `calc(${scrollTopSpacer}px + var(--emy-safe-top))`,
          }}
        />

        <div
          ref={scrollContentRef}
          className="relative mx-auto w-full max-w-[760px] px-4 pb-4"
          style={{
            ...chatContentStyle,
            marginLeft: isSceneView ? 'auto' : undefined,
            marginRight: isSceneView ? 0 : undefined,
          }}
        >
        {hasFullChatMessages && (
          <ConversationTitleHeader
            currentTitle={currentTitle}
            onEditClick={openTitleEditor}
            targetGender={targetGender}
            relationshipType={relationshipType}
            messageCount={messages.length}
            hasVisibleOptions={hasVisibleSparksOptions}
            titleIsGeneric={currentTitleIsGeneric}
            creationChips={creationSummaryChips}
            usageChip={
              <DailyUsageChip
                plan={currentPlan}
                usedToday={safeUsedToday}
                dailyLimit={currentDailyLimit}
                resetCountdown={dailyResetCountdown}
                credits={user?.credits || 0}
              />
            }
            onProfileClick={() => {
              window.dispatchEvent(new CustomEvent('emy:open-conversation-profile'));
            }}
          />
        )}
          {fullChatMessages.length > 0 && (
            <>
              {fullChatMessages.map((msg, i) => {
                const isLatestMessage = i === fullChatMessages.length - 1 && msg?.role === 'assistant';
                const isGatedLatestSparks = isLatestMessage && shouldGateLatestSparksPresentation;
                if (isGatedLatestSparks) return null;

                if (msg?.sparkActionLog) {
                  return (
                    <CreationTimelineEvent
                      key={msg?.id || `creation-event-${i}`}
                      message={msg}
                    />
                  );
                }

                return (
                  <ChatBubble
                    key={msg?.id || i}
                    message={msg}
                    index={i}
                    onAction={handleBubbleAction}
                    isLatest={isLatestMessage}
                    sceneMode={false}
                    hideSparksOptions={false}
                    fullChatMode={true}
                    conversationId={currentConvIdState || currentConvId || null}
                    voiceSync={
                      isLatestMessage
                        ? {
                            started: sceneVoiceStartedKey === activeAssistantSequenceKey,
                            progress: sceneVoiceStartedKey === activeAssistantSequenceKey ? sceneVoiceProgress : null,
                          }
                        : null
                    }
                  />
                );
              })}

{/* Acompanhamento agora fica manual no botão "Acompanhar" da última resposta.
    Isso evita um card extra aparecendo solto no meio do chat. */}

<AnimatePresence>
  {isWaitingFirstSparksReply && <SparksFirstThinkingIndicator />}
</AnimatePresence>

<AnimatePresence>
  {isTyping && emyMode !== 'sparks' && !sparksSessionActive && (
    <PremiumThinkingIndicator mode={emyMode} />
  )}
</AnimatePresence>
            </>
          )}

          <div
            style={{
              height: bottomSpacerHeight,
              flexShrink: 0,
            }}
          />

<div ref={scrollAnchorRef} style={{ height: 1, flexShrink: 0 }} />
        </div>
      </div>




      {!isEditingTitle ? null : (
        <TitleEditModal isOpen={isEditingTitle} currentValue={editingTitleValue} onValueChange={setEditingTitleValue} onSave={saveEditedTitle} onClose={() => { setIsEditingTitle(false); setEditingTitleValue(''); }} />
      )}

      <ProjectPickerSheet
        open={projectPickerOpen}
        projects={projects}
        currentConversationId={currentConvIdState}
        currentTitle={currentTitle}
        draftName={projectDraftName}
        onDraftNameChange={setProjectDraftName}
        loading={projectActionLoading}
        onClose={() => {
          if (projectActionLoading) return;
          setProjectPickerOpen(false);
          setProjectDraftName('');
        }}
        onAddToProject={handleAddConversationToProject}
        onCreateProject={handleCreateProjectWithConversation}
      />

      <CheckInSheet
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        onSelect={handleCheckInSelect}
      />

      <TimelineSheet
        open={timelineOpen}
        onClose={() => setTimelineOpen(false)}
        items={conversationTimeline}
      />

      <BeforeSendSheet
        open={beforeSendOpen}
        value={beforeSendText}
        onChange={setBeforeSendText}
        onClose={() => {
          setBeforeSendOpen(false);
          setBeforeSendText('');
        }}
        onSubmit={handleBeforeSendSubmit}
      />

      <SituationsSheet
        open={situationsOpen}
        onClose={() => setSituationsOpen(false)}
        onSelect={handleSituationSelect}
      />

      <DeluxePlanSheet
        open={deluxePlanOpen}
        currentPlan={currentPlan}
        onClose={() => setDeluxePlanOpen(false)}
        onGenerate={handleDeluxePlanGenerate}
      />

      <LimitReachedModal
        isOpen={usageInputBlocked && limitModalOpen}
        onClose={() => setLimitModalOpen(false)}
        onOpenSubscription={() => setSubscriptionOpen(true)}
        onBuyCredits={() => setSubscriptionOpen(true)}
        credits={user?.credits || 0}
        plan={currentPlan}
        messagesToday={safeUsedToday}
        dailyLimit={currentDailyLimit}
        resetCountdown={dailyResetCountdown}
        onUseCredits={() => {
          const pending = pendingCreditMessageRef.current;

          setLimitModalOpen(false);

          if (!pending) return;

          pendingCreditMessageRef.current = null;

          setTimeout(() => {
            sendToEmy(pending.userText, pending.imageData, {
              ...pending.extraOptions,
              forceUseCredits: true,
            });
          }, 80);
        }}
      />

      <SubscriptionOverlay
        isOpen={subscriptionOpen}
        onClose={() => setSubscriptionOpen(false)}
        user={user}
      />

      <div
        className="absolute top-0 left-0 right-0 z-20 px-4 pb-0 overflow-visible"
        style={{
          // Mantém o blur só na faixa do topo.
          // O ChatHeader pode passar da área, mas o degradê não desce junto.
          height: 'calc(var(--emy-safe-top) + 20px)',
          paddingTop: 'calc(var(--emy-safe-top) + 8px)',
          background:
            isFullChatView
              ? 'linear-gradient(180deg, rgba(8,10,15,0.88) 0%, rgba(8,10,15,0.56) 58%, rgba(8,10,15,0.00) 100%)'
              : 'linear-gradient(180deg, rgba(11,13,18,0.62) 0%, rgba(11,13,18,0.34) 52%, rgba(11,13,18,0.00) 100%)',
        }}
      >
        <div className="mx-auto w-full max-w-[680px] lg:max-w-none">
        <ChatHeader
          onMenuOpen={openMenuWithGaze}
          topMenuExpanded={topMenuExpanded}
          onAction={handleHeaderAction}
          messages={messages}
          isTyping={isTyping}
          emyMode={emyMode}
          onFeatureAction={handleFeatureAction}
          currentPlan={currentPlan}
          onEmyModeChange={handleEmyModeChange}
          targetGender={targetGender}
          onTargetGenderChange={handleTargetGenderChange}
          relationshipType={relationshipType}
          onRelationshipTypeChange={handleRelationshipTypeChange}
        />
        </div>
      </div>

      <div
        className="absolute left-0 right-0 z-30 pointer-events-none"
        style={{ top: 'calc(var(--emy-safe-top) + 104px)' }}
      >
        <AnimatePresence>
          {anxietyNudge && (
            <AnxietyNudge
              onUse={() => {
                appendFeatureItem(user, 'anxiety_guards', {
                  title: 'Impulso evitado',
                  text: anxietyNudge.text,
                  type: 'anxiety_guard',
                  conversationId: currentConvIdState || null,
                }, 120);
                setAnxietyNudge(null);
                sendToEmy(
                  `Estou ansioso com isso: ${anxietyNudge.text}. Me ajuda a não agir por impulso e a escolher o melhor próximo passo.`,
                  null,
                  {
                    overrideMode: 'mind',
                    payloadExtras: {
                      ...emyPersonalizationExtras,
                      featureAction: 'anxiety_guard',
                      anxietyDetected: true,
                    },
                  }
                );
              }}
              onClose={() => setAnxietyNudge(null)}
            />
          )}
        </AnimatePresence>
      </div>


      <AnimatePresence>
        {shouldShowSmartMemoryNudge && (
          <MemorySmartNudge
            memory={smartMemoryCandidate}
            onUse={activateSuggestedMemory}
            onSkip={() => {
              markMemoryNudgeSeen(smartMemoryCandidate);
              setDismissedMemoryNudge(true);
            }}
            onNext={() => {
              markMemoryNudgeSeen(smartMemoryCandidate);
              setDismissedMemoryNudge(false);
              setMemoryNudgeIndex((value) => value + 1);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {shouldShowEvolutionNudge && (
          <EvolutionNudge
            insight={evolutionInsight}
            onOpen={() => {
              setDismissedEvolutionKey(evolutionNudgeKey);
              handleFeatureAction('evolution');
            }}
            onClose={() => setDismissedEvolutionKey(evolutionNudgeKey)}
          />
        )}
      </AnimatePresence>

      <ChatBottomOverlay showCreditWarning={false} creditWarning="" emyMode={emyMode} sparksInputActive={sparksInputActive} sparksSessionActive={sparksSessionActive} />

      <AnimatePresence>
        {sceneHistorySurfaceVisible && (
          <div
            key="scene-expanded-history"
            className="absolute left-0 right-0 z-[19] mx-auto w-full max-w-[760px]"
            onPointerDown={handleSceneHistorySurfacePress}
            onTouchStart={handleSceneHistoryTouchStart}
            onTouchMove={handleSceneHistoryTouchMove}
            onTouchEnd={handleSceneHistoryTouchEnd}
            onTouchCancel={handleSceneHistoryTouchEnd}
            style={{
              top: 0,
              bottom: 0,
              background: sceneIsMobileLayout
                ? 'linear-gradient(180deg, rgba(5,7,15,0.06), rgba(5,7,15,0.18))'
                : 'transparent',
              opacity: sceneHistorySurfaceOpacity,
              pointerEvents: sceneHistoryExpanded ? 'auto' : 'none',
              transform: sceneHistorySurfaceTransform,
              transition: sceneHistoryDragging
                ? 'none'
                : 'opacity 220ms ease, transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: sceneHistoryDragging ? 'transform, opacity' : undefined,
            }}
          >
            <div
              ref={sceneExpandedHistoryRef}
              className="relative z-[1] flex h-full flex-col overflow-y-auto hide-scrollbar px-5"
              style={{
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                paddingTop: 'calc(var(--emy-safe-top) + 112px)',
                paddingBottom: `calc(${bottomBarHeight}px + var(--emy-safe-bottom) + 58px)`,
                WebkitMaskImage: sceneHistoryExpanded || sceneHistoryExiting
                  ? `linear-gradient(180deg, transparent 0, transparent calc(var(--emy-safe-top) + 42px), rgba(0,0,0,0.18) calc(var(--emy-safe-top) + 62px), rgba(0,0,0,0.58) calc(var(--emy-safe-top) + 84px), #000 calc(var(--emy-safe-top) + 112px), #000 calc(100% - ${bottomBarHeight + 84}px), rgba(0,0,0,0.72) calc(100% - ${bottomBarHeight + 44}px), rgba(0,0,0,0.24) 100%)`
                  : 'none',
                maskImage: sceneHistoryExpanded || sceneHistoryExiting
                  ? `linear-gradient(180deg, transparent 0, transparent calc(var(--emy-safe-top) + 42px), rgba(0,0,0,0.18) calc(var(--emy-safe-top) + 62px), rgba(0,0,0,0.58) calc(var(--emy-safe-top) + 84px), #000 calc(var(--emy-safe-top) + 112px), #000 calc(100% - ${bottomBarHeight + 84}px), rgba(0,0,0,0.72) calc(100% - ${bottomBarHeight + 44}px), rgba(0,0,0,0.24) 100%)`
                  : 'none',
              }}
            >
              <div
                className={
                  shouldShowSceneExpandedEmptyState
                    ? 'pointer-events-none mx-auto mt-[clamp(48px,8dvh,86px)] w-full max-w-[min(84vw,520px)] px-3 text-center text-[32px] font-black leading-[1.02] sm:text-[38px]'
                    : 'pointer-events-none mx-auto mb-7 w-full max-w-[min(86vw,560px)] px-3 text-center text-[30px] font-black leading-[1.02] sm:text-[36px]'
                }
                style={{
                  color: shouldShowSceneExpandedEmptyState
                    ? 'rgba(250,251,255,0.96)'
                    : sceneExpandedTitleStyle.color,
                  textShadow: shouldShowSceneExpandedEmptyState
                    ? '0 2px 1px rgba(8,10,16,0.34), 0 8px 24px rgba(0,0,0,0.46), 0 0 18px rgba(255,255,255,0.18)'
                    : sceneExpandedTitleStyle.textShadow,
                  WebkitTextStroke: shouldShowSceneExpandedEmptyState
                    ? '0.5px rgba(8,10,16,0.26)'
                    : undefined,
                  overflowWrap: 'break-word',
                  fontWeight: 900,
                }}
              >
                {sceneExpandedDisplayTitle}
              </div>

              <div
                className={
                  shouldShowSceneExpandedEmptyState
                    ? 'mx-auto mt-3 flex w-full max-w-[min(78vw,460px)] flex-col items-center gap-3 text-center'
                    : 'mt-auto flex flex-col justify-end gap-3 pt-8 md:mt-0 md:justify-start md:pt-2'
                }
                data-emy-scene-history-gesture="true"
              >
                {shouldShowSceneExpandedEmptyState ? (
                  <div
                    className="px-1 py-1 text-[15px] font-semibold leading-snug"
                    style={{
                      color: 'rgba(250,251,255,0.86)',
                      textShadow: '0 2px 14px rgba(0,0,0,0.52), 0 0 14px rgba(255,255,255,0.12)',
                      overflowWrap: 'break-word',
                    }}
                  >
                    {sceneEmptyCopy.subtitle}
                  </div>
                ) : sceneHistoryPreviewMessages.map((msg, index) => {
                  const isUserMessage = msg?.role === 'user';
                  const rawText = String(msg?.content || '').trim();
                  const messagePresentationKey = String(
                    msg?.id || msg?.messageId || msg?.created_at || ''
                  );
                  const isCurrentAssistantPresentation =
                    !isUserMessage &&
                    Boolean(currentAssistantPresentationKey) &&
                    messagePresentationKey === currentAssistantPresentationKey;
                  const text = isCurrentAssistantPresentation
                    ? currentAssistantVoiceStarted
                      ? rawText.slice(0, Math.ceil(rawText.length * currentAssistantVoiceProgress))
                      : ''
                    : rawText;

                  if (msg?.sparkActionLog) {
                    return (
                      <CreationTimelineEvent
                        key={msg?.id || `scene-expanded-history-event-${index}`}
                        message={msg}
                        compact
                      />
                    );
                  }

                  const sparkOptions = !isUserMessage && Array.isArray(msg?.options)
                    ? msg.options
                        .map((option) => ({
                          text: getSparksOptionText(option),
                          tag: getSparksOptionTag(option),
                        }))
                        .filter((option) => option.text)
                    : [];
                  const isSparksMessage = !isUserMessage && (
                    msg?.mode === 'sparks' || sparkOptions.length > 0
                  );
                  const visibleHistorySparkOptions = isCurrentAssistantPresentation
                    ? sparkOptions.slice(0, currentAssistantOptionRevealCount)
                    : sparkOptions;

                  if (!text && sparkOptions.length === 0) return null;

                  if (isSparksMessage && sparkOptions.length > 0) {
                    return (
                      <div
                        key={msg?.id || `scene-expanded-history-sparks-${index}`}
                        className="mr-auto w-full shrink-0 py-1"
                      >
                        {text && (
                          <div
                            className="mb-2.5 w-full px-1 text-[13.5px] font-semibold leading-snug"
                            style={{
                              fontSize: chatMessageFontSize(13.5),
                              color: 'rgba(250,251,255,0.95)',
                              textShadow: '0 1px 10px rgba(0,0,0,0.58), 0 0 16px rgba(255,255,255,0.10)',
                              overflowWrap: 'break-word',
                            }}
                          >
                            {text}
                          </div>
                        )}

                        <div className="flex flex-col gap-2">
                          {visibleHistorySparkOptions.map((option, optionIndex) => {
                            const optionKey = normalizeSparkOptionMarkKey(option.text);
                            const expandedOptionKey = `${msg?.id || index}-${optionKey || optionIndex}`;
                            const optionMark =
                              msg?.sparkOptionMarks?.[optionKey] ||
                              sceneSparkTimelineMarks[optionKey] ||
                              null;
                            const optionSelected = selectedSceneExpandedSparkKey === expandedOptionKey;
                            const markIsRefined = optionMark?.type === 'refined';
                            const markIsUsed = optionMark?.type === 'used';

                            return (
                              <motion.div
                                key={`${optionKey || optionIndex}-${optionIndex}`}
                                className="relative"
                                initial={isCurrentAssistantPresentation ? { opacity: 0, y: -7, scale: 0.985 } : false}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                              >
                                <div
                                  className="relative rounded-[17px] border-l-2 pr-11 text-[12px] font-medium leading-snug"
                                  style={{
                                    fontSize: chatMessageFontSize(12),
                                    color: 'rgba(248,248,252,0.96)',
                                    background: optionSelected
                                      ? 'rgba(35,28,58,0.62)'
                                      : markIsRefined
                                        ? 'rgba(49,36,72,0.52)'
                                        : markIsUsed
                                          ? 'rgba(50,40,16,0.50)'
                                          : 'rgba(10,12,18,0.46)',
                                    borderTop: optionSelected || markIsRefined
                                      ? '1px solid rgba(196,181,253,0.30)'
                                      : markIsUsed
                                        ? '1px solid rgba(212,175,55,0.30)'
                                        : '1px solid rgba(255,255,255,0.065)',
                                    borderRight: optionSelected || markIsRefined
                                      ? '1px solid rgba(196,181,253,0.30)'
                                      : markIsUsed
                                        ? '1px solid rgba(212,175,55,0.30)'
                                        : '1px solid rgba(255,255,255,0.065)',
                                    borderBottom: optionSelected || markIsRefined
                                      ? '1px solid rgba(196,181,253,0.30)'
                                      : markIsUsed
                                        ? '1px solid rgba(212,175,55,0.30)'
                                        : '1px solid rgba(255,255,255,0.065)',
                                    borderLeftColor: optionSelected || markIsRefined
                                      ? 'rgba(196,181,253,0.68)'
                                      : markIsUsed
                                        ? 'rgba(212,175,55,0.64)'
                                        : 'rgba(196,181,253,0.38)',
                                    backdropFilter: 'blur(9px)',
                                    WebkitBackdropFilter: 'blur(9px)',
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedSceneExpandedSparkKey((current) => {
                                        const next = current === expandedOptionKey ? null : expandedOptionKey;
                                        if (next !== current) setShowSceneExpandedTonePanel(false);
                                        return next;
                                      });
                                    }}
                                    className="block w-full py-2.5 pl-3.5 pr-0 text-left"
                                  >
                                    {option.tag && (
                                      <div
                                        className="mb-1 text-[9px] font-black uppercase tracking-[0.12em]"
                                        style={{ color: 'rgba(212,175,55,0.76)' }}
                                      >
                                        {option.tag}
                                      </div>
                                    )}
                                    <div>{option.text}</div>
                                    {optionMark && (
                                      <div
                                        className="mt-2 inline-flex rounded-full px-2 py-1 text-[9.5px] font-black uppercase tracking-[0.08em]"
                                        style={{
                                          color: markIsRefined ? '#DDD6FE' : '#F6D365',
                                          background: markIsRefined
                                            ? 'rgba(167,139,250,0.13)'
                                            : 'rgba(212,175,55,0.12)',
                                          border: markIsRefined
                                            ? '1px solid rgba(196,181,253,0.20)'
                                            : '1px solid rgba(212,175,55,0.20)',
                                        }}
                                      >
                                        {optionMark.label}
                                      </div>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Copiar resposta"
                                    title="Copiar resposta"
                                    onClick={async (event) => {
                                      event.stopPropagation();
                                      try {
                                        await navigator.clipboard?.writeText(option.text);
                                      } catch {}

                                      handleBubbleAction?.({
                                        type: 'sparks_option_copied',
                                        text: option.text,
                                        option,
                                        message: msg,
                                        parentMessageId: msg?.id,
                                      });
                                    }}
                                    className="absolute right-3 top-2 flex h-7 w-7 items-center justify-center"
                                    style={{
                                      color: optionSelected ? '#FFFFFF' : 'rgba(244,246,252,0.88)',
                                      filter: 'drop-shadow(0 1px 5px rgba(0,0,0,0.42))',
                                    }}
                                  >
                                    <Copy size={15} strokeWidth={2.25} />
                                  </button>
                                </div>

                                <AnimatePresence initial={false}>
                                  {optionSelected && (
                                    <motion.div
                                      initial={{ opacity: 0, y: -4, height: 0 }}
                                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                                      exit={{ opacity: 0, y: -4, height: 0 }}
                                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                      className="ml-auto mt-1 w-[96%] overflow-hidden"
                                    >
                                      <div
                                        className="rounded-[18px] p-1.5"
                                        style={{
                                          background: 'rgba(7,9,15,0.58)',
                                          border: '1px solid rgba(255,255,255,0.075)',
                                          backdropFilter: 'blur(10px)',
                                          WebkitBackdropFilter: 'blur(10px)',
                                        }}
                                      >
                                      <div className="flex gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setShowSceneExpandedTonePanel((value) => !value)}
                                          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[14px] px-3 text-[11px] font-black"
                                          style={{
                                            color: showSceneExpandedTonePanel ? '#F5F3FF' : '#C4B5FD',
                                            background: showSceneExpandedTonePanel
                                              ? 'rgba(124,58,237,0.28)'
                                              : 'rgba(124,58,237,0.12)',
                                            border: '1px solid rgba(196,181,253,0.20)',
                                          }}
                                        >
                                          <Sparkles size={13} strokeWidth={2.2} />
                                          Tom
                                        </button>
                                        <button
                                          type="button"
                                          aria-label="Copiar resposta"
                                          title="Copiar resposta"
                                          onClick={async () => {
                                            try {
                                              await navigator.clipboard?.writeText(option.text);
                                            } catch {}

                                            handleBubbleAction?.({
                                              type: 'sparks_option_copied',
                                              text: option.text,
                                              option,
                                              message: msg,
                                              parentMessageId: msg?.id,
                                            });
                                          }}
                                          className="flex h-9 w-11 items-center justify-center rounded-[15px] px-2 text-[11px] font-bold"
                                          style={{
                                            color: 'rgba(248,248,252,0.92)',
                                            background: 'rgba(10,12,18,0.52)',
                                            border: '1px solid rgba(255,255,255,0.08)',
                                          }}
                                        >
                                          <Copy size={13} strokeWidth={2.25} />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label="Compartilhar resposta"
                                          title="Compartilhar resposta"
                                          onClick={() => {
                                            void handleShareSceneSparkOption({
                                              option,
                                              index: optionIndex,
                                              message: msg,
                                            });
                                          }}
                                          className="flex h-9 w-11 items-center justify-center rounded-[15px] px-2 text-[11px] font-bold"
                                          style={{
                                            color: '#1B1605',
                                            background: 'linear-gradient(180deg, rgba(242,201,76,0.92), rgba(199,153,22,0.88))',
                                            border: '1px solid rgba(255,236,142,0.22)',
                                          }}
                                        >
                                          <Share2 size={13} strokeWidth={2.25} />
                                        </button>
                                      </div>
                                      </div>
                                      <AnimatePresence initial={false}>
                                        {showSceneExpandedTonePanel && (
                                          <motion.div
                                            initial={{ opacity: 0, y: -4, height: 0 }}
                                            animate={{ opacity: 1, y: 0, height: 'auto' }}
                                            exit={{ opacity: 0, y: -4, height: 0 }}
                                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                            className="mt-1.5 overflow-hidden rounded-[18px] p-1.5"
                                            style={{
                                              background: 'rgba(7,9,15,0.56)',
                                              border: '1px solid rgba(196,181,253,0.12)',
                                              backdropFilter: 'blur(10px)',
                                              WebkitBackdropFilter: 'blur(10px)',
                                            }}
                                          >
                                            <div className="grid grid-cols-2 gap-1.5">
                                              {SCENE_SPARK_REFINE_STYLES.map((tone) => {
                                                const toneLabel = tone.shortLabel || tone.label;
                                                const ToneIcon = getSceneToneIcon(toneLabel) || Sparkles;

                                                return (
                                                  <button
                                                    key={tone.id}
                                                    type="button"
                                                    onClick={() => {
                                                      setShowSceneExpandedTonePanel(false);
                                                      handleBubbleAction?.({
                                                        type: 'refine',
                                                        baseMessage: option.text,
                                                        selectedOptionText: option.text,
                                                        selectedOptionLabel: option.tag || `Opcao ${optionIndex + 1}`,
                                                        refinementLabel: tone.label,
                                                        refinementTone: tone.id,
                                                        text: option.text,
                                                        option,
                                                        message: msg,
                                                        parentMessageId: msg?.id,
                                                        style: tone,
                                                      });
                                                    }}
                                                    className="flex min-h-[38px] items-center gap-2 rounded-[13px] px-2.5 py-2 text-left text-[10.5px] font-black"
                                                    style={{
                                                      color: 'rgba(248,248,252,0.94)',
                                                      background: `linear-gradient(180deg, ${tone.color}24, rgba(10,12,18,0.54))`,
                                                      border: `1px solid ${tone.color}42`,
                                                    }}
                                                  >
                                                    <ToneIcon
                                                      size={13}
                                                      strokeWidth={2.25}
                                                      className="shrink-0"
                                                      style={{
                                                        color: tone.color,
                                                        filter: `drop-shadow(0 0 5px ${tone.color}55)`,
                                                      }}
                                                    />
                                                    <span className="min-w-0 truncate">{toneLabel}</span>
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </motion.div>
                                        )}
                                      </AnimatePresence>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg?.id || `scene-expanded-history-${index}`}
                      className={isUserMessage ? 'ml-auto max-w-[76%] shrink-0' : 'mr-auto max-w-[78%] shrink-0'}
                    >
                      <div
                        className={isUserMessage
                          ? 'rounded-[18px] px-3.5 py-2 text-[12px] font-medium leading-snug'
                          : 'px-1 py-1 text-[14px] font-semibold leading-snug'}
                        style={{
                          fontSize: chatMessageFontSize(isUserMessage ? 12 : 14),
                          padding: isUserMessage ? `${chatMessageFontSize(8)} ${chatMessageFontSize(14)}` : chatMessageFontSize(4),
                          color: isUserMessage ? '#1B1605' : 'rgba(250,251,255,0.96)',
                          background: isUserMessage
                            ? 'linear-gradient(180deg, rgba(238,203,61,0.92), rgba(202,157,24,0.86))'
                            : 'transparent',
                          border: isUserMessage ? '1px solid rgba(255,236,142,0.24)' : '0',
                          textShadow: isUserMessage ? undefined : '0 1px 10px rgba(0,0,0,0.58), 0 0 16px rgba(255,255,255,0.10)',
                          boxShadow: 'none',
                          overflowWrap: 'break-word',
                        }}
                      >
                        {text}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div
              className="pointer-events-none absolute left-0 right-0 top-0 z-[2]"
              style={{
                height: 'calc(var(--emy-safe-top) + 118px)',
                opacity: sceneHistoryExpanded || sceneHistoryExiting ? 1 : 0,
                background: sceneIsMobileLayout
                  ? 'linear-gradient(180deg, rgba(5,7,15,0.14) 0%, rgba(5,7,15,0.08) 46%, rgba(5,7,15,0) 100%)'
                  : 'transparent',
                backdropFilter: sceneIsMobileLayout ? 'blur(8px)' : 'none',
                WebkitBackdropFilter: sceneIsMobileLayout ? 'blur(8px)' : 'none',
                transition: 'opacity 160ms ease',
                WebkitMaskImage:
                  'linear-gradient(180deg, #000 0%, rgba(0,0,0,0.72) 32%, rgba(0,0,0,0.24) 70%, transparent 100%)',
                maskImage:
                  'linear-gradient(180deg, #000 0%, rgba(0,0,0,0.72) 32%, rgba(0,0,0,0.24) 70%, transparent 100%)',
              }}
            />
            <div
              className="pointer-events-none absolute bottom-0 left-0 right-0 z-[2]"
              style={{
                height: `calc(${bottomBarHeight}px + var(--emy-safe-bottom) + 76px)`,
                opacity: sceneHistoryExpanded || sceneHistoryExiting ? 1 : 0,
                background: sceneIsMobileLayout
                  ? 'linear-gradient(180deg, rgba(5,7,15,0) 0%, rgba(5,7,15,0.10) 48%, rgba(5,7,15,0.30) 100%)'
                  : 'transparent',
                backdropFilter: sceneIsMobileLayout ? 'blur(6px)' : 'none',
                WebkitBackdropFilter: sceneIsMobileLayout ? 'blur(6px)' : 'none',
                transition: 'opacity 160ms ease',
                WebkitMaskImage:
                  'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.24) 34%, rgba(0,0,0,0.78) 100%)',
                maskImage:
                  'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.24) 34%, rgba(0,0,0,0.78) 100%)',
              }}
            />
          </div>
        )}
      </AnimatePresence>

      {sceneHistoryGestureEnabled && !voiceCallOverlayActive && (
        <div
          className="pointer-events-auto absolute left-0 right-0 z-[17] mx-auto w-full max-w-[760px] px-5"
          onTouchStart={handleSceneHistoryTouchStart}
          onTouchMove={handleSceneHistoryTouchMove}
          onTouchEnd={handleSceneHistoryTouchEnd}
          onTouchCancel={handleSceneHistoryTouchEnd}
          data-emy-scene-history-gesture="true"
          style={{
            bottom: activeConversationTurns.length > 0 ? sceneHistoryBottomOffset : undefined,
            top: activeConversationTurns.length > 0 ? undefined : 'calc(var(--emy-safe-top) + 56px)',
            touchAction: 'pan-y',
            opacity: shouldDampenSceneSecondaryContent ? sceneHistoryPullSecondaryOpacity : 1,
            transform: sceneHistoryPullTransform,
            transition: sceneHistoryDragging
              ? 'none'
              : sceneHistoryPullOffset === 0
              ? 'opacity 120ms ease, transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none',
            willChange: sceneHistoryDragging ? 'transform, opacity' : undefined,
          }}
        >
          <div
            className="mx-auto flex w-[92%] flex-col justify-end overflow-hidden"
            style={{
              height: sceneIsMobileLayout ? `${stableSceneDvhPx(20).toFixed(2)}px` : '20dvh',
              gap: sceneIsMobileLayout ? stableSceneClampPx(5, 0.85, 8) : 'clamp(5px, 0.85dvh, 8px)',
              WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, transparent 18%, rgba(0,0,0,0.12) 34%, rgba(0,0,0,0.48) 54%, #000 76%, #000 100%)',
              maskImage: 'linear-gradient(180deg, transparent 0%, transparent 18%, rgba(0,0,0,0.12) 34%, rgba(0,0,0,0.48) 54%, #000 76%, #000 100%)',
            }}
          >
            {sceneRecentHistory.map((msg, index) => {
              const isUserMessage = msg?.role === 'user';
              const text = String(msg?.content || '').trim();

              if (!text) return null;

              if (msg?.sparkActionLog) {
                return (
                  <CreationTimelineEvent
                    key={msg?.id || `scene-history-event-${index}`}
                    message={msg}
                    compact
                  />
                );
              }

              return (
                <div
                  key={msg?.id || `scene-history-${index}`}
                  className={isUserMessage ? 'ml-auto max-w-[72%] shrink-0' : 'mr-auto max-w-[82%] shrink-0'}
                >
                  <div
                    className="rounded-[16px] px-3 py-1.5 text-[11px] font-medium leading-snug"
                    style={{
                      fontSize: chatMessageFontSize(11),
                      padding: `${chatMessageFontSize(6)} ${chatMessageFontSize(12)}`,
                      color: isUserMessage ? '#1B1605' : 'rgba(247,248,252,0.90)',
                      background: isUserMessage
                        ? 'linear-gradient(180deg, rgba(238,203,61,0.88), rgba(202,157,24,0.82))'
                        : 'rgba(10,12,18,0.38)',
                      border: isUserMessage
                        ? '1px solid rgba(255,236,142,0.22)'
                        : '1px solid rgba(255,255,255,0.055)',
                      boxShadow: '0 10px 26px rgba(0,0,0,0.18)',
                      backdropFilter: 'blur(8px)',
                    }}
                  >
                    {text}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {verticalScreen === 'scene' && !sceneHistoryExpanded && !voiceCallOverlayActive && (
        <div
          className="pointer-events-none absolute left-0 right-0 z-[18] mx-auto w-full max-w-[760px] px-4"
          onTouchStart={handleSceneHistoryTouchStart}
          onTouchMove={handleSceneHistoryTouchMove}
          onTouchEnd={handleSceneHistoryTouchEnd}
          onTouchCancel={handleSceneHistoryTouchEnd}
          style={{
            maxWidth: sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0
              ? 'min(92vw, 980px)'
              : undefined,
            top: sceneHistoryDesktopButtonVisible
              ? 'calc(var(--emy-safe-top) + 88px)'
              : undefined,
            bottom: sceneActiveConversationBottomOffset,
            height: sceneHistoryDesktopButtonVisible ? undefined : activeConversationHeight,
            overflow: sceneHistoryDesktopButtonVisible ? 'auto' : 'visible',
          }}
        >
          <div
            key={activeConversationKey}
            className="relative ml-auto grid gap-4"
            style={{
              display: sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0 ? 'block' : undefined,
              height: sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0 ? 'auto' : '100%',
              paddingTop: sceneHistoryDesktopButtonVisible
                ? 0
                : activeConversationTurns.length === 0
                  ? isSparksInitialEmptyState
                    ? sceneIsMobileLayout ? `${stableSceneDvhPx(1).toFixed(2)}px` : '1dvh'
                    : sceneIsMobileLayout ? `${stableSceneDvhPx(5).toFixed(2)}px` : '5dvh'
                  : 0,
              gridTemplateColumns: sceneInteractionGridColumns,
              gridTemplateRows: sceneInteractionGridRows,
            }}
          >
            <div
              className="pointer-events-none"
              style={{
                minHeight: sceneIsMobileLayout ? `${stableSceneDvhPx(30).toFixed(2)}px` : '30dvh',
                display: (sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0) || !sceneHasRightContextPanel
                  ? 'none'
                  : undefined,
                gridColumn: 1,
                gridRow: '1 / span 2',
              }}
            />

            <div
              className="pointer-events-auto flex min-w-0 flex-col"
              data-emy-scene-history-gesture="true"
              style={{
                gridColumn: activeConversationTurns.length === 0 ? '1 / span 2' : '1 / span 2',
                gridRow: 1,
                alignSelf: 'start',
                maxHeight: sceneActiveUsesHeadBoundary ? '100%' : undefined,
                transform: sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0
                  ? 'none'
                  : sceneActiveBlockTransform,
                opacity: sceneActiveConversationOpacity,
                pointerEvents: sceneHistoryRevealProgress > 0.42 ? 'none' : 'auto',
                gap: sceneHasRightContextPanel
                  ? sceneIsMobileLayout ? stableSceneClampPx(8, 1.35, 12) : 'clamp(8px, 1.35dvh, 12px)'
                  : sceneIsMobileLayout ? stableSceneClampPx(10, 1.6, 14) : 'clamp(10px, 1.6dvh, 14px)',
                transition: sceneHistoryDragging
                  ? 'none'
                  : sceneHistoryPullOffset === 0
                  ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 120ms ease'
                  : 'none',
                willChange: sceneHistoryDragging ? 'transform, opacity' : undefined,
              }}
            >
              {shouldShowSceneEmptyState ? (
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className={isSparksInitialEmptyState
                    ? 'mx-auto w-[min(86vw,430px)] rounded-[22px] px-3.5 py-2.5 text-center'
                    : 'mx-auto w-[calc(100%-32px)] max-w-[520px] rounded-[24px] px-5 py-4 text-left'}
                  style={{
                    color: '#F7F8FC',
                    background: isSparksInitialEmptyState
                      ? 'linear-gradient(180deg, rgba(28,30,36,0.42), rgba(12,14,18,0.24))'
                      : 'linear-gradient(180deg, rgba(28,30,36,0.54), rgba(12,14,18,0.34))',
                    border: isSparksInitialEmptyState
                      ? '1px solid rgba(255,255,255,0.070)'
                      : '1px solid rgba(255,255,255,0.085)',
                    boxShadow: isSparksInitialEmptyState
                      ? '0 14px 34px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.045)'
                      : '0 18px 44px rgba(0,0,0,0.20), inset 0 1px 0 rgba(255,255,255,0.055)',
                    backdropFilter: isSparksInitialEmptyState ? 'blur(16px)' : 'blur(18px)',
                    WebkitBackdropFilter: isSparksInitialEmptyState ? 'blur(16px)' : 'blur(18px)',
                  }}
                >
                  <div className={isSparksInitialEmptyState
                    ? 'text-[16px] font-black leading-tight tracking-normal text-white'
                    : 'text-[17px] font-black leading-tight tracking-normal text-white'}
                  >
                    {isSparksInitialEmptyState ? sceneIntroText || '\u00a0' : sceneEmptyCopy.title}
                  </div>
                  {(!isSparksInitialEmptyState || sceneIntroSubtitleVisible) && (
                    <motion.div
                      initial={isSparksInitialEmptyState ? { opacity: 0, y: 3 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className={isSparksInitialEmptyState
                        ? 'mt-1.5 text-[11.5px] font-medium leading-snug'
                        : 'mt-2 text-[12px] font-medium leading-snug'}
                      style={{ color: 'rgba(232,235,244,0.70)' }}
                    >
                      {isSparksInitialEmptyState ? sceneIntroMessage.subtitle : sceneEmptyCopy.subtitle}
                    </motion.div>
                  )}
                </motion.div>
              ) : (
                <>
                  {sceneHistoryDesktopButtonVisible && (
                    <div
                      className="pointer-events-none mx-auto mb-5 w-full max-w-[min(86vw,560px)] px-3 text-center text-[30px] font-black leading-[1.02] sm:text-[36px]"
                      style={{
                        color: sceneExpandedTitleStyle.color,
                        textShadow: sceneExpandedTitleStyle.textShadow,
                        overflowWrap: 'break-word',
                        fontWeight: 900,
                      }}
                    >
                      {sceneExpandedTitle}
                    </div>
                  )}

                  {activeConversationTurns.map((turn) => {
                    const isLatestTurn = turn === latestActiveTurn;
                    const turnUserImageSrc = turn.user?.imageUrl || turn.user?.imageBase64 || '';
                    const turnAssistantSpeechText = turn.assistant
                      ? getSceneSpeechText(turn.assistant)
                      : '';
                    const shouldShowTurnAssistantBubble =
                      Boolean(turnAssistantSpeechText) &&
                      (!isLatestTurn || !shouldHoldSceneResponseForReveal);
                    return (
                      <div
                        key={`${turn.user?.id || turn.userIndex}-${turn.assistant?.id || turn.assistantIndex}`}
                        className={`flex min-h-0 min-w-0 flex-col justify-start ${sceneActiveUsesHeadBoundary ? 'hide-scrollbar overscroll-contain' : ''}`}
                        style={{
                          gap: sceneActiveMessageGap,
                          maxHeight: sceneActiveUsesHeadBoundary ? '100%' : undefined,
                          overflowY: sceneActiveUsesHeadBoundary ? 'auto' : undefined,
                          WebkitOverflowScrolling: sceneActiveUsesHeadBoundary ? 'touch' : undefined,
                          paddingBottom: sceneActiveUsesHeadBoundary ? 2 : undefined,
                        }}
                      >
                        {(turn.user?.content || turnUserImageSrc) && (
                          <div className="ml-auto flex max-w-[88%] flex-col items-end gap-2">
                            {turnUserImageSrc && (
                              <img
                                src={turnUserImageSrc}
                                alt="Imagem enviada"
                                className="block max-h-[280px] max-w-full rounded-[18px] object-contain"
                                style={{
                                  border: '1px solid rgba(255,255,255,0.12)',
                                  boxShadow: '0 12px 30px rgba(0,0,0,0.28)',
                                  background: 'rgba(8,10,14,0.30)',
                                }}
                              />
                            )}
                            {turn.user?.content && (
                              <div
                                className="rounded-[18px] px-3.5 py-2 text-[12px] font-medium leading-snug"
                                style={{
                                  fontSize: chatMessageFontSize(12),
                                  padding: `${chatMessageFontSize(8)} ${chatMessageFontSize(14)}`,
                                  color: '#1B1605',
                                  background: 'linear-gradient(180deg, rgba(238,203,61,0.94), rgba(202,157,24,0.92))',
                                  border: '1px solid rgba(255,236,142,0.28)',
                                  boxShadow: '0 12px 30px rgba(0,0,0,0.28)',
                                  width: 'fit-content',
                                  maxWidth: 'min(88vw, 600px)',
                                  maxHeight: sceneIsMobileLayout
                                    ? `${Math.min(stableSceneDvhPx(26), 210).toFixed(2)}px`
                                    : 'min(32dvh, 260px)',
                                  overflowX: 'hidden',
                                  overflowY: 'auto',
                                  overflowWrap: 'anywhere',
                                  wordBreak: 'break-word',
                                  whiteSpace: 'pre-wrap',
                                  overscrollBehavior: 'contain',
                                }}
                              >
                                {turn.user.content}
                              </div>
                            )}
                          </div>
                        )}

                        {shouldShowTurnAssistantBubble && (
                            <div
                              className={sceneHistoryDesktopButtonVisible
                                ? 'relative w-[92%] max-w-[860px] px-1 py-1 text-left'
                                : 'relative w-[88%] max-w-[600px] rounded-[18px] px-3.5 py-2.5 text-left'}
                              style={{
                                padding: sceneHistoryDesktopButtonVisible ? chatMessageFontSize(4) : `${chatMessageFontSize(10)} ${chatMessageFontSize(14)}`,
                                overflow: 'visible',
                                color: sceneHistoryDesktopButtonVisible
                                  ? 'rgba(250,251,255,0.96)'
                                  : 'rgba(247,248,252,0.96)',
                                background: sceneHistoryDesktopButtonVisible ? 'transparent' : 'rgba(10,12,18,0.40)',
                                border: sceneHistoryDesktopButtonVisible ? '0' : '1px solid rgba(255,255,255,0.055)',
                                boxShadow: sceneHistoryDesktopButtonVisible ? 'none' : '0 14px 30px rgba(0,0,0,0.18)',
                                backdropFilter: sceneHistoryDesktopButtonVisible ? undefined : 'blur(8px)',
                                WebkitBackdropFilter: sceneHistoryDesktopButtonVisible ? undefined : 'blur(8px)',
                              }}
                            >
                              <div
                                className={sceneHistoryDesktopButtonVisible
                                  ? 'relative text-[14px] font-semibold leading-snug'
                                  : 'relative text-[12px] font-medium leading-[1.34]'}
                                style={{
                                  fontSize: chatMessageFontSize(sceneHistoryDesktopButtonVisible ? 14 : 12),
                                  textShadow: sceneHistoryDesktopButtonVisible
                                    ? '0 1px 10px rgba(0,0,0,0.58), 0 0 16px rgba(255,255,255,0.10)'
                                    : '0 2px 18px rgba(0,0,0,0.78)',
                                  overflowWrap: 'break-word',
                                }}
                              >
                                {isLatestTurn ? (
                                  <TypewriterMessageText
                                    key={activeAssistantSequenceKey}
                                    text={
                                      sceneResponseSequence.animate && !activeAssistantVoiceInMascot
                                        ? sceneVoiceStartedKey === activeAssistantSequenceKey
                                          ? turnAssistantSpeechText
                                          : ''
                                        : turnAssistantSpeechText
                                    }
                                    sequenceKey={activeAssistantSequenceKey}
                                    animate={shouldRunSceneTypewriter}
                                    revealDurationMs={
                                      sceneVoiceStartedKey === activeAssistantSequenceKey
                                        ? sceneVoiceDurationMs
                                        : 0
                                    }
                                    revealProgress={
                                      sceneVoiceStartedKey === activeAssistantSequenceKey
                                        ? sceneVoiceProgress
                                        : null
                                    }
                                    onTypingChange={setEmySceneTextSpeaking}
                                    onVisibleTextChange={setSceneVisibleAssistantText}
                                  />
                                ) : (
                                  turnAssistantSpeechText
                                )}
                              </div>
                            </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            <div
              ref={sceneReplyAlignmentRef}
              data-emy-scene-reply-panel="true"
              data-emy-reply-alignment={sceneReplyTracksVisibleEmy ? 'visible-character' : 'default'}
              className="pointer-events-auto flex min-h-0 min-w-0 flex-col gap-2 self-start overscroll-contain"
              onPointerDownCapture={() => {
                triggerSceneGaze(EMY_GAZE_TARGETS.RIGHT_PANEL, { holdMs: 900, intensity: 0.95 });
              }}
              style={{
                position: sceneReplyTracksVisibleEmy ? 'relative' : undefined,
                top: sceneReplyTracksVisibleEmy ? 'var(--emy-reply-offset-y, 0px)' : undefined,
                gridColumn: sceneSidePanelGridColumn,
                gridRow: sceneSidePanelGridRow,
                alignSelf: sceneInitialActionsDocked
                  ? 'end'
                  : sceneIsMobileLayout && sceneHasRightContextPanel && activeConversationTurns.length > 0
                    ? 'center'
                    : 'start',
                height:
                  sceneIsMobileLayout && sceneHasRightContextPanel && activeConversationTurns.length > 0
                    ? 'auto'
                    : sceneMobileReplyAreaClamped
                      ? '100%'
                      : 'auto',
                maxHeight:
                  sceneReplyTracksVisibleEmy
                    ? `var(--emy-reply-max-height, ${sceneReplyOptionsPanelMaxHeight})`
                    : sceneIsMobileLayout && sceneHasRightContextPanel && activeConversationTurns.length > 0
                    ? sceneReplyOptionsPanelMaxHeight
                    : sceneMobileReplyAreaClamped
                      ? '100%'
                      : 'none',
                boxSizing: 'border-box',
                paddingTop:
                  sceneIsMobileLayout && sceneHasRightContextPanel && activeConversationTurns.length > 0
                    ? 0
                    : sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0
                      ? 10
                      : activeConversationTurns.length === 0
                        ? sceneInitialActionsTopOffset
                        : sceneResponseActionsTopOffset,
                paddingBottom:
                  sceneIsMobileLayout && sceneHasRightContextPanel && activeConversationTurns.length > 0
                    ? 0
                    : sceneInitialActionsDocked
                      ? sceneIsMobileLayout ? stableSceneClampPx(18, 3.4, 34) : 'clamp(18px, 3.4dvh, 34px)'
                      : sceneMobileReplyAreaClamped
                        ? 0
                        : 18,
                overflowY: sceneShowAllAnswerCards
                  ? 'visible'
                  : sceneReplyTracksVisibleEmy
                    ? 'auto'
                    : sceneMobileReplyAreaClamped
                      ? 'hidden'
                      : 'visible',
                scrollbarWidth: 'none',
                touchAction: 'pan-y',
                width: '100%',
                maxWidth: sceneHistoryDesktopButtonVisible && activeConversationTurns.length > 0
                  ? 600
                  : isSparksInitialEmptyState || isSceneCompactToneChoiceLayout
                    ? 'min(88vw, 390px)'
                    : sceneHasRightContextPanel
                      ? undefined
                      : 360,
                marginLeft: sceneHasRightContextPanel ? undefined : 'auto',
                marginRight: sceneHasRightContextPanel ? undefined : 'auto',
                opacity: sceneEmyFocusActive
                  ? 0
                  : shouldDampenSceneSecondaryContent
                    ? sceneHistoryPullSecondaryOpacity
                    : 1,
                pointerEvents: sceneEmyFocusActive ? 'none' : 'auto',
                transform: sceneActionContainerTransform,
                transformOrigin: 'left top',
                transition: sceneHistoryDragging
                  ? 'none'
                  : `opacity 180ms ease, transform ${sceneShouldReduceMotion ? '80ms ease' : `260ms ${EMY_CHAT_LAYOUT_EASING}`}`,
                willChange: sceneHistoryDragging || sceneEmyFocusActive ? 'transform, opacity' : undefined,
              }}
            >
              {shouldShowSceneEmptyState && (
                <div
                  className={`relative flex w-full ${isSparksInitialEmptyState || isSceneCompactToneChoiceLayout ? 'max-w-[390px]' : 'max-w-[300px]'} flex-col ${sceneHasReplyOptions ? 'ml-auto' : 'mx-auto'}`}
                  style={{
                    gap: isSparksInitialEmptyState || isSceneCompactToneChoiceLayout
                      ? sceneIsMobileLayout ? stableSceneClampPx(7, 1, 10) : 'clamp(7px, 1dvh, 10px)'
                      : sceneIsMobileLayout ? stableSceneClampPx(7, 1.2, 10) : 'clamp(7px, 1.2dvh, 10px)'
                  }}
                >
                  {isSceneFlowStep && !isSceneCompactToneChoiceLayout && (
                    <button
                      type="button"
                      aria-label="Voltar"
                      title="Voltar"
                      onClick={handleSceneFlowBack}
                      className="absolute -left-10 top-1 z-10 flex h-8 w-8 items-center justify-center rounded-full"
                      style={{
                        color: 'rgba(244,246,252,0.88)',
                        background: 'rgba(10,12,18,0.48)',
                        border: '1px solid rgba(255,255,255,0.10)',
                        boxShadow: '0 10px 22px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.035)',
                        backdropFilter: 'blur(10px)',
                        WebkitBackdropFilter: 'blur(10px)',
                      }}
                    >
                      <ChevronLeft size={18} strokeWidth={2.3} />
                    </button>
                  )}
                  {isSparksInitialEmptyState && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      className="w-full"
                    >
                      <div className="grid grid-cols-3 gap-1.5">
                        {sceneInitialPrimaryActions.map((action, index) => {
                          const ActionIcon = getSceneActionIcon(action);
                          const label = getSceneInitialActionTitle(action);

                          return (
                            <motion.button
                              key={`scene-initial-primary-${action.id || index}`}
                              type="button"
                              aria-label={label}
                              whileTap={{ scale: 0.96 }}
                              whileHover={{ scale: 1.015 }}
                              onClick={() => handleSceneFlowActionClick(action)}
                              className="flex h-[40px] min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-[15px] px-1.5 text-center"
                              style={{
                                color: '#F4F5FA',
                                background: 'linear-gradient(180deg, rgba(27,30,38,0.62), rgba(12,14,20,0.52))',
                                border: '1px solid rgba(255,255,255,0.066)',
                                boxShadow: '0 8px 18px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.028)',
                                backdropFilter: 'blur(14px)',
                                WebkitBackdropFilter: 'blur(14px)',
                              }}
                            >
                              <ActionIcon size={14} strokeWidth={2.15} />
                              <span className="max-w-full truncate text-[10px] font-black leading-none">
                                {label}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>

                      {sceneInitialToneActions.length > 0 && (
                        <div
                          className="mx-auto mt-1 flex w-fit items-center justify-center gap-1 rounded-full px-1.5 py-0.5"
                          style={{
                            background: 'rgba(9,11,17,0.16)',
                            border: '1px solid rgba(255,255,255,0.035)',
                            backdropFilter: 'blur(10px)',
                            WebkitBackdropFilter: 'blur(10px)',
                          }}
                        >
                          <span className="shrink-0 px-1 text-[10px] font-bold" style={{ color: 'rgba(232,235,244,0.58)' }}>
                            Tom
                          </span>
                          {sceneInitialToneActions.map((action, index) => {
                            const label = getSceneInitialActionTitle(action);
                            const ToneIcon = getSceneToneIcon(label) || Sparkles;

                            return (
                              <motion.button
                                key={`scene-initial-tone-${action.id || index}`}
                                type="button"
                                aria-label={`Tom ${label}`}
                                whileTap={{ scale: 0.96 }}
                                onClick={() => handleSceneFlowActionClick(action)}
                                className="flex h-6 min-w-[54px] items-center justify-center gap-1 rounded-full px-2 text-[10px] font-black"
                                style={{
                                  color: '#F5F7FB',
                                  background: 'rgba(255,255,255,0.038)',
                                  border: '1px solid rgba(255,255,255,0.052)',
                                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03)',
                                }}
                              >
                                <ToneIcon size={11} strokeWidth={2.3} />
                                <span className="truncate">{label}</span>
                              </motion.button>
                            );
                          })}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {isSceneCompactToneChoiceLayout && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="mx-auto flex w-full max-w-[222px] flex-col items-center"
                      style={{ gap: sceneIsMobileLayout ? stableSceneClampPx(6, 0.9, 8) : 'clamp(6px, 0.9dvh, 8px)' }}
                    >
                      <div className="grid w-full grid-cols-2 gap-2">
                        {sceneCompactToneActions.map((action, index) => {
                          const ActionIcon = getSceneActionIcon(action);
                          const actionContentKey = action.id || `${action.title}-${index}`;

                          return (
                            <motion.button
                              key={`scene-compact-tone-${action.id || index}`}
                              type="button"
                              initial={{ opacity: 0, scale: 0.98 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ duration: 0.2, delay: index * 0.025, ease: [0.22, 1, 0.36, 1] }}
                              whileTap={{ scale: 0.97 }}
                              whileHover={{ scale: 1.015 }}
                              onClick={() => handleSceneFlowActionClick(action)}
                              className="relative flex h-[40px] min-w-0 items-center justify-center gap-1.5 overflow-hidden rounded-[15px] px-2 text-center text-[11px] leading-none"
                              style={{
                                color: '#F4F5FA',
                                background: 'linear-gradient(180deg, rgba(27,30,38,0.70), rgba(12,14,20,0.62))',
                                border: '1px solid rgba(255,255,255,0.072)',
                                boxShadow: '0 10px 22px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.032)',
                                backdropFilter: 'blur(14px)',
                                WebkitBackdropFilter: 'blur(14px)',
                              }}
                            >
                              <AnimatePresence initial={false} mode="popLayout" custom={sceneFlowDirection}>
                                <motion.span
                                  key={actionContentKey}
                                  custom={sceneFlowDirection}
                                  initial={(direction) => ({ opacity: 0, x: direction > 0 ? 18 : -18 })}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={(direction) => ({ opacity: 0, x: direction > 0 ? -18 : 18 })}
                                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                  className="flex min-w-0 items-center justify-center gap-2"
                                >
                                  <ActionIcon size={15} strokeWidth={2.15} />
                                  <span className="truncate font-black">{action.title}</span>
                                </motion.span>
                              </AnimatePresence>
                            </motion.button>
                          );
                        })}
                      </div>

                      {sceneCompactContextAction && (
                        <div className="relative flex w-full items-center justify-center">
                          <motion.button
                            type="button"
                            aria-label="Voltar"
                            title="Voltar"
                            initial={{ opacity: 0, y: 4, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.2, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                            whileTap={{ scale: 0.96 }}
                            whileHover={{ scale: 1.015 }}
                            onClick={handleSceneFlowBack}
                            className="absolute left-0 flex h-[38px] w-[42px] items-center justify-center rounded-[15px] text-[13px] font-black leading-none"
                            style={{
                              color: '#F5F7FB',
                              background: 'rgba(255,255,255,0.045)',
                              border: '1px solid rgba(255,255,255,0.070)',
                              boxShadow: '0 8px 18px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.030)',
                              backdropFilter: 'blur(14px)',
                              WebkitBackdropFilter: 'blur(14px)',
                            }}
                          >
                            <ChevronLeft size={17} strokeWidth={2.35} />
                          </motion.button>
                          <motion.button
                            type="button"
                            initial={{ opacity: 0, y: 4, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.2, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                            whileTap={{ scale: 0.97 }}
                            whileHover={{ scale: 1.015 }}
                            onClick={() => handleSceneFlowActionClick(sceneCompactContextAction)}
                            className="flex h-[38px] min-w-[132px] items-center justify-center gap-1.5 rounded-[15px] px-3.5 text-[11px] font-black leading-none"
                            style={{
                              color: '#F5F7FB',
                              background: 'rgba(255,255,255,0.050)',
                              border: '1px solid rgba(255,255,255,0.075)',
                              boxShadow: '0 8px 18px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.032)',
                              backdropFilter: 'blur(14px)',
                              WebkitBackdropFilter: 'blur(14px)',
                            }}
                          >
                            <Plus size={14} strokeWidth={2.2} />
                            <span className="truncate">{sceneCompactContextAction.title}</span>
                          </motion.button>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {!isSparksInitialEmptyState && !isSceneCompactToneChoiceLayout && visibleSceneFlowActions.map((action, index) => {
                    const ActionIcon = action.contextChoice === 'with_context'
                      ? Plus
                      : getSceneActionIcon(action);
                    const actionContentKey = action.id || `${action.title}-${index}`;
                    return (
                    <motion.button
                      key={`scene-action-slot-${index}`}
                      type="button"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.22, delay: 0.04 + index * 0.035, ease: [0.22, 1, 0.36, 1] }}
                      whileTap={{ scale: 0.97 }}
                      whileHover={{ scale: 1.015 }}
                      onClick={() => handleSceneFlowActionClick(action)}
                        className="relative mx-auto flex w-[86%] overflow-hidden rounded-[24px] px-3 py-2 text-center text-[13px] leading-none"
                        style={{
                        color: '#F4F5FA',
                        minHeight: pendingSceneActionFlow ? sceneResponseActionCardMinHeight : sceneInitialActionCardMinHeight,
                        background: 'linear-gradient(180deg, rgba(26,28,36,0.90), rgba(11,13,19,0.88))',
                        border: '1px solid rgba(255,255,255,0.095)',
                        boxShadow: '0 10px 24px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.04)',
                        backdropFilter: 'blur(13px)',
                        WebkitBackdropFilter: 'blur(13px)',
                      }}
                    >
                      <AnimatePresence initial={false} mode="popLayout" custom={sceneFlowDirection}>
                        <motion.span
                          key={actionContentKey}
                          custom={sceneFlowDirection}
                          initial={(direction) => ({ opacity: 0, x: direction > 0 ? 22 : -22 })}
                          animate={{ opacity: 1, x: 0 }}
                          exit={(direction) => ({ opacity: 0, x: direction > 0 ? -22 : 22 })}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="flex w-full items-center justify-center gap-2.5"
                        >
                          <span
                            aria-hidden="true"
                            className="flex h-7 w-7 shrink-0 items-center justify-center text-[16px]"
                            style={{
                              background: 'transparent',
                              border: '0',
                              boxShadow: 'none',
                            }}
                          >
                            <ActionIcon size={17} strokeWidth={2.1} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-black">{action.title}</span>
                            {action.subtitle && (
                              <span className="mt-0.5 block truncate text-[11px] font-medium" style={{ color: 'rgba(220,225,236,0.64)' }}>
                                {action.subtitle}
                              </span>
                            )}
                          </span>
                        </motion.span>
                      </AnimatePresence>
                    </motion.button>
                  );})}
                </div>
              )}

              <AnimatePresence initial={false} mode="popLayout">
                {sceneMobileCompactContextPanelActive && (
                  <motion.div
                    key={`mobile-context-panel-${sceneMobileCompactPanelMode}-${sceneMobileAnalyzingMediaSrc ? activeUserIndex : activeAssistantSequenceKey || activeAssistantIndex}`}
                    initial={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="ml-auto w-[min(43vw,172px)] rounded-[20px] p-1.5"
                    style={{
                      color: '#F5F7FB',
                      background: 'linear-gradient(180deg, rgba(17,19,26,0.88), rgba(9,11,16,0.84))',
                      border: '1px solid rgba(255,255,255,0.080)',
                      boxShadow: '0 14px 32px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.035)',
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                    }}
                  >
                    {sceneMobileCompactPanelMode === 'media' || sceneMobileCompactPanelMode === 'image' ? (
                      <button
                        type="button"
                        aria-label={sceneMobileCompactPanelMode === 'media' ? 'Foto em análise' : 'Abrir imagem'}
                        title={sceneMobileCompactPanelMode === 'media' ? 'Foto em análise' : 'Abrir imagem'}
                        onClick={() => {
                          if (sceneMobileCompactPanelMode === 'image') setSceneEmyFocusMode(true);
                        }}
                        className="relative block w-full overflow-hidden rounded-[16px]"
                        style={{
                          aspectRatio: '4 / 5',
                          maxHeight: 154,
                          background: 'rgba(255,255,255,0.035)',
                          border: '1px solid rgba(255,255,255,0.075)',
                        }}
                      >
                        <img
                          src={sceneMobileAnalyzingMediaSrc || activeAssistantImageSrc}
                          alt={sceneMobileCompactPanelMode === 'media' ? 'Foto enviada em análise' : 'Imagem da Emy'}
                          className="h-full w-full object-cover"
                        />
                        <span
                          className="absolute bottom-1.5 left-1.5 right-1.5 flex h-7 items-center justify-center gap-1 rounded-full text-[10px] font-black"
                          style={{
                            color: '#F5F7FB',
                            background: 'rgba(7,9,14,0.62)',
                            border: '1px solid rgba(255,255,255,0.080)',
                            backdropFilter: 'blur(10px)',
                            WebkitBackdropFilter: 'blur(10px)',
                          }}
                        >
                          {sceneMobileCompactPanelMode === 'media' ? (
                            <Brain size={12} strokeWidth={2.2} />
                          ) : (
                            <ImageIcon size={12} strokeWidth={2.2} />
                          )}
                          <span className="truncate">{sceneMobileCompactPanelTitle}</span>
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={sceneMobileCompactPanelMode === 'sparks' ? 'Selecionar resposta' : sceneMobileCompactPanelTitle}
                        title={sceneMobileCompactPanelMode === 'sparks' ? 'Selecionar resposta' : sceneMobileCompactPanelTitle}
                        disabled={sceneMobileCompactPanelMode === 'sparks' && !sceneMobileCompactSparkItem}
                        onClick={() => {
                          if (sceneMobileCompactPanelMode === 'sparks' && sceneMobileCompactSparkItem) {
                            handleSelectActiveSceneSparkOption(sceneMobileCompactSparkItem.index);
                          }
                        }}
                        className="block w-full rounded-[16px] px-2.5 py-2 text-left disabled:opacity-60"
                        style={{
                          background: sceneMobileCompactPanelMode === 'sparks'
                            ? 'linear-gradient(180deg, rgba(28,24,44,0.76), rgba(13,15,22,0.78))'
                            : 'rgba(255,255,255,0.040)',
                          border: sceneMobileCompactPanelMode === 'sparks'
                            ? '1px solid rgba(196,181,253,0.16)'
                            : '1px solid rgba(255,255,255,0.060)',
                        }}
                      >
                        <span className="mb-1 flex items-center gap-1.5 text-[10px] font-black" style={{ color: 'rgba(196,181,253,0.84)' }}>
                          {sceneMobileCompactPanelMode === 'insight' ? (
                            <Search size={12} strokeWidth={2.2} />
                          ) : sceneMobileCompactPanelMode === 'mind' ? (
                            <MessageSquareText size={12} strokeWidth={2.2} />
                          ) : (
                            <Sparkles size={12} strokeWidth={2.2} />
                          )}
                          <span className="truncate">{sceneMobileCompactPanelTitle}</span>
                        </span>
                        <span
                          className="block text-[11px] font-semibold leading-snug"
                          style={{
                            fontSize: chatMessageFontSize(11),
                            color: 'rgba(247,248,252,0.94)',
                            display: '-webkit-box',
                            WebkitBoxOrient: 'vertical',
                            WebkitLineClamp: sceneMobileCompactPanelMode === 'insight' ? 3 : 4,
                            overflow: 'hidden',
                            overflowWrap: 'break-word',
                          }}
                        >
                          {sceneMobileCompactPanelText || 'A Emy está preparando algo pra você.'}
                        </span>
                      </button>
                    )}

                    {sceneMobileCompactPanelMode !== 'sparks' && sceneMobileCompactActionCards.length > 0 && (
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                        {sceneMobileCompactActionCards.map((card, index) => {
                          const CardIcon = getSceneActionIcon(card.rawAction || card);

                          return (
                            <button
                              key={card.id || `${card.title}-${index}`}
                              type="button"
                              aria-label={card.title || 'Ação'}
                              title={card.title || 'Ação'}
                              onClick={() => handleSceneSideCardClick(card)}
                              className="flex h-8 items-center justify-center rounded-[13px]"
                              style={{
                                color: card.actionType === 'add_context' ? '#D4AF37' : '#F5F7FB',
                                background: 'rgba(255,255,255,0.045)',
                                border: card.actionType === 'add_context'
                                  ? '1px solid rgba(212,175,55,0.18)'
                                  : '1px solid rgba(255,255,255,0.065)',
                              }}
                            >
                              <CardIcon size={14} strokeWidth={2.25} />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {activeConversationTurns.length > 0 && activeAssistantMessage && activeAssistantMode !== 'sparks' && revealedActiveSceneSideCards.length > 0 && !sceneMobileCompactContextPanelActive && (
                <div className="flex flex-col gap-1.5">
                  {revealedActiveSceneSideCards.map((card, index) => {
                    const CardIcon = getSceneActionIcon(card.rawAction || card);

                    return (
                      <motion.button
                        key={card.id || `${card.title}-${index}`}
                        type="button"
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.22, delay: index * 0.025, ease: [0.22, 1, 0.36, 1] }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          const cardVisibleText = getSceneActionVisibleText(card.rawAction || card, card.mode || activeAssistantMode);
                          const cardInternalPrompt = getSceneActionInternalPrompt(card.rawAction || card, cardVisibleText);
                          const isContextCard = card.actionType === 'add_context' ||
                            normalizeSceneActionText(`${card.id || ''} ${card.title || ''}`).includes('context');

                          if (isContextCard) {
                            setPendingContextRequest({
                              suggestion: {
                                id: card.id,
                                title: card.title,
                                subtitle: card.subtitle,
                                mode: card.mode || activeAssistantMode,
                                visibleText: cardVisibleText,
                                userVisibleText: cardVisibleText,
                                displayText: cardVisibleText,
                                prompt: cardInternalPrompt,
                                internalPrompt: cardInternalPrompt,
                              },
                              choice: {
                                id: `${card.id}_context`,
                                label: 'Contexto',
                                visibleText: cardVisibleText,
                                userVisibleText: cardVisibleText,
                                displayText: cardVisibleText,
                                internalPrompt: cardInternalPrompt,
                                actionPrompt: cardInternalPrompt,
                                contextPlaceholder: 'Conte o contexto para a Emy analisar...',
                              },
                            });
                            setSparksInputActive(true);
                            setForceOpenTextKey((value) => value + 1);
                            return;
                          }

                          if (card.mode === 'insight') {
                            handleBubbleAction?.({
                              type: 'insight_action',
                              insightAction: {
                                ...(card.rawAction || {}),
                                id: card.rawAction?.id || card.id,
                                label: card.rawAction?.label || card.title,
                                visibleText: cardVisibleText,
                                userVisibleText: cardVisibleText,
                                internalPrompt: cardInternalPrompt,
                                prompt: cardInternalPrompt,
                                mode: 'insight',
                              },
                              message: activeAssistantMessage,
                            });
                            return;
                          }

                          sendToEmy(cardVisibleText, null, {
                            overrideMode: 'mind',
                            payloadExtras: {
                              ...emyPersonalizationExtras,
                              featureAction: 'mind_scene_card',
                              actionId: card.id,
                              actionLabel: card.title,
                              actionTitle: card.title,
                              visibleText: cardVisibleText,
                              userVisibleText: cardVisibleText,
                              message: cardInternalPrompt,
                              internalPrompt: cardInternalPrompt,
                              prompt: cardInternalPrompt,
                              activeEmy: 'mind',
                              selectedEmy: 'mind',
                              currentPersona: 'mind',
                              personaId: 'mind',
                              forceResponseMode: 'mind',
                            },
                          });
                        }}
                        className={`${sceneSideItemClass} flex items-center gap-3 rounded-[20px] px-3 py-2 text-left`}
                        style={{
                          color: '#F4F5FA',
                          minHeight: sceneResponseActionCardMinHeight,
                          background: 'linear-gradient(180deg, rgba(27,30,38,0.86), rgba(12,14,20,0.84))',
                          border: card.actionType === 'add_context'
                            ? '1px solid rgba(212,175,55,0.26)'
                            : '1px solid rgba(255,255,255,0.075)',
                          boxShadow: card.actionType === 'add_context'
                            ? '0 12px 30px rgba(0,0,0,0.28), 0 0 18px rgba(212,175,55,0.10)'
                            : '0 12px 30px rgba(0,0,0,0.28)',
                          backdropFilter: 'blur(12px)',
                          WebkitBackdropFilter: 'blur(12px)',
                        }}
                      >
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                          style={{
                            background: card.actionType === 'add_context'
                              ? 'rgba(212,175,55,0.10)'
                              : 'rgba(255,255,255,0.055)',
                            border: card.actionType === 'add_context'
                              ? '1px solid rgba(212,175,55,0.18)'
                              : '1px solid rgba(255,255,255,0.070)',
                            color: card.actionType === 'add_context' ? '#D4AF37' : 'rgba(244,246,252,0.86)',
                            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
                          }}
                        >
                          <CardIcon size={17} strokeWidth={2.1} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-black">{card.title}</span>
                          {card.subtitle && (
                            <span className="mt-0.5 block truncate text-[11px] font-medium" style={{ color: 'rgba(220,225,236,0.64)' }}>
                              {card.subtitle}
                            </span>
                          )}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {shouldShowActiveSceneSparkControls && !sceneMobileCompactContextPanelActive && (
                <motion.div
                  initial={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: sceneHasReplyOptions ? 12 : 0 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: sceneShouldReduceMotion ? 0.08 : 0.26,
                    delay: sceneHasReplyOptions && !sceneShouldReduceMotion ? 0.12 : 0,
                    ease: [0.22, 0.8, 0.25, 1],
                  }}
                  className="flex min-h-0 flex-col gap-2 overscroll-contain"
                  style={{
                    flexShrink: sceneCenterAnswerCards ? 0 : undefined,
                    maxHeight: sceneReplyControlsShouldScroll && !sceneCenterAnswerCards && !sceneReplyTracksVisibleEmy
                      ? activeSceneSparkSelectionLocked
                        ? selectedSceneSparkStackMaxHeight
                        : sceneReplyOptionsPanelMaxHeight
                      : undefined,
                    overflowY: sceneReplyControlsShouldScroll && !sceneCenterAnswerCards && !sceneReplyTracksVisibleEmy
                      ? 'auto'
                      : 'visible',
                    paddingRight: sceneReplyControlsShouldScroll && !sceneReplyTracksVisibleEmy ? 2 : 0,
                    justifyContent: activeSceneSparkSelectionLocked && !sceneMobileReplyAreaClamped ? 'flex-end' : undefined,
                    scrollbarWidth: 'none',
                    WebkitOverflowScrolling: sceneReplyControlsShouldScroll && !sceneReplyTracksVisibleEmy ? 'touch' : undefined,
                    overscrollBehavior: sceneReplyControlsShouldScroll && !sceneReplyTracksVisibleEmy ? 'contain' : undefined,
                  }}
                >
                  {activeSceneSparkSelectionLocked && selectedActiveSceneSparkOption && (
                    <motion.div
                      key="mobile-selected-response-panel"
                      layout
                      initial={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
                      transition={{ duration: sceneShouldReduceMotion ? 0.08 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className={`${sceneSideItemClass} emy-refine-stack`}
                      data-emy-refine-panel="selected"
                      style={{ '--emy-selected-response-min-height': sceneResponseActionCardMinHeight }}
                    >
                      <button
                        type="button"
                        aria-label="Voltar para todas as respostas"
                        title="Voltar"
                        onClick={handleBackActiveSceneSparkSelection}
                        className="emy-refine-back"
                      >
                        <ChevronLeft size={18} strokeWidth={2.35} />
                      </button>

                      <div
                        className="emy-refine-selected"
                        data-context-active={sceneSparkContextGlowActive || undefined}
                      >
                        <span className="emy-refine-selected-text">{selectedActiveSceneSparkOption.text}</span>
                        <button
                          type="button"
                          aria-label="Copiar resposta selecionada"
                          title="Copiar resposta"
                          onClick={async () => {
                            try {
                              await navigator.clipboard?.writeText(selectedActiveSceneSparkOption.text);
                            } catch {}

                            setSceneSparkActionMarks((current) => ({
                              ...current,
                              [selectedActiveSceneSparkIndex]: { type: 'copied', label: 'Copiada' },
                            }));
                            appendConfirmedSceneSparkDecision({
                              text: selectedActiveSceneSparkOption.text,
                              styleLabel: selectedSceneSparkStyleLabel || selectedActiveSceneSparkOption.tag,
                              hasContext: selectedSceneSparkHasContext,
                              optionIndex: selectedActiveSceneSparkIndex,
                            });
                            handleBubbleAction?.({
                              type: 'sparks_option_copied',
                              text: selectedActiveSceneSparkOption.text,
                              option: selectedActiveSceneSparkOption,
                              message: activeAssistantMessage,
                              parentMessageId: activeAssistantMessage?.id,
                            });
                          }}
                          className="emy-refine-copy"
                        >
                          <Copy size={16} strokeWidth={2.25} />
                        </button>
                      </div>

                      <div
                        className="emy-refine-menu"
                        role="group" aria-label="Refinar resposta"
                      >
                        <div className="emy-refine-heading">
                          <Sparkles size={19} strokeWidth={2.25} style={{ color: '#C4B5FD' }} />
                          <span>Refinar resposta</span>
                        </div>
                        <div className="emy-refine-grid">
                          {visibleActiveSceneSparkRefineStyles.map((tone) => {
                            const toneLabel = tone.shortLabel || tone.label;
                            const activeTone = normalizeSceneActionText(selectedSceneSparkToneLabel || selectedSceneSparkStyleLabel || 'Natural');
                            const toneActive = [toneLabel, tone.label].some((label) => normalizeSceneActionText(label) === activeTone);
                            const ToneIcon = normalizeSceneActionText(toneLabel) === 'leve' ? Smile : getSceneToneIcon(toneLabel) || Sparkles;

                            return (
                              <button
                                key={tone.id}
                                type="button"
                                onClick={() => handleRefineActiveSceneSparkOption(tone)}
                                className="emy-refine-tone"
                                data-emy-refinement-option={tone.id}
                                aria-pressed={toneActive}
                              >
                                <ToneIcon size={17} strokeWidth={2.25} className="shrink-0" />
                                <span>{toneLabel}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="emy-refine-footer">
                          <motion.button
                            type="button"
                            aria-label={showSceneSparksContextPanel ? 'Cancelar contexto' : 'Adicionar contexto'}
                            title={sceneSparksContextAppliedText || (showSceneSparksContextPanel ? 'Cancelar contexto' : 'Adicionar contexto')}
                            onClick={handleOpenSceneSparksContextPanel}
                            animate={sceneSparksContextPulseActive && !sceneShouldReduceMotion
                              ? { scale: [1, 1.018, 1] }
                              : { scale: 1 }}
                            transition={{ duration: sceneShouldReduceMotion ? 0.08 : 0.25, ease: [0.22, 1, 0.36, 1] }}
                            className="emy-refine-context"
                            aria-expanded={showSceneSparksContextPanel}
                            data-context-active={Boolean(showSceneSparksContextPanel || sceneSparksContextAppliedText)}
                          >
                            <Plus size={19} strokeWidth={2.35} />
                            <span>{sceneSparksContextAppliedText ? 'Contexto aplicado' : 'Contexto'}</span>
                          </motion.button>
                          <button
                            type="button"
                            disabled={revealedActiveAssistantOptions.length === 0}
                            aria-label="Compartilhar resposta selecionada"
                            title="Compartilhar resposta"
                            onClick={handleShareActiveSceneSparkOption}
                            className="emy-refine-share"
                          >
                            <Share2 size={18} strokeWidth={2.25} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {!activeSceneSparkSelectionLocked && (
                  <div
                    data-emy-reply-list={sceneCenterAnswerCards ? 'true' : undefined}
                    className={sceneCenterAnswerCards
                      ? 'relative flex min-h-0 shrink-0 flex-col gap-2 overscroll-contain hide-scrollbar [&>div]:shrink-0'
                      : 'contents'}
                    style={sceneCenterAnswerCards ? {
                      maxHeight: sceneShowAllAnswerCards
                        ? 'none'
                        : 'var(--emy-reply-list-max-height, none)',
                      overflowY: sceneShowAllAnswerCards ? 'visible' : 'auto',
                      overflowX: 'hidden',
                      scrollbarWidth: 'none',
                    } : undefined}
                  >
                  <AnimatePresence initial={false} mode="popLayout">
                    {sceneActiveResponseActionPanelOpen && (
                      <motion.div
                        key={`scene-active-action-back-${pendingSceneActionFlow?.step || 'root'}`}
                        layout
                        initial={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                        transition={{
                          layout: { duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] },
                          opacity: { duration: sceneShouldReduceMotion ? 0.08 : 0.18 },
                          y: { duration: sceneShouldReduceMotion ? 0.08 : 0.18, ease: [0.22, 1, 0.36, 1] },
                          scale: { duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] },
                        }}
                        className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] leading-none"
                        style={{
                          color: '#F5F7FB',
                          background: 'linear-gradient(180deg, rgba(21,24,33,0.90), rgba(11,13,18,0.88))',
                          border: '1px solid rgba(255,255,255,0.075)',
                          boxShadow: '0 12px 30px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.032)',
                          backdropFilter: 'blur(12px)',
                          WebkitBackdropFilter: 'blur(12px)',
                        }}
                      >
                        <button
                          type="button"
                          aria-label="Voltar para respostas"
                          title="Voltar"
                          onClick={handleBackActiveResponseActionPanel}
                          className="flex h-full w-full items-center justify-center"
                        >
                          <ChevronLeft size={15} strokeWidth={2.35} />
                        </button>
                      </motion.div>
                    )}

                    {sceneActiveResponseActionPanelOpen
                      ? sceneActiveResponseActionPanelActions.map((action, index) => {
                        const ActionIcon = action.contextChoice === 'with_context'
                          ? Plus
                          : getSceneActionIcon(action);
                        const label = pendingSceneActionFlow
                          ? action.title
                          : getSceneInitialActionTitle(action);

                        return (
                          <motion.div
                            key={`scene-active-action-response-${pendingSceneActionFlow?.step || 'root'}-${action.id || index}`}
                            layout
                            initial={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                            transition={{
                              layout: { duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] },
                              opacity: { duration: sceneShouldReduceMotion ? 0.08 : 0.18 },
                              y: { duration: sceneShouldReduceMotion ? 0.08 : 0.18, ease: [0.22, 1, 0.36, 1] },
                              scale: { duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] },
                            }}
                            className="ml-auto flex w-[min(82%,184px)] items-center rounded-[22px] px-3 py-0 text-[12px] leading-none"
                            style={{
                              color: '#F5F7FB',
                              minHeight: sceneResponseActionCardMinHeight,
                              background: action.contextChoice === 'with_context'
                                ? 'linear-gradient(180deg, rgba(38,30,24,0.88), rgba(13,15,22,0.90))'
                                : 'linear-gradient(180deg, rgba(21,24,33,0.90), rgba(11,13,18,0.88))',
                              border: action.contextChoice === 'with_context'
                                ? '1px solid rgba(212,175,55,0.16)'
                                : '1px solid rgba(255,255,255,0.075)',
                              boxShadow: '0 12px 30px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.032)',
                              backdropFilter: 'blur(12px)',
                              WebkitBackdropFilter: 'blur(12px)',
                              transition: 'background 200ms ease, border-color 200ms ease, box-shadow 200ms ease',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => handleSceneActiveResponseActionClick(action)}
                              className="flex min-h-[34px] w-full items-center justify-center gap-1.5 text-center"
                            >
                              <ActionIcon className="shrink-0" size={15} strokeWidth={2.15} />
                              <span className="min-w-0 truncate text-center font-black">
                                {label}
                              </span>
                            </button>
                          </motion.div>
                        );
                      })
                      : visibleSceneSparkResponseItems.map(({ option, index }) => {
                        const optionSelected = selectedSceneSparkIndex === index;

                        return (
                          <motion.div
                            key={`${index}-${option.text}`}
                            data-emy-reply-card="true"
                            layout
                            initial={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: optionSelected ? 1.01 : 1 }}
                            exit={sceneShouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                            transition={{
                              layout: { duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] },
                              opacity: { duration: sceneShouldReduceMotion ? 0.08 : 0.18 },
                              y: { duration: sceneShouldReduceMotion ? 0.08 : 0.18, ease: [0.22, 1, 0.36, 1] },
                              scale: { duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] },
                            }}
                            className={`${sceneSideItemClass} relative rounded-[22px] py-2 pl-3.5 ${showSceneSparkInlineCopyButtons ? 'pr-11' : 'pr-3.5'} text-[12px] leading-snug`}
                            style={{
                              fontSize: chatMessageFontSize(12),
                              paddingTop: chatMessageFontSize(8), paddingBottom: chatMessageFontSize(8),
                              color: '#F5F7FB',
                              minHeight: sceneResponseActionCardMinHeight,
                              background: optionSelected
                                ? 'linear-gradient(180deg, rgba(28,24,44,0.88), rgba(13,15,22,0.90))'
                                : 'linear-gradient(180deg, rgba(21,24,33,0.90), rgba(11,13,18,0.88))',
                              border: optionSelected
                                ? '1.5px solid rgba(122,62,255,0.54)'
                                : '1px solid rgba(255,255,255,0.075)',
                              boxShadow: optionSelected
                                ? '0 13px 30px rgba(0,0,0,0.30), 0 0 14px rgba(122,62,255,0.16), inset 0 1px 0 rgba(255,255,255,0.045)'
                                : '0 12px 30px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.032)',
                              backdropFilter: 'blur(12px)',
                              WebkitBackdropFilter: 'blur(12px)',
                              transition: 'background 200ms ease, border-color 200ms ease, box-shadow 200ms ease',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (sceneIsMobileLayout) {
                                  handleSelectActiveSceneSparkOption(index);
                                  return;
                                }

                                setSelectedSceneSparkIndex((current) => {
                                  const next = current === index ? null : index;
                                  if (next !== current) setShowActiveResponseTonePanel(false);
                                  return next;
                                });
                                setShowSceneSparksContextPanel(false);
                                setSceneSparkActionMarks((current) => ({
                                  ...current,
                                  [index]: current[index] || { type: 'selected', label: 'Selecionada' },
                                }));
                              }}
                              className="block w-full pr-0 text-left"
                              style={{ overflowWrap: 'break-word' }}
                              ref={(el) => {
                                if (el) buttonRefs.current.set(index, el);
                                else buttonRefs.current.delete(index);
                              }}
                            >
                              {option.text}
                            </button>
                            {showSceneSparkInlineCopyButtons && !activeSceneSparkSelectionLocked && (
                              <button
                                type="button"
                                aria-label="Copiar resposta"
                                title="Copiar resposta"
                                onClick={async (event) => {
                                  event.stopPropagation();
                                  try {
                                    await navigator.clipboard?.writeText(option.text);
                                  } catch {}

                                  setSceneSparkActionMarks((current) => ({
                                    ...current,
                                    [index]: { type: 'copied', label: 'Copiada' },
                                  }));
                                  appendConfirmedSceneSparkDecision({
                                    text: option.text,
                                    styleLabel: selectedSceneSparkStyleLabel || option.tag,
                                    hasContext: selectedSceneSparkHasContext,
                                    optionIndex: index,
                                  });
                                  handleBubbleAction?.({
                                    type: 'sparks_option_copied',
                                    text: option.text,
                                    option,
                                    message: activeAssistantMessage,
                                    parentMessageId: activeAssistantMessage?.id,
                                  });
                                }}
                                className="absolute right-3 top-2 flex h-7 w-7 items-center justify-center"
                                style={{
                                  color: optionSelected ? '#FFFFFF' : 'rgba(232,235,244,0.72)',
                                  filter: optionSelected ? 'drop-shadow(0 0 7px rgba(122,62,255,0.32))' : undefined,
                                }}
                              >
                                <Copy size={14} strokeWidth={2} />
                              </button>
                            )}
                          </motion.div>
                        );
                      })}
                  </AnimatePresence>
                  </div>
                  )}

                  <AnimatePresence initial={false}>
                    {!activeSceneSparkSelectionLocked && !sceneActiveResponseActionPanelOpen && showActiveResponseTonePanel && revealedActiveAssistantOptions.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: 8, height: 0 }}
                        transition={{ duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className={`${sceneSideItemClass} overflow-hidden`}
                      >
                        <div
                          className="rounded-[20px] p-2"
                          style={{
                            color: '#F5F7FB',
                            background: 'linear-gradient(180deg, rgba(17,19,26,0.92), rgba(11,13,18,0.90))',
                            border: '1px solid rgba(196,181,253,0.14)',
                            boxShadow: '0 14px 34px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.035)',
                            backdropFilter: 'blur(14px)',
                            WebkitBackdropFilter: 'blur(14px)',
                          }}
                        >
                          <div className="px-1.5 pb-2">
                            <div className="text-[12px] font-black">Refinar resposta</div>
                            {!activeSceneSparkSelectionLocked && (
                              <div className="mt-0.5 text-[10.5px] font-medium" style={{ color: '#8E95A8' }}>
                                {selectedActiveSceneSparkOption ? 'Ajustando a opção selecionada.' : 'Vou usar a primeira opção como base.'}
                              </div>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {visibleActiveSceneSparkRefineStyles.map((tone) => {
                              const toneLabel = tone.shortLabel || tone.label;
                              const ToneIcon = getSceneToneIcon(toneLabel) || Sparkles;

                              return (
                                <button
                                  key={tone.id}
                                  type="button"
                                  onClick={() => handleRefineActiveSceneSparkOption(tone)}
                                  className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-[14px] px-2.5 py-2 text-center text-[10.5px] font-black"
                                  style={{
                                    color: '#F5F7FB',
                                    background: 'rgba(255,255,255,0.038)',
                                    border: '1px solid rgba(255,255,255,0.070)',
                                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.032)',
                                  }}
                                >
                                  <ToneIcon size={12} strokeWidth={2.25} className="shrink-0" />
                                  <span className="min-w-0 truncate">{toneLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {!activeSceneSparkSelectionLocked && !sceneActiveResponseActionPanelOpen && showSceneSparksContextPanel && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: 8, height: 0 }}
                        transition={{ duration: sceneShouldReduceMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className={`${sceneSideItemClass} overflow-hidden`}
                      >
                        <div
                          className="rounded-[20px] p-2.5"
                          style={{
                            color: '#F5F7FB',
                            background: 'linear-gradient(180deg, rgba(17,19,26,0.94), rgba(11,13,18,0.90))',
                            border: '1px solid rgba(212,175,55,0.16)',
                            boxShadow: '0 14px 34px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.035)',
                            backdropFilter: 'blur(14px)',
                            WebkitBackdropFilter: 'blur(14px)',
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[12px] font-black">Adicionar contexto</div>
                              <div className="mt-0.5 text-[10.5px] font-medium leading-snug" style={{ color: '#8E95A8' }}>
                                Conte algo que a Emy precisa saber para melhorar essas respostas.
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label="Fechar contexto"
                              onClick={() => setShowSceneSparksContextPanel(false)}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                              style={{
                                color: '#8E95A8',
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.06)',
                              }}
                            >
                              <X size={13} strokeWidth={2.2} />
                            </button>
                          </div>
                          <textarea
                            value={sceneSparksContextText}
                            onChange={(event) => setSceneSparksContextText(event.target.value)}
                            placeholder="Ex: é meu chefe e eu já pedi isso ontem..."
                            rows={3}
                            className="mt-2 w-full resize-none rounded-[16px] px-3 py-2 text-[12px] outline-none"
                            style={{
                              color: '#F5F7FB',
                              background: 'rgba(255,255,255,0.035)',
                              border: '1px solid rgba(255,255,255,0.070)',
                            }}
                            data-emy-no-feed-swipe="true"
                            data-emy-character-look-disabled="true"
                          />
                          <button
                            type="button"
                            onClick={handleApplySceneSparksContext}
                            className="mt-2 flex h-9 w-full items-center justify-center rounded-[15px] text-[11px] font-black"
                            style={{
                              color: '#1B1605',
                              background: 'linear-gradient(180deg, rgba(242,201,76,0.94), rgba(199,153,22,0.90))',
                              border: '1px solid rgba(255,236,142,0.22)',
                            }}
                          >
                            Usar contexto
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {!activeSceneSparkSelectionLocked && (
                  <div
                    data-emy-reply-actions="true"
                    className={`${sceneSideItemClass} mt-0.5 flex items-center gap-1 rounded-[20px] p-1`}
                    style={{
                      background: 'rgba(11,13,18,0.66)',
                      border: '1px solid rgba(255,255,255,0.075)',
                      boxShadow: '0 12px 28px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.035)',
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                    }}
                  >
                    <button
                      type="button"
                      disabled={revealedActiveAssistantOptions.length === 0}
                      aria-label="Refinar resposta"
                      title="Refinar resposta"
                      onClick={handleToggleActiveSceneRefinePanel}
                      className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-[15px] px-2 disabled:opacity-45"
                      style={{
                        color: '#FFFFFF',
                        background: showActiveResponseTonePanel
                          ? 'linear-gradient(180deg, rgba(122,62,255,0.34), rgba(76,29,149,0.28))'
                          : 'linear-gradient(180deg, rgba(122,62,255,0.24), rgba(76,29,149,0.18))',
                        border: '1px solid rgba(196,181,253,0.20)',
                        boxShadow: '0 0 14px rgba(122,62,255,0.10), inset 0 1px 0 rgba(255,255,255,0.045)',
                      }}
                    >
                      <Sparkles size={15} strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      aria-label="Abrir opções de conversa"
                      title="Opções de conversa"
                      onClick={handleToggleActiveResponseActionPanel}
                      className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-[15px] px-2"
                      style={{
                        color: showActiveResponseActionPanel ? '#1B1605' : '#F5F7FB',
                        background: showActiveResponseActionPanel
                          ? 'linear-gradient(180deg, rgba(242,201,76,0.92), rgba(199,153,22,0.88))'
                          : 'rgba(255,255,255,0.045)',
                        border: showActiveResponseActionPanel
                          ? '1px solid rgba(255,236,142,0.22)'
                          : '1px solid rgba(255,255,255,0.065)',
                      }}
                    >
                      <MessageSquarePlus size={15} strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      disabled={revealedActiveAssistantOptions.length === 0}
                      aria-label="Compartilhar resposta"
                      title="Compartilhar resposta"
                      onClick={handleShareActiveSceneSparkOption}
                      className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-[15px] px-2 disabled:opacity-45"
                      style={{
                        color: '#F5F7FB',
                        background: 'rgba(255,255,255,0.045)',
                        border: '1px solid rgba(255,255,255,0.065)',
                      }}
                    >
                      <Share2 size={14} strokeWidth={2.25} />
                    </button>
                  </div>
                  )}
                </motion.div>
              )}
            </div>
          </div>
        </div>
      )}

      {verticalScreen === 'scene' && !sceneHistoryExiting && sceneHistoryDesktopButtonVisible && (
        <motion.button
          type="button"
          aria-label={sceneHistoryExpanded ? 'Voltar ao chat inferior' : 'Abrir histórico do chat'}
          title={sceneHistoryExpanded ? 'Voltar ao chat inferior' : 'Abrir histórico'}
          aria-expanded={sceneHistoryExpanded}
          className="absolute z-[24] flex h-10 w-10 items-center justify-center rounded-full active:scale-95"
          style={{
            left: sceneHistoryDesktopButtonVisible
              ? 'calc(50% - min(198px, calc(50vw - 96px)) - 64px)'
              : 'calc(50vw - min(180px, calc(50vw - 56px)) - 64px)',
            bottom: 'calc(var(--emy-safe-bottom) + 18px)',
            color: '#FFFFFF',
            background: 'rgba(8,10,15,0.34)',
            border: '1px solid rgba(255,255,255,0.08)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
          whileHover={{ y: sceneHistoryExpanded ? 2 : -2 }}
          whileTap={{ scale: 0.94 }}
          onClick={sceneHistoryExpanded ? closeSceneHistory : openSceneHistory}
          data-emy-no-feed-swipe="true"
          data-emy-character-look-disabled="true"
        >
          {sceneHistoryExpanded
            ? <ChevronDown size={22} strokeWidth={2.5} />
            : <ChevronUp size={22} strokeWidth={2.5} />}
        </motion.button>
      )}


      <AnimatePresence>
        {voiceCallOverlayActive && (
          <motion.div
            key="emy-voice-call"
            className="pointer-events-none absolute inset-0 z-[32]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              className="pointer-events-none absolute left-0 right-0 mx-auto flex items-center justify-center px-5"
              style={{
                bottom: sceneIsMobileLayout
                  ? 'calc(var(--emy-safe-bottom) + 64px)'
                  : 'calc(var(--emy-safe-bottom) + 16px)',
              }}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <motion.div
                className="pointer-events-auto flex flex-row items-center justify-center gap-3"
                animate={{ opacity: voiceCallTypingTransition ? 0 : 1, scale: voiceCallTypingTransition ? 0.82 : 1 }}
                transition={{ duration: 0.18 }}
                style={{
                  pointerEvents: voiceCallTypingTransition ? 'none' : 'auto',
                  position: 'relative',
                  top: sceneIsMobileLayout ? 48 : 0,
                }}
              >
              <button
                type="button"
                aria-label={voiceCallMuted ? 'Ativar microfone' : 'Mutar microfone'}
                title={voiceCallMuted ? 'Ativar microfone' : 'Mutar microfone'}
                onClick={handleToggleVoiceCallMute}
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full"
                style={{
                  order: 2,
                  color: '#F5F7FB',
                  background: voiceCallMuted
                    ? 'linear-gradient(180deg, rgba(36,30,54,0.94), rgba(13,15,22,0.92))'
                    : 'linear-gradient(180deg, rgba(21,24,33,0.94), rgba(11,13,18,0.92))',
                  border: voiceCallMuted
                    ? '1px solid rgba(196,181,253,0.24)'
                    : '1px solid rgba(255,255,255,0.095)',
                  boxShadow: '0 14px 34px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.045)',
                }}
              >
                {voiceCallMuted ? (
                  <MicOff size={20} strokeWidth={2.35} />
                ) : (
                  <Mic size={20} strokeWidth={2.35} />
                )}
              </button>

              <button
                type="button"
                aria-label={voiceCallSpeakerMuted ? 'Ativar som' : 'Silenciar som'}
                title={voiceCallSpeakerMuted ? 'Ativar som' : 'Silenciar som'}
                onClick={() => {
                  const nextMuted = !voiceCallSpeakerMuted;
                  setVoiceCallSpeakerMuted(nextMuted);
                  mobileLiveVoice.setOutputMuted(nextMuted);
                  if (nextMuted) stopEmySpeech();
                }}
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full"
                style={{
                  order: 1,
                  color: '#F5F7FB',
                  background: 'linear-gradient(180deg, rgba(21,24,33,0.94), rgba(11,13,18,0.92))',
                  border: '1px solid rgba(255,255,255,0.095)',
                  boxShadow: '0 14px 34px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.045)',
                }}
              >
                {voiceCallSpeakerMuted ? <VolumeX size={20} strokeWidth={2.35} /> : <Volume2 size={20} strokeWidth={2.35} />}
              </button>

              <button
                type="button"
                aria-label="Encerrar chamada"
                title="Encerrar chamada"
                onClick={handleEndVoiceCall}
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full"
                style={{
                  order: 3,
                  color: '#FFFFFF',
                  background: 'linear-gradient(180deg, rgba(239,68,68,0.96), rgba(153,27,27,0.94))',
                  border: '1px solid rgba(252,165,165,0.28)',
                  boxShadow: '0 14px 34px rgba(127,29,29,0.32), inset 0 1px 0 rgba(255,255,255,0.10)',
                }}
              >
                <PhoneOff size={20} strokeWidth={2.35} />
              </button>
              </motion.div>

              {voiceCallOptionsOpen && (
                <div
                  className="pointer-events-auto absolute flex flex-col items-center gap-2.5"
                  style={{
                    right: sceneIsMobileLayout ? 20 : 26,
                    bottom: sceneIsMobileLayout ? 12 : 60,
                  }}
                >
                  {[
                    { id: 'keyboard', icon: Keyboard, label: 'Voltar para digitar' },
                    { id: 'memory', icon: Brain, label: 'Memória' },
                    { id: 'files', icon: FolderOpen, label: 'Anexar' },
                  ].map(({ id, icon: Icon, label }) => (
                    <motion.button
                      key={id}
                      type="button"
                      aria-label={label}
                      title={label}
                      disabled={voiceCallTypingTransition}
                      onClick={() => {
                        if (id === 'keyboard') {
                          handleReturnFromVoiceCallToTyping();
                          return;
                        }
                        setVoiceCallOptionsOpen(false);
                        if (id === 'files') {
                          // Reuse the chat's file picker without changing voice-call state.
                          window.dispatchEvent(new CustomEvent('emy:voice-call-file'));
                        }
                        if (id === 'memory') setMenuOpen(true);
                      }}
                      initial={false}
                      animate={id === 'keyboard'
                        ? {
                            width: voiceCallTypingTransition ? (sceneIsMobileLayout ? 175 : 220) : 48,
                            height: voiceCallTypingTransition ? 52 : 48,
                            borderRadius: voiceCallTypingTransition ? 26 : 24,
                          }
                        : { opacity: voiceCallTypingTransition ? 0 : 1, x: voiceCallTypingTransition ? 32 : 0 }}
                      transition={{ duration: sceneShouldReduceMotion ? 0.08 : 0.30, ease: [0.22, 1, 0.36, 1] }}
                      className="relative flex h-[48px] w-[48px] shrink-0 items-center overflow-hidden rounded-full"
                      style={{
                        alignSelf: id === 'keyboard' ? 'flex-end' : undefined,
                        justifyContent: id === 'keyboard' && voiceCallTypingTransition ? 'flex-end' : 'center',
                        paddingRight: id === 'keyboard' && voiceCallTypingTransition ? 14 : 0,
                        color: '#F5F7FB',
                        background: 'linear-gradient(180deg, rgba(21,24,33,0.96), rgba(11,13,18,0.94))',
                        border: '1px solid rgba(255,255,255,0.095)',
                        boxShadow: '0 12px 28px rgba(0,0,0,.32)',
                      }}
                    >
                      {id === 'keyboard' && (
                        <motion.span
                          initial={false}
                          animate={{ opacity: voiceCallTypingTransition ? 1 : 0, x: voiceCallTypingTransition ? 0 : 9 }}
                          transition={{ duration: 0.18, delay: voiceCallTypingTransition ? 0.1 : 0 }}
                          className="pointer-events-none absolute left-4 whitespace-nowrap text-[13px] font-medium"
                          aria-hidden="true"
                        >
                          Digite aqui...
                        </motion.span>
                      )}
                      <Icon size={20} strokeWidth={2.2} className="shrink-0" />
                    </motion.button>
                  ))}
                </div>
              )}

              <button
                type="button"
                aria-label="Mais opções"
                title="Mais opções"
                disabled={voiceCallTypingTransition}
                onClick={() => setVoiceCallOptionsOpen((open) => !open)}
                className="pointer-events-auto absolute flex h-[52px] w-[52px] items-center justify-center overflow-hidden rounded-full"
                style={{
                  right: sceneIsMobileLayout ? 18 : 24,
                  bottom: sceneIsMobileLayout ? -48 : 0,
                  color: '#F5F7FB',
                  background: 'linear-gradient(180deg, rgba(21,24,33,0.94), rgba(11,13,18,0.92))',
                  border: '1px solid rgba(255,255,255,0.095)',
                  boxShadow: '0 14px 34px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.045)',
                }}
              >
                <motion.span
                  className="flex items-center justify-center"
                  animate={{ rotate: voiceCallOptionsOpen ? 45 : 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Plus size={21} strokeWidth={2.35} />
                </motion.span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        ref={bottomBarRef}
        className="absolute left-0 right-0 z-20 bottom-0"
        onPointerDownCapture={handleSceneBottomBarPointerDown}
        style={{
          background: 'transparent',
          bottom: keyboardOpen ? `${keyboardInsetHeight}px` : undefined,
          paddingBottom: keyboardOpen ? 0 : 'var(--emy-safe-bottom)',
          // Bring the composer closer to the IME while preserving the small
          // disclaimer strip below it; the character and scene stay fixed.
          transform: keyboardOpen
            ? 'translate3d(0, -18px, 0)'
            : topMenuExpanded ? 'translate3d(0, -74px, 0)' : 'translate3d(0, -12px, 0)',
          transition: keyboardOpen ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
      >
        <div data-emy-interactive="true" data-emy-composer="true" className={`mx-auto w-full ${isFullChatView ? 'max-w-[760px]' : 'max-w-[620px]'} lg:max-w-[760px]`}>
        {!voiceCallActive && (
        <ChatInput
  key={chatInputResetKey}
  onSend={handleSend}
  onModeSelect={handleModeSelect}
  disabled={usageInputBlocked}
  disabledPlaceholder={limitInputPlaceholder}
  isResponding={isTyping}
  onCancelResponse={handleCancelEmyResponse}
  activeMode={activeMode}
  emyMode={emyMode}
  sparksSessionActive={sparksSessionActive}
  hideSparksQuickActions={
    welcomeQuickActionsLocked ||
    displayMessages.some((message) => message?.role === 'user')
  }
  onExitSparks={handleExitSparks}
  onSparksInputChange={setSparksInputActive}
  forceOpenTextKey={forceOpenTextKey}
  onSparksQuickAction={handleSparksQuickAction}
  pendingContextMode={Boolean(sceneSparkContextInputMode || pendingContextRequest || pendingWelcomeContextAction)}
  pendingContextLabel={
    sceneSparkContextInputMode
      ? 'Contexto'
      : pendingWelcomeContextAction
      ? pendingWelcomeContextAction.label || 'Começar'
      : pendingContextRequest
      ? pendingContextRequest.suggestion?.title || pendingContextRequest.suggestion?.categoryLabel || 'Ação'
      : ''
  }
  pendingContextPlaceholder={
    sceneSparkContextInputMode
      ? 'Adicione contexto para esta resposta...'
      : pendingWelcomeContextAction
      ? 'Conte o contexto para a Emy usar'
      : pendingContextRequest
      ? pendingContextRequest.choice?.contextPlaceholder || 'Digite o contexto...'
      : 'Digite o contexto...'
  }
  onCancelPendingContext={handleCancelPendingContext}
  restoreSparksOnCancelContext={!sceneSparkContextInputMode}
  onStartVoiceCall={handleStartVoiceCall}
  onAttachMenuOpenChange={setSceneAttachMenuOpen}
  sparksUseMemories={sparksUseMemories}
  onToggleSparksMemories={() => {
    setSparksUseMemories((prev) => !prev);
    setAdaptiveSparksSuggestions(LOCAL_DEFAULT_ADAPTIVE_SPARKS);
    adaptiveSuggestionsLoadedForRef.current = '';
  }}
  hasSparksMemory={hasSparksMemory}
  sparksMemory={sparksMemory}
  selectedMemoryId={selectedMemoryId}
  memoryOwnerId={user?.id || null}
  onFeatureAction={handleFeatureAction}
  onSparksMemoryChange={(val, record) => {
    const hadMemory = hasSparksMemory;
    const nextMemory = String(val || '').trim();
    setSparksMemory(nextMemory, record);
    if (nextMemory) setSparksUseMemories(true);
    // Só mostra aviso se já existir uma conversa em andamento
    if (!hadMemory && nextMemory && messages.length > 0) {
      showConversationTitleToast('Memória ativada', 'Próximas respostas usarão esse contexto');
    }
  }}
  memories={userMemories}
  targetGender={targetGender}
  onTargetGenderChange={handleTargetGenderChange}
  relationshipType={relationshipType}
  onRelationshipTypeChange={handleRelationshipTypeChange}
  voiceCallActive={voiceCallOverlayActive}
/>
        )}
        </div>
      </div>
      {keyboardOpen && !voiceCallActive && (
        <p
          data-emy-keyboard-disclaimer="true"
          className="pointer-events-none absolute z-30 text-center text-[10px] leading-3"
          style={{
            left: '50%',
            width: 'min(362px, calc(100vw - 24px))',
            bottom: `${keyboardInsetHeight + 7}px`,
            transform: 'translateX(-50%)',
            color: '#F5F7FB',
            background: 'transparent',
            border: 'none',
            textShadow: '0 1px 3px rgba(0,0,0,0.9), 0 0 4px rgba(0,0,0,0.5)',
            whiteSpace: 'nowrap',
          }}
        >
          A Emy pode cometer erros. Verifique informações importantes.
        </p>
      )}
    </div>
    </div>
  );
}


function ProjectPickerSheet({
  open,
  projects = [],
  currentConversationId,
  currentTitle = '',
  draftName = '',
  onDraftNameChange,
  loading = false,
  onClose,
  onAddToProject,
  onCreateProject,
}) {
  const safeProjects = Array.isArray(projects) ? projects : [];

  const availableProjects = safeProjects.filter((project) => {
    const ids = Array.isArray(project?.conversation_ids)
      ? project.conversation_ids.map(String)
      : [];

    return !ids.includes(String(currentConversationId || ''));
  });

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[80]"
            style={{
              background: 'rgba(0,0,0,0.54)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-0 right-0 bottom-0 z-[81] px-4 pt-3"
            style={{
              paddingBottom: 'calc(18px + var(--emy-safe-bottom))',
            }}
            initial={{ y: 320, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 320, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className="mx-auto max-w-md rounded-[28px] overflow-hidden"
              style={{
                background:
                  'linear-gradient(180deg, rgba(21,24,33,0.98), rgba(11,13,18,0.98))',
                border: '1px solid rgba(255,255,255,0.075)',
                boxShadow:
                  '0 -22px 64px rgba(0,0,0,0.58), 0 0 24px rgba(122,62,255,0.06)',
                backdropFilter: 'blur(22px)',
                WebkitBackdropFilter: 'blur(22px)',
              }}
            >
              <div className="flex justify-center pt-2.5">
                <div
                  className="w-10 h-1 rounded-full"
                  style={{ background: 'rgba(255,255,255,0.12)' }}
                />
              </div>

              <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[16px] font-bold" style={{ color: '#F5F7FB' }}>
                    Colocar em projeto
                  </p>
                  <p className="text-[12px] mt-1 truncate" style={{ color: '#8E95A8' }}>
                    {currentTitle || 'Conversa atual'}
                  </p>
                </div>

                <motion.button
                  whileTap={{ scale: 0.92 }}
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'rgba(255,255,255,0.045)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    color: '#8E95A8',
                    opacity: loading ? 0.6 : 1,
                  }}
                  aria-label="Fechar"
                >
                  <X size={16} />
                </motion.button>
              </div>

              <div className="px-3 pb-3">
                <div
                  className="rounded-[20px] p-3 mb-3"
                  style={{
                    background: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(255,255,255,0.055)',
                  }}
                >
                  <p
                    className="text-[11px] font-bold uppercase tracking-[0.14em] mb-2"
                    style={{ color: '#8E95A8' }}
                  >
                    Criar novo projeto
                  </p>

                  <div className="flex items-center gap-2">
                    <input
                      value={draftName}
                      onChange={(event) => onDraftNameChange?.(event.target.value)}
                      placeholder="Nome do projeto"
                      disabled={loading}
                      className="flex-1 h-10 rounded-[14px] px-3 text-[13px] outline-none"
                      style={{
                        background: 'rgba(17,19,26,0.82)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        color: '#F5F7FB',
                      }}
                    />

                    <motion.button
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      onClick={onCreateProject}
                      disabled={loading || !String(draftName || '').trim()}
                      className="w-10 h-10 rounded-[14px] flex items-center justify-center flex-shrink-0"
                      style={{
                        background: String(draftName || '').trim()
                          ? 'rgba(122,62,255,0.12)'
                          : 'rgba(255,255,255,0.04)',
                        border: String(draftName || '').trim()
                          ? '1px solid rgba(167,139,250,0.18)'
                          : '1px solid rgba(255,255,255,0.055)',
                        color: String(draftName || '').trim() ? '#A78BFA' : '#5F6678',
                        opacity: loading ? 0.7 : 1,
                      }}
                    >
                      <Plus size={16} />
                    </motion.button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 max-h-[42dvh] overflow-y-auto hide-scrollbar">
                  {availableProjects.length === 0 ? (
                    <div
                      className="rounded-[18px] px-3 py-4 text-center"
                      style={{
                        background: 'rgba(255,255,255,0.022)',
                        border: '1px solid rgba(255,255,255,0.05)',
                      }}
                    >
                      <FolderOpen size={18} style={{ color: '#8E95A8', margin: '0 auto 8px' }} />
                      <p className="text-[12px]" style={{ color: '#8E95A8' }}>
                        Nenhum projeto disponível. Crie um novo acima.
                      </p>
                    </div>
                  ) : (
                    availableProjects.map((project) => (
                      <motion.button
                        key={project.id}
                        whileTap={{ scale: 0.982 }}
                        type="button"
                        disabled={loading}
                        onClick={() => onAddToProject?.(project)}
                        className="w-full rounded-[18px] px-3 py-3 flex items-center gap-3 text-left"
                        style={{
                          background: 'rgba(255,255,255,0.025)',
                          border: '1px solid rgba(255,255,255,0.055)',
                          opacity: loading ? 0.72 : 1,
                        }}
                      >
                        <span
                          className="w-9 h-9 rounded-[14px] flex items-center justify-center flex-shrink-0"
                          style={{
                            background: 'rgba(255,255,255,0.035)',
                            border: '1px solid rgba(255,255,255,0.06)',
                          }}
                        >
                          {project.icon_emoji || <FolderOpen size={16} style={{ color: '#8E95A8' }} />}
                        </span>

                        <span className="flex flex-col flex-1 min-w-0">
                          <span
                            className="text-[13.5px] font-semibold truncate"
                            style={{ color: '#F5F7FB' }}
                          >
                            {project.name || 'Projeto'}
                          </span>

                          <span className="text-[11px]" style={{ color: '#6F7788' }}>
                            {(project.conversation_ids || []).length} conversa{(project.conversation_ids || []).length === 1 ? '' : 's'}
                          </span>
                        </span>

                        <Check size={15} style={{ color: '#8E95A8' }} />
                      </motion.button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
