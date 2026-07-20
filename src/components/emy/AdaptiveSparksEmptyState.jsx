// Emy Dark version
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  RefreshCw,
  Heart,
  Reply,
  AtSign,
  Moon,
  Sun,
  Calendar,
  AlertCircle,
  MessageCircle,
  Star,
} from 'lucide-react';

const STYLE_STORAGE_KEY = 'emy_sparks_visible_style_ids_v1';
const ACTION_STORAGE_KEY = 'emy_sparks_visible_action_ids_v1';

const MAX_VISIBLE_STYLES = 9;
const MIN_VISIBLE_STYLES = 1;
const MAX_VISIBLE_ACTIONS = 5;
const MIN_VISIBLE_ACTIONS = 3;

const OPENING_HOOK_STORAGE_KEY = 'emy_sparks_opening_hook_counter_v1';

const SPARKS_OPENING_MESSAGES = [
  'O que aconteceu dessa vez?',
  'Tem alguém ocupando seus pensamentos?',
  'Me conta, o que você quer responder?',
  'Vamos destravar essa conversa?',
  'Alguém te deixou sem saber o que dizer?',
  'Hoje a gente começa, responde ou entende?',
  'Qual conversa vamos salvar agora?',
  'Tem mensagem esperando uma boa resposta?',
  'Vamos encontrar o jeito certo de falar?',
  'Me conta o que está acontecendo.',
];

function getOpeningHookIndex() {
  if (typeof window === 'undefined') return 0;

  try {
    const currentCounter = Number(window.localStorage.getItem(OPENING_HOOK_STORAGE_KEY) || 0);
    const nextIndex = Number.isFinite(currentCounter)
      ? currentCounter % SPARKS_OPENING_MESSAGES.length
      : 0;

    window.localStorage.setItem(OPENING_HOOK_STORAGE_KEY, String(nextIndex + 1));

    return nextIndex;
  } catch {
    const dayIndex = Math.floor(Date.now() / 86400000);
    return dayIndex % SPARKS_OPENING_MESSAGES.length;
  }
}

const DEFAULT_ACTIONS = [
  {
    id: 'default_start',
    title: 'Começar assunto',
    subtitle: 'Abrir conversa do jeito certo',
    tag: 'Recomendado',
    tagType: 'purple',
    recommended: true,
    prompt: 'Crie mensagens prontas para começar uma conversa leve, natural e interessante.',
    topicId: 'default',
    topicLabel: 'conversa',
    needsDetail: false,
  },
  {
    id: 'default_continue',
    title: 'Continuar conversa',
    subtitle: 'Não deixar o papo morrer',
    tag: '',
    tagType: '',
    recommended: false,
    prompt: 'Crie mensagens prontas para continuar uma conversa sem deixar o papo morrer e sem parecer forçado.',
    topicId: 'default',
    topicLabel: 'conversa',
    needsDetail: false,
  },
  {
    id: 'default_invite',
    title: 'Chamar pra sair',
    subtitle: 'Convidar de um jeito natural',
    tag: '',
    tagType: '',
    recommended: false,
    prompt: 'Crie mensagens prontas para chamar alguém para sair de forma leve e confiante.',
    topicId: 'default',
    topicLabel: 'convite',
    needsDetail: false,
  },
];

const INSTAGRAM_SUBACTIONS = [
  {
    id: 'instagram_story_reply',
    title: 'Responder story',
    subtitle: 'Responder sem parecer forçado',
    prompt: 'Crie mensagens prontas para responder story do Instagram de forma natural, curta e sem parecer forçado.',
    topicId: 'instagram_story',
    topicLabel: 'story',
  },
  {
    id: 'instagram_highlight_reply',
    title: 'Responder destaque',
    subtitle: 'Puxar assunto pelo destaque',
    prompt: 'Crie mensagens prontas para responder um destaque do Instagram puxando assunto pelo destaque, sem parecer invasivo.',
    topicId: 'instagram_highlight',
    topicLabel: 'destaque',
  },
  {
    id: 'instagram_post_comment',
    title: 'Comentar foto/post',
    subtitle: 'Comentar sem passar vergonha',
    prompt: 'Crie mensagens prontas para comentar uma foto ou post do Instagram de forma natural, leve e sem passar vergonha.',
    topicId: 'instagram_post',
    topicLabel: 'foto ou post',
  },
  {
    id: 'ask_instagram',
    title: 'Pedir Instagram',
    subtitle: 'Pedir de um jeito leve',
    prompt: 'Crie mensagens prontas para pedir o Instagram de forma leve, natural e confiante.',
    topicId: 'instagram',
    topicLabel: 'instagram',
  },
  {
    id: 'instagram_profile_hook',
    title: 'Puxar assunto pelo perfil',
    subtitle: 'Usar bio/fotos como gancho',
    prompt: 'Crie mensagens prontas para puxar assunto usando bio, fotos ou vibe do perfil do Instagram como gancho, sem parecer stalker.',
    topicId: 'instagram_profile',
    topicLabel: 'perfil',
  },
  {
    id: 'instagram_reaction_reply',
    title: 'Responder reação',
    subtitle: 'Continuar depois de curtida/reação',
    prompt: 'Crie mensagens prontas para responder uma curtida ou reação no Instagram de forma leve e natural.',
    topicId: 'instagram_reaction',
    topicLabel: 'reação',
  },
].map((action) => ({
  ...action,
  category: 'instagram',
  categoryLabel: 'Instagram',
  tag: '',
  tagType: '',
  recommended: false,
  needsDetail: false,
}));

const EXTRA_ACTIONS = [
  {
    id: 'instagram',
    title: 'Instagram',
    subtitle: 'Stories, destaques e comentários',
    prompt: 'Crie mensagens prontas para interações no Instagram.',
    topicId: 'instagram',
    topicLabel: 'instagram',
    category: 'instagram',
    children: INSTAGRAM_SUBACTIONS,
  },
  {
    id: 'reply_message',
    title: 'Responder mensagem',
    subtitle: 'Criar uma resposta pronta',
    prompt: 'Crie mensagens prontas para responder uma mensagem recebida de forma natural, clara e interessante.',
    topicId: 'reply',
    topicLabel: 'resposta',
  },
  {
    id: 'compliment',
    title: 'Elogiar',
    subtitle: 'Elogiar sem parecer forçado',
    prompt: 'Crie mensagens prontas para elogiar de forma natural, charmosa e sem parecer exagerado.',
    topicId: 'compliment',
    topicLabel: 'elogio',
  },
  {
    id: 'revive_chat',
    title: 'Reacender conversa',
    subtitle: 'Voltar sem parecer carente',
    prompt: 'Crie mensagens prontas para reacender uma conversa que esfriou, sem parecer carente ou forçado.',
    topicId: 'revive',
    topicLabel: 'reacender conversa',
  },
  {
    id: 'good_morning',
    title: 'Mandar bom dia',
    subtitle: 'Bonito e natural',
    prompt: 'Crie mensagens prontas de bom dia com tom natural, bonito e interessante, sem ficar meloso demais.',
    topicId: 'good_morning',
    topicLabel: 'bom dia',
  },
  {
    id: 'post_date',
    title: 'Pós-encontro',
    subtitle: 'Depois de sair juntos',
    prompt: 'Crie mensagens prontas para mandar depois de um encontro, de forma natural, leve e com interesse.',
    topicId: 'after_date',
    topicLabel: 'pós-encontro',
  },
  {
    id: 'apologize',
    title: 'Pedir desculpa',
    subtitle: 'Com maturidade',
    prompt: 'Crie mensagens prontas para pedir desculpa com maturidade, responsabilidade e sem exagerar.',
    topicId: 'apology',
    topicLabel: 'desculpa',
  },
  {
    id: 'soft_flirt_action',
    title: 'Flertar leve',
    subtitle: 'Sutil e envolvente',
    prompt: 'Crie mensagens prontas para flertar de forma leve, sutil, respeitosa e envolvente.',
    topicId: 'soft_flirt',
    topicLabel: 'flerte leve',
  },
  {
    id: 'good_question',
    title: 'Pergunta boa',
    subtitle: 'Abrir conversa fácil',
    prompt: 'Crie perguntas prontas para abrir uma conversa boa, natural e fácil de responder.',
    topicId: 'question',
    topicLabel: 'pergunta',
  },
  {
    id: 'date_idea',
    title: 'Ideia de encontro',
    subtitle: 'Sugerir algo leve',
    prompt: 'Crie mensagens prontas para sugerir uma ideia de encontro de forma leve, natural e convidativa.',
    topicId: 'date_idea',
    topicLabel: 'encontro',
  },
].map((action) => ({
  ...action,
  tag: '',
  tagType: '',
  recommended: false,
  needsDetail: false,
}));

