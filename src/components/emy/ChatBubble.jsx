import React, { useState, useEffect, useRef } from 'react';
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
        marginLeft: 2,
        marginRight: 6,
        maxWidth: 'calc(100% - 8px)',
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

function SparksBubble({ message, onAction, isLatest }) {
  const [selectedOption, setSelectedOption] = useState(null);
  const [expandedWelcomeActionId, setExpandedWelcomeActionId] = useState(null);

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
  const { displayed, done } = useTypewriter(intro, isLatest && !!intro);
  const shouldShowWelcomeActions = welcomeActions.length > 0 && (!intro || !isLatest || done);

  return (
    <div className="flex flex-col w-full" style={{ gap: 0 }}>
      <MemoryBadge message={message} className="mb-2" style={{ marginLeft: 2 }} />

      {/* Título discreto */}
      {intro && (
        <div
          className="mb-2"
          style={{
            color: '#F0F2F8',
            marginLeft: 2,
            lineHeight: 1.32,
            width: 'calc(100% - 8px)',
            fontSize: 'calc(12.6px * var(--emy-chat-message-font-scale, 1))',
          }}
        >
          <MindFormattedContent
            text={isLatest ? displayed : intro}
            isTyping={Boolean(isLatest && !done)}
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
      {options.length > 0 && (
        <div className="flex flex-col" style={{ gap: 6 }}>
          {options.map((opt, i) => {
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
/>
            );
          })}
        </div>
      )}

    </div>
  );
}

const INSIGHT_LABEL_STYLES = {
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


function parseInsightBlocks(text) {
  return String(text || '')
    .split('\n')
    .filter((l) => l.trim())
    .map((line) => {
      const match = line.match(/^\*\*(.+?):\*\*\s*(.+)$/);
      if (match) return { label: match[1], body: match[2] };
      return { label: null, body: line };
    });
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

function InsightBlockAnimated({ block, animate, onDone }) {
  const s = getInsightStyle(block.label || '');
  const { displayed, done } = useTypewriter(block.body, animate);

  useEffect(() => {
    if (done && animate) onDone();
  }, [done, animate, onDone]);

  if (!block.label) {
    return (
      <p className="leading-snug mb-0.5" style={{ color: '#9AA0B0', lineHeight: 1.36, fontSize: '1em' }}>
        <BoldText text={animate ? displayed : block.body} baseColor="#9AA0B0" />
        {animate && !done && <Cursor />}
      </p>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22 }}
      className="flex items-start gap-2 rounded-xl px-2.5 py-1.5"
      style={{ background: s.bg, border: `1px solid ${s.border}` }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5"
        style={{ backgroundColor: s.dot }}
      />

      <div className="flex-1 min-w-0">
        <span
          className="text-[9.8px] font-bold uppercase tracking-wide"
          style={{ color: s.color }}
        >
          {block.label}
        </span>

        <p className="leading-snug mt-[2px]" style={{ lineHeight: 1.36, fontSize: '1em' }}>
          <BoldText text={animate ? displayed : block.body} baseColor="#D8DCE8" />
          {animate && !done && <Cursor />}
        </p>
      </div>
    </motion.div>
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

function InsightBubble({ message, isLatest }) {
  const raw = message.content || message.reply || '';

  const { cleanText: noScoreText, score } = parseScore(raw);
  const { mainText: text, sugestao } = parseSugestao(noScoreText);

  const suggestion = sugestao || message.suggestion || null;
  const blocks = parseInsightBlocks(text);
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

  const handleBlockDone = (i) => {
    if (i < blocks.length - 1) {
      setTimeout(() => setActiveBlock(i + 1), 120);
    }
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
        <div className="flex flex-col gap-1.5">
          {blocks.map(
            (block, i) =>
              i <= activeBlock && (
                <InsightBlockAnimated
                  key={i}
                  block={block}
                  animate={isLatest && i === activeBlock}
                  onDone={() => handleBlockDone(i)}
                />
              )
          )}
        </div>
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

function InsightActionChips({ message, onAction }) {
  const actions = Array.isArray(message?.insightActions)
    ? message.insightActions
        .map((action) => ({
          ...action,
          id: String(action?.id || action?.label || '').trim(),
          label: String(action?.label || '').trim(),
          prompt: String(action?.prompt || action?.label || '').trim(),
          mode: String(action?.mode || 'insight').trim(),
        }))
        .filter((action) => action.id && action.label)
        .slice(0, 5)
    : [];

  if (actions.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="mt-2 flex flex-wrap gap-1.5"
    >
      {actions.map((action) => {
        const Icon = getInsightActionIcon(action.id);
        const isPrimary = action.id === 'next_step' || action.id === 'ideal_message';
        const isRisk = action.id === 'risk';

        return (
          <button
            key={action.id}
            type="button"
            onClick={() =>
              onAction?.({
                type: 'insight_action',
                insightAction: action,
                message,
              })
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[10.5px] font-bold"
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
            <span className="whitespace-nowrap">{action.label}</span>
          </button>
        );
      })}
    </motion.div>
  );
}

function TextBubble({ message, isUser, isLatest }) {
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
            maxWidth: isUser ? '70vw' : '82vw',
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

      {!text && imageSrc && (
        <p
          className="text-[10px] font-medium"
          style={{
            color: isUser ? 'rgba(212,175,55,0.55)' : 'rgba(160,166,176,0.45)',
            marginTop: 2,
          }}
        >
          {message.timestamp || ''}
        </p>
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

function AssistantActionBar({ message, onAction, isLatest }) {
  const [openResult, setOpenResult] = useState(false);
  const [saved, setSaved] = useState(false);
  const { showActionLabels, revealActionLabels } = useCollapsibleActionLabels(
    `${message?.id || ''}-${message?.timestamp || ''}-${isLatest ? 'latest' : 'old'}`
  );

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
    color: 'rgba(232,234,240,0.44)',
    paddingLeft: 7,
    paddingRight: 7,
    flexShrink: 0,
    whiteSpace: 'nowrap',
    minWidth: 28,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className="mt-1 ml-0 mr-0 overflow-x-auto hide-scrollbar"
      style={{ transform: 'translateX(-3px)', maxWidth: '100%' }}
      onPointerDown={revealActionLabels}
      onMouseEnter={revealActionLabels}
      onFocusCapture={revealActionLabels}
    >
      <div className="inline-flex items-center gap-1 min-w-max">
        <button
          type="button"
          onClick={handleFavorite}
          className="h-7 rounded-full flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
          style={{
            ...actionStyle,
            background: saved ? 'rgba(212,175,55,0.075)' : 'transparent',
            border: saved ? '1px solid rgba(212,175,55,0.16)' : 'none',
            color: saved ? '#D4AF37' : 'rgba(232,234,240,0.48)',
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
          <ActionLabel show={showActionLabels}>Acomp.</ActionLabel>
        </button>

        <button
          type="button"
          onClick={handleNextMovement}
          className="h-7 rounded-full flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
          style={actionStyle}
          title="Pedir o próximo movimento"
        >
          <Zap size={11} strokeWidth={2} className="flex-shrink-0" />
          <ActionLabel show={showActionLabels}>Próximo</ActionLabel>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenResult((value) => !value)}
            className="h-7 rounded-full flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
            style={{
              ...actionStyle,
              background: openResult ? 'rgba(122,62,255,0.070)' : 'transparent',
              color: openResult ? '#C4B5FD' : 'rgba(232,234,240,0.48)',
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


function MessageTimestamp({ message, align = 'left', className = '', style = {} }) {
  const timestamp = String(message?.timestamp || '').trim();

  if (!timestamp) return null;

  return (
    <p
      className={`text-[10px] mt-1 font-medium ${className}`}
      style={{
        color: 'rgba(160,166,176,0.40)',
        textAlign: align,
        marginLeft: align === 'left' ? 2 : 0,
        marginRight: align === 'right' ? 0 : 0,
        ...style,
      }}
    >
      {timestamp}
    </p>
  );
}

export default function ChatBubble({ message, index, onAction, isLatest }) {
  useChatMessageTextSize();

  const safeMessage = recoverMessageFromRawJson(message);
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
      className={'flex ' + (isUser ? 'justify-end' : 'justify-start') + ' mb-1.5'}
      initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      {isSparks ? (
        // Sparks: sem container/bolha envolvendo, ocupa toda a largura
        <div className="w-full">
          <SparksBubble message={safeMessage} onAction={onAction} isLatest={isLatest} />
          <MessageTimestamp message={safeMessage} align="left" />
        </div>
      ) : isUser ? (
        // Usuário: bolha dourada compacta à direita
        <div style={{ maxWidth: '82%', marginLeft: 'auto', marginRight: 0 }}>
          <TextBubble message={safeMessage} isUser={true} isLatest={false} />
          <MessageTimestamp message={safeMessage} align="right" />
        </div>
      ) : isInsight ? (
        // Insight: cards organizados, largura quase total
        <div
          style={{
            width: 'calc(100% - 8px)',
            marginLeft: 2,
            marginRight: 6,
            fontSize: 'calc(12.6px * var(--emy-chat-message-font-scale, 1))',
          }}
        >
          <InsightBubble message={safeMessage} isLatest={isLatest} />
          <InsightActionChips message={safeMessage} onAction={onAction} />
          <AssistantActionBar message={safeMessage} onAction={onAction} isLatest={isLatest} />
          <MessageTimestamp message={safeMessage} align="left" style={{ marginLeft: 2 }} />
        </div>
      ) : (
        // Mind: sem bolha, ocupa quase toda a largura do chat
        <div style={{ width: 'calc(100% - 4px)', marginLeft: 2, marginRight: 2 }}>
          <TextBubble message={safeMessage} isUser={false} isLatest={isLatest} />
          <AssistantActionBar message={safeMessage} onAction={onAction} isLatest={isLatest} />
          <MessageTimestamp message={safeMessage} align="left" style={{ marginLeft: 2 }} />
        </div>
      )}
    </motion.div>
  );
}
