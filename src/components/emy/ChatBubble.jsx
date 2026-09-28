import MemoryContextBadge from './MemoryContextBadge';
import AiContentReportButton from './AiContentReportButton';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, Zap, Send, Sparkles, Star, ClipboardCheck, MessageCircle } from 'lucide-react';
import {
  applyChatMessageTextSize,
  getStoredChatMessageTextSize,
} from '@/utils/chatAppearance';

const EMY_DARK = {
  bg: '#0B0D12',
  surface: 'rgba(21,24,33,0.78)',
  surfaceStrong: 'rgba(17,19,26,0.92)',
  border: 'rgba(255,255,255,0.07)',
  borderSoft: 'rgba(255,255,255,0.045)',
  text: '#F5F7FB',
  textMuted: '#8E95A8',
  textSoft: '#5F6678',
  purple: '#A78BFA',
  purpleSoft: 'rgba(122,62,255,0.12)',
  purpleBorder: 'rgba(167,139,250,0.20)',
  gold: '#D4AF37',
  goldSoft: 'rgba(212,175,55,0.12)',
  goldBorder: 'rgba(212,175,55,0.22)',
};

function notifyMessageResize() {
  if (typeof window === 'undefined') return;

  requestAnimationFrame(() => {
    window.dispatchEvent(new CustomEvent('emy:message-resized'));
  });
}

const RAW_EMY_JSON_FALLBACK = 'Não consegui organizar essa resposta. Tenta gerar de novo.';

function tryParseJsonObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value !== 'string') return null;

  const text = value.trim();
  if (!text) return null;

  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;

    try {
      const parsed = JSON.parse(match[0]);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

function looksLikeRawEmyJson(value) {
  const text = String(value || '').trim();
  if (!text) return false;

  return (
    text.startsWith('{"success"') ||
    text.startsWith('{ "success"') ||
    (text.includes('resolvedMode') && text.includes('conversationTitle')) ||
    (text.includes('"options"') && text.includes('"resolvedMode"'))
  );
}

function useChatMessageTextSize() {
  useEffect(() => {
    applyChatMessageTextSize(getStoredChatMessageTextSize());
  }, []);
}

function isOptionsHeaderText(value = '') {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return /^escolh[ae] a que combina mais:?$/.test(text) ||
    /^aqui vao algumas opcoes:?$/.test(text) ||
    /^separei algumas opcoes para voce\.?$/.test(text);
}

function recoverMessageFromRawJson(message = {}) {
  if (message?.role === 'user') return message;

  const parsed = tryParseJsonObject(message?.content || message?.reply);
  if (!parsed) {
    return looksLikeRawEmyJson(message?.content || message?.reply)
      ? { ...message, content: RAW_EMY_JSON_FALLBACK, reply: RAW_EMY_JSON_FALLBACK, options: [] }
      : message;
  }

  if (Array.isArray(parsed.options) && parsed.options.length > 0) {
    return {
      ...message,
      ...parsed,
      content: 'Escolhe a que combina mais:',
      reply: 'Escolhe a que combina mais:',
      mode: parsed.resolvedMode || parsed.mode || message.mode || 'sparks',
      options: parsed.options,
    };
  }

  return {
    ...message,
    content: RAW_EMY_JSON_FALLBACK,
    reply: RAW_EMY_JSON_FALLBACK,
    options: [],
  };
}

function useTypewriter(text, active = true) {
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!active || !text) {
      setDisplayed(text || '');
      setDone(true);
      notifyMessageResize();
      return;
    }

    setDisplayed('');
    setDone(false);
    notifyMessageResize();

    let i = 0;
    let timeout;

    function typeNext() {
      if (i >= text.length) {
        setDone(true);
        notifyMessageResize();
        return;
      }

      const char = text[i];
      setDisplayed(text.slice(0, i + 1));
      notifyMessageResize();
      i++;

      let delay = 18;
      if (char === ',' || char === ';') delay = 110;
      else if (char === '.' || char === '!' || char === '?') delay = 220;
      else if (char === '\n') delay = 160;

      timeout = setTimeout(typeNext, delay);
    }

    typeNext();

    return () => clearTimeout(timeout);
  }, [text, active]);

  return { displayed, done };
}

const REFINE_STYLES = [
  {
    id: 'mais_natural',
    label: 'Mais natural',
    color: '#D4AF37',
    instruction:
      'reescreva de um jeito mais natural, brasileiro e de WhatsApp, mantendo a intenção principal',
  },
  {
    id: 'mais_leve',
    label: 'Mais leve',
    color: '#6EE7B7',
    instruction:
      'deixe mais leve, casual e fácil de responder, sem parecer forçado',
  },
  {
    id: 'boa_pra_flertar',
    label: 'Boa pra flertar',
    color: '#C4B5FD',
    instruction:
      'deixe melhor para flertar de forma sutil, natural e brasileira, sem declaração exagerada',
  },
  {
    id: 'mais_engracada',
    label: 'Mais engraçada',
    color: '#FCD34D',
    instruction:
      'deixe mais engraçada e leve, com humor brasileiro natural, sem forçar piada',
  },
  {
    id: 'mais_direta',
    label: 'Mais direta',
    color: '#93C5FD',
    instruction:
      'deixe mais direta e simples, sem parecer fria ou seca',
  },
  {
    id: 'mais_ousada',
    label: 'Mais ousada',
    color: '#FCA5A5',
    instruction:
      'deixe mais ousada e confiante, com provocação leve, sem virar declaração exagerada',
  },
];


function looksLikeTechnicalSparkOption(value = '') {
  const text = String(value || '').trim();
  const compact = text.replace(/\s+/g, ' ');
  const lower = compact.toLowerCase();

  if (!compact) return true;
  if (compact.replace(/[^\p{L}\p{N}]/gu, '').length < 3) return true;
  if (/^(true|false|null|undefined)$/i.test(compact)) return true;
  if (/memorycommand|memorysaved|memoryused|pendingmemorydetail|selectedmemories|sparkcontext|payloadextras|resolvedmode|conversationtitle|hascustomcontext|customcontext|function|console\.log/i.test(lower)) return true;
  if (/^[{}\[\]:;"'`,\\/\s]+$/.test(compact)) return true;
  if (/^[{\[]/.test(compact) || /[}\]]$/.test(compact)) return true;
  if (/[{}\[\]`]/.test(compact) && /["':;]/.test(compact)) return true;

  const technicalChars = (compact.match(/[{}\[\]\\`;"|=<>]/g) || []).length;
  if (technicalChars >= 3) return true;
  if (/^\W+$/.test(compact)) return true;

  return false;
}

function limitSparkTags(options = []) {
  let count = 0;
  const usedTypes = new Set();
  const usedLabels = new Set();

  return options.map((option) => {
    const tag = String(option?.tag || '').trim();
    const tagType = String(option?.tagType || '').trim();
    const key = tag.toLowerCase();

    if (!tag) return option;

    // Até 3 selos por conjunto.
    // Mantém destaque visual sem deixar a lista poluída.
    if (count >= 3 || usedTypes.has(tagType) || usedLabels.has(key)) {
      return {
        ...option,
        tag: '',
        tagType: '',
      };
    }

    count += 1;
    usedTypes.add(tagType);
    usedLabels.add(key);

    return option;
  });
}


function RefineChips({ onSelect, connectorColor = 'rgba(255,255,255,0.060)' }) {
  const lineColor = connectorColor || 'rgba(255,255,255,0.060)';

  return (
    <motion.div
      initial={{ opacity: 0, y: -3, filter: 'blur(3px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -3 }}
      transition={{ duration: 0.18 }}
      className="overflow-visible"
      style={{
        // Encosta na bolha da resposta escolhida.
        // A borda superior NÃO existe; só as laterais continuam.
        marginTop: -1,
        marginLeft: 0,
        marginRight: 0,
        position: 'relative',
        zIndex: 1,
      }}
    >
      <div
        className="px-3 pt-3 pb-3"
        style={{
          position: 'relative',
          background:
            'linear-gradient(180deg, rgba(17,19,26,0.80), rgba(13,15,20,0.88))',

          // Sem borda superior para parecer uma continuação da resposta.
          borderTop: 'none',
          borderLeft: `1px solid ${lineColor}`,
          borderRight: `1px solid ${lineColor}`,
          borderBottom: `1px solid ${lineColor}`,

          // Topo reto, parte de baixo arredondada.
          borderRadius: '0 0 18px 18px',

          boxShadow:
            '0 14px 26px rgba(0,0,0,0.24), inset 0 -1px 0 rgba(255,255,255,0.018)',
        }}
      >
        {/* Linhas laterais que sobem e encostam na bolha escolhida.
            Isso cria a sensação de uma peça única, sem mexer na bolha da resposta. */}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: -1,
            top: -10,
            width: 1,
            height: 10,
            background: lineColor,
            pointerEvents: 'none',
          }}
        />
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: -1,
            top: -10,
            width: 1,
            height: 10,
            background: lineColor,
            pointerEvents: 'none',
          }}
        />

        <div className="flex items-center justify-between mb-2.5">
          <p
            className="text-[9.5px] font-bold uppercase tracking-[0.16em]"
            style={{ color: 'rgba(212,175,55,0.68)' }}
          >
            Ajustar tom
          </p>

          <Sparkles
            size={14}
            strokeWidth={2.1}
            style={{ color: 'rgba(196,181,253,0.72)' }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {REFINE_STYLES.map((s) => (
            <motion.button
              key={s.id}
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelect(s)}
              className="h-10 rounded-[15px] px-3 flex items-center gap-2 text-left"
              style={{
                background: 'rgba(255,255,255,0.024)',
                border: '1px solid rgba(255,255,255,0.052)',
                color: '#E8EAF0',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{
                  backgroundColor: s.color,
                  boxShadow: `0 0 8px ${s.color}55`,
                }}
              />
              <span className="text-[11.5px] font-bold leading-tight truncate">
                {s.label}
              </span>
            </motion.button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function firstText(...values) {
  return values
    .map((value) => String(value || '').trim())
    .find(Boolean) || '';
}

function getOptionContext(message = {}, option = {}, text = '') {
  const sparkContext = message.sparkContext || {};
  const groupId = firstText(option.groupId, message.groupId, sparkContext.groupId);
  const sourceGroupId = firstText(option.sourceGroupId, message.sourceGroupId, sparkContext.sourceGroupId, groupId);
  const rootActionType = firstText(option.rootActionType, message.rootActionType, sparkContext.rootActionType);
  const rootActionLabel = firstText(option.rootActionLabel, message.rootActionLabel, sparkContext.rootActionLabel);
  const rootStyleLabel = firstText(option.rootStyleLabel, message.rootStyleLabel, sparkContext.rootStyleLabel);
  const rootUserIntent = firstText(option.rootUserIntent, message.rootUserIntent, sparkContext.rootUserIntent);
  const rootProfileMeta = firstText(option.rootProfileMeta, message.rootProfileMeta, sparkContext.rootProfileMeta);
  const rootSourceMessage = firstText(option.rootSourceMessage, message.rootSourceMessage, sparkContext.rootSourceMessage);

  return {
    message,
    option,
    rootActionType,
    rootActionLabel,
    rootStyleLabel,
    rootUserIntent,
    rootProfileMeta,
    rootSourceMessage,
    originalActionType: firstText(rootActionType, option.originalActionType, message.originalActionType, sparkContext.originalActionType, option.actionType, message.actionType),
    originalActionLabel: firstText(rootActionLabel, option.originalActionLabel, message.originalActionLabel, sparkContext.originalActionLabel, option.actionLabel, message.actionLabel, message.featureLabel),
    originalMode: firstText(option.originalMode, message.originalMode, sparkContext.originalMode, message.mode, 'sparks'),
    originalStyle: firstText(rootStyleLabel, option.originalStyle, message.originalStyle, sparkContext.originalStyle, option.styleLabel, message.styleLabel),
    originalUserIntent: firstText(rootUserIntent, option.originalUserIntent, message.originalUserIntent, sparkContext.originalUserIntent, option.actionPrompt, message.actionPrompt, message.sourceUserMessage),
    sourceUserMessage: firstText(rootSourceMessage, option.sourceUserMessage, message.sourceUserMessage, sparkContext.sourceUserMessage),
    conversationProfileMeta: firstText(rootProfileMeta, option.conversationProfileMeta, message.conversationProfileMeta, sparkContext.conversationProfileMeta),
    parentMessageId: firstText(message.id, message.messageId),
    parentGroupId: firstText(groupId, option.parentGroupId, message.parentGroupId, sparkContext.parentGroupId),
    sourceGroupId,
    groupId,
    selectedOptionText: firstText(option.text, text),
    selectedOptionLabel: firstText(option.tag, option.label),
  };
}

async function copyTextToClipboard(text = '') {
  const cleanText = String(text || '').trim();
  if (!cleanText) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(cleanText);
      return true;
    } catch {
      // Fall back below for mobile/webview permission quirks.
    }
  }

  if (typeof document === 'undefined') return false;

  const textarea = document.createElement('textarea');
  textarea.value = cleanText;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-1000px';
  textarea.style.left = '-1000px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  try {
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    document.body.removeChild(textarea);
    return false;
  }
}

function Cursor() {
  return (
    <motion.span
      animate={{ opacity: [1, 0, 1] }}
      transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
      style={{
        display: 'inline-block',
        width: 2,
        height: '1em',
        backgroundColor: '#A78BFA',
        marginLeft: 2,
        verticalAlign: 'text-bottom',
        borderRadius: 1,
      }}
    />
  );
}

function CopyButton({ text, onCopied, small = false }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const cleanText = String(text || '').trim();
    if (!cleanText) return;

    const ok = await copyTextToClipboard(cleanText);
    if (!ok) return;

    onCopied?.(cleanText);
    setCopied(true);
    setTimeout(() => setCopied(false), 900);
  };

  const icon = copied ? (
    <Check size={12} strokeWidth={2.25} style={{ color: '#34D399' }} />
  ) : (
    <Copy
      size={small ? 12 : 13}
      strokeWidth={2}
      style={{ color: small ? 'rgba(232,234,240,0.46)' : 'rgba(216,220,232,0.62)' }}
    />
  );

  if (small) {
    return (
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleCopy}
        className="relative inline-flex items-center justify-center flex-shrink-0"
        style={{
          width: 22,
          height: 22,
          marginLeft: 4,
          background: 'transparent',
          border: 'none',
          padding: 0,
          opacity: copied ? 1 : 0.72,
          cursor: 'pointer',
        }}
        aria-label="Copiar resposta"
        title={copied ? 'Copiado' : 'Copiar resposta'}
      >
        {copied && (
          <span
            className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-semibold whitespace-nowrap"
            style={{ color: '#34D399' }}
          >
            Copiado
          </span>
        )}
        {icon}
      </button>
    );
  }

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={handleCopy}
      className="absolute flex items-center justify-center"
      style={{
        top: 6,
        right: 8,
        width: 22,
        height: 22,
        background: 'transparent',
        border: 'none',
        borderRadius: 0,
        cursor: 'pointer',
        opacity: copied ? 1 : 0.62,
        zIndex: 20,
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
      }}
      aria-label="Copiar resposta"
      title={copied ? 'Copiado' : 'Copiar resposta'}
    >
      {copied && (
        <span
          className="absolute right-7 top-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
          style={{
            color: '#34D399',
            background: 'rgba(11,13,18,0.86)',
            border: '1px solid rgba(52,211,153,0.20)',
          }}
        >
          Copiado
        </span>
      )}
      {icon}
    </button>
  );
}

function useCollapsibleActionLabels(activeKey) {
  const [showActionLabels, setShowActionLabels] = useState(true);
  const hideTimerRef = useRef(null);

  const clearHideTimer = () => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const scheduleHide = (delay = 2000) => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      setShowActionLabels(false);
      hideTimerRef.current = null;
    }, delay);
  };

  const revealActionLabels = () => {
    setShowActionLabels(true);
    scheduleHide(1600);
  };

  useEffect(() => {
    setShowActionLabels(true);
    scheduleHide(2000);

    return clearHideTimer;
  }, [activeKey]);

  return { showActionLabels, revealActionLabels };
}