const DISPLAY_ACTIONS = [...DEFAULT_ACTIONS, ...EXTRA_ACTIONS];
const ALL_ACTIONS = [
  ...DISPLAY_ACTIONS,
  ...EXTRA_ACTIONS.flatMap((action) => (Array.isArray(action.children) ? action.children : [])),
];
const ACTION_BY_ID = ALL_ACTIONS.reduce((acc, action) => {
  acc[action.id] = action;
  return acc;
}, {});

const DEFAULT_ACTION_IDS = [
  'reply_message',
  'default_start',
  'instagram',
  'default_continue',
  'default_invite',
];

const ALL_STYLES = [
  {
    id: 'natural',
    label: 'Natural',
    subtitle: 'Leve e segura',
    icon: '✦',
    instruction: 'Crie opções leves, simples e naturais.',
  },
  {
    id: 'funny',
    label: 'Engraçada',
    subtitle: 'Leve e divertida',
    icon: '○',
    instruction: 'Crie opções mais engraçadas, leves e naturais.',
  },
  {
    id: 'bold',
    label: 'Ousada',
    subtitle: 'Com atitude',
    icon: '◆',
    instruction: 'Crie opções mais ousadas, confiantes e naturais, sem exagerar.',
  },
  {
    id: 'charming',
    label: 'Charmosa',
    subtitle: 'Envolvente',
    icon: '♡',
    instruction: 'Crie opções charmosas, elegantes e envolventes, sem ser explícito.',
  },
  {
    id: 'direct',
    label: 'Direta',
    subtitle: 'Sem enrolar',
    icon: '→',
    instruction: 'Crie opções diretas, simples e confiantes, sem parecer fria ou agressiva.',
  },
  {
    id: 'random_mix',
    label: 'Aleatória',
    subtitle: 'Mistura estilos',
    icon: '✧',
    instruction: 'Gere respostas variadas: natural, engraçada, ousada, esperta, direta e criativa.',
  },
  {
    id: 'romantic_soft',
    label: 'Carinhosa',
    subtitle: 'Mais doce',
    icon: '♥',
    instruction: 'Crie opções carinhosas, doces e naturais, sem exagerar.',
  },
  {
    id: 'mysterious',
    label: 'Misteriosa',
    subtitle: 'Curiosa',
    icon: '◌',
    instruction: 'Crie opções com um tom misterioso, curioso e interessante, sem parecer forçado.',
  },
  {
    id: 'smart',
    label: 'Inteligente',
    subtitle: 'Esperta',
    icon: '◇',
    instruction: 'Crie opções inteligentes, bem pensadas e naturais.',
  },
  {
    id: 'cute',
    label: 'Fofa',
    subtitle: 'Leve',
    icon: '•',
    instruction: 'Crie opções fofas, leves e simples, sem ficar infantil.',
  },
  {
    id: 'confident',
    label: 'Confiante',
    subtitle: 'Segura',
    icon: '↑',
    instruction: 'Crie opções confiantes, seguras e naturais, sem parecer arrogante.',
  },
  {
    id: 'creative',
    label: 'Criativa',
    subtitle: 'Diferente',
    icon: '✺',
    instruction: 'Crie opções criativas, diferentes e naturais, sem exagerar.',
  },
  {
    id: 'soft_flirt',
    label: 'Flerte leve',
    subtitle: 'Sutil',
    icon: '☾',
    instruction: 'Crie opções com flerte leve, sutil e respeitoso, sem ser explícito.',
  },
  {
    id: 'curious',
    label: 'Curiosa',
    subtitle: 'Puxa conversa',
    icon: '?',
    instruction: 'Crie opções curiosas, que puxem assunto de forma natural e interessante.',
  },
];

const STYLE_BY_ID = ALL_STYLES.reduce((acc, style) => {
  acc[style.id] = style;
  return acc;
}, {});

const DEFAULT_STYLE_IDS = [
  'natural',
  'funny',
  'bold',
  'charming',
  'direct',
  'random_mix',
  'romantic_soft',
  'mysterious',
  'smart',
];

const STYLE_VISUALS = {
  natural: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  funny: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  bold: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  charming: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  direct: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  random_mix: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  romantic_soft: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  mysterious: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  smart: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  cute: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  confident: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  creative: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  soft_flirt: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
  curious: { color: '#A78BFA', bg: 'rgba(21,24,33,0.72)', bgActive: 'rgba(122,62,255,0.070)', border: 'rgba(255,255,255,0.075)', borderActive: 'rgba(167,139,250,0.26)', glow: 'rgba(122,62,255,0.060)' },
};

const MEMORY_STYLE_VISUAL = {
  color: '#D4AF37',
  bg: 'rgba(21,24,33,0.72)',
  bgActive: 'rgba(212,175,55,0.075)',
  border: 'rgba(255,255,255,0.075)',
  borderActive: 'rgba(212,175,55,0.28)',
  glow: 'rgba(212,175,55,0.12)',
  textShadow: '0 0 10px rgba(212,175,55,0.18)',
};

function getStyleVisual(styleId) {
  return STYLE_VISUALS[styleId] || {
    color: '#A78BFA',
    bg: 'rgba(21,24,33,0.72)',
    bgActive: 'rgba(122,62,255,0.070)',
    border: 'rgba(255,255,255,0.075)',
    borderActive: 'rgba(167,139,250,0.26)',
    glow: 'rgba(122,62,255,0.060)',
  };
}

function getActiveStyleVisual(styleId, hasActiveMemory = false) {
  const visual = getStyleVisual(styleId);
  return hasActiveMemory ? { ...visual, ...MEMORY_STYLE_VISUAL } : visual;
}

function getActionVisual(actionId) {
  const map = {
    default_start: 'natural',
    default_continue: 'creative',
    default_invite: 'charming',
    instagram: 'confident',
    instagram_story_reply: 'natural',
    instagram_highlight_reply: 'curious',
    instagram_post_comment: 'charming',
    instagram_profile_hook: 'mysterious',
    instagram_reaction_reply: 'funny',
    reply_message: 'direct',
    compliment: 'romantic_soft',
    ask_instagram: 'confident',
    revive_chat: 'mysterious',
    good_morning: 'cute',
    post_date: 'charming',
    apologize: 'direct',
    soft_flirt_action: 'soft_flirt',
    good_question: 'curious',
    date_idea: 'creative',
  };

  return getStyleVisual(map[actionId] || 'natural');
}

function getActionIconComponent(actionId) {
  const icons = {
    default_start: Sparkles,
    default_continue: RefreshCw,
    default_invite: Heart,
    instagram: AtSign,
    instagram_story_reply: Reply,
    instagram_highlight_reply: MessageCircle,
    instagram_post_comment: Star,
    instagram_profile_hook: AtSign,
    instagram_reaction_reply: RefreshCw,
    reply_message: Reply,
    compliment: Star,
    ask_instagram: AtSign,
    revive_chat: Moon,
    good_morning: Sun,
    post_date: Calendar,
    apologize: AlertCircle,
    soft_flirt_action: Heart,
    good_question: MessageCircle,
    date_idea: Sparkles,
  };

  return icons[actionId] || Sparkles;
}

function getAdaptiveTagStyle(tagType = '') {
  const styles = {
    purple: { bg: 'rgba(122,62,255,0.075)', border: 'rgba(167,139,250,0.18)', color: '#C4B5FD', dot: '#A78BFA' },
    gold: { bg: 'rgba(212,175,55,0.10)', border: 'rgba(212,175,55,0.22)', color: '#D4AF37', dot: '#D4AF37' },
    green: { bg: 'rgba(52,211,153,0.08)', border: 'rgba(52,211,153,0.18)', color: '#6EE7B7', dot: '#34D399' },
    red: { bg: 'rgba(239,68,68,0.08)', border: 'rgba(248,113,113,0.20)', color: '#FCA5A5', dot: '#F87171' },
  };

  return styles[tagType] || {
    bg: 'rgba(255,255,255,0.045)',
    border: 'rgba(255,255,255,0.08)',
    color: '#D7DAE3',
    dot: '#6B7280',
  };
}