function ActionLabel({ show, children }) {
  return (
    <motion.span
      initial={false}
      animate={{
        width: show ? 'auto' : 0,
        opacity: show ? 1 : 0,
      }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="inline-block overflow-hidden whitespace-nowrap"
      style={{ lineHeight: 1 }}
    >
      {children}
    </motion.span>
  );
}

function ActionMarkBadge({ mark }) {
  if (!mark?.label) return null;

  const styles = {
    refined: {
      color: '#C4B5FD',
      bg: 'rgba(122,62,255,0.095)',
      border: 'rgba(167,139,250,0.18)',
      dot: '#A78BFA',
    },
    next: {
      color: '#93C5FD',
      bg: 'rgba(96,165,250,0.075)',
      border: 'rgba(96,165,250,0.16)',
      dot: '#60A5FA',
    },
    result: {
      color: '#D4AF37',
      bg: 'rgba(212,175,55,0.085)',
      border: 'rgba(212,175,55,0.18)',
      dot: '#D4AF37',
    },
    saved: {
      color: '#D4AF37',
      bg: 'rgba(212,175,55,0.085)',
      border: 'rgba(212,175,55,0.18)',
      dot: '#D4AF37',
    },
    follow: {
      color: '#6EE7B7',
      bg: 'rgba(52,211,153,0.070)',
      border: 'rgba(52,211,153,0.15)',
      dot: '#34D399',
    },
    sent: {
      color: '#F5F7FB',
      bg: 'rgba(255,255,255,0.045)',
      border: 'rgba(255,255,255,0.070)',
      dot: '#8E95A8',
    },
  };

  const s = styles[mark.type] || styles.sent;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18 }}
      className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1"
      style={{
        background: s.bg,
        border: `1px solid ${s.border}`,
        color: s.color,
        boxShadow: '0 6px 14px rgba(0,0,0,0.14)',
        maxWidth: '100%',
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full flex-shrink-0"
        style={{
          background: s.dot,
          boxShadow: `0 0 7px ${s.dot}55`,
        }}
      />
      <span className="text-[10.5px] font-bold truncate">
        {mark.label}
      </span>
    </motion.div>
  );
}


function getMemoryBadgeStyle(message) {
  if (message?.memorySaved) {
    return {
      label: 'Memória adicionada à Emy',
      background: 'rgba(17,19,26,0.78)',
      border: '1px solid rgba(167,139,250,0.20)',
      color: '#C4B5FD',
      dot: '#A78BFA',
    };
  }

  const plan = String(message?.memoryPlan || '').toLowerCase();
  const fallbackLabel =
    plan === 'deluxe'
      ? 'Resposta estratégica'
      : plan === 'premium'
      ? 'Emy adaptou ao seu estilo'
      : 'Resposta personalizada';

  if (plan === 'deluxe') {
    return {
      label: message?.memoryLabel || fallbackLabel,
      background: 'rgba(212,175,55,0.09)',
      border: '1px solid rgba(212,175,55,0.18)',
      color: '#D4AF37',
      dot: '#D4AF37',
    };
  }

  if (plan === 'premium') {
    return {
      label: message?.memoryLabel || fallbackLabel,
      background: 'rgba(122,62,255,0.095)',
      border: '1px solid rgba(167,139,250,0.20)',
      color: '#C4B5FD',
      dot: '#A78BFA',
    };
  }

  return {
    label: message?.memoryLabel || fallbackLabel,
    background: 'rgba(17,19,26,0.74)',
    border: '1px solid rgba(167,139,250,0.16)',
    color: '#A78BFA',
    dot: '#8B5CF6',
  };
}

function MemoryBadge({ message, className = '', style = {} }) {
  if (message?.memorySystemVersion === 2 || message?.memoryContextV2?.version === 2) {
    return <MemoryContextBadge message={message} className={className} style={style} />;
  }
  const shouldShow = Boolean(message?.memorySaved || message?.memoryUsed);

  if (!shouldShow) return null;

  const badge = getMemoryBadgeStyle(message);

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={className}
      style={style}
    >
      <span
        className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.02em] px-2.5 py-[4px] rounded-full"
        style={{
          background: badge.background,
          border: badge.border,
          color: badge.color,
          boxShadow: '0 6px 16px rgba(0,0,0,0.18)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
        }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
          style={{
            backgroundColor: badge.dot,
            boxShadow: `0 0 8px ${badge.dot}55`,
          }}
        />
        {badge.label}
      </span>
    </motion.div>
  );
}


function RefiningBorder({ tagStyle }) {
  const wrapperRef = useRef(null);
  const [dims, setDims] = useState({ w: 300, h: 60 });

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    if (width > 0 && height > 0) setDims({ w: width, h: height });
  }, []);

  const r = 16;
  // Perimeter of a rounded rectangle: 2*(w+h) - (8-2π)*r  ≈  2*(w+h) - 1.717*r
  const perim = 2 * (dims.w + dims.h) - (8 - 2 * Math.PI) * r;
  const dashLen = perim * 0.22;

  return (
    <motion.div
      ref={wrapperRef}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none"
      style={{ borderRadius: 'inherit', zIndex: 8 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
    >
      <svg
        width="100%"
        height="100%"
        className="absolute inset-0"
        style={{ overflow: 'visible' }}
      >
        <defs>
          <filter id="emy-refine-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <motion.rect
          x="1.5"
          y="1.5"
          width={dims.w - 3}
          height={dims.h - 3}
          rx={r}
          ry={r}
          fill="none"
          stroke={tagStyle.color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${dashLen} ${perim - dashLen}`}
          filter="url(#emy-refine-glow)"
          animate={{ strokeDashoffset: [0, -perim] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
        />
      </svg>
    </motion.div>
  );
}

function OptionPill({
  text,
  tag,
  tagType,
  index,
  option,
  message,
  isSelected,
  onSelect,
  onAction,
  onCloseSelection,
  fullChatMode = false,
}) {
  const optionContext = getOptionContext(message, option, text);
  const TAG_STYLES = {
    purple: {
      bg: 'rgba(122,62,255,0.105)',
      border: 'rgba(167,139,250,0.22)',
      color: '#C4B5FD',
      glow: 'rgba(122,62,255,0.26)',
      emoji: '⚡',
    },
    gold: {
      bg: 'rgba(212,175,55,0.13)',
      border: 'rgba(212,175,55,0.30)',
      color: '#D4AF37',
      glow: 'rgba(212,175,55,0.42)',
      emoji: '🌙',
    },
    red: {
      bg: 'rgba(239,68,68,0.12)',
      border: 'rgba(248,113,113,0.28)',
      color: '#FCA5A5',
      glow: 'rgba(239,68,68,0.38)',
      emoji: '🔥',
    },
    green: {
      bg: 'rgba(52,211,153,0.10)',
      border: 'rgba(52,211,153,0.24)',
      color: '#6EE7B7',
      glow: 'rgba(52,211,153,0.38)',
      emoji: '💬',
    },
  };

  const tagStyle = TAG_STYLES[tagType] || TAG_STYLES.purple;

  const [showRefine, setShowRefine] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [openResult, setOpenResult] = useState(false);
  const [saved, setSaved] = useState(false);
  const [actionMark, setActionMark] = useState(null);
  const { showActionLabels, revealActionLabels } = useCollapsibleActionLabels(
    isSelected ? optionContext.selectedOptionText || text : ''
  );

  const markOption = (type, label) => {
    setActionMark({ type, label });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('emy:message-resized'));
    }
  };

  const isBest = index === 0;

  const resultOptions = [
    { id: 'worked', label: 'Deu certo' },
    { id: 'dry_reply', label: 'Respondeu seco' },
    { id: 'pulled_topic', label: 'Puxou assunto' },
    { id: 'no_reply', label: 'Não respondeu' },
    { id: 'worse', label: 'Piorou' },
  ];

  const handleResult = (result) => {
    setOpenResult(false);
    markOption('result', `Resultado: ${result?.label || 'marcado'}`);

    onAction?.({
      type: 'strategy_result',
      result,
      text,
      source: 'sparks_option',
      ...optionContext,
    });
  };

  const handleFollowUp = () => {
    markOption('follow', 'Acompanhando resposta');

    onAction?.({
      type: 'what_happened_next',
      text,
      source: 'sparks_option',
      ...optionContext,
    });
  };

  const handleNextMovement = () => {
    markOption('next', 'Usada para próximo passo');

    onAction?.({
      type: 'next_movement',
      text,
      source: 'sparks_option',
      ...optionContext,
    });
  };


  const handleFavoriteOption = () => {
    const nextSaved = !saved;

    setSaved(nextSaved);
    setOpenResult(false);

    if (nextSaved) {
      markOption('saved', 'Resposta salva');

      onAction?.({
        type: 'favorite_response',
        text,
        source: 'sparks_option',
        ...optionContext,
      });

      return;
    }

    setActionMark(null);

    onAction?.({
      type: 'unfavorite_response',
      text,
      source: 'sparks_option',
      ...optionContext,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('emy:message-resized'));
    }
  };

  const handleRefineSelect = async (tone) => {
    setShowRefine(false);
    setOpenResult(false);
    setIsRefining(true);

    try {
      markOption('refined', `Ajustada: ${tone?.label || 'Mais natural'}`);

      await onAction?.({
        type: 'refine',
        baseMessage: text,
        selectedOptionText: text,
        selectedOptionLabel: optionContext.selectedOptionLabel,
        refinementLabel: tone?.label || 'Mais natural',
        refinementTone: tone?.id || 'mais_natural',
        ...optionContext,
        style: {
          id: tone?.id || 'mais_natural',
          label: tone?.label || 'Mais natural',
          instruction:
            tone?.instruction ||
            'reescreva mantendo a intenção, mas deixando mais natural e brasileiro',
        },
      });
    } catch (err) {
      console.error('[OptionPill] erro ao ajustar tom:', err);
    } finally {
      setIsRefining(false);
      onCloseSelection?.();
    }
  };

  const handleCardClick = () => {
    if (isRefining) return;

    const wasSelected = isSelected;

    onSelect?.();

    if (!wasSelected) {
      onAction?.({
        type: 'sparks_option_selected',
        text,
        ...optionContext,
      });
    }

    if (isSelected) {
      setShowRefine(false);
      setOpenResult(false);
    }
  };

  const radius = isSelected ? '16px 16px 6px 16px' : 16;

  // tag height + overlap
  const TAG_H = 18;
  const TAG_OVERLAP = 6;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.04 + index * 0.06, duration: 0.28 }}
      style={{
        marginLeft: fullChatMode ? 0 : 2,
        marginRight: fullChatMode ? 0 : 6,
        maxWidth: fullChatMode ? '100%' : 'calc(100% - 8px)',
        width: fullChatMode ? '100%' : undefined,
        // reserve space at top for the tag so it never overlaps text
        paddingTop: tag ? TAG_H - TAG_OVERLAP : 0,
        position: 'relative',
      }}
    >
      {tag && (
        /* tagWrapper: âncora única — máscara + tag juntas, mesmo border-radius, mesmo z-index stack */
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 12,
            zIndex: 30,
            display: 'inline-flex',
          }}
        >
          {/* Máscara sólida — mesmo tamanho e shape da tag, cobre a linha animada */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 999,
              background: EMY_DARK.bg,
              zIndex: 0,
            }}
          />
          <motion.div
            animate={
              isBest && !isRefining
                ? {
                    boxShadow: [
                      `0 0 10px ${tagStyle.glow}, 0 4px 10px rgba(0,0,0,0.24)`,
                      `0 0 14px ${tagStyle.glow}, 0 4px 10px rgba(0,0,0,0.24)`,
                      `0 0 10px ${tagStyle.glow}, 0 4px 10px rgba(0,0,0,0.24)`,
                    ],
                  }
                : {}
            }
            transition={
              isBest && !isRefining
                ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
                : {}
            }
            className="inline-flex items-center gap-1 px-2 rounded-full font-bold"
            style={{
              position: 'relative',
              zIndex: 1,
              height: TAG_H,
              lineHeight: `${TAG_H}px`,
              background: tagStyle.bg,
              border: `1px solid ${tagStyle.border}`,
              color: tagStyle.color,
              boxShadow: isBest
                ? `0 0 12px ${tagStyle.glow}, 0 0 20px ${tagStyle.glow}`
                : `0 0 8px ${tagStyle.glow}`,
              filter: isBest ? 'brightness(1.04)' : 'brightness(0.98)',
              fontSize: isBest ? '9.5px' : '9px',
              letterSpacing: '0.02em',
            }}
          >
            {tagStyle.emoji} {tag}
          </motion.div>
        </div>
      )}

      <motion.div
        whileTap={{ scale: isRefining ? 1 : 0.98 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.18 }}
        onClick={handleCardClick}
        onHoverStart={() => setHovered(true)}
        onHoverEnd={() => setHovered(false)}
        className="relative cursor-pointer select-none"
        style={{
          borderRadius: radius,
          background: isSelected
            ? tagStyle.bg
            : 'linear-gradient(180deg, rgba(21,24,33,0.78), rgba(13,15,20,0.82))',
          border: isRefining
            ? '1px solid transparent'
            : isSelected
            ? `1.5px solid ${tagStyle.border}`
            : '1px solid rgba(255,255,255,0.07)',
          boxShadow: isRefining
            ? `0 6px 18px rgba(0,0,0,0.28), 0 0 16px ${tagStyle.glow}`
            : isSelected
            ? `0 6px 18px rgba(0,0,0,0.28), 0 0 12px ${tagStyle.glow}`
            : hovered
            ? `0 0 14px ${tagStyle.glow}, 0 2px 8px rgba(0,0,0,0.3)`
            : '0 6px 18px rgba(0,0,0,0.20)',
          padding: 'calc(10px * var(--emy-chat-message-font-scale, 1)) calc(12px * var(--emy-chat-message-font-scale, 1))',
          overflow: 'visible',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <AnimatePresence>
          {isRefining && <RefiningBorder tagStyle={tagStyle} />}
        </AnimatePresence>

        <CopyButton
          text={text}
          onCopied={() =>
          onAction?.({
            type: 'sparks_option_copied',
            text,
            ...optionContext,
          })
          }
        />

        <div
          className="flex flex-col items-start"
          style={{
            paddingRight: 'calc(30px * var(--emy-chat-message-font-scale, 1))',
            position: 'relative',
            zIndex: 10,
          }}
        >
          <span
            className="flex-1 leading-snug"
            style={{
              color: isSelected ? '#F5F7FB' : '#E2E5EE',
              fontWeight: isSelected ? 520 : 400,
              fontSize: 'calc(13px * var(--emy-chat-message-font-scale, 1))',
              lineHeight: 1.36,
              overflowWrap: 'anywhere',
            }}
          >
            {text}
          </span>

          <AnimatePresence>
            {actionMark && <ActionMarkBadge mark={actionMark} />}
          </AnimatePresence>
        </div>
      </motion.div>

      <AnimatePresence>
        {isSelected && !isRefining && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-visible"
          >
            {!showRefine ? (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-2"
                style={{
                  maxWidth: '100%',
                }}
              >
                <div className="flex items-center gap-2">
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={(event) => {
                      event.stopPropagation();

                      markOption('sent', 'Usada para enviar');

                      onAction?.({
                        type: 'sparks_option_sent',
                        text,
                        ...optionContext,
                      });

                      window.open(
                        'https://wa.me/?text=' + encodeURIComponent(text),
                        '_blank'
                      );
                    }}
                    className="flex-1 h-9 rounded-full text-[12.5px] font-bold flex items-center justify-center gap-2"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(212,175,55,0.88), rgba(166,133,32,0.86))',
                      color: '#0B0D12',
                      border: '1px solid rgba(255,236,160,0.18)',
                      boxShadow: '0 8px 18px rgba(212,175,55,0.16)',
                    }}
                  >
                    <Send size={13} strokeWidth={2.4} />
                    Enviar
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenResult(false);
                      setShowRefine(true);
                    }}
                    className="flex-1 h-9 rounded-full text-[12.5px] font-bold flex items-center justify-center gap-2"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(21,24,33,0.88), rgba(13,15,20,0.84))',
                      border: '1px solid rgba(167,139,250,0.20)',
                      color: '#C4B5FD',
                      boxShadow: '0 8px 18px rgba(0,0,0,0.20)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)',
                    }}
                  >
                    <Sparkles size={13} strokeWidth={2.2} />
                    Ajustar tom
                  </motion.button>
                </div>

                <div
                  className="mt-2 grid grid-cols-4 gap-1.5"
                  onPointerDown={revealActionLabels}
                  onMouseEnter={revealActionLabels}
                  onFocusCapture={revealActionLabels}
                >

                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleFavoriteOption();
                    }}
                    className="min-w-0 h-8 rounded-full text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"
                    style={{
                      background: saved ? 'rgba(212,175,55,0.075)' : 'rgba(255,255,255,0.025)',
                      border: saved
                        ? '1px solid rgba(212,175,55,0.16)'
                        : '1px solid rgba(255,255,255,0.055)',
                      color: saved ? '#D4AF37' : 'rgba(232,234,240,0.58)',
                      minWidth: 32,
                    }}
                    title={saved ? 'Remover dos salvos' : 'Salvar resposta'}
                    aria-pressed={saved}
                  >
                    {saved ? <Check size={12} strokeWidth={2.2} className="flex-shrink-0" /> : <Star size={12} strokeWidth={2} className="flex-shrink-0" />}
                    <ActionLabel show={showActionLabels}>{saved ? 'Salvo' : 'Salvar'}</ActionLabel>
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenResult(false);
                      handleFollowUp();
                    }}
                    className="min-w-0 h-8 rounded-full text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"
                    style={{
                      background: 'rgba(255,255,255,0.025)',
                      border: '1px solid rgba(255,255,255,0.055)',
                      color: 'rgba(232,234,240,0.58)',
                      minWidth: 32,
                    }}
                  >
                    <MessageCircle size={12} strokeWidth={2} className="flex-shrink-0" />
                    <ActionLabel show={showActionLabels}>Acomp.</ActionLabel>
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenResult(false);
                      handleNextMovement();
                    }}
                    className="min-w-0 h-8 rounded-full text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"
                    style={{
                      background: 'rgba(255,255,255,0.025)',
                      border: '1px solid rgba(255,255,255,0.055)',
                      color: 'rgba(232,234,240,0.58)',
                      minWidth: 32,
                    }}
                  >
                    <Zap size={12} strokeWidth={2} className="flex-shrink-0" />
                    <ActionLabel show={showActionLabels}>Próximo</ActionLabel>
                  </motion.button>

                  <div className="relative">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpenResult((value) => !value);
                      }}
                      className="w-full min-w-0 h-8 rounded-full text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"
                      style={{
                        background: openResult ? 'rgba(122,62,255,0.070)' : 'rgba(255,255,255,0.025)',
                        border: openResult
                          ? '1px solid rgba(167,139,250,0.13)'
                          : '1px solid rgba(255,255,255,0.055)',
                        color: openResult ? '#C4B5FD' : 'rgba(232,234,240,0.58)',
                        minWidth: 32,
                      }}
                    >
                      <ClipboardCheck size={12} strokeWidth={2} className="flex-shrink-0" />
                      <ActionLabel show={showActionLabels}>Resultado</ActionLabel>
                    </motion.button>

                    <AnimatePresence>
                      {openResult && (
                        <motion.div
                          initial={{ opacity: 0, y: 4, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.98 }}
                          transition={{ duration: 0.16 }}
                          className="absolute right-0 bottom-full mb-1 z-40 w-[164px] max-w-[calc(100vw-28px)] rounded-[17px] overflow-hidden p-1 origin-bottom-right"
                          style={{
                            background: 'rgba(17,19,26,0.98)',
                            border: '1px solid rgba(255,255,255,0.070)',
                            boxShadow: '0 14px 34px rgba(0,0,0,0.42)',
                            backdropFilter: 'blur(16px)',
                            WebkitBackdropFilter: 'blur(16px)',
                          }}
                        >
                          {resultOptions.map((result) => (
                            <button
                              key={result.id}
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleResult(result);
                              }}
                              className="w-full rounded-[13px] px-3 py-2 text-left text-[11.5px] font-semibold"
                              style={{ color: '#E8EAF0', background: 'transparent' }}
                            >
                              {result.label}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            ) : (
              <RefineChips onSelect={handleRefineSelect} connectorColor={tagStyle.border} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SparksBubble({
  message,
  onAction,
  isLatest,
  sceneMode = false,
  hideOptions = false,
  fullChatMode = false,
  voiceSync = null,
}) {
  const [selectedOption, setSelectedOption] = useState(null);
  const [expandedWelcomeActionId, setExpandedWelcomeActionId] = useState(null);
  const [revealedOptionCount, setRevealedOptionCount] = useState(isLatest ? 0 : Number.MAX_SAFE_INTEGER);

  useEffect(() => {
    notifyMessageResize();
  }, [expandedWelcomeActionId]);

  const options = Array.isArray(message.options)
    ? limitSparkTags(
        message.options
          .map((opt) => {
            if (typeof opt === 'string') {
              return {
                text: opt,
                tag: '',
                tagType: '',
              };
            }

            const optionText = String(opt?.text || '').trim();
            const realTag = String(
              opt?.badge ||
                opt?.tone ||
                opt?.style ||
                ''
            ).trim();

            return {
              ...opt,
              text: optionText,
              tag: realTag,
              tagType: String(opt?.tagType || '').trim(),
            };
          })
          .filter((opt) => opt.text && !looksLikeTechnicalSparkOption(opt.text))
      )
    : [];

  const rawIntro = looksLikeRawEmyJson(message.content)
    ? options.length > 0
      ? 'Escolhe a que combina mais:'
      : ''
    : message.content || (options.length > 0 ? 'Escolhe a que combina mais:' : '');
  const intro = options.length === 0 && isOptionsHeaderText(rawIntro) ? '' : rawIntro;
  const welcomeActions = Array.isArray(message.welcomeActions)
    ? message.welcomeActions
        .map((action) => ({
          ...action,
          id: String(action?.id || action?.label || '').trim(),
          label: String(action?.label || '').trim(),
          subtitle: String(action?.subtitle || '').trim(),
          prompt: String(action?.prompt || action?.label || '').trim(),
        }))
        .filter((action) => action.id && action.label)
        .slice(0, 4)
    : [];
  useEffect(() => {
    setRevealedOptionCount(isLatest ? 0 : Number.MAX_SAFE_INTEGER);
  }, [isLatest, message?.id]);

  const voiceStarted = !isLatest || Boolean(voiceSync?.started);
  const voiceProgress = Number.isFinite(Number(voiceSync?.progress))
    ? Math.max(0, Math.min(1, Number(voiceSync.progress)))
    : null;
  const introVisibleLength = voiceProgress === null
    ? (voiceStarted ? intro.length : 0)
    : Math.ceil(intro.length * voiceProgress);
  const syncedIntro = isLatest ? intro.slice(0, introVisibleLength) : intro;
  const introDone = !isLatest || (voiceStarted && (voiceProgress === null || voiceProgress >= 0.995));

  useEffect(() => {
    if (!isLatest || options.length === 0) return undefined;
    if (!voiceStarted || (voiceProgress !== null && voiceProgress < 0.78)) {
      setRevealedOptionCount(0);
      return undefined;
    }

    let intervalId = 0;
    const startTimer = window.setTimeout(() => {
      setRevealedOptionCount((current) => Math.max(current, 1));
      intervalId = window.setInterval(() => {
        setRevealedOptionCount((current) => {
          const next = Math.min(options.length, current + 1);
          if (next >= options.length && intervalId) window.clearInterval(intervalId);
          return next;
        });
      }, 170);
    }, 70);

    return () => {
      window.clearTimeout(startTimer);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [isLatest, options.length, voiceProgress, voiceStarted]);

  const shouldShowWelcomeActions = welcomeActions.length > 0 && (!intro || !isLatest || introDone);

  return (
    <div className="flex flex-col w-full" style={{ gap: 0 }}>
      <MemoryBadge message={message} className="mb-2" style={{ marginLeft: 2 }} />

      {/* Título discreto */}
      {intro && (
        <div
          className="mb-2"
          style={{
            color: '#F0F2F8',
            marginLeft: fullChatMode ? -16 : 2,
            marginRight: fullChatMode ? -16 : 0,
            lineHeight: 1.32,
            width: fullChatMode ? 'calc(100% + 32px)' : 'calc(100% - 8px)',
            fontSize: 'calc(12.6px * var(--emy-chat-message-font-scale, 1))',
          }}
        >
          <MindFormattedContent
            text={isLatest ? syncedIntro : intro}
            isTyping={Boolean(isLatest && !introDone)}
          />
        </div>
      )}

      <AnimatePresence>
        {shouldShowWelcomeActions && (
          <motion.div
            className="grid grid-cols-1 gap-2 mb-2"
            style={{ width: 'calc(100% - 8px)' }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {welcomeActions.map((action, index) => {
              const Icon =
                action.id === 'responder'
                  ? MessageCircle
                  : action.id === 'continuar'
                  ? Send
                  : action.id === 'flertar'
                  ? Star
                  : Sparkles;
              const isExpanded = expandedWelcomeActionId === action.id;

              return (
                <motion.div
                  key={action.id}
                  className="min-w-0"
                  style={{ gridColumn: '1 / -1' }}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.045, duration: 0.22 }}
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() =>
                      setExpandedWelcomeActionId((current) =>
                        current === action.id ? null : action.id
                      )
                    }
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(28,31,42,0.82), rgba(14,16,24,0.78))',
                      border: isExpanded
                        ? '1px solid rgba(212,175,55,0.28)'
                        : '1px solid rgba(167,139,250,0.16)',
                      boxShadow: '0 10px 24px rgba(0,0,0,0.22)',
                    }}
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full"
                      style={{
                        background: 'rgba(212,175,55,0.09)',
                        color: EMY_DARK.gold,
                        border: '1px solid rgba(212,175,55,0.16)',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold" style={{ color: '#F4F5FA' }}>
                        {action.label}
                      </span>
                      {action.subtitle && (
                        <span className="block truncate text-[10.5px]" style={{ color: 'rgba(177,184,202,0.62)' }}>
                          {action.subtitle}
                        </span>
                      )}
                    </span>
                  </motion.button>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        className="mt-2 grid grid-cols-2 gap-2 overflow-hidden rounded-[20px] p-2"
                        style={{
                          background: 'rgba(9,11,16,0.72)',
                          border: '1px solid rgba(255,255,255,0.06)',
                        }}
                        initial={{ opacity: 0, height: 0, y: -4 }}
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={{ opacity: 0, height: 0, y: -4 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onAction?.({
                              type: 'welcome_quick_action',
                              action,
                              message,
                              contextMode: 'with_context',
                            })
                          }
                          className="rounded-[16px] px-3 py-2.5 text-left"
                          style={{
                            background: 'linear-gradient(180deg, #202433, #141824)',
                            border: '1px solid rgba(167,139,250,0.17)',
                          }}
                        >
                          <span className="block text-[12px] font-bold text-white">Adicionar contexto</span>
                          <span className="mt-0.5 block text-[10px]" style={{ color: '#8E95A8' }}>
                            Mais preciso
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onAction?.({
                              type: 'welcome_quick_action',
                              action,
                              message,
                              contextMode: 'without_context',
                            })
                          }
                          className="rounded-[16px] px-3 py-2.5 text-left"
                          style={{
                            background: '#10131B',
                            border: '1px solid rgba(255,255,255,0.07)',
                          }}
                        >
                          <span className="block text-[12px] font-bold text-white">Sem contexto</span>
                          <span className="mt-0.5 block text-[10px]" style={{ color: '#7D8495' }}>
                            Mais rápido
                          </span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cards individuais */}
      {options.length > 0 && !hideOptions && (
        <div
          className="flex flex-col"
          style={{
            gap: sceneMode ? 10 : 6,
            width: fullChatMode
              ? 'calc(100% + 32px)'
              : sceneMode
              ? 'min(48vw, 410px)'
              : undefined,
            maxWidth: sceneMode ? '100%' : undefined,
            marginLeft: fullChatMode ? -16 : sceneMode ? 'auto' : undefined,
            marginRight: fullChatMode ? -16 : sceneMode ? 4 : undefined,
            paddingTop: sceneMode ? 'clamp(34px, 7dvh, 74px)' : 0,
          }}
        >
          {options.slice(0, isLatest ? revealedOptionCount : options.length).map((opt, i) => {
            const optionKey = `${i}-${opt.text}`;
            const isSelected = selectedOption === optionKey;

            return (
              <OptionPill
  key={optionKey}
  text={opt.text}
  tag={opt.tag}
  tagType={opt.tagType}
  index={i}
  option={opt}
  message={message}
  isSelected={isSelected}
  onSelect={() =>
    setSelectedOption((prev) => (prev === optionKey ? null : optionKey))
  }
  onAction={(action) => {
  return onAction?.(action);
}}
  onCloseSelection={() => setSelectedOption(null)}
  fullChatMode={fullChatMode}
/>
            );
          })}
        </div>
      )}

    </div>
  );
}

const INSIGHT_LABEL_STYLES = {
  objetivo: {
    bg: 'rgba(167,139,250,0.09)',
    border: 'rgba(167,139,250,0.26)',
    color: '#C4B5FD',
    dot: '#A78BFA',
  },

  analise: {
    bg: 'rgba(52,211,153,0.08)',
    border: 'rgba(52,211,153,0.23)',
    color: '#6EE7B7',
    dot: '#34D399',
  },

  estrategia: {
    bg: 'rgba(139,92,246,0.10)',
    border: 'rgba(139,92,246,0.28)',
    color: '#C4B5FD',
    dot: '#8B5CF6',
  },

  plano: {
    bg: 'rgba(139,92,246,0.10)',
    border: 'rgba(139,92,246,0.28)',
    color: '#C4B5FD',
    dot: '#8B5CF6',
  },

  conclus: {
    bg: 'rgba(167,139,250,0.09)',
    border: 'rgba(167,139,250,0.26)',
    color: '#C4B5FD',
    dot: '#A78BFA',
  },

  impacto: {
    bg: 'rgba(167,139,250,0.09)',
    border: 'rgba(167,139,250,0.26)',
    color: '#C4B5FD',
    dot: '#A78BFA',
  },

  interpret: {
    bg: 'rgba(212,175,55,0.08)',
    border: 'rgba(212,175,55,0.24)',
    color: '#D4AF37',
    dot: '#D4AF37',
  },

  estilo: {
    bg: 'rgba(212,175,55,0.08)',
    border: 'rgba(212,175,55,0.24)',
    color: '#D4AF37',
    dot: '#D4AF37',
  },

  leitura: {
    bg: 'rgba(52,211,153,0.08)',
    border: 'rgba(52,211,153,0.23)',
    color: '#6EE7B7',
    dot: '#34D399',
  },

  emocional: {
    bg: 'rgba(52,211,153,0.08)',
    border: 'rgba(52,211,153,0.23)',
    color: '#6EE7B7',
    dot: '#34D399',
  },

  sinais: {
    bg: 'rgba(52,211,153,0.08)',
    border: 'rgba(52,211,153,0.23)',
    color: '#6EE7B7',
    dot: '#34D399',
  },

  proximo: {
    bg: 'rgba(96,165,250,0.08)',
    border: 'rgba(96,165,250,0.24)',
    color: '#93C5FD',
    dot: '#60A5FA',
  },

  pr: {
    bg: 'rgba(96,165,250,0.08)',
    border: 'rgba(96,165,250,0.24)',
    color: '#93C5FD',
    dot: '#60A5FA',
  },

  melhor: {
    bg: 'rgba(139,92,246,0.10)',
    border: 'rgba(139,92,246,0.28)',
    color: '#C4B5FD',
    dot: '#8B5CF6',
  },

  movimento: {
    bg: 'rgba(139,92,246,0.10)',
    border: 'rgba(139,92,246,0.28)',
    color: '#C4B5FD',
    dot: '#8B5CF6',
  },

  risco: {
    bg: 'rgba(239,68,68,0.08)',
    border: 'rgba(248,113,113,0.23)',
    color: '#FCA5A5',
    dot: '#F87171',
  },

  cuidado: {
    bg: 'rgba(251,191,36,0.08)',
    border: 'rgba(251,191,36,0.24)',
    color: '#FCD34D',
    dot: '#FBBF24',
  },

  como: {
    bg: 'rgba(96,165,250,0.08)',
    border: 'rgba(96,165,250,0.22)',
    color: '#93C5FD',
    dot: '#60A5FA',
  },

  usar: {
    bg: 'rgba(96,165,250,0.08)',
    border: 'rgba(96,165,250,0.22)',
    color: '#93C5FD',
    dot: '#60A5FA',
  },

  resumo: {
    bg: 'rgba(167,139,250,0.09)',
    border: 'rgba(167,139,250,0.26)',
    color: '#C4B5FD',
    dot: '#A78BFA',
  },

  poss: {
    bg: 'rgba(160,166,176,0.07)',
    border: 'rgba(160,166,176,0.18)',
    color: '#A0A6B0',
    dot: '#4A5265',
  },

  motivo: {
    bg: 'rgba(160,166,176,0.07)',
    border: 'rgba(160,166,176,0.18)',
    color: '#A0A6B0',
    dot: '#4A5265',
  },
};

function getInsightStyle(label) {
  const l = String(label || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  for (const key of Object.keys(INSIGHT_LABEL_STYLES)) {
    if (l.startsWith(key) || l.includes(key)) {
      return INSIGHT_LABEL_STYLES[key];
    }
  }

  return {
    bg: 'rgba(255,255,255,0.04)',
    border: 'rgba(255,255,255,0.09)',
    color: '#B0B6C4',
    dot: '#4A5265',
  };
}

function BoldText({ text, baseColor = '#D8DCE8' }) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);

  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} style={{ color: '#FFFFFF', fontWeight: 700 }}>
              {part.slice(2, -2)}
            </strong>
          );
        }

        return (
          <span key={i} style={{ color: baseColor }}>
            {part}
          </span>
        );
      })}
    </span>
  );
}

const MIND_TITLE_STARTERS = [
  '💭',
  '👀',
  '🧠',
  '🤔',
  '🔎',
  '📌',
  '🧩',
  '🪞',
  '⚠️',
  '🧨',
  '🚧',
  '🫤',
  '💔',
  '🧱',
  '🔐',
  '🤍',
  '🧭',
  '🎯',
  '🌿',
  '🪜',
  '⚖️',
  '💬',
  '🗣️',
  '✍️',
  '📩',
  '🤝',
  '💌',
  '🧾',
  '😉',
  '✨',
  '🔥',
  '🌙',
  '💫',
  '🫶',
  '😏',
  '🧲',
  '❤️',
  '🫀',
  '🧊',
  '🫧',
  '🪫',
  '🌱',
  '🚩',
  '🛑',
  '🔁',
  '🧯',
  '🪤',
];

function stripMindMarkdown(value) {
  return String(value || '').replace(/\*\*/g, '').trim();
}

function getPlainMindLine(value) {
  return stripMindMarkdown(value)
    .replace(/^[\s"“”'’]+|[\s"“”'’]+$/g, '')
    .trim();
}

const MIND_KNOWN_TITLES = [
  'leitura real',
  'leitura do momento',
  'o que está acontecendo',
  'o que esta acontecendo',
  'entendendo a situação',
  'entendendo a situacao',
  'o ponto principal',
  'o ponto sensível',
  'o ponto sensivel',
  'melhor caminho',
  'próxima ação',
  'proxima acao',
  'próximo passo',
  'proximo passo',
  'plano da conversa',
  'plano de conversa',
  'objetivo agora',
  'mensagem sugerida',
  'como falar',
  'expectativa',
  'se ela responder',
  'se ele responder',
  'se responder',
  'caminhos possíveis',
  'caminhos possiveis',
  'possíveis caminhos',
  'possiveis caminhos',
  'cuidado',
  'cuidado com isso',
  'o lado emocional',
  'como se comportar',
  'vai com calma',
];

function normalizeMindTitle(value) {
  return getPlainMindLine(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isStandaloneMindIcon(line) {
  const clean = stripMindMarkdown(line).trim();
  return MIND_TITLE_STARTERS.includes(clean);
}

function isKnownMindTitle(line) {
  const normalized = normalizeMindTitle(line);

  if (!normalized || normalized.length > 54) return false;

  return MIND_KNOWN_TITLES.some((title) => {
    const cleanTitle = title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return normalized === cleanTitle;
  });
}

function normalizeMindLines(text) {
  const rawLines = String(text || '').split('\n');
  const lines = [];

  for (let i = 0; i < rawLines.length; i++) {
    const current = String(rawLines[i] || '');
    const trimmed = current.trim();

    if (
      isStandaloneMindIcon(trimmed) &&
      rawLines[i + 1] &&
      String(rawLines[i + 1]).trim().length <= 54
    ) {
      lines.push(`${trimmed} ${String(rawLines[i + 1]).trim()}`);
      i += 1;
      continue;
    }

    lines.push(current);
  }

  return lines;
}

function isMindTitleLine(line) {
  const trimmed = String(line || '').trim();

  if (!trimmed) return false;

  const clean = stripMindMarkdown(trimmed);

  if (clean.length > 72) return false;

  if (MIND_TITLE_STARTERS.some((starter) => clean.startsWith(starter))) {
    return true;
  }

  if (/^\*\*[^*]{2,60}\*\*$/.test(trimmed)) {
    return true;
  }

  if (isKnownMindTitle(trimmed)) {
    return true;
  }

  return false;
}

function getMindTitleParts(line) {
  const trimmed = String(line || '').trim();
  const clean = stripMindMarkdown(trimmed);
  const icon = MIND_TITLE_STARTERS.find((starter) => clean.startsWith(starter)) || '';

  if (!icon) {
    return {
      icon: '',
      label: stripMindMarkdown(trimmed),
    };
  }

  return {
    icon,
    label: stripMindMarkdown(trimmed.replace(icon, '')).trim(),
  };
}

function isMindQuoteLine(line) {
  const trimmed = String(line || '').trim();

  if (!trimmed) return false;

  return (
    (trimmed.startsWith('"') && trimmed.length > 16) ||
    (trimmed.startsWith('“') && trimmed.length > 16)
  );
}

function MindFormattedContent({ text, isTyping }) {
  const lines = normalizeMindLines(text);

  return (
    <div
      className="whitespace-pre-wrap tracking-[0.05px]"
      style={{
        color: '#F0F2F8',
        lineHeight: 1.32,
        width: '100%',
      }}
    >
      {lines.map((line, index) => {
        const trimmed = String(line || '').trim();
        const isLastLine = index === lines.length - 1;
        const showCursor = Boolean(isTyping && isLastLine);

        if (!trimmed) {
          return <div key={index} style={{ height: 3 }} />;
        }

        if (isMindTitleLine(trimmed)) {
          const title = getMindTitleParts(trimmed);

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="flex items-center gap-1"
              style={{
                marginTop: index === 0 ? 0 : 5,
                marginBottom: 1,
              }}
            >
              {title.icon ? (
                <span
                  className="flex h-[16px] w-[16px] items-center justify-center rounded-full text-[9.5px] leading-none"
                  style={{
                    background: 'rgba(17,19,26,0.78)',
                    border: '1px solid rgba(167,139,250,0.14)',
                    boxShadow: '0 0 12px rgba(122,62,255,0.06)',
                  }}
                >
                  {title.icon}
                </span>
              ) : (
                <span
                  className="h-1.5 w-1.5 rounded-full flex-shrink-0"
                  style={{
                    background: '#A78BFA',
                    boxShadow: '0 0 10px rgba(167,139,250,0.35)',
                  }}
                />
              )}

              <span
                className="font-bold leading-tight"
                style={{
                  color: '#F5F7FB',
                  letterSpacing: '-0.01em',
                  fontSize: '1em',
                }}
              >
                <BoldText text={title.label || trimmed} baseColor="#F5F7FB" />
                {showCursor && <Cursor />}
              </span>
            </motion.div>
          );
        }

        if (isMindQuoteLine(trimmed)) {
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="relative rounded-[13px] px-2.5 py-1.5"
              style={{
                marginTop: 3,
                marginBottom: 3,
                background:
                  'linear-gradient(135deg, rgba(212,175,55,0.065), rgba(21,24,33,0.72))',
                border: '1px solid rgba(212,175,55,0.16)',
                boxShadow: '0 8px 20px rgba(0,0,0,0.16)',
              }}
            >
              <p
                className="leading-snug"
                style={{
                  color: '#F5F7FB',
                  fontWeight: 500,
                  lineHeight: 1.34,
                  fontSize: '0.97em',
                }}
              >
                <BoldText text={trimmed} baseColor="#F5F7FB" />
                {showCursor && <Cursor />}
              </p>
            </motion.div>
          );
        }

        return (
          <p
            key={index}
            className="leading-snug"
            style={{
              color: '#E7E9F2',
              marginTop: index === 0 ? 0 : 1,
              marginBottom: 1,
              fontWeight: 400,
              letterSpacing: '0.001em',
              lineHeight: 1.32,
              fontSize: '1em',
            }}
          >
            <BoldText text={trimmed} baseColor="#E7E9F2" />
            {showCursor && <Cursor />}
          </p>
        );
      })}
    </div>
  );
}


const INSIGHT_SECTION_TITLES = [
  'minha sugestao',
  'minha sugestão',
  'pontos principais',
  'o que voce pode fazer',
  'o que você pode fazer',
  'o que observar',
  'exemplos',
  'dicas',
  'erros comuns',
  'definicao',
  'definição',
  'como identificar',
  'quando acontece',
  'mensagem sugerida',
  'por que funciona',
  'outra opcao',
  'outra opção',
  'situacao a',
  'situação a',
  'situacao b',
  'situação b',
  'diferencas',
  'diferenças',
  'minha conclusao',
  'minha conclusão',
  'nao consegui concluir',
  'não consegui concluir',
  'o que preciso entender',
  'o que precisa entender',
  'o que preciso saber',
  'o que precisa saber',
  'o que voce pode enviar',
  'o que você pode enviar',
  'antes de comecar',
  'antes de começar',
  'o contexto faz diferenca',
  'o contexto faz diferença',
  'como posso ajudar',
  'quanto mais detalhes',
  'para fazer uma boa analise',
  'para fazer uma boa análise',
  'o que preciso analisar',
  'o que ja entendi',
  'o que já entendi',
  'o que ainda falta',
  'o que preciso confirmar',
  'proxima informacao importante',
  'próxima informação importante',
  'o que pode mudar a analise',
  'o que pode mudar a análise',
  'primeira impressao',
  'primeira impressão',
  'o que percebi',
  'o que isso significa',
  'pontos positivos',
  'pontos de atencao',
  'pontos de atenção',
  'minha recomendacao',
  'minha recomendação',
  'exemplo',
  'objetivo',
  'analise',
  'análise',
  'o que fazer',
  'proximo passo',
  'próximo passo',
  'analise dos sinais',
  'análise dos sinais',
  'possiveis interpretacoes',
  'possíveis interpretações',
  'o que evitar',
  'estrategia',
  'estratégia',
  'plano de acao',
  'plano de ação',
  'conclusao',
  'conclusão',
  'roteiro sugerido',
  'o que a mensagem demonstra',
  'sinais positivos',
  'sinais negativos',
  'minha interpretacao',
  'minha interpretação',
  'como agir',
  'situacao',
  'situação',
  'o que eu faria',
];

function normalizeInsightSectionLabel(value = '') {
  return String(value || '')
    .replace(/\*\*/g, '')
    .replace(/:$/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isKnownInsightSectionLabel(value = '') {
  const normalized = normalizeInsightSectionLabel(value);
  return INSIGHT_SECTION_TITLES.some(
    (label) =>
      normalizeInsightSectionLabel(label) === normalized
  );
}

function getInsightPresentationState(message = {}) {
  const state = String(message?.insightContextState || '').trim();
  if (state === 'partial_context') return 'partial_context';
  if (state === 'without_context' || message?.insightHasContext === false) return 'without_context';
  if (state === 'with_context' || message?.insightHasContext === true) return 'with_context';

  return 'with_context';
}

const WITHOUT_CONTEXT_SECTION_LABELS = [
  'O que preciso entender',
  'O que você pode enviar',
  'Antes de começar',
  'Para fazer uma boa análise',
];

const PARTIAL_CONTEXT_SECTION_LABELS = [
  'O que já entendi',
  'O que ainda falta',
  'O que preciso confirmar',
  'Próxima informação importante',
];

const INSIGHT_RESPONSE_STRUCTURES = {
  context_collection: WITHOUT_CONTEXT_SECTION_LABELS,
  partial_context: PARTIAL_CONTEXT_SECTION_LABELS,
  tutorial: ['O que observar', 'Exemplos', 'Dicas', 'Erros comuns'],
  explanation: ['Definição', 'Como identificar', 'Quando acontece', 'O que fazer'],
  strategy: ['Objetivo', 'Estratégia', 'Minha sugestão', 'Próximo passo'],
  ready_message: ['Mensagem sugerida', 'Por que funciona', 'Outra opção'],
  comparison: ['Situação A', 'Situação B', 'Diferenças', 'Minha conclusão'],
  error: ['Não consegui concluir', 'O que você pode fazer'],
  empty: ['Não consegui concluir', 'O que você pode fazer'],
  full_analysis: [
    'Primeira impressão',
    'O que percebi',
    'O que isso significa',
    'Pontos positivos',
    'Pontos de atenção',
    'Minha interpretação',
    'Minha recomendação',
    'Próximo passo',
    'Conclusão',
  ],
};

function isInsightTechnicalFailureText(value = '') {
  return /\b(failed to fetch|networkerror|typeerror|axioserror|unhandled|stack trace|timeout|internal server error|edge function|exception|fetch failed|load failed)\b/i.test(
    String(value || '')
  );
}

function getInsightStructureLabels(category = '', contextState = 'with_context') {
  if (INSIGHT_RESPONSE_STRUCTURES[category]) return INSIGHT_RESPONSE_STRUCTURES[category];
  if (contextState === 'without_context') return INSIGHT_RESPONSE_STRUCTURES.context_collection;
  if (contextState === 'partial_context') return INSIGHT_RESPONSE_STRUCTURES.partial_context;
  return INSIGHT_RESPONSE_STRUCTURES.full_analysis;
}

function inferInsightResponseCategory(message = {}, text = '', contextState = 'with_context') {
  const explicit = String(message?.insightResponseCategory || '').trim();
  if (explicit && INSIGHT_RESPONSE_STRUCTURES[explicit]) {
    if (contextState === 'without_context' && explicit === 'full_analysis') return 'context_collection';
    if (contextState === 'partial_context' && explicit === 'full_analysis') return 'partial_context';
    return explicit;
  }

  const source = String(text || message?.content || message?.reply || '').trim();
  const normalized = normalizeInsightSectionLabel([
    source,
    message?.originalUserMessage,
    message?.featureLabel,
  ].filter(Boolean).join(' '));

  if (!source) return 'empty';
  if (isInsightTechnicalFailureText(source)) return 'error';
  if (/\b(comparar|comparacao|diferenca|versus| vs )\b/.test(normalized)) return 'comparison';
  if (/\b(o que significa|definicao|conceito|ghosting|breadcrumbing|love bombing|red flag|green flag)\b/.test(normalized)) return 'explanation';
  if (/\b(como identificar|como saber|como perceber|sinais comuns|dicas)\b/.test(normalized)) return 'tutorial';
  if (contextState === 'without_context') return 'context_collection';
  if (/\b(mensagem|responder|resposta pronta|como responder|o que mando|o que enviar)\b/.test(normalized)) return 'ready_message';
  if (/\b(estrategia|melhor abordagem|como agir|proximo passo|o que faco|o que fazer)\b/.test(normalized)) return 'strategy';
  if (contextState === 'partial_context') return 'partial_context';

  return 'full_analysis';
}

function getInsightDisplayTextForCategory(text = '', category = '') {
  const clean = String(text || '').trim();

  if (category === 'error' || isInsightTechnicalFailureText(clean)) {
    return [
      '**Não consegui concluir:** Houve um problema temporário ao processar sua solicitação.',
      '**O que você pode fazer:** • tentar novamente; • verificar a conexão; • reenviar a imagem ou conversa.',
    ].join('\n');
  }

  if (category === 'empty' || !clean) {
    return [
      '**Não consegui concluir:** A resposta não veio completa desta vez.',
      '**O que você pode fazer:** Tente novamente ou envie a conversa de outro jeito.',
    ].join('\n');
  }

  return clean;
}

function shouldReplaceInsightAnalysisLabel(label = '') {
  const normalized = normalizeInsightSectionLabel(label);

  return [
    'primeira impressao',
    'o que percebi',
    'o que isso significa',
    'pontos positivos',
    'pontos de atencao',
    'minha interpretacao',
    'minha recomendacao',
    'conclusao',
    'situacao',
    'analise',
    'o que eu faria',
    'como agir',
  ].includes(normalized);
}

function chooseProgressiveInsightLabel(block = {}, index = 0, contextState = 'with_context') {
  const currentLabel = String(block?.label || '').trim();
  if (contextState === 'with_context') return currentLabel;

  const labels = contextState === 'partial_context'
    ? PARTIAL_CONTEXT_SECTION_LABELS
    : WITHOUT_CONTEXT_SECTION_LABELS;

  if (!currentLabel || shouldReplaceInsightAnalysisLabel(currentLabel)) {
    return labels[Math.min(index, labels.length - 1)];
  }

  return currentLabel;
}

function chooseInsightStructureLabel(block = {}, index = 0, category = '', contextState = 'with_context') {
  const currentLabel = String(block?.label || '').trim();
  const labels = getInsightStructureLabels(category, contextState);
  const normalizedCurrent = normalizeInsightSectionLabel(currentLabel);
  const isAllowed = labels.some((label) => normalizeInsightSectionLabel(label) === normalizedCurrent);

  if (isAllowed) return currentLabel;

  if (category === 'full_analysis' && currentLabel && !shouldReplaceInsightAnalysisLabel(currentLabel)) {
    return currentLabel;
  }

  return labels[Math.min(index, labels.length - 1)] || currentLabel;
}

function parseInsightTitleLine(line = '') {
  const trimmed = String(line || '').trim();
  if (!trimmed) return null;

  const markdownWithBody = trimmed.match(/^\*\*([^*]{2,64}?):\*\*\s*(.+)$/);
  if (markdownWithBody) {
    return { label: markdownWithBody[1].trim(), body: markdownWithBody[2].trim() };
  }

  const markdownTitle = trimmed.match(/^\*\*([^*]{2,64}?)\*\*:?\s*(.*)$/);
  if (markdownTitle) {
    return { label: markdownTitle[1].trim().replace(/:$/, ''), body: markdownTitle[2].trim() };
  }

  const colonTitle = trimmed.match(/^([^:]{2,56}):\s*(.*)$/);
  if (colonTitle && isKnownInsightSectionLabel(colonTitle[1])) {
    return { label: colonTitle[1].trim(), body: colonTitle[2].trim() };
  }

  if (isKnownInsightSectionLabel(trimmed)) {
    return { label: trimmed.replace(/:$/, '').trim(), body: '' };
  }

  return null;
}

function splitInsightSentencesForDisplay(value = '') {
  const compact = String(value || '').replace(/\s+/g, ' ').trim();
  return compact.match(/[^.!?]+[.!?]+|[^.!?]+$/g)
    ?.map((sentence) => sentence.trim())
    .filter(Boolean) || [];
}

function looksLikeInsightExample(value = '') {
  const text = String(value || '').toLowerCase();
  return /["“”]/.test(value) || /\b(exemplo|mensagem|responder|dizer|mandar|enviar)\b/.test(text);
}

function looksLikeInsightRecommendation(value = '') {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return /\b(melhor|recomendo|evite|evitar|proximo|passo|voce pode|pode tentar|vai com calma|mantem|mantenha|responda|pergunte)\b/.test(text);
}

function buildScannableInsightBlocks(text = '', contextState = 'with_context') {
  const clean = String(text || '').trim();
  if (!clean) return [];

  const lines = clean
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const hasList = lines.some((line) => /^[•\-*]\s+/.test(line));

  if (hasList) {
    const intro = [];
    const list = [];
    const after = [];
    let inList = false;

    lines.forEach((line) => {
      if (/^[•\-*]\s+/.test(line)) {
        inList = true;
        list.push(line.replace(/^[\-*]\s+/, '• '));
        return;
      }

      if (inList) after.push(line);
      else intro.push(line);
    });

    return [
      intro.length ? { label: 'Primeira impressão', body: intro.join('\n') } : null,
      list.length ? { label: 'Pontos principais', body: list.join('\n') } : null,
      after.length ? { label: looksLikeInsightRecommendation(after.join(' ')) ? 'Próximo passo' : 'Conclusão', body: after.join('\n') } : null,
    ].filter(Boolean);
  }

  const sentences = splitInsightSentencesForDisplay(clean);
  if (sentences.length <= 1 && clean.length < 180) {
    return [{ label: null, body: clean }];
  }

  const blocks = [];
  const remaining = [...sentences];
  const first = remaining.shift();

  if (first) {
    blocks.push({ label: 'Primeira impressão', body: first });
  }

  const recommendationIndex = remaining.findIndex(looksLikeInsightRecommendation);
  const recommendation = recommendationIndex >= 0 ? remaining.splice(recommendationIndex, 1)[0] : '';

  const exampleIndex = remaining.findIndex(looksLikeInsightExample);
  const example = exampleIndex >= 0 ? remaining.splice(exampleIndex, 1)[0] : '';

  if (remaining.length > 0) {
    const meaning = remaining.splice(0, Math.min(2, remaining.length)).join(' ');
    if (meaning) {
      blocks.push({ label: 'O que isso significa', body: meaning });
    }
  }

  if (recommendation) {
    blocks.push({ label: 'Minha recomendação', body: recommendation });
  }

  if (example) {
    blocks.push({ label: 'Exemplo', body: example });
  }

  if (remaining.length > 0 && blocks.length < 4) {
    blocks.push({ label: 'Conclusão', body: remaining.join(' ') });
  }

  return blocks.slice(0, 4).filter((block) => block.body);
}

function normalizeInsightBlocksForContext(blocks = [], contextState = 'with_context', category = '') {
  return blocks.map((block, index) => ({
    ...block,
    label: chooseInsightStructureLabel(block, index, category, contextState),
  }));
}

function parseInsightBlocks(text, contextState = 'with_context', category = '') {
  const normalizedText = String(text || '')
    .replace(/\s+(\d+\.\s+(?=\*\*|[A-ZÁÉÍÓÚÂÊÔÃÕÇ]))/g, '\n$1')
    .replace(/(\d+\.\s+)\*\*([^*]{2,64}?)\*\*:\s*/g, '**$2:** ');

  const lines = normalizedText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const blocks = [];
  let current = null;

  const flushCurrent = () => {
    if (!current) return;
    const body = String(current.body || '').trim();
    blocks.push({ label: current.label, body });
    current = null;
  };

  for (const line of lines) {
    const title = parseInsightTitleLine(line);

    if (title) {
      flushCurrent();
      current = { label: title.label, body: title.body };
      continue;
    }

    if (current) {
      current.body = [current.body, line].filter(Boolean).join('\n');
    } else {
      blocks.push({ label: null, body: line });
    }
  }

  flushCurrent();

  const parsedBlocks = blocks.filter((block) => block.body || block.label);
  const hasStructuredBlocks = parsedBlocks.some((block) => block.label);

  if (hasStructuredBlocks) return normalizeInsightBlocksForContext(parsedBlocks, contextState, category);

  return normalizeInsightBlocksForContext(
    buildScannableInsightBlocks(normalizedText),
    contextState,
    category
  );
}

function parseScore(raw) {
  const blockMatch = String(raw || '').match(/\[SCORE\]\s*([\s\S]*?)(?=\n\s*\n|\n\[[A-Z_]+\]|$)/i);
  if (!blockMatch) return { cleanText: raw, score: null };

  const block = blockMatch[1] || '';
  const valorMatch = block.match(/valor:\s*([0-9]+(?:[.,][0-9]+)?)/i);
  const labelMatch = block.match(/label:\s*(.+)/i);

  if (!valorMatch) {
    return {
      cleanText: String(raw || '')
        .replace(/\[SCORE\]\s*[\s\S]*?(?=\n\s*\n|\n\[[A-Z_]+\]|$)/i, '')
        .trim(),
      score: null,
    };
  }

  const value = parseFloat(String(valorMatch[1]).replace(',', '.'));
  const label = labelMatch ? labelMatch[1].trim() : '';

  const cleanText = String(raw || '')
    .replace(/\[SCORE\]\s*[\s\S]*?(?=\n\s*\n|\n\[[A-Z_]+\]|$)/i, '')
    .trim();

  return {
    cleanText,
    score: {
      value,
      label,
    },
  };
}

function parseSugestao(raw) {
  const match = String(raw || '').match(/\[SUGESTAO\]\s*([\s\S]+?)(?=\n\s*\n|\n\[[A-Z_]+\]|$)/i);
  if (!match) return { mainText: raw, sugestao: null };

  const sugestao = match[1].trim();
  const mainText = String(raw || '')
    .replace(/\[SUGESTAO\]\s*[\s\S]*?(?=\n\s*\n|\n\[[A-Z_]+\]|$)/i, '')
    .trim();

  return { mainText, sugestao };
}

function InsightSectionBody({ label = '', text = '', showCursor = false }) {
  const normalizedLabel = normalizeInsightSectionLabel(label);
  const cleanText = String(text || '').trim();
  const isExample =
    normalizedLabel.includes('exemplo') ||
    (/["“”]/.test(cleanText) && cleanText.length <= 220);

  if (isExample) {
    return (
      <blockquote
        className="mt-2 rounded-[14px] px-3 py-2"
        style={{
          background: 'rgba(167,139,250,0.055)',
          borderLeft: '2px solid rgba(167,139,250,0.42)',
          color: '#E8EAF0',
          lineHeight: 1.42,
          fontSize: '1em',
          overflowWrap: 'anywhere',
          whiteSpace: 'pre-wrap',
        }}
      >
        <BoldText text={cleanText} baseColor="#E8EAF0" />
        {showCursor && <Cursor />}
      </blockquote>
    );
  }

  return (
    <p
      className="leading-snug mt-1.5"
      style={{
        color: '#DDE1EA',
        lineHeight: 1.43,
        fontSize: '1em',
        overflowWrap: 'anywhere',
        whiteSpace: 'pre-wrap',
      }}
    >
      <BoldText text={cleanText} baseColor="#DDE1EA" />
      {showCursor && <Cursor />}
    </p>
  );
}

function InsightSection({ block, animate, onDone, isLast }) {
  const s = getInsightStyle(block.label || '');
  const { displayed, done } = useTypewriter(block.body, animate);

  useEffect(() => {
    if (done && animate) onDone();
  }, [done, animate, onDone]);

  if (!block.label) {
    return (
      <div
        className={isLast ? '' : 'pb-3 mb-3'}
        style={{
          borderBottom: isLast ? 'none' : '1px solid rgba(255,255,255,0.045)',
        }}
      >
        <InsightSectionBody
          text={animate ? displayed : block.body}
          showCursor={animate && !done}
        />
      </div>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className={isLast ? '' : 'pb-3 mb-3'}
      style={{
        borderBottom: isLast ? 'none' : '1px solid rgba(255,255,255,0.045)',
      }}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span
          className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
          style={{
            backgroundColor: s.dot,
            boxShadow: `0 0 10px ${s.dot}33`,
          }}
        />
        <span
          className="text-[10px] font-bold uppercase tracking-[0.12em]"
          style={{ color: s.color }}
        >
          {block.label}
        </span>
      </div>

      <InsightSectionBody
        label={block.label}
        text={animate ? displayed : block.body}
        showCursor={animate && !done}
      />
    </motion.section>
  );
}

function StructuredInsightResponse({ blocks, isLatest, activeBlock, onBlockDone }) {
  return (
    <div
      className="w-full"
      style={{
        padding: '2px 1px 0',
      }}
    >
      {blocks.map(
        (block, i) =>
          i <= activeBlock && (
            <InsightSection
              key={i}
              block={block}
              animate={isLatest && i === activeBlock}
              onDone={() => onBlockDone(i)}
              isLast={i === blocks.length - 1}
            />
          )
      )}
    </div>
  );
}

function ScoreBlock({ score }) {
  if (!score || typeof score.value !== 'number' || Number.isNaN(score.value)) return null;

  const clamped = Math.max(0, Math.min(score.value, 10));
  const percentage = clamped * 10;

  let tone = {
    border: 'rgba(167,139,250,0.25)',
    glow: 'rgba(167,139,250,0.18)',
    text: '#C4B5FD',
    fill: 'linear-gradient(90deg, #A78BFA, #7C3AED)',
  };

  if (clamped >= 8) {
    tone = {
      border: 'rgba(52,211,153,0.24)',
      glow: 'rgba(52,211,153,0.14)',
      text: '#6EE7B7',
      fill: 'linear-gradient(90deg, #34D399, #10B981)',
    };
  } else if (clamped >= 5) {
    tone = {
      border: 'rgba(96,165,250,0.24)',
      glow: 'rgba(96,165,250,0.14)',
      text: '#93C5FD',
      fill: 'linear-gradient(90deg, #60A5FA, #3B82F6)',
    };
  } else if (clamped < 4) {
    tone = {
      border: 'rgba(251,191,36,0.24)',
      glow: 'rgba(251,191,36,0.12)',
      text: '#FCD34D',
      fill: 'linear-gradient(90deg, #FBBF24, #F59E0B)',
    };
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.12 }}
      className="mt-2 rounded-2xl px-2.5 py-2.5"
      style={{
        background: 'rgba(21,24,33,0.70)',
        border: `1.5px solid ${tone.border}`,
        boxShadow: `0 0 18px ${tone.glow}`,
      }}
    >
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-[10px] uppercase tracking-wider font-bold" style={{ color: tone.text }}>
          Leitura da situação
        </span>

        <span className="text-[12px] font-semibold" style={{ color: '#F5F7FB' }}>
          {clamped.toFixed(1)}/10
        </span>
      </div>

      <div
        style={{
          width: '100%',
          height: 7,
          borderRadius: 999,
          background: 'rgba(255,255,255,0.055)',
          overflow: 'hidden',
        }}
      >
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={{
            height: '100%',
            background: tone.fill,
            borderRadius: 999,
          }}
        />
      </div>

      {score.label && (
        <p className="text-[10.8px] mt-1.5 leading-snug" style={{ color: '#A0A6B0' }}>
          {score.label}
        </p>
      )}
    </motion.div>
  );
}

function getInsightRenderableText(message = {}) {
  const content = String(message?.content || message?.reply || '').trim();
  const candidates = [
    message?.insightDetails,
    message?.previousInsightText,
  ]
    .map((value) => String(value || '').trim())
    .filter(Boolean);

  const fullText = candidates.find((value) => value.length > content.length + 20) || candidates[0] || '';

  if (!fullText) return content;
  if (!content) return fullText;
  if (fullText.includes(content.slice(0, Math.min(content.length, 80)))) return fullText;

  return `${content}\n${fullText}`;
}

function InsightBubble({ message, isLatest, onRenderDone }) {
  const raw = getInsightRenderableText(message);
  const insightPresentationState = getInsightPresentationState(message);
  const insightResponseCategory = inferInsightResponseCategory(message, raw, insightPresentationState);
  const displayRaw = getInsightDisplayTextForCategory(raw, insightResponseCategory);

  const { cleanText: noScoreText, score } = parseScore(displayRaw);
  const { mainText: text, sugestao } = parseSugestao(noScoreText);

  const suggestion = sugestao || message.suggestion || null;
  const blocks = parseInsightBlocks(text, insightPresentationState, insightResponseCategory);
  const hasBlocks = blocks.some((b) => b.label);

  const { displayed: plainDisplayed, done: plainDone } = useTypewriter(
    hasBlocks ? '' : text,
    isLatest && !hasBlocks
  );

  const [activeBlock, setActiveBlock] = useState(0);

  useEffect(() => {
    if (!isLatest || !hasBlocks) return;
    setActiveBlock(0);
  }, [text, isLatest, hasBlocks]);

  useEffect(() => {
    if (!isLatest || hasBlocks || !plainDone) return;
    onRenderDone?.();
  }, [hasBlocks, isLatest, onRenderDone, plainDone]);

  const handleBlockDone = (i) => {
    if (i < blocks.length - 1) {
      setTimeout(() => setActiveBlock(i + 1), 120);
      return;
    }

    onRenderDone?.();
  };

  return (
  <div
    className="w-full"
    style={{
      backgroundColor: 'transparent',
      border: 'none',
      padding: 0,
    }}
  >
      <MemoryBadge message={message} className="mb-2" />

      {hasBlocks ? (
        <StructuredInsightResponse
          blocks={blocks}
          isLatest={isLatest}
          activeBlock={activeBlock}
          onBlockDone={handleBlockDone}
        />
      ) : (
        <div className="flex items-start justify-between gap-2">
          <p className="leading-snug flex-1" style={{ color: '#F0F0F0', lineHeight: 1.38, fontSize: '1.03em' }}>
            <BoldText text={isLatest ? plainDisplayed : text} baseColor="#F0F0F0" />
            {isLatest && !plainDone && <Cursor />}
          </p>

          {plainDone && <CopyButton text={text} small />}
        </div>
      )}

      {score && <ScoreBlock score={score} />}

      {suggestion && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mt-2 rounded-2xl px-2.5 py-2 flex items-start gap-2"
          style={{
            background: 'rgba(52,211,153,0.07)',
            border: '1.5px solid rgba(52,211,153,0.22)',
          }}
        >
          <span className="flex-1 leading-snug" style={{ color: '#6EE7B7', lineHeight: 1.36, fontSize: '0.99em' }}>
            {suggestion}
          </span>

          <CopyButton text={suggestion} small />
        </motion.div>
      )}


    </div>
  );
}

function getInsightActionIcon(actionId = '') {
  const id = String(actionId || '').trim();

  if (id === 'signals') return Star;
  if (id === 'next_step') return Zap;
  if (id === 'ideal_message' || id === 'softer' || id === 'bolder') return Send;
  if (id === 'risk') return ClipboardCheck;
  if (id === 'details') return MessageCircle;

  return Sparkles;
}

function getInsightActionDisplayLabel(action = {}) {
  const id = String(action?.id || '').trim();
  const label = String(action?.label || '').trim();

  if (id === 'complete_analysis' || id === 'details') return 'Ver detalhes';

  return label;
}

function getInsightActionPriority(action = {}, index = 0) {
  const id = String(action?.id || '').trim();
  const priorities = {
    next_step: 100,
    ideal_message: 95,
    signals: 90,
    meaning: 86,
    interest: 84,
    intent: 82,
    tone: 80,
    emotions: 78,
    risk: 76,
    warning_signs: 74,
    complete_analysis: 70,
    details: 70,
    best_approach: 68,
    observe: 66,
    avoid: 64,
  };

  return (priorities[id] || 50) - index * 0.01;
}

function selectVisibleInsightActions(actions = []) {
  const deduped = [];
  const seen = new Set();

  actions.forEach((action) => {
    const key = String(action?.id || action?.label || '').trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    deduped.push(action);
  });

  if (deduped.length <= 3) return deduped;

  const ranked = deduped
    .map((action, index) => ({ action, index, priority: getInsightActionPriority(action, index) }))
    .sort((a, b) => b.priority - a.priority || a.index - b.index);

  const topFour = ranked.slice(0, 4).map((item) => item.action);
  const canFitFour =
    topFour.length === 4 &&
    topFour.reduce((total, action) => total + getInsightActionDisplayLabel(action).length, 0) <= 42;

  return (canFitFour ? topFour : ranked.slice(0, 3).map((item) => item.action))
    .sort((a, b) => deduped.indexOf(a) - deduped.indexOf(b));
}

function normalizeInsightActionForUi(action = {}) {
  return {
    ...action,
    id: String(action?.id || action?.label || '').trim(),
    label: String(action?.label || '').trim(),
    prompt: String(action?.prompt || action?.label || '').trim(),
    mode: String(action?.mode || 'insight').trim(),
  };
}

function getMessageInsightActions(message = {}) {
  return Array.isArray(message?.insightActions)
    ? selectVisibleInsightActions(
      message.insightActions
        .map(normalizeInsightActionForUi)
        .filter((action) => action.id && action.label)
    )
    : [];
}

function getUsedInsightActions(message = {}, availableActions = []) {
  const availableById = new Map(
    availableActions.map((action) => [String(action.id || '').trim(), action])
  );
  const rawUsed = Array.isArray(message?.usedInsightActions)
    ? message.usedInsightActions
    : Array.isArray(message?.insightUsedActions)
      ? message.insightUsedActions
      : [];
  const deduped = [];
  const seen = new Set();

  rawUsed.forEach((rawAction) => {
    const normalized = normalizeInsightActionForUi(rawAction);
    if (!normalized.id || seen.has(normalized.id)) return;

    const available = availableById.get(normalized.id);
    const merged = {
      ...(available || {}),
      ...normalized,
      label: normalized.label || available?.label || normalized.id,
    };

    seen.add(normalized.id);
    deduped.push(merged);
  });

  return deduped;
}

function InsightUsedActions({ actions = [], expanded = false }) {
  if (actions.length === 0) return null;

  const displayActions = expanded || actions.length <= 2
    ? actions.slice(0, 3)
    : [{ id: 'summary', label: `${actions.length} ações usadas`, summary: true }];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -2 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -2 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="mt-2 flex max-w-full flex-nowrap items-center gap-1.5 overflow-hidden"
      style={{ paddingBottom: 1 }}
      data-emy-ignore-timestamp="true"
    >
      {displayActions.map((action) => {
        const Icon = action.summary ? Check : getInsightActionIcon(action.id);
        const label = action.summary ? action.label : getInsightActionDisplayLabel(action);

        return (
          <span
            key={action.id}
            className="inline-flex h-[28px] min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 text-[10px] font-bold"
            style={{
              background: 'rgba(122,62,255,0.055)',
              border: '1px solid rgba(167,139,250,0.13)',
              color: 'rgba(196,181,253,0.72)',
              boxShadow: '0 0 12px rgba(122,62,255,0.035)',
            }}
          >
            <Check size={11} strokeWidth={2.4} className="flex-shrink-0" />
            {!action.summary && <Icon size={11} strokeWidth={2.1} className="flex-shrink-0 opacity-75" />}
            <span className="min-w-0 truncate whitespace-nowrap">{label}</span>
          </span>
        );
      })}
    </motion.div>
  );
}

function InsightActionChips({ message, onAction, expanded = true, onInteracted }) {
  const actions = getMessageInsightActions(message);
  const usedActions = getUsedInsightActions(message, actions);
  const usedIds = new Set(usedActions.map((action) => action.id));

  if (actions.length === 0 && usedActions.length === 0) return null;

  return (
    <AnimatePresence initial={false} mode="popLayout">
      {expanded ? (
        <motion.div
          key="expanded"
          layout
          initial={{ opacity: 0, y: -4, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -4, height: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 flex max-w-full flex-nowrap items-center gap-1.5 overflow-hidden"
          style={{ paddingBottom: 2 }}
          data-emy-ignore-timestamp="true"
        >
          {actions.map((action) => {
            const Icon = getInsightActionIcon(action.id);
            const isPrimary = action.id === 'next_step' || action.id === 'ideal_message';
            const isRisk = action.id === 'risk';
            const isUsed = usedIds.has(action.id);
            const displayLabel = getInsightActionDisplayLabel(action);

            if (isUsed) {
              return (
                <span
                  key={action.id}
                  className="inline-flex h-[34px] min-w-0 flex-shrink items-center gap-1.5 rounded-full px-3 text-[10.5px] font-bold"
                  style={{
                    background: 'rgba(122,62,255,0.055)',
                    border: '1px solid rgba(167,139,250,0.12)',
                    color: 'rgba(196,181,253,0.70)',
                  }}
                >
                  <Check size={12} strokeWidth={2.4} />
                  <span className="min-w-0 truncate whitespace-nowrap">{displayLabel}</span>
                </span>
              );
            }

            return (
              <button
                key={action.id}
                type="button"
                onClick={() => {
                  onInteracted?.();
                  onAction?.({
                    type: 'insight_action',
                    insightAction: {
                      ...action,
                      sourceMessageId: action.sourceMessageId || message?.id || null,
                      sourceUserMessageId: action.sourceUserMessageId || message?.sourceUserMessageId || null,
                    },
                    message,
                    sourceMessageId: message?.id || null,
                    sourceUserMessageId: message?.sourceUserMessageId || null,
                  });
                }}
                className="inline-flex h-[34px] min-w-0 flex-shrink items-center gap-1.5 rounded-full px-3 text-[10.5px] font-bold"
                style={{
                  background: isRisk
                    ? 'rgba(239,68,68,0.070)'
                    : isPrimary
                    ? 'rgba(122,62,255,0.075)'
                    : 'rgba(21,24,33,0.72)',
                  border: isRisk
                    ? '1px solid rgba(248,113,113,0.17)'
                    : isPrimary
                    ? '1px solid rgba(167,139,250,0.18)'
                    : '1px solid rgba(255,255,255,0.075)',
                  color: isRisk
                    ? '#FCA5A5'
                    : isPrimary
                    ? '#C4B5FD'
                    : 'rgba(232,234,240,0.72)',
                  boxShadow: isPrimary ? '0 0 14px rgba(122,62,255,0.06)' : 'none',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <Icon size={12} strokeWidth={2.1} />
                <span className="min-w-0 truncate whitespace-nowrap">{displayLabel}</span>
              </button>
            );
          })}
        </motion.div>
      ) : (
        <InsightUsedActions key="used" actions={usedActions} expanded={false} />
      )}
    </AnimatePresence>
  );
}

function TextBubble({ message, isUser, isLatest, fullChatMode = false }) {
  const text = !isUser && looksLikeRawEmyJson(message.content || message.reply)
    ? RAW_EMY_JSON_FALLBACK
    : message.content || '';
  const imageSrc = message.imageUrl || message.imageBase64 || null;
  const { displayed, done } = useTypewriter(text, !isUser && isLatest);

  const userBubbleStyle = {
    background:
      'linear-gradient(135deg, rgba(212,175,55,0.82) 0%, rgba(184,150,31,0.86) 52%, rgba(142,111,32,0.90) 100%)',
    color: '#0B0D12',
    padding: 'calc(7px * var(--emy-chat-message-font-scale, 1)) calc(10px * var(--emy-chat-message-font-scale, 1))',
    border: '1px solid rgba(255,236,160,0.14)',
    boxShadow:
      '0 10px 26px rgba(0,0,0,0.20), 0 4px 18px rgba(212,175,55,0.16), inset 0 1px 0 rgba(255,255,255,0.18)',
    lineHeight: 1.34,
  };

  return (
    <div
      className="flex flex-col"
      style={{
        alignItems: isUser ? 'flex-end' : 'flex-start',
        gap: imageSrc ? 8 : 0,
        width: isUser ? 'auto' : '100%',
      }}
    >
      {imageSrc && (
        <img
          src={imageSrc}
          alt="Imagem enviada"
          className="object-cover"
          style={{
            width: isUser ? 210 : 235,
            maxWidth: isUser ? '70vw' : fullChatMode ? 'calc(100vw - 32px)' : '82vw',
            maxHeight: 250,
            borderRadius: 20,
            border: '1px solid rgba(255,255,255,0.10)',
            boxShadow: '0 10px 28px rgba(0,0,0,0.30)',
            display: 'block',
          }}
        />
      )}

      {!isUser && (
        <MemoryBadge
          message={message}
          className="mb-1.5"
          style={{ marginLeft: 2 }}
        />
      )}

      {text && isUser && (
        <div
          className="rounded-[18px] rounded-br-[6px]"
          style={{
            ...userBubbleStyle,
            fontSize: 'calc(12.7px * var(--emy-chat-message-font-scale, 1))',
          }}
        >
          <p
            className="whitespace-pre-wrap font-[400]"
            style={{
              letterSpacing: '0.001em',
              lineHeight: 1.34,
              overflowWrap: 'anywhere',
            }}
          >
            {text}
          </p>
        </div>
      )}

      {text && !isUser && (
        <div
          style={{
            width: '100%',
            padding: '0',
            color: '#F0F2F8',
            lineHeight: 1.32,
            fontSize: 'calc(12.6px * var(--emy-chat-message-font-scale, 1))',
            overflowWrap: 'anywhere',
          }}
        >
          <MindFormattedContent
            text={displayed}
            isTyping={Boolean(isLatest && !done)}
          />


        </div>
      )}

    </div>
  );
}


function buildAssistantSavedText(message = {}) {
  const content = String(message?.content || '').trim();

  if (Array.isArray(message?.options) && message.options.length > 0) {
    const options = message.options
      .map((option, index) => {
        const text = typeof option === 'string' ? option : option?.text;
        return text ? `${index + 1}. ${String(text).trim()}` : '';
      })
      .filter(Boolean)
      .join('\n');

    return [content, options].filter(Boolean).join('\n\n').trim();
  }

  return content;
}

function AssistantActionBar({ message, onAction, isLatest, variant = 'default' }) {
  const [openResult, setOpenResult] = useState(false);
  const [saved, setSaved] = useState(false);
  const { showActionLabels, revealActionLabels } = useCollapsibleActionLabels(
    `${message?.id || ''}-${message?.timestamp || ''}-${isLatest ? 'latest' : 'old'}`
  );
  const isInsightVariant = variant === 'insight';

  const text = buildAssistantSavedText(message);
  const canUse = Boolean(text);

  if (!canUse || !isLatest || message?.localOnly || message?.followUpPrompt) return null;

  const results = [
    { id: 'worked', label: 'Deu certo' },
    { id: 'dry_reply', label: 'Respondeu seco' },
    { id: 'pulled_topic', label: 'Puxou assunto' },
    { id: 'no_reply', label: 'Não respondeu' },
    { id: 'worse', label: 'Piorou' },
  ];

  const handleFavorite = () => {
    const nextSaved = !saved;

    setSaved(nextSaved);

    onAction?.({
      type: nextSaved ? 'favorite_response' : 'unfavorite_response',
      text,
      message,
    });
  };

  const handleResult = (result) => {
    setOpenResult(false);
    onAction?.({ type: 'strategy_result', result, text, message });
  };

  const handleFollowUp = () => {
    onAction?.({ type: 'what_happened_next', text, message });
  };

  const handleNextMovement = () => {
    onAction?.({ type: 'next_movement', text, message });
  };

  const actionStyle = {
    background: 'transparent',
    border: 'none',
    color: isInsightVariant ? 'rgba(232,234,240,0.36)' : 'rgba(232,234,240,0.44)',
    paddingLeft: isInsightVariant ? 6 : 7,
    paddingRight: isInsightVariant ? 6 : 7,
    flexShrink: 0,
    whiteSpace: 'nowrap',
    minWidth: 28,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className={isInsightVariant ? 'mt-2 ml-0 mr-0 overflow-hidden' : 'mt-1 ml-0 mr-0 overflow-x-auto hide-scrollbar'}
      style={{
        transform: isInsightVariant ? 'none' : 'translateX(-3px)',
        maxWidth: '100%',
        ...(isInsightVariant
          ? {
              paddingTop: 7,
              borderTop: '1px solid rgba(255,255,255,0.045)',
            }
          : {}),
      }}
      onPointerDown={revealActionLabels}
      onMouseEnter={revealActionLabels}
      onFocusCapture={revealActionLabels}
    >
      <div className={isInsightVariant ? 'flex max-w-full items-center gap-1.5 whitespace-nowrap' : 'inline-flex items-center gap-1 min-w-max'}>
        <button
          type="button"
          onClick={handleFavorite}
          className="h-7 rounded-full flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
          style={{
            ...actionStyle,
            background: saved ? 'rgba(212,175,55,0.075)' : 'transparent',
            border: saved ? '1px solid rgba(212,175,55,0.16)' : 'none',
            color: saved ? '#D4AF37' : isInsightVariant ? 'rgba(232,234,240,0.38)' : 'rgba(232,234,240,0.48)',
            paddingLeft: saved ? 7 : actionStyle.paddingLeft,
            paddingRight: saved ? 7 : actionStyle.paddingRight,
            minWidth: 28,
          }}
          title={saved ? 'Remover dos salvos' : 'Salvar resposta'}
          aria-pressed={saved}
        >
          {saved ? <Check size={11} strokeWidth={2.2} className="flex-shrink-0" /> : <Star size={11} strokeWidth={2} className="flex-shrink-0" />}
          <ActionLabel show={showActionLabels}>{saved ? 'Salvo' : 'Salvar'}</ActionLabel>
        </button>

        <button
          type="button"
          onClick={handleFollowUp}
          className="h-7 rounded-full flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
          style={actionStyle}
          title="Contar o que aconteceu depois"
        >
          <MessageCircle size={11} strokeWidth={2} className="flex-shrink-0" />
          <ActionLabel show={showActionLabels}>{isInsightVariant ? 'Acompanhar' : 'Acomp.'}</ActionLabel>
        </button>

        <button
          type="button"
          onClick={handleNextMovement}
          className="h-7 rounded-full flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
          style={actionStyle}
          title="Pedir o próximo movimento"
        >
          <Zap size={11} strokeWidth={2} className="flex-shrink-0" />
          <ActionLabel show={showActionLabels}>{isInsightVariant ? 'Continuar' : 'Próximo'}</ActionLabel>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenResult((value) => !value)}
            className="h-7 rounded-full flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
            style={{
              ...actionStyle,
              background: openResult ? 'rgba(122,62,255,0.070)' : 'transparent',
              color: openResult ? '#C4B5FD' : isInsightVariant ? 'rgba(232,234,240,0.38)' : 'rgba(232,234,240,0.48)',
              minWidth: 28,
            }}
            title="Marcar resultado"
          >
            <ClipboardCheck size={11} strokeWidth={2} className="flex-shrink-0" />
            <ActionLabel show={showActionLabels}>Resultado</ActionLabel>
          </button>

          <AnimatePresence>
            {openResult && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 bottom-full mb-1.5 z-40 w-[164px] max-w-[calc(100vw-28px)] rounded-[18px] overflow-hidden p-1 origin-bottom-right"
                style={{
                  background: 'rgba(17,19,26,0.98)',
                  border: '1px solid rgba(255,255,255,0.070)',
                  boxShadow: '0 14px 34px rgba(0,0,0,0.42)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                }}
              >
                {results.map((result) => (
                  <button
                    key={result.id}
                    type="button"
                    onClick={() => handleResult(result)}
                    className="w-full rounded-[13px] px-3 py-2 text-left text-[11.5px] font-semibold"
                    style={{ color: '#E8EAF0', background: 'transparent' }}
                  >
                    {result.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}


function MessageTimestamp({ message, align = 'left', className = '', style = {}, visible = false }) {
  const timestamp = String(message?.timestamp || '').trim();

  if (!timestamp) return null;

  return (
    <motion.p
      initial={false}
      animate={{
        opacity: visible ? 1 : 0,
        maxHeight: visible ? 16 : 0,
        marginTop: visible ? 4 : 0,
        y: visible ? 0 : -2,
      }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={`text-[10px] mt-1 font-medium ${className}`}
      style={{
        color: align === 'right' ? 'rgba(160,166,176,0.36)' : 'rgba(160,166,176,0.38)',
        textAlign: align,
        marginLeft: align === 'left' ? 2 : 0,
        marginRight: align === 'right' ? 0 : 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        ...style,
      }}
    >
      {timestamp}
    </motion.p>
  );
}

function isTimestampRevealBlockedTarget(target) {
  if (!target || typeof target.closest !== 'function') return false;

  return Boolean(
    target.closest(
      'button, a, input, textarea, select, [role="button"], [data-emy-ignore-timestamp]'
    )
  );
}

export default function ChatBubble({
  message,
  index,
  onAction,
  isLatest,
  sceneMode = false,
  hideSparksOptions = false,
  fullChatMode = false,
  voiceSync = null,
  conversationId = null,
}) {
  useChatMessageTextSize();

  const safeMessage = recoverMessageFromRawJson(message);
  const [timestampVisible, setTimestampVisible] = useState(false);
  const [insightActionsVisible, setInsightActionsVisible] = useState(false);
  const [insightRenderDone, setInsightRenderDone] = useState(false);
  const timestampTimerRef = useRef(null);
  const insightActionsTimerRef = useRef(null);
  const isUser = safeMessage.role === 'user';
  const isSystemMemory = safeMessage.role === 'system' && safeMessage.systemType === 'memory_activated';
  const isSparks =
  !isUser &&
  !isSystemMemory &&
  (
    safeMessage.mode === 'sparks' ||
    (Array.isArray(safeMessage.options) && safeMessage.options.length > 0)
  );
  const isInsight = !isUser && !isSystemMemory && safeMessage.mode === 'insight';
  const hasInsightActionChoices = isInsight && getMessageInsightActions(safeMessage).length > 0;

  const hideInsightActionsLater = useCallback(() => {
    if (insightActionsTimerRef.current) {
      clearTimeout(insightActionsTimerRef.current);
      insightActionsTimerRef.current = null;
    }

    insightActionsTimerRef.current = setTimeout(() => {
      setInsightActionsVisible(false);
      insightActionsTimerRef.current = null;
    }, 5000);
  }, []);

  const revealInsightActions = useCallback(() => {
    if (!hasInsightActionChoices) return;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('emy:insight-actions-expanded', {
        detail: { messageId: safeMessage?.id || null },
      }));
    }

    setInsightRenderDone(true);
    setInsightActionsVisible(true);
    hideInsightActionsLater();
  }, [hasInsightActionChoices, hideInsightActionsLater, safeMessage?.id]);

  const handleInsightRenderDone = useCallback(() => {
    setInsightRenderDone(true);
  }, []);

  const revealTimestamp = () => {
    if (!safeMessage?.timestamp) return;

    if (timestampTimerRef.current) {
      clearTimeout(timestampTimerRef.current);
      timestampTimerRef.current = null;
    }

    setTimestampVisible(true);
    timestampTimerRef.current = setTimeout(() => {
      setTimestampVisible(false);
      timestampTimerRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    setTimestampVisible(false);

    return () => {
      if (timestampTimerRef.current) {
        clearTimeout(timestampTimerRef.current);
        timestampTimerRef.current = null;
      }
    };
  }, [safeMessage?.id]);

  useEffect(() => {
    if (!isInsight || !hasInsightActionChoices) {
      setInsightActionsVisible(false);
      setInsightRenderDone(false);
      return;
    }

    setInsightActionsVisible(Boolean(isLatest));
    setInsightRenderDone(!isLatest);
  }, [hasInsightActionChoices, isInsight, isLatest, safeMessage?.id]);

  useEffect(() => {
    if (!isInsight || !insightActionsVisible || !insightRenderDone) return undefined;

    hideInsightActionsLater();

    return () => {
      if (insightActionsTimerRef.current) {
        clearTimeout(insightActionsTimerRef.current);
        insightActionsTimerRef.current = null;
      }
    };
  }, [hideInsightActionsLater, insightActionsVisible, insightRenderDone, isInsight, safeMessage?.id]);

  useEffect(() => {
    if (!isInsight || typeof window === 'undefined') return undefined;

    const handleOtherInsightExpanded = (event) => {
      const expandedMessageId = event?.detail?.messageId || null;
      if (!expandedMessageId || expandedMessageId === safeMessage?.id) return;
      setInsightActionsVisible(false);
    };

    window.addEventListener('emy:insight-actions-expanded', handleOtherInsightExpanded);
    return () => window.removeEventListener('emy:insight-actions-expanded', handleOtherInsightExpanded);
  }, [isInsight, safeMessage?.id]);

  useEffect(() => () => {
    if (insightActionsTimerRef.current) {
      clearTimeout(insightActionsTimerRef.current);
      insightActionsTimerRef.current = null;
    }
  }, []);

  const handleTimestampReveal = (event) => {
    if (isTimestampRevealBlockedTarget(event.target)) return;
    if (isInsight) {
      revealInsightActions();
    }
    revealTimestamp();
  };

  if (isSystemMemory) {
    return (
      <motion.div
        className="flex justify-center my-3"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full"
          style={{
            background: 'rgba(212,175,55,0.075)',
            border: '1px solid rgba(212,175,55,0.20)',
          }}
        >
          <Zap size={12} style={{ color: 'rgba(212,175,55,0.75)', flexShrink: 0 }} />
          <span className="text-[11px] font-medium" style={{ color: 'rgba(212,175,55,0.75)' }}>
            {safeMessage.content}
          </span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className={'flex ' + (isUser ? 'justify-end' : 'justify-start') + ' mb-1'}
      initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      onPointerUp={handleTimestampReveal}
    >
      {isSparks ? (
        // Sparks: sem container/bolha envolvendo, ocupa toda a largura
        <div
          className="w-full"
          style={{
            maxWidth: sceneMode ? '100%' : undefined,
            marginLeft: sceneMode ? 'auto' : undefined,
          }}
        >
          <SparksBubble
            message={safeMessage}
            onAction={onAction}
            isLatest={isLatest}
            sceneMode={sceneMode}
            hideOptions={hideSparksOptions}
            fullChatMode={fullChatMode}
            voiceSync={voiceSync}
          />
          <AiContentReportButton
            messageText={buildAssistantSavedText(safeMessage)}
            messageId={safeMessage?.id || safeMessage?.messageId}
            conversationId={conversationId}
            mode={safeMessage?.mode || 'sparks'}
            source="main_chat"
          />
          <MessageTimestamp message={safeMessage} align="left" visible={timestampVisible} />
        </div>
      ) : isUser ? (
        // Usuário: bolha dourada compacta à direita
        <div style={{ maxWidth: fullChatMode ? '94%' : '82%', marginLeft: 'auto', marginRight: 0 }}>
          <TextBubble message={safeMessage} isUser={true} isLatest={false} fullChatMode={fullChatMode} />
          <MessageTimestamp message={safeMessage} align="right" visible={timestampVisible} />
        </div>
      ) : isInsight ? (
        // Insight: cards organizados, largura quase total
        <div
          style={{
            width: fullChatMode ? 'calc(100% + 32px)' : 'calc(100% - 8px)',
            marginLeft: fullChatMode ? -16 : 2,
            marginRight: fullChatMode ? -16 : 6,
            marginBottom: 8,
            fontSize: 'calc(12.6px * var(--emy-chat-message-font-scale, 1))',
          }}
        >
          <InsightBubble message={safeMessage} isLatest={isLatest} onRenderDone={handleInsightRenderDone} />
          <InsightActionChips
            message={safeMessage}
            onAction={onAction}
            expanded={insightActionsVisible}
            onInteracted={() => setInsightActionsVisible(false)}
          />
          <div style={{ marginTop: 3 }}>
            <AssistantActionBar message={safeMessage} onAction={onAction} isLatest={isLatest} variant="insight" />
          </div>
          <AiContentReportButton
            messageText={buildAssistantSavedText(safeMessage)}
            messageId={safeMessage?.id || safeMessage?.messageId}
            conversationId={conversationId}
            mode={safeMessage?.mode || 'insight'}
            source="main_chat"
          />
          <MessageTimestamp message={safeMessage} align="left" style={{ marginLeft: 2 }} visible={timestampVisible} />
        </div>
      ) : (
        // Mind: sem bolha, ocupa quase toda a largura do chat
        <div
          style={{
            width: fullChatMode ? 'calc(100% + 32px)' : 'calc(100% - 4px)',
            marginLeft: fullChatMode ? -16 : 2,
            marginRight: fullChatMode ? -16 : 2,
          }}
        >
          <TextBubble message={safeMessage} isUser={false} isLatest={isLatest} fullChatMode={fullChatMode} />
          <AssistantActionBar message={safeMessage} onAction={onAction} isLatest={isLatest} />
          <AiContentReportButton
            messageText={buildAssistantSavedText(safeMessage)}
            messageId={safeMessage?.id || safeMessage?.messageId}
            conversationId={conversationId}
            mode={safeMessage?.mode || 'mind'}
            source="main_chat"
          />
          <MessageTimestamp message={safeMessage} align="left" style={{ marginLeft: 2 }} visible={timestampVisible} />
        </div>
      )}
    </motion.div>
  );
}