function normalizeText(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeMemoryCandidate(memory) {
  if (!memory) return null;

  if (typeof memory === 'string') {
    const label = memory.trim();
    if (!label) return null;
    return { id: label, label, text: label };
  }

  const label = String(
    memory.label ||
      memory.title ||
      memory.name ||
      memory.memoryLabel ||
      memory.memoryTitle ||
      memory.memoryName ||
      memory.memory_text ||
      memory.content ||
      memory.text ||
      ''
  ).trim();

  if (!label) return null;

  return {
    id: memory.id || label,
    label: label.length > 32 ? `${label.slice(0, 29).trim()}…` : label,
    text: String(
      memory.text ||
        memory.content ||
        memory.memoryText ||
        memory.memory_text ||
        memory.baseMemoryText ||
        label
    ).trim(),
  };
}

function getMemoryLabelFromSuggestion(item) {
  const genericLabels = new Set([
    'default',
    'conversa',
    'convite',
    'ousadia',
    'natural',
    'mensagem',
    'resposta',
    'memórias da emy',
    'memorias da emy',
    'outra memória',
    'outra memoria',
  ]);

  const candidates = [
    item?.memoryLabel,
    item?.memoryTitle,
    item?.memoryName,
    item?.baseMemoryText,
    item?.memoryText,
    item?.topicLabel,
  ];

  for (const value of candidates) {
    let cleaned = String(value || '')
      .trim()
      .replace(/^usando\s+/i, '')
      .replace(/^sobre\s+/i, '')
      .replace(/\s+do jeito.*$/i, '')
      .replace(/\s+com mais.*$/i, '')
      .replace(/\s+de forma.*$/i, '')
      .replace(/\s+para.*$/i, '')
      .trim();

    if (!cleaned || genericLabels.has(cleaned.toLowerCase())) continue;
    if (cleaned.length > 32) cleaned = `${cleaned.slice(0, 29).trim()}…`;

    return cleaned;
  }

  return '';
}

function getMemoryChoices(items = [], selectedItem = null, memories = []) {
  const seen = new Set();
  const choices = [];

  const pushChoice = (choice) => {
    const normalized = normalizeMemoryCandidate(choice);
    if (!normalized?.label) return;

    const key = String(normalized.text || normalized.label).toLowerCase();
    if (seen.has(key)) return;

    seen.add(key);
    choices.push(normalized);
  };

  const pushSuggestionMemory = (item) => {
    const label = getMemoryLabelFromSuggestion(item);
    if (!label) return;

    pushChoice({
      label,
      text: String(item?.baseMemoryText || item?.memoryText || label).trim(),
    });
  };

  if (Array.isArray(memories)) memories.forEach(pushChoice);
  if (selectedItem) pushSuggestionMemory(selectedItem);
  items.forEach(pushSuggestionMemory);

  return choices.slice(0, 8);
}

function getCardDescription(item) {
  const normalized = normalizeText(item?.title || '');

  if (item?.subtitle) return String(item.subtitle).trim();
  if (normalized.includes('comecar') || normalized.includes('assunto') || normalized.includes('boa')) return 'Começar uma conversa leve';
  if (normalized.includes('interesse') || normalized.includes('manter')) return 'Continuar sem deixar morrer';
  if (normalized.includes('sair') || normalized.includes('chamar') || normalized.includes('convidar')) return 'Convidar de um jeito natural';
  if (normalized.includes('ousado') || normalized.includes('atitude')) return 'Com mais atitude';

  return 'Escolha o estilo';
}

function getNormalizedItem(item = {}) {
  const title = String(item?.title || '').trim();
  const normalized = normalizeText(title);

  let cleanTitle = title || 'Criar mensagem';

  if (normalized.includes('boa') || normalized.includes('comecar') || normalized.includes('assunto')) {
    cleanTitle = 'Começar assunto';
  }

  return {
    ...item,
    title: cleanTitle,
    subtitle: getCardDescription({ ...item, title: cleanTitle }),
  };
}

function normalizeSelectedStyleIds(ids = []) {
  const next = [];
  const rawIds = Array.isArray(ids) ? ids : [];

  rawIds.forEach((id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId || !STYLE_BY_ID[cleanId]) return;
    if (next.includes(cleanId)) return;
    if (next.length >= MAX_VISIBLE_STYLES) return;
    next.push(cleanId);
  });

  if (next.length === 0) return DEFAULT_STYLE_IDS.slice(0, MAX_VISIBLE_STYLES);
  return next;
}

function normalizeSelectedActionIds(ids = []) {
  return DEFAULT_ACTION_IDS.filter((id) => ACTION_BY_ID[id]).slice(0, MAX_VISIBLE_ACTIONS);
}

function getInitialStyleIds() {
  if (typeof window === 'undefined') return DEFAULT_STYLE_IDS;

  try {
    const raw = window.localStorage.getItem(STYLE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return normalizeSelectedStyleIds(parsed);
  } catch {
    return DEFAULT_STYLE_IDS;
  }
}

function getInitialActionIds() {
  if (typeof window === 'undefined') return DEFAULT_ACTION_IDS;

  try {
    const raw = window.localStorage.getItem(ACTION_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return normalizeSelectedActionIds(parsed);
  } catch {
    return DEFAULT_ACTION_IDS;
  }
}

function buildInternalPrompt(item, option, usesMemory, customContext = '') {
  const actionPrompt = String(item?.prompt || '').trim();
  const styleInstruction = String(option?.instruction || '').trim();
  const contextText = String(customContext || '').trim();
  const isContextOnly = Boolean(option?.contextOnly);
  const categoryLine = item?.category === 'instagram'
    ? '- categoria: Instagram; gere mensagens específicas para essa subação, sem cair em começar assunto genérico'
    : '';
  const contextLine = contextText
    ? `- contexto personalizado do usuário: "${contextText}"; use isso como fonte principal da resposta`
    : '';

  return `${actionPrompt}

${isContextOnly ? 'Contexto personalizado escolhido pelo usuario.' : `Estilo escolhido: ${option?.label || 'Natural'}.`}
${styleInstruction}

Regras obrigatórias:
- responda no modo Sparks
- gere apenas mensagens prontas para enviar
- não explique
- não escreva texto corrido
- não dê conselhos
- não use lista numerada
- retorne opções curtas e naturais
${categoryLine}
${contextLine}
${usesMemory ? '- use a memória selecionada como inspiração principal' : '- não use memórias de assunto'}`;
}

function MenuOverlay({ zIndex, onClose }) {
  return (
    <div
      className="fixed inset-0"
      style={{ zIndex }}
      onClick={onClose}
    />
  );
}

function SmallCounter({ children, warning = false }) {
  return (
    <p
      className="text-center text-[9px]"
      style={{ color: warning ? 'rgba(212,175,55,0.65)' : 'rgba(160,165,180,0.38)' }}
    >
      {children}
    </p>
  );
}

export default function AdaptiveSparksEmptyState({
  suggestions = [],
  loading = false,
  onSuggestionClick,
  onContextRequest,
  onManualInput,
  onRequestScrollToBottom,
  plan = 'free',
  memories = [],
  sparksMemory = '',
}) {
  const [expandedId, setExpandedId] = useState(null);
  const [styleEditorOpenId, setStyleEditorOpenId] = useState(null);
  const [styleEditorAnchor, setStyleEditorAnchor] = useState(null);

  const [actionEditorOpen, setActionEditorOpen] = useState(false);
  const [actionEditorAnchor, setActionEditorAnchor] = useState(null);

  const [selectedStyleIds, setSelectedStyleIds] = useState(getInitialStyleIds);
  const [selectedActionIds, setSelectedActionIds] = useState(getInitialActionIds);
  const [selectedActionId, setSelectedActionId] = useState(null);
  const [selectedSubActionId, setSelectedSubActionId] = useState(null);
  const [isMounted, setIsMounted] = useState(false);
  const openingMessage = useMemo(() => {
    const index = getOpeningHookIndex();
    return SPARKS_OPENING_MESSAGES[index] || SPARKS_OPENING_MESSAGES[0];
  }, []);
  const shouldReduceMotion = useReducedMotion();
  const hasActiveMemory = Boolean(sparksMemory?.trim());

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const viewportWidth = isMounted && typeof window !== 'undefined' ? window.innerWidth : 390;
  const viewportHeight = isMounted && typeof window !== 'undefined' ? window.innerHeight : 720;
  const styleEditorWidth = Math.min(390, Math.max(280, viewportWidth - 16));
  const styleEditorLeft = Math.max(8, Math.round((viewportWidth - styleEditorWidth) / 2));
  const styleEditorTop = styleEditorAnchor
    ? Math.max(72, Math.min(styleEditorAnchor.top, viewportHeight - 360))
    : 88;

  const items = useMemo(() => {
    const normalizedIds = normalizeSelectedActionIds(selectedActionIds);
    const selectedActions = normalizedIds.map((id) => ACTION_BY_ID[id]).filter(Boolean);
    return selectedActions.length > 0 ? selectedActions : DEFAULT_ACTIONS;
  }, [selectedActionIds]);

  const extraActionItems = useMemo(() => {
    const visibleIds = new Set(
      (Array.isArray(items) ? items : [])
        .map((action) => String(action?.id || ''))
        .filter(Boolean)
    );

    return DISPLAY_ACTIONS.filter((action) => {
      const id = String(action?.id || '');
      return id && !visibleIds.has(id);
    });
  }, [items]);

  const visibleStyleOptions = useMemo(() => {
    return normalizeSelectedStyleIds(selectedStyleIds).map((id) => STYLE_BY_ID[id]).filter(Boolean);
  }, [selectedStyleIds]);

  const expandedPanelMotion = shouldReduceMotion
    ? {
        initial: { height: 0, opacity: 0 },
        animate: { height: 'auto', opacity: 1 },
        exit: { height: 0, opacity: 0 },
        transition: { duration: 0.01 },
      }
    : {
        initial: 'closed',
        animate: 'open',
        exit: 'closed',
        variants: {
          closed: {
            height: 0,
            opacity: 0,
            transition: {
              height: { duration: 0.24, ease: [0.4, 0, 0.2, 1] },
              opacity: { duration: 0.12, ease: 'easeIn' },
              staggerChildren: 0.025,
              staggerDirection: -1,
            },
          },
          open: {
            height: 'auto',
            opacity: 1,
            transition: {
              height: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
              opacity: { duration: 0.16, ease: 'easeOut' },
              delayChildren: 0.1,
              staggerChildren: 0.045,
            },
          },
        },
      };

  const expandedItemMotion = shouldReduceMotion
    ? {}
    : {
        variants: {
          closed: { opacity: 0, y: -8, scale: 0.985 },
          open: { opacity: 1, y: 0, scale: 1 },
        },
        transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
      };

  const subActionPanelMotion = shouldReduceMotion
    ? {
        initial: { height: 0, opacity: 0 },
        animate: { height: 'auto', opacity: 1 },
        exit: { height: 0, opacity: 0 },
        transition: { duration: 0.01 },
      }
    : {
        initial: 'closed',
        animate: 'open',
        exit: 'closed',
        variants: {
          closed: {
            height: 0,
            opacity: 0,
            transition: {
              height: { duration: 0.22, ease: [0.4, 0, 0.2, 1] },
              opacity: { duration: 0.12, ease: 'easeIn' },
              staggerChildren: 0.02,
              staggerDirection: -1,
            },
          },
          open: {
            height: 'auto',
            opacity: 1,
            transition: {
              height: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
              opacity: { duration: 0.14, ease: 'easeOut' },
              delayChildren: 0.07,
              staggerChildren: 0.04,
            },
          },
        },
      };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      window.localStorage.setItem(STYLE_STORAGE_KEY, JSON.stringify(normalizeSelectedStyleIds(selectedStyleIds)));
    } catch {
      // ignore
    }
  }, [selectedStyleIds]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      window.localStorage.setItem(ACTION_STORAGE_KEY, JSON.stringify(normalizeSelectedActionIds(selectedActionIds)));
    } catch {
      // ignore
    }
  }, [selectedActionIds]);

  const getItemId = (item, index) => String(item?.id || `${item?.title}-${index}`);

  const closeStyleEditor = () => {
    setStyleEditorOpenId(null);
    setStyleEditorAnchor(null);
  };

  const closeActionEditor = () => {
    setActionEditorOpen(false);
    setActionEditorAnchor(null);
  };

  const toggleExpandedCard = (itemId, { keepActionEditorOpen = false } = {}) => {
    setExpandedId((current) => (current === itemId ? null : itemId));
    setSelectedActionId(itemId);
    setSelectedSubActionId(null);
    closeStyleEditor();

    if (!keepActionEditorOpen) {
      closeActionEditor();
    }
  };

  const toggleSubActionCard = (itemId) => {
    setSelectedSubActionId((current) => (current === itemId ? null : itemId));
    setSelectedActionId(itemId);
    closeStyleEditor();
  };

  const toggleStyleSelection = (styleId) => {
    setSelectedStyleIds((current) => {
      const normalized = normalizeSelectedStyleIds(current);
      const exists = normalized.includes(styleId);

      if (exists) {
        if (normalized.length <= MIN_VISIBLE_STYLES) return normalized;
        return normalized.filter((id) => id !== styleId);
      }

      if (normalized.length >= MAX_VISIBLE_STYLES) return normalized;
      return [...normalized, styleId];
    });
  };

  const toggleActionSelection = (actionId) => {
    setSelectedActionIds((current) => {
      const normalized = normalizeSelectedActionIds(current);
      const exists = normalized.includes(actionId);

      if (exists) {
        if (normalized.length <= MIN_VISIBLE_ACTIONS) return normalized;
        return normalized.filter((id) => id !== actionId);
      }

      if (normalized.length >= MAX_VISIBLE_ACTIONS) return normalized;
      return [...normalized, actionId];
    });
  };

  const buildSparksPayload = (item, option, extra = {}) => {
    const globalMemory = sparksMemory?.trim() || '';
    const usesMemory = Boolean(globalMemory);
    const customContext = String(extra.customContext || '').trim();
    const categoryLabel = String(item.categoryLabel || '').trim();
    const isContextOnly = Boolean(option?.contextOnly);
    const displayTitle = categoryLabel ? `${categoryLabel} · ${item.title}` : item.title;
    let displayText = `${displayTitle} · ${option.label}${customContext ? ' · Contexto personalizado' : ''}${usesMemory ? ' · com memória' : ''}`;
    if (isContextOnly || customContext) {
      displayText = `${displayTitle} · Contexto${usesMemory ? ' · com memória' : ''}`;
    }
    const visibleText = customContext ? `${displayText}\n${customContext}` : displayText;
    const internalPrompt = buildInternalPrompt(item, option, usesMemory, customContext);

    const payloadItem = {
      ...item,
      displayText: visibleText,
      internalPrompt,
      prompt: internalPrompt,
      category: item.category || null,
      categoryLabel: categoryLabel || null,
      customContext,
      hasCustomContext: Boolean(customContext),
      styleLabel: isContextOnly ? '' : option.label,
      contextOnly: isContextOnly,
      selectedStyle: option,
      memoryMode: usesMemory ? 'single' : 'none',
      selectedMemory: usesMemory ? globalMemory : null,
      selectedMemoryText: usesMemory ? globalMemory : '',
    };

    const payloadOption = {
      ...option,
      displayText: visibleText,
      internalPrompt,
      category: item.category || null,
      categoryLabel: categoryLabel || null,
      customContext,
      hasCustomContext: Boolean(customContext),
      actionTitle: item.title,
      actionPrompt: item.prompt,
      styleLabel: isContextOnly ? '' : option.label,
      contextOnly: isContextOnly,
      memoryMode: usesMemory ? 'single' : 'none',
      selectedMemory: usesMemory ? globalMemory : null,
      selectedMemoryText: usesMemory ? globalMemory : '',
      instruction: usesMemory
        ? `${option.instruction} Use a memória selecionada como inspiração principal.`
        : `${option.instruction} Não use memórias de assunto.`,
    };

    return { payloadItem, payloadOption, customContext };
  };

  const handleStyleClick = (item, itemId, option, extra = {}) => {
    const { payloadItem, payloadOption, customContext } = buildSparksPayload(item, option, extra);
    onSuggestionClick?.(payloadItem, payloadOption, customContext);
  };

  const handleContextRequest = (item) => {
    const baseOption = visibleStyleOptions[0] || STYLE_BY_ID.natural;
    const option = {
      ...baseOption,
      id: 'context',
      label: '',
      tone: '',
      contextOnly: true,
    };
    const { payloadItem, payloadOption } = buildSparksPayload(item, option);
    onContextRequest?.(payloadItem, payloadOption);
    onRequestScrollToBottom?.();
  };

  const renderContextEditor = (item) => {
    return (
      <div className="mb-2">
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            handleContextRequest(item);
          }}
          className="w-full rounded-[13px] px-3 py-1.5 text-left"
          style={{
            background: 'rgba(255,255,255,0.034)',
            border: '1px solid rgba(255,255,255,0.070)',
          }}
        >
          <span className="block text-[12px] font-semibold" style={{ color: hasActiveMemory ? '#D4AF37' : '#C4B5FD' }}>
            Digitar contexto
          </span>
        </button>
      </div>
    );
  };

  const canPortal = isMounted && typeof document !== 'undefined';

  return (
    <div
      className="flex flex-col px-1 pb-2"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className="mb-3.5"
      >
        {!hasActiveMemory && (
          <motion.p
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mb-2 text-center text-[12px] font-medium leading-snug"
            style={{ color: 'rgba(210,214,226,0.72)' }}
          >
            {openingMessage}
          </motion.p>
        )}

        <p
          className="text-center text-[17px] font-semibold leading-tight"
          style={{ color: '#F5F7FB', letterSpacing: '-0.02em' }}
        >
          {hasActiveMemory ? 'A Emy lembra do seu contexto' : 'Tem uma mensagem parada aí?'}
        </p>

        <p
          className="text-center text-[11.5px] mt-1 leading-snug"
          style={{ color: 'rgba(160,165,180,0.52)' }}
        >
          {hasActiveMemory ? 'As ideias abaixo já podem usar a memória selecionada.' : 'Cola o que ela mandou ou escolhe um caminho rápido.'}
        </p>
      </motion.div>


      {hasActiveMemory && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="mb-3 rounded-[20px] px-3.5 py-3"
          style={{
            background:
              'linear-gradient(135deg, rgba(212,175,55,0.075), rgba(21,24,33,0.64))',
            border: '1px solid rgba(212,175,55,0.14)',
            boxShadow: '0 10px 24px rgba(0,0,0,0.16)',
          }}
        >
          <div className="flex items-start gap-2.5">
            <span
              className="h-8 w-8 rounded-[14px] flex items-center justify-center flex-shrink-0"
              style={{
                background: 'rgba(212,175,55,0.075)',
                border: '1px solid rgba(212,175,55,0.14)',
                color: '#D4AF37',
              }}
            >
              <Sparkles size={15} strokeWidth={2.1} />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-bold leading-tight" style={{ color: '#F5F7FB' }}>
                Memória ativa
              </p>
              <p className="mt-1 text-[10.5px] leading-snug line-clamp-2" style={{ color: '#9CA3B4' }}>
                A Emy vai usar “{sparksMemory.trim()}” como inspiração nas ideias.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      <div className="flex flex-col gap-1.5">
        {items.slice(0, MAX_VISIBLE_ACTIONS).map((rawItem, index) => {
          const item = getNormalizedItem(rawItem);
          const itemId = getItemId(item, index);
          const tagStyle = getAdaptiveTagStyle(item?.tagType);
          const hasTag = Boolean(item?.tag || item?.recommended || item?.needsDetail);
          const isFirst = index === 0;
          const isExpanded = expandedId === itemId;
          const isSelected = selectedActionId === itemId;
          const children = Array.isArray(item.children) ? item.children : [];
          const hasChildren = children.length > 0;
          const hasMemory = hasActiveMemory;
          const description = getCardDescription(item);
          const ActionIcon = getActionIconComponent(item.id);

          // Lógica de cores: depende apenas se foi clicado, não se tem memória global
          const actionColorState = !isSelected
            ? "neutral"
            : hasMemory
              ? "gold"
              : "purple";

          return (
            <motion.div
              key={itemId}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                opacity: {
                  delay: 0.04 + index * 0.04,
                  duration: 0.24,
                  ease: [0.22, 1, 0.36, 1],
                },
                y: {
                  delay: 0.04 + index * 0.04,
                  duration: 0.24,
                  ease: [0.22, 1, 0.36, 1],
                },
                layout: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
              }}
              className="relative w-full rounded-[17px]"
              style={{
                overflow: 'hidden',
                background:
                  actionColorState === "gold" && isExpanded
                    ? 'rgba(212,175,55,0.06)'
                    : actionColorState === "purple" || isFirst || isExpanded
                    ? 'linear-gradient(135deg, rgba(122,62,255,0.055), rgba(122,62,255,0.035))'
                    : 'rgba(21,24,33,0.72)',
                border: actionColorState === "gold"
                  ? '1px solid rgba(212,175,55,0.26)'
                  : actionColorState === "purple" || isFirst || isExpanded
                  ? '1px solid rgba(122,62,255,0.09)'
                  : '1px solid rgba(255,255,255,0.08)',
                boxShadow: actionColorState === "gold" && isExpanded
                  ? '0 0 14px rgba(212,175,55,0.08)'
                  : actionColorState === "purple" || isFirst || isExpanded
                  ? '0 0 10px rgba(122,62,255,0.045)'
                  : '0 5px 14px rgba(0,0,0,0.12)',
                backdropFilter: 'blur(6px)',
                WebkitBackdropFilter: 'blur(6px)',
              }}
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!isExpanded) {
                    handleContextRequest(item);
                  }
                  toggleExpandedCard(itemId);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    if (!isExpanded) {
                      handleContextRequest(item);
                    }
                    toggleExpandedCard(itemId);
                  }
                }}
                className="relative w-full text-left px-3.5 py-2 cursor-pointer"
style={{
  WebkitTapHighlightColor: 'transparent',
  minHeight: isExpanded ? 70 : 54,
  }}
              >


{isExpanded && (
  <motion.button
    type="button"
    onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();

      if (styleEditorOpenId === itemId) {
        closeStyleEditor();
      } else {
        const rect = event.currentTarget.getBoundingClientRect();

        setStyleEditorAnchor({
          top: rect.bottom + 6,
          left: rect.left,
        });

        setStyleEditorOpenId(itemId);
      }

      closeActionEditor();
    }}
    whileTap={{ scale: 0.92 }}
    className="absolute right-3.5 top-3 z-40 flex h-[31px] w-[31px] items-center justify-center rounded-full text-[18px] font-semibold leading-none"
    style={{
      background:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? 'rgba(212,175,55,0.075)' : 'rgba(122,62,255,0.075)'
          : 'rgba(255,255,255,0.045)',
      border:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? '1px solid rgba(212,175,55,0.18)' : '1px solid rgba(167,139,250,0.16)'
          : '1px solid rgba(255,255,255,0.075)',
      color:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? '#D4AF37' : '#C4B5FD'
          : 'rgba(215,218,227,0.70)',
      boxShadow:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? '0 0 12px rgba(212,175,55,0.11)' : '0 0 12px rgba(122,62,255,0.09)'
          : '0 8px 16px rgba(0,0,0,0.20)',
      backdropFilter: 'blur(6px)',
      WebkitBackdropFilter: 'blur(6px)',
    }}
    aria-label="Editar estilos"
  >
    <span style={{ lineHeight: 1, transform: 'translateY(-1px)' }}>
  +
</span>
  </motion.button>
)}

                <div className={isExpanded ? 'pr-12 lg:pr-[31px]' : ''}>
                  {hasTag && !isExpanded && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-1.5 py-[2px] text-[9.2px] font-semibold mb-1 lg:absolute lg:right-3 lg:top-2 lg:mb-0"
                      style={{
                        background: tagStyle.bg,
                        border: `1px solid ${tagStyle.border}`,
                        color: tagStyle.color,
                      }}
                    >
                      <span
                        className="w-1 h-1 rounded-full flex-shrink-0"
                        style={{ backgroundColor: tagStyle.dot }}
                      />
                      {item?.tag || (item?.needsDetail ? 'Aprofundar' : 'Recomendado')}
                    </span>
                  )}

                  <div
                    className={`flex items-center gap-2.5 lg:gap-2 ${
                      hasTag && !isExpanded ? '' : ''
                    }`}
                  >
                    <span
                      className="flex h-[30px] w-[20px] lg:w-[24px] flex-shrink-0 items-center justify-center leading-none"
                      style={{
                        color: actionColorState === "gold"
                          ? '#D4AF37'
                          : actionColorState === "purple"
                          ? '#BFA7FF'
                          : 'rgba(245,247,251,0.48)',
                      }}
                    >
                      <ActionIcon size={16} strokeWidth={1.85} />
                    </span>

                    <div className="min-w-0 flex-1 lg:flex-1 lg:text-left">
                      <p
                        className="text-[13px] font-semibold leading-snug truncate "
                        style={{
                          color: actionColorState === "gold"
                            ? '#D4AF37'
                            : actionColorState === "purple"
                            ? '#CBB7FF'
                            : 'rgba(245,247,251,0.72)',
                        }}
                      >
                        {item.title}
                      </p>

                      <p
                        className="text-[10.5px] leading-snug mt-0.5 truncate "
                        style={{
                          color: actionColorState === "gold"
                            ? 'rgba(212,175,55,0.62)'
                            : actionColorState === "purple"
                            ? 'rgba(203,183,255,0.58)'
                            : 'rgba(245,247,251,0.38)',
                        }}
                      >
                        {description}
                      </p>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-1 mb-0 text-left pl-[30px] lg:pl-[34px]">
                      <p
                        className="text-[10px] leading-snug"
                        style={{ color: 'rgba(160,165,180,0.38)' }}
                      >
                        {hasChildren ? 'Escolha a situação' : 'Escolha o estilo'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    key="expanded"
                    {...expandedPanelMotion}
                    className="overflow-hidden origin-top"
                    style={{ willChange: 'height, opacity' }}
                  >
                    <motion.div
                      className="px-3.5 pb-2.5 pt-0"
                      variants={shouldReduceMotion ? undefined : {
                        closed: {},
                        open: { transition: { delayChildren: 0.02, staggerChildren: 0.045 } },
                      }}
                    >
                      {hasChildren ? (
                        <div className="flex flex-col gap-2">
                          <div className="grid grid-cols-1 gap-1.5">
                            {children.map((child) => {
                              const childId = String(child.id);
                              const childSelected = selectedSubActionId === childId;
                              const ChildIcon = getActionIconComponent(child.id);

                              return (
                                <React.Fragment key={child.id}>
                                  <motion.button
                                    {...expandedItemMotion}
                                    type="button"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      toggleSubActionCard(childId);
                                    }}
                                    className="w-full rounded-[12px] px-3 py-2 text-left"
                                    style={{
                                      background: childSelected
                                        ? hasActiveMemory ? 'rgba(212,175,55,0.075)' : 'rgba(122,62,255,0.075)'
                                        : 'rgba(255,255,255,0.032)',
                                      border: childSelected
                                        ? hasActiveMemory ? '1px solid rgba(212,175,55,0.24)' : '1px solid rgba(167,139,250,0.20)'
                                        : '1px solid rgba(255,255,255,0.065)',
                                    }}
                                  >
                                    <span className="flex items-center gap-2.5">
                                      <ChildIcon
                                        size={15}
                                        strokeWidth={1.9}
                                        style={{ color: childSelected ? hasActiveMemory ? '#D4AF37' : '#C4B5FD' : 'rgba(245,247,251,0.46)' }}
                                      />
                                      <span className="min-w-0">
                                        <span
                                          className="block text-[12px] font-semibold leading-tight"
                                          style={{ color: childSelected ? hasActiveMemory ? '#D4AF37' : '#CBB7FF' : 'rgba(245,247,251,0.74)' }}
                                        >
                                          {child.title}
                                        </span>
                                        <span
                                          className="block text-[10px] leading-tight mt-0.5"
                                          style={{ color: childSelected ? hasActiveMemory ? 'rgba(212,175,55,0.56)' : 'rgba(203,183,255,0.54)' : 'rgba(160,165,180,0.46)' }}
                                        >
                                          {child.subtitle}
                                        </span>
                                      </span>
                                    </span>
                                  </motion.button>

                                  <AnimatePresence initial={false}>
                                    {childSelected && (
                                      <motion.div
                                        key={`${child.id}-styles`}
                                        {...subActionPanelMotion}
                                        className="overflow-hidden origin-top"
                                        style={{ willChange: 'height, opacity' }}
                                      >
                                        <motion.div
                                          className="flex w-full flex-col gap-2 pt-0.5 pb-1"
                                          variants={shouldReduceMotion ? undefined : {
                                            closed: {},
                                            open: { transition: { delayChildren: 0.02, staggerChildren: 0.04 } },
                                          }}
                                        >
                                          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                                            {visibleStyleOptions.map((option) => {
                                              const v = getActiveStyleVisual(option.id, hasActiveMemory);

                                              return (
                                                <motion.button
                                                  key={`${child.id}-${option.id}`}
                                                  {...expandedItemMotion}
                                                  type="button"
                                                  onClick={() => handleStyleClick(child, child.id, option)}
                                                  whileTap={{ scale: 0.972 }}
                                                  className="w-full rounded-[12px] px-2.5 py-2 text-center"
                                                  style={{
                                                    minHeight: 48,
                                                    background: v.bg,
                                                    border: actionColorState === "gold"
                                                      ? `1px solid ${v.borderActive}`
                                                      : `1px solid ${v.border}`,
                                                  }}
                                                >
                                                  <div className="flex items-center justify-center gap-1.5 text-center">
                                                    <span
                                                      className="flex h-[24px] w-[16px] flex-shrink-0 items-center justify-center text-[12px]"
                                                      style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        color: v.color,
                                                        textShadow: v.textShadow || '0 0 10px rgba(167,139,250,0.16)',
                                                      }}
                                                    >
                                                      {option.icon}
                                                    </span>
                                                    <span className="min-w-0 flex-none text-center">
                                                      <span
                                                        className="block truncate text-[11px] font-semibold leading-tight"
                                                        style={{ color: hasActiveMemory ? '#D4AF37' : 'rgba(245,247,251,0.80)' }}
                                                      >
                                                        {option.label}
                                                      </span>
                                                      <span
                                                        className="block truncate text-[9px] leading-tight"
                                                        style={{ color: hasActiveMemory ? 'rgba(212,175,55,0.54)' : 'rgba(160,165,180,0.48)' }}
                                                      >
                                                        {option.subtitle}
                                                      </span>
                                                    </span>
                                                  </div>
                                                </motion.button>
                                              );
                                            })}
                                          </div>
                                          <motion.div {...expandedItemMotion}>
                                            {renderContextEditor(child)}
                                          </motion.div>
                                        </motion.div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </React.Fragment>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="flex w-full flex-col gap-2">
                          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                            {visibleStyleOptions.map((option) => {
                              const v = getActiveStyleVisual(option.id, hasActiveMemory);

                              return (
                                <motion.button
                                  key={option.id}
                                  {...expandedItemMotion}
                                  type="button"
                                  onClick={() => handleStyleClick(item, itemId, option)}
                                  whileTap={{ scale: 0.972 }}
                                  className="w-full rounded-[12px] px-2.5 py-2 text-center"
                                  style={{
                                    minHeight: 48,
                                    background: v.bg,
                                    border: actionColorState === "gold"
                                      ? `1px solid ${v.borderActive}`
                                      : `1px solid ${v.border}`,
                                  }}
                                >
                                  <div className="flex items-center justify-center gap-1.5 text-center">
                                    <span
                                      className="flex h-[24px] w-[16px] flex-shrink-0 items-center justify-center text-[12px]"
                                      style={{
                                        background: 'transparent',
                                        border: 'none',
                                        color: v.color,
                                        textShadow: v.textShadow || '0 0 10px rgba(167,139,250,0.16)',
                                      }}
                                    >
                                      {option.icon}
                                    </span>
                                    <span className="min-w-0 flex-none text-center">
                                      <span
                                        className="block truncate text-[11px] font-semibold leading-tight"
                                        style={{ color: hasActiveMemory ? '#D4AF37' : 'rgba(245,247,251,0.80)' }}
                                      >
                                        {option.label}
                                      </span>
                                      <span
                                        className="block truncate text-[9px] leading-tight"
                                        style={{ color: hasActiveMemory ? 'rgba(212,175,55,0.54)' : 'rgba(160,165,180,0.48)' }}
                                      >
                                        {option.subtitle}
                                      </span>
                                    </span>
                                  </div>
                                </motion.button>
                              );
                            })}
                          </div>
                          {renderContextEditor(item)}
                        </div>
                      )}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();

          setActionEditorOpen((current) => {
            const next = !current;

            if (next) {
              setTimeout(() => {
                onRequestScrollToBottom?.();
              }, 120);
            }

            return next;
          });

          setActionEditorAnchor(null);
          closeStyleEditor();
        }}
        className="mx-auto mt-2.5 rounded-full px-4 py-1.5 text-[11px] font-semibold"
        style={{
          color: actionEditorOpen ? 'rgba(245,247,251,0.76)' : 'rgba(160,165,180,0.64)',
          background: actionEditorOpen
            ? 'rgba(255,255,255,0.055)'
            : 'rgba(255,255,255,0.030)',
          border: actionEditorOpen
            ? '1px solid rgba(255,255,255,0.105)'
            : '1px solid rgba(255,255,255,0.070)',
        }}
      >
        {actionEditorOpen ? 'Fechar ações' : 'Ações'}
      </button>


      <AnimatePresence initial={false}>
        {actionEditorOpen && extraActionItems.length > 0 && (
          <motion.div
            key="extra-actions-inline"
            initial={shouldReduceMotion ? { height: 0, opacity: 0 } : { height: 0, opacity: 0, y: -4 }}
            animate={shouldReduceMotion ? { height: 'auto', opacity: 1 } : { height: 'auto', opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { height: 0, opacity: 0 } : { height: 0, opacity: 0, y: -4 }}
            transition={shouldReduceMotion ? { duration: 0.01 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden origin-top"
            style={{ willChange: 'height, opacity' }}
            onClick={(event) => event.stopPropagation()}
          >
      <div className="mt-2.5 flex flex-col gap-1.5">
        {extraActionItems.map((rawItem, index) => {
          const item = getNormalizedItem(rawItem);
          const itemId = getItemId(item, index);
          const tagStyle = getAdaptiveTagStyle(item?.tagType);
          const hasTag = Boolean(item?.tag || item?.recommended || item?.needsDetail);
          const isFirst = false;
          const isExpanded = expandedId === itemId;
          const isSelected = selectedActionId === itemId;
          const hasMemory = hasActiveMemory;
          const description = getCardDescription(item);
          const ActionIcon = getActionIconComponent(item.id);

          // Lógica de cores: depende apenas se foi clicado, não se tem memória global
          const actionColorState = !isSelected
            ? "neutral"
            : hasMemory
              ? "gold"
              : "purple";

          return (
            <motion.div
              key={itemId}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                opacity: {
                  delay: 0.04 + index * 0.04,
                  duration: 0.24,
                  ease: [0.22, 1, 0.36, 1],
                },
                y: {
                  delay: 0.04 + index * 0.04,
                  duration: 0.24,
                  ease: [0.22, 1, 0.36, 1],
                },
                layout: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
              }}
              className="relative w-full rounded-[17px]"
              style={{
                overflow: 'hidden',
                background:
                  actionColorState === "gold" && isExpanded
                    ? 'rgba(212,175,55,0.06)'
                    : actionColorState === "purple" || isFirst || isExpanded
                    ? 'linear-gradient(135deg, rgba(122,62,255,0.055), rgba(122,62,255,0.035))'
                    : 'rgba(21,24,33,0.72)',
                border: actionColorState === "gold"
                  ? '1px solid rgba(212,175,55,0.26)'
                  : actionColorState === "purple" || isFirst || isExpanded
                  ? '1px solid rgba(122,62,255,0.09)'
                  : '1px solid rgba(255,255,255,0.08)',
                boxShadow: actionColorState === "gold" && isExpanded
                  ? '0 0 14px rgba(212,175,55,0.08)'
                  : actionColorState === "purple" || isFirst || isExpanded
                  ? '0 0 10px rgba(122,62,255,0.045)'
                  : '0 5px 14px rgba(0,0,0,0.12)',
                backdropFilter: 'blur(6px)',
                WebkitBackdropFilter: 'blur(6px)',
              }}
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!isExpanded) {
                    handleContextRequest(item);
                  }
                  toggleExpandedCard(itemId, { keepActionEditorOpen: true });
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    if (!isExpanded) {
                      handleContextRequest(item);
                    }
                    toggleExpandedCard(itemId, { keepActionEditorOpen: true });
                  }
                }}
                className="relative w-full text-left px-3.5 py-2 cursor-pointer"
style={{
  WebkitTapHighlightColor: 'transparent',
  minHeight: isExpanded ? 70 : 54,
  }}
              >


{isExpanded && (
  <motion.button
    type="button"
    onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();

      if (styleEditorOpenId === itemId) {
        closeStyleEditor();
      } else {
        const rect = event.currentTarget.getBoundingClientRect();

        setStyleEditorAnchor({
          top: rect.bottom + 6,
          left: rect.left,
        });

        setStyleEditorOpenId(itemId);
      }

      closeActionEditor();
    }}
    whileTap={{ scale: 0.92 }}
    className="absolute right-3.5 top-3 z-40 flex h-[31px] w-[31px] items-center justify-center rounded-full text-[18px] font-semibold leading-none"
    style={{
      background:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? 'rgba(212,175,55,0.075)' : 'rgba(122,62,255,0.075)'
          : 'rgba(255,255,255,0.045)',
      border:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? '1px solid rgba(212,175,55,0.18)' : '1px solid rgba(167,139,250,0.16)'
          : '1px solid rgba(255,255,255,0.075)',
      color:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? '#D4AF37' : '#C4B5FD'
          : 'rgba(215,218,227,0.70)',
      boxShadow:
        styleEditorOpenId === itemId
          ? hasActiveMemory ? '0 0 12px rgba(212,175,55,0.11)' : '0 0 12px rgba(122,62,255,0.09)'
          : '0 8px 16px rgba(0,0,0,0.20)',
      backdropFilter: 'blur(6px)',
      WebkitBackdropFilter: 'blur(6px)',
    }}
    aria-label="Editar estilos"
  >
    <span style={{ lineHeight: 1, transform: 'translateY(-1px)' }}>
  +
</span>
  </motion.button>
)}

                <div className={isExpanded ? 'pr-12 lg:pr-[31px]' : ''}>
                  {hasTag && !isExpanded && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-1.5 py-[2px] text-[9.2px] font-semibold mb-1 lg:absolute lg:right-3 lg:top-2 lg:mb-0"
                      style={{
                        background: tagStyle.bg,
                        border: `1px solid ${tagStyle.border}`,
                        color: tagStyle.color,
                      }}
                    >
                      <span
                        className="w-1 h-1 rounded-full flex-shrink-0"
                        style={{ backgroundColor: tagStyle.dot }}
                      />
                      {item?.tag || (item?.needsDetail ? 'Aprofundar' : 'Recomendado')}
                    </span>
                  )}

                  <div
                    className={`flex items-center gap-2.5 lg:gap-2 ${
                      hasTag && !isExpanded ? '' : ''
                    }`}
                  >
                    <span
                      className="flex h-[30px] w-[20px] lg:w-[24px] flex-shrink-0 items-center justify-center leading-none"
                      style={{
                        color: actionColorState === "gold"
                          ? '#D4AF37'
                          : actionColorState === "purple"
                          ? '#BFA7FF'
                          : 'rgba(245,247,251,0.48)',
                      }}
                    >
                      <ActionIcon size={16} strokeWidth={1.85} />
                    </span>

                    <div className="min-w-0 flex-1 lg:flex-1 lg:text-left">
                      <p
                        className="text-[13px] font-semibold leading-snug truncate "
                        style={{
                          color: actionColorState === "gold"
                            ? '#D4AF37'
                            : actionColorState === "purple"
                            ? '#CBB7FF'
                            : 'rgba(245,247,251,0.72)',
                        }}
                      >
                        {item.title}
                      </p>

                      <p
                        className="text-[10.5px] leading-snug mt-0.5 truncate "
                        style={{
                          color: actionColorState === "gold"
                            ? 'rgba(212,175,55,0.62)'
                            : actionColorState === "purple"
                            ? 'rgba(203,183,255,0.58)'
                            : 'rgba(245,247,251,0.38)',
                        }}
                      >
                        {description}
                      </p>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-1 mb-0 text-left pl-[30px] lg:pl-[34px]">
                      <p
                        className="text-[10px] leading-snug"
                        style={{ color: 'rgba(160,165,180,0.38)' }}
                      >
                        Escolha o estilo
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    key="expanded"
                    {...expandedPanelMotion}
                    className="overflow-hidden origin-top"
                    style={{ willChange: 'height, opacity' }}
                  >
                    <motion.div
                      className="px-3.5 pb-2.5 pt-0"
                      variants={shouldReduceMotion ? undefined : {
                        closed: {},
                        open: { transition: { delayChildren: 0.02, staggerChildren: 0.045 } },
                      }}
                    >
                      <div className="flex w-full flex-col gap-2">
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                          {visibleStyleOptions.map((option) => {
                            const v = getActiveStyleVisual(option.id, hasActiveMemory);

                            return (
                              <motion.button
                                key={option.id}
                                {...expandedItemMotion}
                                type="button"
                                onClick={() => handleStyleClick(item, itemId, option)}
                                whileTap={{ scale: 0.972 }}
                                className="w-full rounded-[12px] px-2.5 py-2 text-center"
                                style={{
                                  minHeight: 48,
                                  background: v.bg,
                                  border: actionColorState === "gold"
                                    ? `1px solid ${v.borderActive}`
                                    : `1px solid ${v.border}`,
                                }}
                              >
                                <div className="flex items-center justify-center gap-1.5 text-center">
                                  <span
                                    className="flex h-[24px] w-[16px] flex-shrink-0 items-center justify-center text-[12px]"
                                    style={{
                                      background: 'transparent',
                                      border: 'none',
                                      color: v.color,
                                      textShadow: v.textShadow || '0 0 10px rgba(167,139,250,0.16)',
                                    }}
                                  >
                                    {option.icon}
                                  </span>
                                  <span className="min-w-0 flex-none text-center">
                                    <span
                                      className="block truncate text-[11px] font-semibold leading-tight"
                                      style={{ color: hasActiveMemory ? '#D4AF37' : 'rgba(245,247,251,0.80)' }}
                                    >
                                      {option.label}
                                    </span>
                                    <span
                                      className="block truncate text-[9px] leading-tight"
                                      style={{ color: hasActiveMemory ? 'rgba(212,175,55,0.54)' : 'rgba(160,165,180,0.48)' }}
                                    >
                                      {option.subtitle}
                                    </span>
                                  </span>
                                </div>
                              </motion.button>
                            );
                          })}
                        </div>
                        {renderContextEditor(item)}
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
          </motion.div>
        )}
      </AnimatePresence>

      {canPortal && styleEditorOpenId && styleEditorAnchor &&
        createPortal(
          <>
            <MenuOverlay zIndex={9998} onClose={closeStyleEditor} />
            <motion.div
              key="style-editor-portal"
              initial={{ opacity: 0, y: -8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.94 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              style={{
                position: 'fixed',
                top: styleEditorTop,
                left: styleEditorLeft,
                width: styleEditorWidth,
                zIndex: 9999,
                borderRadius: 18,
                padding: '12px 10px 10px',
                background: 'linear-gradient(180deg, rgba(18,20,30,0.99), rgba(11,13,20,0.99))',
                border: hasActiveMemory ? '1px solid rgba(212,175,55,0.10)' : '1px solid rgba(122,62,255,0.06)',
                boxShadow: hasActiveMemory
                  ? '0 18px 44px rgba(0,0,0,0.60), 0 0 22px rgba(212,175,55,0.060)'
                  : '0 18px 44px rgba(0,0,0,0.60), 0 0 22px rgba(122,62,255,0.055)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
              }}
            >
              <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                <div>
                  <p
                    className="text-[10.5px] font-semibold leading-tight"
                    style={{ color: 'rgba(196,181,253,0.85)' }}
                  >
                    Escolha até {MAX_VISIBLE_STYLES} estilos
                  </p>
                  <p
                    className="text-[9px] mt-0.5 leading-none"
                    style={{ color: 'rgba(160,165,180,0.45)' }}
                  >
                    Personalize os atalhos da Sparks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedStyleIds(DEFAULT_STYLE_IDS);
                  }}
                  className="flex-shrink-0 rounded-full px-2.5 py-1 text-[9.5px] font-semibold transition-opacity"
                  style={{
                    color: 'rgba(160,165,180,0.68)',
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid rgba(255,255,255,0.075)',
                  }}
                >
                  Restaurar
                </button>
              </div>

              <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginBottom: 8 }} />

              <div className="grid grid-cols-2 gap-2 max-h-[260px] overflow-y-auto hide-scrollbar">
                {ALL_STYLES.map((style) => {
                  const selected = normalizeSelectedStyleIds(selectedStyleIds).includes(style.id);
                  const activeCount = normalizeSelectedStyleIds(selectedStyleIds).length;
                  const reachedLimit = !selected && activeCount >= MAX_VISIBLE_STYLES;
                  const v = getActiveStyleVisual(style.id, hasActiveMemory);

                  return (
                    <button
                      key={style.id}
                      type="button"
                      disabled={reachedLimit}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleStyleSelection(style.id);
                      }}
                      className="flex flex-col items-start gap-1.5 rounded-[10px] px-2 py-1.5 text-left transition-all duration-150"
                      style={{
                        opacity: reachedLimit ? 0.32 : 1,
                        background: selected ? v.bgActive : v.bg,
                        border: `1px solid ${selected ? v.borderActive : v.border}`,
                        boxShadow: selected ? `0 0 12px ${v.glow}` : 'none',
                      }}
                    >
                      <div className="flex items-center gap-1.5 w-full">
                        <span
                          className="flex h-[22px] w-[16px] flex-shrink-0 items-center justify-center text-[11px]"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: selected ? v.color : 'rgba(167,139,250,0.66)',
                            textShadow: selected ? (v.textShadow || '0 0 10px rgba(167,139,250,0.18)') : 'none',
                          }}
                        >
                          {style.icon}
                        </span>
                        <span
                          className="min-w-0 flex-1 truncate text-[9.5px] font-semibold leading-tight"
                          style={{ color: selected ? v.color : 'rgba(220,222,232,0.80)' }}
                        >
                          {style.label}
                        </span>
                        <span
                          className="flex h-[16px] w-[16px] flex-shrink-0 items-center justify-center rounded-full text-[8px] font-bold"
                          style={{
                            background: selected ? v.bgActive : 'rgba(255,255,255,0.04)',
                            border: `1px solid ${selected ? v.borderActive : 'rgba(255,255,255,0.07)'}`,
                            color: selected ? v.color : 'rgba(160,165,180,0.30)',
                          }}
                        >
                          {selected ? '✓' : '+'}
                        </span>
                      </div>
                      <span
                        className="block truncate text-[8px] leading-tight px-0.5"
                        style={{ color: selected ? v.color : 'rgba(140,145,165,0.55)' }}
                      >
                        {style.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginTop: 8, marginBottom: 7 }} />

              {normalizeSelectedStyleIds(selectedStyleIds).length >= MAX_VISIBLE_STYLES ? (
                <SmallCounter warning>Remova um estilo para adicionar outro.</SmallCounter>
              ) : (
                <SmallCounter>
                  {normalizeSelectedStyleIds(selectedStyleIds).length}/{MAX_VISIBLE_STYLES} ativos
                </SmallCounter>
              )}
            </motion.div>
          </>,
          document.body
        )}
    </div>
  );
}
