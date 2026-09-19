import { buildMemoryRequest, readMemoryPreferences } from '../utils/emyMemoryPolicy';
import { emyApi } from '@/api/emyBackendClient';
import { normalizeEmyBehavior, normalizeEmySparksIntro } from '@/components/emy/emyBehavior';

import { createEmyRequestId } from '@/utils/emyRequestId';
import { sanitizeOptionTags } from '@/utils/sparkFallbackOptions';
import {
  applySparkPreferencesToText,
  normalizeSparkPreferences,
} from '@/utils/sparkPreferences';
import { buildEmyPersonalizationPayload } from '@/config/emyPersonalization';
import {
  classifyEmyError,
  getSafeChatErrorMessage,
  getTechnicalErrorDetails,
} from '@/utils/emyErrorMessages';
import { applyLocalDevPlanOverride, isLocalDevPlanOverrideActive } from '@/utils/devPlanOverride';
import {
  createLocalDevAgentJob,
  formatLocalDevAgentResult,
  getLocalDevAgentHealth,
  isExplicitLocalDevAgentRequest,
  isLocalDevAgentRequest,
  waitForLocalDevAgentJob,
} from '@/services/localDevAgent';

const isLimitError = (err) => {
  if (classifyEmyError(err) === 'usage_blocked') return true;

  const s = err?.response?.status ?? err?.status ?? 0;
  const d = err?.response?.data ?? err?.data ?? {};

  return Number(s) === 402 || d?.usage?.allowed === false || [d?.errorCode, d?.error, d?.code].some((value) =>
    /limit_reached|usage_not_allowed|insufficient_credits|daily_limit|plan_required|credits_required/i.test(String(value || ''))
  );
};

function logChatSendFailure({ mode, requestId, errorType, error }) {
  if (!import.meta.env.DEV) return;

  console.error('[emy-chat:send-failed]', {
    mode,
    requestId,
    errorType,
    technical: getTechnicalErrorDetails(error),
  });
}
const CLIENT_CONTROLLED_USAGE_FIELDS = new Set([
  'userId',
  'user_id',
  'credits',
  'creditsToConsume',
  'credits_to_consume',
  'messages_today',
  'messagesToday',
  'plan',
  'role',
  'subscription_status',
  'subscriptionStatus',
  'noUsageCharge',
  'usingCredits',
  'requestId',
  'request_id',
]);
const RAW_EMY_JSON_FALLBACK = 'Não consegui organizar essa resposta. Tenta gerar de novo.';
const ENABLE_UNCHARGED_FRONTEND_SPARKS_FALLBACK = false;
const MESSAGE_STARTER_FALLBACK_TEXTS = [
  'Oi, tava pensando em você e quis puxar assunto.',
  'Me conta uma coisa: como foi seu dia?',
  'Queria te mandar uma mensagem sem parecer aleatório, então aqui estou.',
  'Você apareceu na minha cabeça agora, aí resolvi mandar mensagem.',
  'Tava querendo conversar contigo. Tem um tempinho?',
];

const INSIGHT_ACTION_DEFINITIONS = {
  signals: {
    id: 'signals',
    label: 'Sinais',
    prompt: 'Mostre os sinais principais dessa situação de forma curta. Liste só sinais observáveis.',
    mode: 'insight',
  },
  meaning: {
    id: 'meaning',
    label: 'O que significa',
    prompt: 'Explique o que isso provavelmente significa, sem exagerar e sem afirmar certeza emocional.',
    mode: 'insight',
  },
  intent: {
    id: 'intent',
    label: 'Intenção',
    prompt: 'Explique a intenção mais provável por trás dessa mensagem, sem afirmar certeza.',
    mode: 'insight',
  },
  tone: {
    id: 'tone',
    label: 'Tom da mensagem',
    prompt: 'Analise o tom da mensagem dentro do contexto atual, sem repetir a resposta anterior.',
    mode: 'insight',
  },
  observe: {
    id: 'observe',
    label: 'O que observar',
    prompt: 'Mostre o que o usuário deve observar a partir de agora nessa mesma situação.',
    mode: 'insight',
  },
  next_step: {
    id: 'next_step',
    label: 'Próximo passo',
    prompt: 'Diga o próximo passo mais seguro e natural. Seja curto e prático.',
    mode: 'insight',
  },
  ideal_message: {
    id: 'ideal_message',
    label: 'Mensagem ideal',
    prompt: 'Crie uma mensagem pronta, curta e natural para responder essa situação. Não explique.',
    mode: 'insight',
  },
  interest: {
    id: 'interest',
    label: 'Interesse',
    prompt: 'Aprofunde os indícios de interesse ou distância nessa mesma análise.',
    mode: 'insight',
  },
  emotions: {
    id: 'emotions',
    label: 'Emoções',
    prompt: 'Analise as emoções possíveis envolvidas nessa conversa, sem exagerar.',
    mode: 'insight',
  },
  warning_signs: {
    id: 'warning_signs',
    label: 'Sinais de alerta',
    prompt: 'Mostre sinais de alerta observáveis nessa situação, se existirem.',
    mode: 'insight',
  },
  best_approach: {
    id: 'best_approach',
    label: 'Melhor abordagem',
    prompt: 'Sugira a melhor abordagem para agir nessa mesma situação.',
    mode: 'insight',
  },
  avoid: {
    id: 'avoid',
    label: 'O que evitar',
    prompt: 'Mostre o que evitar para não piorar essa mesma situação.',
    mode: 'insight',
  },
  complete_analysis: {
    id: 'complete_analysis',
    label: 'Análise completa',
    prompt: 'Expanda a análise em blocos organizados, sem repetir introduções genéricas.',
    mode: 'insight',
  },
  risk: {
    id: 'risk',
    label: 'Risco',
    prompt: 'Mostre os riscos de interpretar ou responder mal essa situação. Use até 3 pontos curtos.',
    mode: 'insight',
  },
  details: {
    id: 'details',
    label: 'Ver detalhes',
    prompt: 'Mostre os detalhes da análise, mas mantenha organizado e sem textão.',
    mode: 'insight',
  },
  softer: {
    id: 'softer',
    label: 'Mais leve',
    prompt: 'Crie mensagens mais leves e naturais para responder essa situação.',
    mode: 'sparks',
  },
  bolder: {
    id: 'bolder',
    label: 'Mais ousada',
    prompt: 'Crie mensagens um pouco mais ousadas, mas ainda naturais e respeitosas.',
    mode: 'sparks',
  },
};

function getInsightActionDefinition(id) {
  return INSIGHT_ACTION_DEFINITIONS[id] || null;
}

function normalizeInsightActionId(value = '') {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.includes('signal') || text.includes('sinais') || text.includes('sinal')) return 'signals';
  if (text.includes('intent') || text.includes('intencao')) return 'intent';
  if (text.includes('tom')) return 'tone';
  if (text.includes('observar') || text.includes('observe')) return 'observe';
  if (text.includes('meaning') || text.includes('significa') || text.includes('interpret')) return 'meaning';
  if (text.includes('next') || text.includes('proximo') || text.includes('passo')) return 'next_step';
  if (text.includes('ideal') || text.includes('mensagem') || text.includes('responder agora')) return 'ideal_message';
  if (text.includes('interesse')) return 'interest';
  if (text.includes('emoc')) return 'emotions';
  if (text.includes('alerta')) return 'warning_signs';
  if (text.includes('abordagem')) return 'best_approach';
  if (text.includes('evitar')) return 'avoid';
  if (text.includes('completa')) return 'complete_analysis';
  if (text.includes('risk') || text.includes('risco') || text.includes('cuidado')) return 'risk';
  if (text.includes('detail') || text.includes('detalhe')) return 'details';
  if (text.includes('leve')) return 'softer';
  if (text.includes('ousad')) return 'bolder';

  return '';
}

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

function omitClientControlledUsageFields(source = {}) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {};

  return Object.fromEntries(
    Object.entries(source).filter(([key]) => !CLIENT_CONTROLLED_USAGE_FIELDS.has(key))
  );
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

function getUsageRequestId(extraOptions = {}) {
  return (
    extraOptions.usageRequestId ||
    extraOptions.requestId ||
    extraOptions.payloadExtras?.requestId ||
    extraOptions.payloadExtras?.request_id ||
    createEmyRequestId()
  );
}

function getUsageNumber(usage = {}, ...keys) {
  for (const key of keys) {
    if (typeof usage?.[key] !== 'undefined' && usage?.[key] !== null) {
      const value = Number(usage[key]);
      if (Number.isFinite(value)) return value;
    }
  }

  return null;
}

function buildUserFromUsage(baseUser = {}, usage = {}) {
  /** @type {any} */
  const nextUser = { ...baseUser };
  /** @type {any} */
  const usageData = usage || {};
  const credits = getUsageNumber(usageData, 'credits');
  const messagesToday = getUsageNumber(usageData, 'messagesToday', 'messages_today');

  if (credits !== null) nextUser.credits = credits;
  if (messagesToday !== null) nextUser.messages_today = messagesToday;
  if (usageData.last_reset_at || usageData.lastResetAt) {
    nextUser.last_reset_at = usageData.last_reset_at || usageData.lastResetAt;
  }
  if (usageData.plan) nextUser.plan = usageData.plan;

  return nextUser;
}

function getUsageFromError(error) {
  const data = error?.response?.data ?? error?.data ?? {};
  const usage = data?.usage && typeof data.usage === 'object' ? data.usage : null;

  if (usage) return usage;

  return data && typeof data === 'object' ? data : {};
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

function normalizeEmyResponsePayload(rawData, fallbackMode = '') {
  let parsed = tryParseJsonObject(rawData) || rawData;

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const rawText = String(parsed || '').trim();
    const parsedText = tryParseJsonObject(rawText);
    parsed = parsedText || {
      message: looksLikeRawEmyJson(rawText) ? RAW_EMY_JSON_FALLBACK : rawText,
      options: [],
    };
  }

  const innerMessage = tryParseJsonObject(parsed.message);
  const innerReply = tryParseJsonObject(parsed.reply);
  if (innerMessage) parsed = { ...parsed, ...innerMessage };
  else if (innerReply) parsed = { ...parsed, ...innerReply };

  const resolvedMode = parsed.resolvedMode || parsed.mode || fallbackMode;
  const hasOptions = Array.isArray(parsed.options) && parsed.options.length > 0;
  const rawMessage = String(parsed.message || '').trim();
  const rawReply = String(parsed.reply || '').trim();
  const messageLooksRaw = looksLikeRawEmyJson(rawMessage);
  const replyLooksRaw = looksLikeRawEmyJson(rawReply);

  if (messageLooksRaw || replyLooksRaw) {
    parsed = {
      ...parsed,
      message: hasOptions || resolvedMode === 'sparks'
        ? 'Escolhe a que combina mais:'
        : RAW_EMY_JSON_FALLBACK,
      reply: hasOptions || resolvedMode === 'sparks'
        ? 'Escolhe a que combina mais:'
        : RAW_EMY_JSON_FALLBACK,
    };
  }

  return parsed;
}

function getMinimumVisualDelayMs({ mode, isSparksRequest }) {
  if (isSparksRequest || mode === 'sparks') {
    return 900 + Math.floor(Math.random() * 501);
  }

  if (mode === 'mind' || mode === 'insight') {
    return 900;
  }

  return 800;
}

async function waitForMinimumVisualDelay(startedAt, minimumMs) {
  const elapsed = Date.now() - startedAt;
  const remaining = Math.max(0, Number(minimumMs || 0) - elapsed);

  if (remaining <= 0) return;

  await new Promise((resolve) => setTimeout(resolve, remaining));
}

async function compressImageBase64(base64, maxWidth = 800, quality = 0.64) {
  if (!base64 || typeof base64 !== 'string') return base64;
  if (!base64.startsWith('data:image')) return base64;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      let result = canvas.toDataURL('image/jpeg', quality);
      if (result.length > 900_000) result = canvas.toDataURL('image/jpeg', 0.46);
      if (result.length > 900_000) result = canvas.toDataURL('image/jpeg', 0.34);
      resolve(result);
    };
    img.onerror = () => resolve(base64);
    img.src = base64;
  });
}

function buildRecentConversationForEmy(messages = []) {
  const safeMessages = Array.isArray(messages) ? messages : [];

  return safeMessages
    .filter((message) => message && (message.role === 'user' || message.role === 'assistant'))
    .slice(-12)
    .map((message) => {
      const options = Array.isArray(message.options)
        ? message.options
            .map((option, index) => {
              const text = typeof option === 'string' ? option : option?.text;
              return text ? `${index + 1}. ${String(text).trim().slice(0, 180)}` : '';
            })
            .filter(Boolean)
        : [];

      const content = String(message.content || message.reply || '').trim();

      return {
        role: message.role,
        content: content.slice(0, 420),
        options,
        mode: message.mode || null,
        featureAction: message.featureAction || null,
        originalActionLabel: message.originalActionLabel || message.sparkContext?.originalActionLabel || null,
        originalStyle: message.originalStyle || message.sparkContext?.originalStyle || null,
        originalUserIntent: message.originalUserIntent || message.sparkContext?.originalUserIntent || null,
        sourceUserMessage: message.sourceUserMessage || message.sparkContext?.sourceUserMessage || null,
        conversationProfileMeta: message.conversationProfileMeta || message.sparkContext?.conversationProfileMeta || null,
        rootActionType: message.rootActionType || message.sparkContext?.rootActionType || null,
        rootActionLabel: message.rootActionLabel || message.sparkContext?.rootActionLabel || null,
        rootStyleLabel: message.rootStyleLabel || message.sparkContext?.rootStyleLabel || null,
        rootUserIntent: message.rootUserIntent || message.sparkContext?.rootUserIntent || null,
        rootProfileMeta: message.rootProfileMeta || message.sparkContext?.rootProfileMeta || null,
        rootSourceMessage: message.rootSourceMessage || message.sparkContext?.rootSourceMessage || null,
        sourceGroupId: message.sourceGroupId || message.sparkContext?.sourceGroupId || null,
        groupId: message.groupId || message.sparkContext?.groupId || null,
      };
    })
    .filter((message) => message.content || message.options.length > 0);
}

function normalizeGeneratedText(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/["']/g, '')
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getOptionText(option) {
  return typeof option === 'string' ? option : option?.text;
}

function getOptionTexts(options = []) {
  return (Array.isArray(options) ? options : [])
    .map(getOptionText)
    .map((text) => String(text || '').trim())
    .filter(Boolean);
}

function optionTextFromUnknown(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';

  return String(
    value.text ||
      value.reply ||
      value.message ||
      value.content ||
      value.label ||
      value.value ||
      ''
  ).trim();
}

function extractNumberedOptionsFromText(value = '') {
  const text = String(value || '').trim();
  if (!text) return [];

  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const parsed = [];

  lines.forEach((line) => {
    const clean = line
      .replace(/^\s*(?:\d+[).:-]|[-*•])\s*/u, '')
      .replace(/^["“”'`]+|["“”'`]+$/g, '')
      .trim();

    const isListLine = clean !== line || /^\d+[).:-]\s+/.test(line) || /^[-*•]\s+/.test(line);

    if (
      isListLine &&
      clean.length >= 4 &&
      !/^claro\b/i.test(clean) &&
      !/aqui v[aã]o|algumas op[cç][oõ]es|op[cç][oõ]es de mensagem/i.test(clean)
    ) {
      parsed.push({ text: clean, tag: '', tagType: '' });
    }
  });

  if (parsed.length > 0) return parsed;

  const quoted = [...text.matchAll(/[“"]([^”"]{4,180})[”"]/g)]
    .map((match) => String(match[1] || '').trim())
    .filter(Boolean)
    .map((option) => ({ text: option, tag: '', tagType: '' }));

  return quoted;
}

function collectResponseOptionCandidates(rawData = {}) {
  const fields = [
    rawData?.options,
    rawData?.replies,
    rawData?.replyOptions,
    rawData?.suggestedReplies,
    rawData?.suggestions,
    rawData?.choices,
    rawData?.sparks,
    rawData?.assistantOptions,
  ];

  const collected = [];

  fields.forEach((field) => {
    if (!Array.isArray(field)) return;

    field.forEach((item) => {
      const text = optionTextFromUnknown(item);
      if (!text) return;

      collected.push(
        typeof item === 'object'
          ? {
              ...item,
              text,
              tag: item.tag || item.badge || item.tone || item.style || item.label || item.intent || '',
              tagType: item.tagType || '',
            }
          : { text, tag: '', tagType: '' }
      );
    });
  });

  if (collected.length > 0) return collected;

  return extractNumberedOptionsFromText(
    [rawData?.message, rawData?.reply, rawData?.content]
      .filter(Boolean)
      .join('\n')
  );
}

function textPromisesOptions(value = '') {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return (
    /aqui (vao|estao|tem) algumas? (opcoes|ideias|sugestoes|respostas|mensagens)/.test(text) ||
    /algumas? (opcoes|ideias|sugestoes|respostas|mensagens) (para|pra) (voce|vc)/.test(text) ||
    /(opcoes|ideias|sugestoes|respostas|mensagens) (para|pra) (responder|mandar|enviar|continuar|puxar assunto)/.test(text) ||
    /separei .*?(opcoes|ideias|sugestoes|respostas|mensagens)/.test(text) ||
    /vou te dar .*?(opcoes|ideias|sugestoes|respostas|mensagens)/.test(text)
  );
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

function stripCopyableOptionsFromAssistantText(value = '') {
  const text = String(value || '').trim();
  if (!text) return '';

  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const introLines = lines.filter((line) => {
    const clean = line
      .replace(/^\s*(?:\d+[).:-]|[-*•])\s*/u, '')
      .replace(/^["“”'`]+|["“”'`]+$/g, '')
      .trim();
    const isListLine = clean !== line || /^\d+[).:-]\s+/.test(line) || /^[-*•]\s+/.test(line);

    if (isListLine) return false;
    if (/^["“”].{4,180}["“”]$/.test(line)) return false;
    if (isOptionsHeaderText(line)) return false;

    return true;
  });

  const cleaned = introLines.join('\n').trim();
  const extractedOptions = extractNumberedOptionsFromText(text);

  if (!cleaned) return '';
  if (extractedOptions.length > 0) {
    const looksLikeGuidanceIntro =
      /^(eu escolheria|eu iria|melhor|acho melhor|uma boa|o caminho|eu manteria|eu faria|se fosse comigo|faz sentido|antes de mandar|minha sugest[aã]o)/i.test(cleaned) ||
      /gancho simples|sem explicar demais|sem for[cç]ar|combina com|fica natural/i.test(cleaned);

    if (!looksLikeGuidanceIntro || cleaned.length > 180) return '';
  }

  return cleaned;
}

const EMY_REFINEMENT_READY_MESSAGES = [
  'Prontinho, aqui vão novas versões da resposta.',
  'Olha, deixei essa resposta melhor pra você.',
  'Agora sim. Separei novas versões pra você.',
  'Hmm, acho que essas ficaram melhores.',
];

const EMY_REACTION_HISTORY_LIMIT = 3;
const emySavedReactionHistory = new Map();

function pickEmySavedReaction(category, options = []) {
  const available = options.filter(Boolean);
  if (available.length <= 1) return available[0] || '';

  const recent = emySavedReactionHistory.get(category) || [];
  let candidates = available.filter((item) => !recent.includes(item));

  // If every option is still in the recent window, only block the immediately
  // previous one. This keeps variety without ever getting stuck.
  if (candidates.length === 0) {
    candidates = available.filter((item) => item !== recent[recent.length - 1]);
  }

  const picked = candidates[Math.floor(Math.random() * candidates.length)] || available[0];
  const nextHistory = [...recent.filter((item) => item !== picked), picked]
    .slice(-Math.min(EMY_REACTION_HISTORY_LIMIT, Math.max(1, available.length - 1)));
  emySavedReactionHistory.set(category, nextHistory);
  return picked;
}

function getSavedRefinementReadyMessage() {
  return pickEmySavedReaction('refinement_ready', EMY_REFINEMENT_READY_MESSAGES);
}

function buildSparksAssistantIntro({
  userText = '',
  payloadExtras = {},
  customContextText = '',
  hasMemory = false,
} = {}) {
  const intent = normalizeIntentText([
    userText,
    payloadExtras?.rootActionType,
    payloadExtras?.originalActionType,
    payloadExtras?.actionType,
    payloadExtras?.quickActionId,
    payloadExtras?.quickActionLabel,
    payloadExtras?.actionLabel,
    payloadExtras?.title,
  ].filter(Boolean).join(' '));

  const contextNote = hasMemory
    ? ' Usei a memória como inspiração.'
    : customContextText
      ? ' Usei seu contexto como base.'
      : '';

  if (/\b(flertar|flerte|flirt|mais ousada|ousad[ao]|charmoso|charmosa)\b/.test(intent)) {
    return `Aqui vão algumas opções leves para flertar sem parecer forçado.${contextNote}`;
  }

  if (wantsReplyToExistingMessage(intent)) {
    return `Eu iria por uma resposta simples e natural. Aqui vão algumas opções para copiar ou ajustar.${contextNote}`;
  }

  if (/\b(continuar|manter|morrer|morreu|assunto morreu|papo morreu|proximo passo|próximo passo|next_step|keep_interest)\b/.test(intent)) {
    return `Eu seguiria com um gancho leve, sem explicar demais. Aqui vão algumas opções para continuar.${contextNote}`;
  }

  if (wantsConversationStarter(intent) || /\b(start_subject|comecar|começar|puxar assunto|abrir conversa)\b/.test(intent)) {
    return `Aqui vão algumas ideias para puxar assunto de um jeito natural.${contextNote}`;
  }

  return `Separei algumas opções prontas para você copiar ou ajustar.${contextNote}`;
}

function splitInsightSentences(value = '') {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .match(/[^.!?]+[.!?]*/g)
    ?.map((item) => item.trim())
    .filter(Boolean) || [];
}

function limitInsightLines(value = '', maxLines = 5, maxChars = 420) {
  const text = String(value || '').trim();
  if (!text) return { content: '', details: '' };

  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const selected = [];
  let used = 0;

  for (const line of lines) {
    if (selected.length >= maxLines) break;
    if (used + line.length > maxChars && selected.length > 0) break;

    selected.push(line);
    used += line.length;
  }

  const content = selected.join('\n').trim();

  return {
    content: content || text.slice(0, maxChars).trim(),
    details: content.length < text.length ? text : '',
  };
}

function compactInsightText(value = '', actionId = '') {
  const text = String(value || '').trim();
  if (!text) return { content: '', details: '' };

  if (actionId === 'details') {
    return {
      content: text.slice(0, 900).trim(),
      details: text.length > 900 ? text : '',
    };
  }

  if (actionId === 'signals') return limitInsightLines(text, 5, 430);
  if (actionId === 'risk') return limitInsightLines(text, 4, 360);
  if (!actionId) return limitInsightLines(text, 8, 920);

  const sentenceLimit = actionId === 'meaning' ? 3 : 2;
  const charLimit = actionId === 'meaning' ? 380 : 280;
  const sentences = splitInsightSentences(text);
  const selected = [];
  let used = 0;

  for (const sentence of sentences) {
    if (selected.length >= sentenceLimit) break;
    if (used + sentence.length > charLimit && selected.length > 0) break;

    selected.push(sentence);
    used += sentence.length;
  }

  const content = (selected.length > 0 ? selected.join(' ') : text.slice(0, charLimit)).trim();

  return {
    content,
    details: content.length < text.length ? text : '',
  };
}

function getInsightIntentKind(value = '') {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/\b(comparar|comparacao|comparação|diferenca|diferença|versus| vs )\b/.test(text)) return 'comparison';
  if (/\b(o que significa|definicao|definição|conceito|ghosting|breadcrumbing|love bombing|red flag|green flag)\b/.test(text)) return 'explanation';
  if (/\b(como identificar|como saber|como perceber|quais sinais|sinais comuns|dicas)\b/.test(text)) return 'tutorial';
  if (/\b(mensagem|responder|resposta pronta|como responder|o que mando|o que enviar|me da uma mensagem|me dá uma mensagem)\b/.test(text)) return 'ready_message';
  if (/\b(demonstrou interesse|tem interesse|interessad|sinais?|gosta de mim|afim)\b/.test(text)) return 'interest';
  if (/\b(o que .*quis dizer|quis dizer|significa|intencao|intenção|tom da mensagem|interpretar)\b/.test(text)) return 'meaning';
  if (/\b(analise|analisar|conversa|print|mensagem demonstra|sinais de alerta)\b/.test(text)) return 'analysis';
  if (/\b(como agir|o que faco|o que faço|proximo passo|próximo passo|melhor abordagem|estrategia|estratégia)\b/.test(text)) return 'action';

  return 'default';
}

function isTechnicalFailureText(value = '') {
  return /\b(failed to fetch|networkerror|typeerror|axioserror|unhandled|stack trace|timeout|internal server error|edge function|functions?\.|exception|fetch failed|load failed)\b/i.test(
    String(value || '')
  );
}

function buildInsightSafeErrorContent() {
  return [
    '**Não consegui concluir:** Houve um problema temporário ao processar sua solicitação.',
    '**O que você pode fazer:** • tentar novamente; • verificar a conexão; • reenviar a imagem ou conversa.',
  ].join('\n');
}

function buildInsightEmptyContent() {
  return [
    '**Não consegui concluir:** A resposta não veio completa desta vez.',
    '**O que você pode fazer:** Tente novamente ou envie a conversa de outro jeito.',
  ].join('\n');
}

function classifyInsightResponseCategory({
  actionId = '',
  contextState = 'with_context',
  explicitCategory = '',
  rawAssistantContent = '',
  currentUserText = '',
  originalUserMessage = '',
} = {}) {
  if ([
    'context_collection',
    'partial_context',
    'full_analysis',
    'tutorial',
    'explanation',
    'strategy',
    'ready_message',
    'comparison',
    'error',
    'empty',
  ].includes(explicitCategory)) {
    if (contextState === 'without_context' && explicitCategory === 'full_analysis') return 'context_collection';
    if (contextState === 'partial_context' && explicitCategory === 'full_analysis') return 'partial_context';
    return explicitCategory;
  }

  const sourceText = [
    actionId,
    currentUserText,
    originalUserMessage,
    rawAssistantContent,
  ].filter(Boolean).join(' ');
  const normalized = normalizeInsightContextText(sourceText);

  if (!String(rawAssistantContent || '').trim()) return 'empty';
  if (isTechnicalFailureText(rawAssistantContent)) return 'error';
  if (/\b(comparar|comparacao|diferenca|versus| vs )\b/.test(normalized)) return 'comparison';
  if (/\b(o que significa|definicao|conceito|ghosting|breadcrumbing|love bombing|red flag|green flag)\b/.test(normalized)) return 'explanation';
  if (/\b(como identificar|como saber|como perceber|sinais comuns|dicas)\b/.test(normalized)) return 'tutorial';
  if (contextState === 'without_context') return 'context_collection';
  if (actionId === 'ideal_message' || /\b(mensagem|responder|resposta pronta|como responder|o que mando|o que enviar)\b/.test(normalized)) return 'ready_message';
  if (/\b(estrategia|melhor abordagem|como agir|proximo passo|o que faco|o que fazer)\b/.test(normalized)) return 'strategy';
  if (contextState === 'partial_context') return 'partial_context';

  return 'full_analysis';
}

const INSIGHT_SHORTCUT_ONLY_TEXTS = [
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

function normalizeInsightContextText(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[?!.:,;"'`´~^()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isInsightShortcutOnlyText(value = '') {
  const normalized = normalizeInsightContextText(value);
  if (!normalized) return true;

  return INSIGHT_SHORTCUT_ONLY_TEXTS.some((shortcut) => {
    const normalizedShortcut = normalizeInsightContextText(shortcut);
    return normalized === normalizedShortcut || normalized === `quero ${normalizedShortcut}`;
  });
}

function hasConcreteInsightContextText(value = '') {
  const raw = String(value || '').trim();
  const normalized = normalizeInsightContextText(raw);
  if (!normalized || isInsightShortcutOnlyText(raw)) return false;

  const words = normalized.split(/\s+/).filter(Boolean);
  const hasQuotedMessage = /["“”'`]/.test(raw) && words.length >= 4;
  const mentionsCounterpartAction =
    /\b(ela|ele|a pessoa|meu ex|minha ex|ficante|crush|namorad[ao]|amig[ao])\b/.test(normalized) &&
    /\b(disse|falou|mandou|respondeu|perguntou|visualizou|sumiu|curtiu|comentou|chamou|convidou|bloqueou|apagou)\b/.test(normalized);
  const mentionsConversationArtifact =
    /\b(conversa|mensagem|print|screenshot|resumo|contexto|situacao|situacao|audio|foto)\b/.test(normalized) &&
    words.length >= 7;

  return hasQuotedMessage || mentionsCounterpartAction || mentionsConversationArtifact || words.length >= 12;
}

function hasPartialInsightContextText(value = '') {
  const raw = String(value || '').trim();
  const normalized = normalizeInsightContextText(raw);
  if (!normalized || isInsightShortcutOnlyText(raw)) return false;
  if (hasConcreteInsightContextText(raw)) return false;

  const words = normalized.split(/\s+/).filter(Boolean);
  const mentionsRelationshipEvent =
    /\b(brigamos|discutimos|terminamos|voltamos|sumiu|visualizou|respondeu|chamou|conversamos|ficamos|encontramos|sai|saimos|ficante|ex|crush|namorad[ao]|amig[ao])\b/.test(normalized);
  const mentionsPartialSituation =
    /\b(ontem|hoje|agora|depois|antes|mensagem|conversa|situacao|clima|interesse|duvida|frio|fria|seco|seca|estranho|estranha)\b/.test(normalized);

  return (words.length >= 2 && mentionsRelationshipEvent) || (words.length >= 4 && mentionsPartialSituation) || words.length >= 5;
}

function getInsightContextState({ explicitState = '', explicitHasContext, hasImage = false, texts = [] } = {}) {
  if (explicitState === 'partial_context') return 'partial_context';
  if (explicitState === 'with_context' || explicitHasContext === true || hasImage) return 'with_context';
  if (explicitState === 'without_context' || explicitHasContext === false) return 'without_context';

  if (texts.some(hasConcreteInsightContextText)) return 'with_context';
  if (texts.some(hasPartialInsightContextText)) return 'partial_context';

  return 'without_context';
}

function buildNoContextInsightPrompt(action, intentKind = 'default') {
  const id = action?.id || '';
  const label = action?.label || 'Insight';
  const base = action?.prompt || '';

  const common = [
    `O usuario escolheu "${label}", mas ainda nao enviou conversa, print, mensagem ou resumo suficiente.`,
    'Nao finja que analisou uma situacao real. Nao invente sinais, intencoes ou sentimentos.',
    base,
    intentKind !== 'default' ? `Tipo de pedido original: ${intentKind}.` : '',
  ];

  if (id === 'signals' || id === 'interest') {
    return [
      ...common,
      'Explique sinais comuns de interesse, reciprocidade, distancia e entusiasmo em blocos curtos.',
      'Finalize perguntando qual desses sinais mais parece com a situacao que o usuario esta vivendo.',
    ].filter(Boolean).join('\n');
  }

  if (id === 'ideal_message') {
    return [
      ...common,
      'Nao gere mensagem pronta ficticia.',
      'Diga que precisa entender a situacao para sugerir uma boa mensagem.',
      'Peça para o usuario enviar um print, a ultima mensagem ou um resumo rapido da conversa.',
    ].filter(Boolean).join('\n');
  }

  if (id === 'next_step' || id === 'best_approach' || id === 'avoid') {
    return [
      ...common,
      'Explique quais informacoes importam antes de decidir uma estrategia: o que foi dito, tom, ritmo, resposta da outra pessoa e objetivo do usuario.',
      'Finalize pedindo a ultima mensagem ou um resumo curto para orientar o proximo passo.',
    ].filter(Boolean).join('\n');
  }

  if (id === 'complete_analysis' || id === 'details') {
    return [
      ...common,
      'Explique de forma organizada quais aspectos a Insight analisa: tom, interesse, reciprocidade, intencao, ritmo, emocoes e possiveis interpretacoes.',
      'Finalize convidando o usuario a enviar a conversa, print ou resumo.',
    ].filter(Boolean).join('\n');
  }

  return [
    ...common,
    'Ensine como interpretar esse tipo de situacao de forma geral, sem personalizar como se ja tivesse dados.',
    'Finalize pedindo a mensagem, print ou resumo necessario para uma analise personalizada.',
  ].filter(Boolean).join('\n');
}

function buildContextualInsightPrompt(action, intentKind = 'default', contextState = 'with_context') {
  const label = action?.label || 'Aprofundamento';
  const base = action?.prompt || '';

  if (contextState === 'without_context') {
    return buildNoContextInsightPrompt(action, intentKind);
  }

  if (contextState === 'partial_context') {
    return [
      `Aprofunde "${label}", mas trate como contexto parcial.`,
      base,
      intentKind !== 'default' ? `Tipo de pedido original: ${intentKind}.` : '',
      'Mostre o que ja da para entender, o que ainda falta e qual informacao precisa vir agora.',
      'Nao conclua sentimento, intencao ou recomendacao definitiva sem mensagem, print ou resumo suficiente.',
    ].filter(Boolean).join('\n');
  }

  return [
    `Aprofunde "${label}" usando exclusivamente a analise de origem.`,
    base,
    intentKind !== 'default' ? `Tipo de pedido original: ${intentKind}.` : '',
    'Nao reinicie o assunto. Nao responda de forma generica. Nao repita toda a analise anterior.',
    'Se faltar contexto real da mensagem ou conversa analisada, peça brevemente para o usuario enviar esse contexto em vez de inventar.',
  ].filter(Boolean).join('\n');
}

function buildInsightAction(id, overrides = {}, intentKind = 'default', contextState = 'with_context') {
  const definition = getInsightActionDefinition(id);
  if (!definition) return null;

  const action = {
    ...definition,
    ...overrides,
    id: definition.id,
    actionType: overrides.actionType || definition.id,
    mode: 'insight',
  };

  return {
    ...action,
    internalPrompt: overrides.internalPrompt || buildContextualInsightPrompt(action, intentKind, contextState),
    visibleText: overrides.visibleText || `Quero ver ${String(action.label || '').toLowerCase()}`,
  };
}

function getDefaultInsightActionIds(intentKind = 'default') {
  if (intentKind === 'interest') {
    return [
      ['signals', { label: 'Sinais', visibleText: 'Quero ver os sinais dessa análise' }],
      ['meaning', { label: 'Interpretação', visibleText: 'Quero entender a interpretação' }],
      ['next_step', { label: 'Próximo passo', visibleText: 'Qual é o próximo passo?' }],
      ['ideal_message', { label: 'Mensagem ideal', visibleText: 'Me dá uma mensagem ideal' }],
      ['complete_analysis', { label: 'Análise completa', visibleText: 'Quero a análise completa' }],
    ];
  }

  if (intentKind === 'meaning') {
    return [
      ['meaning', { label: 'Possíveis significados', visibleText: 'Quero ver os possíveis significados' }],
      ['intent', { label: 'Intenção', visibleText: 'Quero entender a intenção' }],
      ['tone', { label: 'Tom da mensagem', visibleText: 'Analisa o tom da mensagem' }],
      ['observe', { label: 'O que observar', visibleText: 'O que devo observar?' }],
      ['ideal_message', { label: 'Como responder', visibleText: 'Como posso responder?' }],
    ];
  }

  if (intentKind === 'analysis') {
    return [
      ['interest', { label: 'Interesse', visibleText: 'Analisa o interesse nessa conversa' }],
      ['emotions', { label: 'Emoções', visibleText: 'Quero entender as emoções' }],
      ['intent', { label: 'Intenções', visibleText: 'Quero entender as intenções' }],
      ['warning_signs', { label: 'Sinais de alerta', visibleText: 'Mostra os sinais de alerta' }],
      ['next_step', { label: 'Próximo passo', visibleText: 'Qual é o próximo passo?' }],
    ];
  }

  if (intentKind === 'action') {
    return [
      ['best_approach', { label: 'Melhor abordagem', visibleText: 'Qual é a melhor abordagem?' }],
      ['avoid', { label: 'O que evitar', visibleText: 'O que devo evitar?' }],
      ['next_step', { label: 'Próximo passo', visibleText: 'Qual é o próximo passo?' }],
      ['ideal_message', { label: 'Mensagem sugerida', visibleText: 'Me dá uma mensagem sugerida' }],
    ];
  }

  return [
    ['signals', { label: 'Sinais', visibleText: 'Quero ver os sinais dessa análise' }],
    ['meaning', { label: 'O que significa', visibleText: 'O que isso significa?' }],
    ['next_step', { label: 'Próximo passo', visibleText: 'Qual é o próximo passo?' }],
    ['ideal_message', { label: 'Mensagem ideal', visibleText: 'Me dá uma mensagem ideal' }],
  ];
}

function buildInsightActions(actionId = '', hasDetails = false, rawActions = [], context = {}) {
  const intentKind = getInsightIntentKind(
    [
      context.originalUserMessage,
      context.rawAssistantContent,
      context.currentUserText,
    ].filter(Boolean).join('\n')
  );
  const contextState = getInsightContextState({
    explicitState: context.insightContextState,
    explicitHasContext: context.insightHasContext,
    hasImage: context.hasImage,
    texts: [
      context.originalUserMessage,
      context.currentUserText,
      context.concreteInsightContext,
    ],
  });

  const normalizedRaw = Array.isArray(rawActions)
    ? rawActions
        .map((action) => {
          const id = normalizeInsightActionId(action?.id || action?.action || action?.label);
          return buildInsightAction(id, action, intentKind, contextState);
        })
        .filter(Boolean)
    : [];

  if (normalizedRaw.length > 0) {
    return normalizedRaw.slice(0, 5);
  }

  let actionEntries = getDefaultInsightActionIds(intentKind);

  if (actionId === 'signals') actionEntries = [['next_step', { label: 'Próximo passo' }], ['ideal_message', { label: 'Mensagem ideal' }], ['risk', { label: 'Risco' }]];
  else if (actionId === 'meaning' || actionId === 'intent' || actionId === 'tone') actionEntries = [['signals', { label: 'Sinais' }], ['next_step', { label: 'Próximo passo' }], ['ideal_message', { label: 'Como responder' }]];
  else if (actionId === 'next_step' || actionId === 'best_approach' || actionId === 'avoid') actionEntries = [['ideal_message', { label: 'Mensagem sugerida' }], ['risk', { label: 'Risco' }], ['complete_analysis', { label: 'Análise completa' }]];
  else if (actionId === 'risk' || actionId === 'warning_signs') actionEntries = [['signals', { label: 'Sinais' }], ['next_step', { label: 'Próximo passo' }], ['ideal_message', { label: 'Mensagem ideal' }]];
  else if (actionId === 'details' || actionId === 'complete_analysis') actionEntries = [['signals', { label: 'Sinais' }], ['next_step', { label: 'Próximo passo' }], ['ideal_message', { label: 'Mensagem ideal' }]];

  if (hasDetails && !actionEntries.some(([id]) => id === 'complete_analysis') && actionId !== 'complete_analysis') {
    actionEntries.push(['complete_analysis', { label: 'Análise completa', visibleText: 'Quero a análise completa' }]);
  }

  return actionEntries
    .map(([id, overrides]) => buildInsightAction(id, overrides, intentKind, contextState))
    .filter(Boolean)
    .slice(0, 5);
}

function normalizeInsightPayload(rawData = {}, rawAssistantContent = '', payloadExtras = {}) {
  const actionId = normalizeInsightActionId(
    payloadExtras.insightActionId ||
      payloadExtras.insight_action_id ||
      payloadExtras.action ||
      payloadExtras.adaptiveAction ||
      rawData?.insightActionId ||
      rawData?.action
  );
  const contextState = getInsightContextState({
    explicitState: payloadExtras.insightContextState,
    explicitHasContext: payloadExtras.insightHasContext,
    hasImage: Boolean(payloadExtras.imageBase64 || payloadExtras.imageUrl),
    texts: [
      payloadExtras.concreteInsightContext,
      payloadExtras.originalUserMessage,
      payloadExtras.currentUserText,
    ],
  });
  const category = classifyInsightResponseCategory({
    actionId,
    contextState,
    explicitCategory: rawData?.insightResponseCategory || rawData?.responseCategory || rawData?.category || '',
    rawAssistantContent,
    currentUserText: payloadExtras.currentUserText,
    originalUserMessage: payloadExtras.originalUserMessage,
  });
  const categorySafeContent =
    category === 'error'
      ? buildInsightSafeErrorContent()
      : category === 'empty'
        ? buildInsightEmptyContent()
        : rawAssistantContent;
  const compact = compactInsightText(categorySafeContent, actionId);
  const insightActions = buildInsightActions(
    actionId,
    Boolean(compact.details),
    rawData?.insightActions || rawData?.quickActions,
    {
      originalUserMessage: payloadExtras.originalUserMessage || payloadExtras.currentUserText,
      currentUserText: payloadExtras.currentUserText,
      rawAssistantContent,
      concreteInsightContext: payloadExtras.concreteInsightContext,
      insightContextState: contextState,
      insightHasContext: contextState === 'with_context',
      hasImage: Boolean(payloadExtras.imageBase64 || payloadExtras.imageUrl),
    }
  );

  return {
    content: compact.content || categorySafeContent,
    details: compact.details,
    actions: insightActions,
    contextState,
    hasContext: contextState === 'with_context',
    category,
  };
}

function softenExclamationMarks(value = '') {
  return String(value || '')
    .replace(/!+\s*/g, (match, offset, fullText) => {
      const rest = fullText.slice(offset + match.length).trim();
      return rest ? ', ' : '';
    })
    .replace(/\s+\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

function casualizeGreetingPunctuation(value = '') {
  return String(value || '')
    .replace(/^(oi+|ol[aá]+|e a[ií]|ei|opa|fala)\s*,\s*/i, '$1 ')
    .replace(
      /^(oi+|ol[aá]+|e a[ií]|ei|opa|fala)\s+([\p{L}'-]{2,20})\s*,\s*([\p{L}])/iu,
      (_match, greeting, name, next) => `${greeting} ${name} ${next.toLocaleLowerCase('pt-BR')}`
    )
    .replace(
      /^(oi+|ol[aá]+|e a[ií]|ei|opa|fala)\s+([\p{L}])/iu,
      (_match, greeting, next) => `${greeting.toLocaleLowerCase('pt-BR')} ${next.toLocaleLowerCase('pt-BR')}`
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function naturalizeOptionVoice(value = '') {
  const variants = ['vc', 'vc', 'vc', 'vc', 'você', 'voce', 'cê', 'oce'];
  const variant = variants[
    Math.abs(
      String(value || '')
        .split('')
        .reduce((hash, char) => ((hash * 31 + char.charCodeAt(0)) >>> 0), 0)
    ) % variants.length
  ];

  return String(value || '')
    .replace(/(^|[\s([{'"“‘])voc[eê](?=$|[\s.,?!;:)\]}'"”’])/gi, (_match, prefix) => `${prefix}${variant}`)
    .replace(/\.\s+(vc|você|voce|cê|oce)(?=$|[\s.,?!;:)\]}'"”’])/gi, ', $1')
    .replace(/\s+\?/g, '?')
    .replace(/\.+$/g, '')
    .trim();
}

function isModeExplanationQuestion(value = '') {
  const text = normalizeIntentText(value);
  if (!text) return false;

  return (
    /\b(o que|oq|pra que|para que|como funciona|me explica|qual a diferenca|qual modo|que modo)\b.*\b(modo|emy|sparks|mind|insight|neutro|ousado|carinhoso|direto|engracado|engraçado|natural|charmoso|charmosa)\b/.test(text) ||
    /\b(qual|que)\s+modo\b.*\b(usar|escolher|devo|melhor)\b/.test(text) ||
    /\b(diferenca|diferença)\b.*\b(neutro|natural|ousado|carinhoso|direto|engracado|engraçado)\b.*\b(neutro|natural|ousado|carinhoso|direto|engracado|engraçado)\b/.test(text) ||
    /\b(modo|sparks|mind|insight|neutro|ousado|carinhoso|direto|engracado|engraçado|natural|charmoso|charmosa)\b.*\b(faz|serve|funciona|significa|e|é)\b/.test(text) ||
    /\b(me explica os modos|diferenca entre os modos|diferença entre os modos|o que cada modo faz)\b/.test(text)
  );
}

function normalizeIntentText(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s?:"']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasExternalPersonCue(value = '') {
  const text = normalizeIntentText(value);
  return /\b(ela|ele|alguem|alguém|pessoa|crush|amiga|amigo|namorada|namorado|mina|cara|conversa|chat|mensagem dela|mensagem dele)\b/.test(text);
}

function wantsReplyHelp(value = '') {
  const text = normalizeIntentText(value);
  return (
    /\b(responder|respondo|resposta|respostas|mandar|mando|envio|digo|falo)\b/.test(text) ||
    /\b(como responder|como respondo|o que respondo|oq respondo|o que eu respondo|oq eu mando|o que eu mando|me ajuda a responder)\b/.test(text) ||
    /\b(me ajuda|ajuda)\b.*\b(responder|resposta|mandar|falar|dizer|ela|ele|alguem|alguém)\b/.test(text)
  );
}

function wantsReplyToExistingMessage(value = '') {
  const text = normalizeIntentText(value);
  return (
    /\b(responder|respondo|resposta|respostas|como responder|como respondo|o que respondo|oq respondo|me ajuda a responder)\b/.test(text) ||
    /\b(ela|ele|alguem|alguém|pessoa|crush|amiga|amigo|namorada|namorado|mina|cara)\b.*\b(falou|disse|mandou|respondeu|perguntou|comentou)\b/.test(text)
  );
}

function wantsConversationStarter(value = '') {
  const text = normalizeIntentText(value);
  return (
    /\b(puxar assunto|iniciar conversa|comecar conversa|começar conversa|abrir conversa|começar assunto|comecar assunto)\b/.test(text) ||
    (/\bassunto\b/.test(text) && /\b(puxar|comecar|começar|iniciar|abrir)\b/.test(text)) ||
    /\b(mandar|mando|enviar|envio)\b.*\b(mensagem|msg)\b.*\b(ela|ele|alguem|alguém|pessoa|crush|amiga|amigo|namorada|namorado|mina|cara)\b/.test(text)
  );
}

function wantsGeneralAdvice(value = '') {
  const text = normalizeIntentText(value);
  return (
    /\b(o que voce acha|o que vc acha|como agir|conselho|preciso de um conselho|me ajuda com isso|me ajuda nisso|o que eu faco|o que eu faço)\b/.test(text) ||
    /\b(me ajuda)\b/.test(text)
  );
}

function isSparksTopicGuidanceQuestion(value = '') {
  const text = normalizeIntentText(value);

  return (
    /\b(visualizou|nao respondeu|não respondeu|sumiu|ficou quieta|ficou quieto)\b/.test(text) &&
    /\b(sobre o que|oq|assunto|falar|complemento|continuar|escola|aconteceu|nos dois|a gente)\b/.test(text)
  ) || (
    /\b(sobre o que|qual assunto|que assunto|complemento|sentido|contexto)\b/.test(text) &&
    /\b(posso|melhor|devo|falo|falar|mandar|continuar)\b/.test(text)
  );
}

function buildSparksTopicGuidanceIntro(value = '') {
  const text = normalizeIntentText(value);

  if (text.includes('escola')) {
    return 'Eu iria por um gancho leve da escola, porque parece natural e fácil de responder.';
  }

  if (text.includes('aconteceu') || text.includes('nos dois') || text.includes('a gente')) {
    return 'Eu iria por algo que aconteceu entre vocês, porque fica mais pessoal sem parecer forçado.';
  }

  if (text.includes('visualizou') || text.includes('nao respondeu') || text.includes('não respondeu')) {
    return 'Como ela só visualizou, eu manteria leve e mandaria algo com cara de continuação natural.';
  }

  return 'Eu escolheria um gancho simples e específico, sem explicar demais.';
}

function hasInventedContextForWithoutContext(value = '') {
  const text = normalizeIntentText(value);

  const inventedContextPatterns = [
    /\bfilme\b/,
    /\bserie\b/,
    /\bcenas?\b/,
    /\bfinal\b/,
    /\bescola\b/,
    /\bfaculdade\b/,
    /\btrabalho\b/,
    /\bviagem\b/,
    /\bstory\b/,
    /\bfoto\b/,
    /\bpost\b/,
    /\bdestaque\b/,
    /\brol[eê]\b/,
    /\bfesta\b/,
    /\bshow\b/,
    /\bacademia\b/,
  ];

  return inventedContextPatterns.some((pattern) => pattern.test(text));
}

function filterWithoutContextOptions(options = [], enabled = false) {
  if (!enabled) return options;

  return (Array.isArray(options) ? options : []).filter((option) => {
    const text = typeof option === 'string' ? option : option?.text;
    return text && !hasInventedContextForWithoutContext(text);
  });
}

function hasQuotedOrPastedContext(value = '') {
  const raw = String(value || '').trim();
  const text = normalizeIntentText(raw);
  if (/["“”'‘’:].{3,}/.test(raw)) return true;
  if (/\b(ela|ele|a pessoa|o cara|a mina|minha amiga|meu amigo)\b.*\b(falou|disse|mandou|respondeu|perguntou|comentou)\b.{3,}/.test(text)) return true;
  if (/\b(falou|disse|mandou|respondeu|perguntou|comentou)\b.{8,}/.test(text)) return true;
  return false;
}

function classifyEmyUserIntent(value = '', {
  payloadExtras = {},
  activeMode = '',
  currentCounterpartMessage = '',
  latestCounterpartMessage = '',
} = {}) {
  const hasStructuredIntent = [
    payloadExtras?.internalPrompt,
    payloadExtras?.prompt,
    payloadExtras?.actionId,
    payloadExtras?.quickActionId,
    payloadExtras?.featureAction,
    payloadExtras?.adaptiveAction,
    payloadExtras?.action,
    payloadExtras?.source,
    payloadExtras?.rootActionType,
    payloadExtras?.actionType,
  ].some(Boolean);

  if (hasStructuredIntent) {
    return {
      type: 'response_generation',
      context: 'user_needs_reply_options',
      shouldGenerateOptions: true,
      reason: 'structured_action',
    };
  }

  const hasCounterpartContext = Boolean(
    currentCounterpartMessage ||
    latestCounterpartMessage ||
    hasQuotedOrPastedContext(value)
  );

  if (isModeExplanationQuestion(value)) {
    return {
      type: 'mode_explanation',
      context: 'user_asking_about_emy_modes',
      shouldGenerateOptions: false,
      reason: 'mode_explanation_question',
    };
  }

  if (wantsConversationStarter(value)) {
    return {
      type: 'conversation_starter',
      context: 'user_needs_conversation_starters',
      shouldGenerateOptions: true,
      reason: 'conversation_starter_request',
    };
  }

  if (wantsReplyHelp(value)) {
    if (wantsReplyToExistingMessage(value) && hasExternalPersonCue(value) && !hasCounterpartContext) {
      return {
        type: 'needs_external_context',
        context: 'user_needs_external_context_before_reply_options',
        shouldGenerateOptions: false,
        reason: 'reply_request_without_counterpart_context',
      };
    }

    return {
      type: 'response_generation',
      context: 'user_needs_reply_options',
      shouldGenerateOptions: true,
      reason: 'reply_options_request',
    };
  }

  const text = normalizeIntentText(value);
  const directGreetingPattern = /^(oi+|ola|olaa+|bom dia|boa tarde|boa noite|e ai|fala|opa|hey|hello)(\s+(emy|emi|emmy|amy))?(\s+tudo bem)?\??$/i;
  const mentionsOnlyEmy = /^(emy|emi|emmy|amy)\??$/i.test(text);
  const talksToEmy = /\b(emy|emi|emmy|amy)\b/.test(text) && /\b(oi+|ola|bom dia|boa tarde|boa noite|fala|e ai|tudo bem)\b/.test(text);

  if (directGreetingPattern.test(text) || mentionsOnlyEmy || talksToEmy) {
    return {
      type: 'greeting',
      context: 'user_talking_to_emy',
      shouldGenerateOptions: false,
      reason: 'direct_greeting',
    };
  }

  if (wantsGeneralAdvice(value)) {
    return {
      type: 'advice',
      context: 'user_needs_advice',
      shouldGenerateOptions: false,
      reason: 'advice_request',
    };
  }

  return {
    type: activeMode === 'sparks' ? 'low_context' : 'general',
    context: activeMode === 'sparks' ? 'user_needs_contextual_assistance' : 'general_chat',
    shouldGenerateOptions: false,
    reason: 'default',
  };
}

function casualizeRoboticSparkText(value = '') {
  return String(value || '')
    .replace(/\bfrustrante\b/gi, 'chato')
    .replace(/\bdecepcionante\b/gi, 'meio ruim')
    .replace(/\bimpactante\b/gi, 'pesado')
    .replace(/\binteressante\b/gi, 'curioso')
    .replace(/\bcomplexo\b/gi, 'complicado')
    .replace(/\bperspectiva\b/gi, 'jeito de ver')
    .replace(/\bradiante\b/gi, 'bonita')
    .replace(/\bbelíssima\b/gi, 'bonita')
    .replace(/\bbelissima\b/gi, 'bonita');
}

function isRoboticSparkOption(value = '') {
  const text = normalizeGeneratedText(value);
  return [
    /ilumina (o )?meu dia/,
    /radiante/,
    /belissima/,
    /tao incrivel quanto voce/,
    /banda de rock/,
    /pedindo bis/,
    /fila do pao/,
    /se voce pudesse/,
    /se vc pudesse/,
    /qual personagem/,
    /se (voce|vc) fosse (um )?personagem/,
    /qual lugar (voce|vc) gostaria de conhecer/,
    /qual foi o ultimo (filme|filme ou serie|serie).*surpreendeu/,
    /qual superpoder/,
    /qual comida/,
    /qual(?:quer)? pessoa famosa/,
    /jantar com qualquer pessoa famosa/,
    /qual lugar do mundo/,
    /qualquer lugar do mundo/,
    /aventuras/,
    /vai aprontar/,
    /energia (?:e|é|ta|tá)? ?contagiante/,
    /energia meio perigosa/,
    /efeito que causa/,
    /jeito meio perigoso/,
    /sabe exatamente/,
    /sua pose/,
    /melhor parte do (seu|teu) dia/,
    /espero que (?:esteja |esteja tudo |tudo )?bem/,
    /como andam as coisas contigo/,
    /quais sao seus planos/,
    /o que (?:voce|vc) achou do ultimo filme/,
    /tem alguma serie nova/,
    /tem alguma musica.*nao sai.*cabeca/,
    /musica.*nao sai da (sua|tua) cabeca/,
    /pergunta seria ou aleatoria/,
    /testar uma coisa.*pergunta/,
    /se (o )?seu dia tivesse (um )?titulo/,
    /frustrante/,
    /decepcionante/,
    /perspectiva/,
    /impactante/,
    /voce e do time/,
    /vc e do time/,
    /qual parte .* gostou/,
    /o que .* mudaria/,
    /pergunta .* seria/,
  ].some((pattern) => pattern.test(text));
}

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

function getEmojiPreferenceFromPersonalization(personalization = null) {
  const value = String(personalization?.emojiLevel || personalization?.emoji || '').toLowerCase();
  return value === 'moderate' || value === 'few' || value === 'none' ? value : 'few';
}

function removeEmojiCharacters(value = '') {
  return String(value || '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\p{Emoji_Modifier}/gu, '')
    .replace(/\p{Emoji_Component}/gu, '')
    .replace(/[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '')
    .replace(/[\u{20E3}\u{FE00}-\u{FE0F}]/gu, '');
}

function sanitizeSparkOptionText(value = '', personalization = null) {
  if (looksLikeTechnicalSparkOption(value) || isRoboticSparkOption(value)) return '';

  const allowEmoji = getEmojiPreferenceFromPersonalization(personalization) !== 'none';
  let cleaned = casualizeGreetingPunctuation(
    naturalizeOptionVoice(softenExclamationMarks(casualizeRoboticSparkText(value)))
  );

  if (!allowEmoji) cleaned = removeEmojiCharacters(cleaned);

  cleaned = cleaned
    .replace(/\s+/g, ' ')
    .replace(/\s+([?.!,;:])/g, '$1')
    .trim();

  if (looksLikeTechnicalSparkOption(cleaned) || isRoboticSparkOption(cleaned)) return '';

  return cleaned;
}

function looksLikeAdviceInsteadOfCopyableMessage(value = '') {
  const text = normalizeGeneratedText(value);
  if (!text) return false;

  return [
    /\beu esperaria\b/,
    /\bespera(?:ria)? um pouco\b/,
    /\bsegura um pouco\b/,
    /\bnao manda\b/,
    /\bnão manda\b/,
    /\bdeixa (?:a pessoa|ela|ele) respirar\b/,
    /\bse (?:ela|ele) quiser (?:ela|ele) volta\b/,
    /\bmantem o plano\b/,
    /\bn[aã]o age? por impulso\b/,
    /\bsem agir por impulso\b/,
    /\bmelhor esperar\b/,
    /\bo proximo passo e\b/,
    /\bo próximo passo é\b/,
  ].some((pattern) => pattern.test(text));
}

function sanitizeSparkOptions(options = [], personalization = null) {
  return (Array.isArray(options) ? options : [])
    .map((option) => ({
      ...(option && typeof option === 'object' ? option : {}),
      text: sanitizeSparkOptionText(getOptionText(option), personalization),
    }))
    .filter((option) => option.text && !looksLikeAdviceInsteadOfCopyableMessage(option.text));
}

function normalizeContextToken(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCustomContextKeywords(context = '') {
  const stopWords = new Set([
    'sobre',
    'contexto',
    'tema',
    'para',
    'pra',
    'com',
    'uma',
    'umas',
    'uns',
    'dos',
    'das',
    'que',
    'isso',
    'esse',
    'essa',
    'aqui',
  ]);

  return normalizeContextToken(context)
    .split(' ')
    .map((item) => item.trim())
    .filter((item) => item.length >= 3 && !stopWords.has(item));
}

function optionMatchesCustomContext(optionText = '', context = '') {
  const keywords = getCustomContextKeywords(context);
  if (keywords.length === 0) return true;

  const option = normalizeContextToken(optionText);
  const contextText = normalizeContextToken(context);
  if (contextText.includes('star wars')) {
    return ['star', 'wars', 'jedi', 'sith', 'forca', 'force'].some((keyword) => option.includes(keyword));
  }

  return keywords.some((keyword) => option.includes(keyword));
}

function getRecentGeneratedOptionSets(messages = []) {
  return (Array.isArray(messages) ? messages : [])
    .filter((message) => message?.role === 'assistant' && Array.isArray(message.options))
    .map((message) => getOptionTexts(message.options))
    .filter((options) => options.length > 0)
    .slice(-5);
}

function getLatestGeneratedOptions(messages = []) {
  const sets = getRecentGeneratedOptionSets(messages);
  return sets[sets.length - 1] || [];
}

function getPreviousGeneratedOptions(messages = []) {
  return flattenOptionSets(getRecentGeneratedOptionSets(messages));
}

function createRequestNonce(requestId) {
  const randomId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : Math.random().toString(16).slice(2);

  return [Date.now(), requestId, randomId].join('-');
}

function createLocalMessageId(prefix = 'msg') {
  const randomId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : Math.random().toString(16).slice(2);

  return `${prefix}_${randomId}`;
}

function normalizeCreationTimelineEvents(events = [], { now = '', ownerUserId = '' } = {}) {
  if (!Array.isArray(events)) return [];

  return events
    .map((event, index) => {
      if (!event || typeof event !== 'object') return null;

      const label = String(event.label || event.title || '').trim();
      const text = String(event.text || event.body || '').trim();
      const type = String(event.type || 'event').trim();

      if (!label && !text) return null;

      return {
        id: createLocalMessageId(`spark_event_${type || index}`),
        role: 'system',
        mode: 'sparks_action_log',
        content: [label, text].filter(Boolean).join('\n'),
        timestamp: now,
        ownerUserId,
        sparkActionLog: true,
        sparkActionType: type,
        sparkActionLabel: label,
        selectedOptionText: text,
        optionIndex: event.optionIndex !== null && event.optionIndex !== undefined && Number.isFinite(Number(event.optionIndex))
          ? Number(event.optionIndex)
          : null,
        fromTone: event.fromTone || null,
        toTone: event.toTone || null,
      };
    })
    .filter(Boolean);
}

function getRecentUserMessages(messages = [], currentText = '') {
  const previous = (Array.isArray(messages) ? messages : [])
    .filter((message) => message?.role === 'user')
    .map((message) => String(message.content || message.message || '').trim())
    .filter(Boolean)
    .slice(-6);

  const cleanCurrent = String(currentText || '').trim();
  return cleanCurrent ? [...previous, cleanCurrent].slice(-7) : previous;
}

function extractCounterpartMessageFromText(text = '') {
  const raw = String(text || '').trim();
  if (!raw) return '';

  const lower = raw.toLowerCase();
  const hasReplyCue = [
    'ela disse',
    'ele disse',
    'ela falou',
    'ele falou',
    'ela respondeu',
    'ele respondeu',
    'ela mandou',
    'ele mandou',
    'ela perguntou',
    'ele perguntou',
    'mensagem dela',
    'mensagem dele',
    'e dai',
    'e daí',
    'oq eu digo',
    'o que eu digo',
    'como respondo',
  ].some((cue) => lower.includes(cue));

  const quoted = [];
  const quoteRegex = /["'“”‘’]([^"'“”‘’]{2,260})["'“”‘’]/g;
  let match = quoteRegex.exec(raw);
  while (match) {
    quoted.push(String(match[1] || '').trim());
    match = quoteRegex.exec(raw);
  }

  if (quoted.length > 0 && hasReplyCue) {
    return quoted[quoted.length - 1];
  }

  const simpleQuestionMatch = raw.match(/\b((?:e\s+)?(?:vc|voce|você)\s+como\s+(?:ta|tá)|(?:e\s+)?você\?|(?:e\s+)?vc\?|como foi seu dia|tudo bem|melhorou(?:\s+um pouco)?|ja melhorou|já melhorou)\b[^.!?]*[?!]*/i);
  if (hasReplyCue && simpleQuestionMatch) {
    return simpleQuestionMatch[0].trim();
  }

  return '';
}

function getLastUserMessage(messages = []) {
  const found = [...(Array.isArray(messages) ? messages : [])]
    .reverse()
    .find((message) => message?.role === 'user' && String(message.content || message.message || '').trim());

  return found ? String(found.content || found.message || '').trim() : '';
}

function getLastAssistantOptions(messages = []) {
  const found = [...(Array.isArray(messages) ? messages : [])]
    .reverse()
    .find((message) => message?.role === 'assistant' && Array.isArray(message.options) && message.options.length > 0);

  return found ? getOptionTexts(found.options).slice(0, 5) : [];
}

function getLatestCounterpartMessage(messages = [], currentText = '') {
  const current = extractCounterpartMessageFromText(currentText);
  if (current) return current;

  const previous = [...(Array.isArray(messages) ? messages : [])]
    .reverse()
    .filter((message) => message?.role === 'user')
    .map((message) => extractCounterpartMessageFromText(message.content || message.message))
    .find(Boolean);

  return previous || '';
}

function getRepeatedRequestCount(messages = [], currentText = '') {
  const normalizedCurrent = normalizeGeneratedText(currentText);
  if (!normalizedCurrent) return 1;

  const previousMatches = (Array.isArray(messages) ? messages : []).filter((message) => {
    return message?.role === 'user' && normalizeGeneratedText(message.content || message.message) === normalizedCurrent;
  });

  return previousMatches.length + 1;
}

function normalizeOptionSet(options = []) {
  return getOptionTexts(options).map(normalizeGeneratedText).filter(Boolean).sort();
}

function areOptionSetsIdentical(first = [], second = []) {
  const left = normalizeOptionSet(first);
  const right = normalizeOptionSet(second);

  if (left.length === 0 || right.length === 0 || left.length !== right.length) return false;

  return left.every((text, index) => text === right[index]);
}

function normalizeOptionForSimilarity(value = '') {
  return normalizeGeneratedText(value)
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSimilarityTokens(value = '') {
  return normalizeOptionForSimilarity(value)
    .split(' ')
    .filter((token) => token.length >= 3);
}

function areGeneratedOptionsTooSimilar(first = '', second = '') {
  const left = normalizeOptionForSimilarity(first);
  const right = normalizeOptionForSimilarity(second);

  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 18 && right.length >= 18 && (left.includes(right) || right.includes(left))) return true;

  const leftTokens = new Set(getSimilarityTokens(left));
  const rightTokens = new Set(getSimilarityTokens(right));

  if (leftTokens.size === 0 || rightTokens.size === 0) return false;

  let overlap = 0;
  leftTokens.forEach((token) => {
    if (rightTokens.has(token)) overlap += 1;
  });

  return overlap / Math.max(leftTokens.size, rightTokens.size) >= 0.72;
}

function filterRepeatedSparkOptions(options = [], previousOptions = []) {
  const previous = getOptionTexts(previousOptions);
  const accepted = [];

  (Array.isArray(options) ? options : []).forEach((option) => {
    const text = getOptionText(option);
    if (!text) return;

    const compared = [...previous, ...accepted.map(getOptionText)];
    if (compared.some((item) => areGeneratedOptionsTooSimilar(text, item))) return;

    accepted.push(option);
  });

  return accepted;
}

function dedupeSparkOptions(options = []) {
  const seen = new Set();

  return (Array.isArray(options) ? options : []).filter((option) => {
    const key = normalizeGeneratedText(option?.text || option);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function flattenOptionSets(optionSets = []) {
  return (Array.isArray(optionSets) ? optionSets : [])
    .flatMap((set) => getOptionTexts(set))
    .filter(Boolean);
}

function firstText(...values) {
  return values
    .map((value) => String(value || '').trim())
    .find(Boolean) || '';
}

function getTargetLabel(targetGender = '') {
  const normalized = String(targetGender || '').toLowerCase();
  if (['man', 'male', 'homem', 'ele'].includes(normalized)) return 'Ele';
  if (['woman', 'female', 'mulher', 'ela'].includes(normalized)) return 'Ela';
  return 'Neutro';
}

function getRelationshipLabel(relationshipType = '') {
  const normalized = String(relationshipType || '').toLowerCase();
  const labels = {
    paquera: 'Paquera',
    ficante: 'Ficante',
    namoro: 'Namoro',
    ex: 'Ex',
    amizade: 'Amizade',
    outro: 'Outro',
    unknown: 'Relação',
  };

  return labels[normalized] || labels.unknown;
}

function buildConversationProfileMeta(targetGender, relationshipType) {
  return `${getTargetLabel(targetGender)} · ${getRelationshipLabel(relationshipType)}`;
}

function inferRootActionFromText(text = '') {
  const source = String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (source.includes('compliment') || source.includes('praise') || source.includes('elogio') || source.includes('elogiar')) {
    return { type: 'praise', label: 'Elogiar' };
  }

  if (source.includes('instagram_story_reply') || (source.includes('instagram') && source.includes('story'))) {
    return { type: 'instagram_story_reply', label: 'Responder story' };
  }

  if (source.includes('instagram_highlight_reply') || source.includes('destaque')) {
    return { type: 'instagram_highlight_reply', label: 'Responder destaque' };
  }

  if (source.includes('instagram_post_comment') || source.includes('comentar foto') || source.includes('foto/post') || source.includes('post')) {
    return { type: 'instagram_post_comment', label: 'Comentar foto/post' };
  }

  if (source.includes('instagram_profile_hook') || source.includes('perfil')) {
    return { type: 'instagram_profile_hook', label: 'Puxar assunto pelo perfil' };
  }

  if (source.includes('instagram_reaction_reply') || source.includes('reacao') || source.includes('reação') || source.includes('curtida')) {
    return { type: 'instagram_reaction_reply', label: 'Responder reação' };
  }

  if (source.includes('ask_instagram') || source.includes('pedir_instagram') || source.includes('instagram') || source.includes('insta')) {
    return { type: 'ask_instagram', label: 'Pedir Instagram' };
  }

  if (source.includes('revive') || source.includes('rekindle') || source.includes('reacender') || source.includes('esfriou')) {
    return { type: 'rekindle', label: 'Reacender conversa' };
  }

  if (source.includes('good_morning') || source.includes('bom_dia') || source.includes('bom dia')) {
    return { type: 'good_morning', label: 'Mandar bom dia' };
  }

  if (source.includes('post_date') || source.includes('after_date') || source.includes('pos_encontro') || source.includes('pos encontro') || source.includes('pós encontro') || source.includes('pós-encontro')) {
    return { type: 'post_date', label: 'Pós-encontro' };
  }

  if (source.includes('apologize') || source.includes('apology') || source.includes('pedir_desculpa') || source.includes('desculpa')) {
    return { type: 'apologize', label: 'Pedir desculpa' };
  }

  if (source.includes('soft_flirt') || source.includes('light_flirt') || source.includes('flertar') || source.includes('flerte') || source.includes('flertar_leve') || source.includes('flerte leve')) {
    return { type: 'light_flirt', label: 'Flertar leve' };
  }

  if (source.includes('date_idea') || source.includes('ideia_de_encontro') || source.includes('ideia de encontro')) {
    return { type: 'date_idea', label: 'Ideia de encontro' };
  }

  if (
    source.includes('responder') ||
    source.includes('resposta') ||
    source.includes('mensagem dela') ||
    source.includes('mensagem dele') ||
    source.includes('ela disse') ||
    source.includes('ele disse') ||
    source.includes('ela falou') ||
    source.includes('ele falou') ||
    source.includes('ela respondeu') ||
    source.includes('ele respondeu') ||
    source.includes('oq eu digo') ||
    source.includes('o que eu digo') ||
    source.includes('como respondo')
  ) {
    return { type: 'reply_message', label: 'Responder mensagem' };
  }

  if (source.includes('chamar') || source.includes('sair') || source.includes('encontro') || source.includes('convite')) {
    return { type: 'ask_out', label: 'Chamar pra sair' };
  }

  if (source.includes('continuar') || source.includes('manter') || source.includes('interesse') || source.includes('nao deixar morrer')) {
    return { type: 'keep_interest', label: 'Continuar conversa' };
  }

  if (source.includes('ousad') || source.includes('bold') || source.includes('atitude')) {
    return { type: 'more_bold', label: 'Mais ousado' };
  }

  if (source.includes('comecar') || source.includes('começar') || source.includes('puxar assunto') || source.includes('assunto')) {
    return { type: 'start_subject', label: 'Começar assunto' };
  }

  return { type: '', label: '' };
}

function buildSparkGroupContext({
  payloadExtras = {},
  activeResolvedMode,
  userText,
  targetGender,
  relationshipType,
  requestId,
}) {
  const inferredRoot = inferRootActionFromText(
    firstText(
      payloadExtras.rootUserIntent,
      payloadExtras.originalUserIntent,
      payloadExtras.actionPrompt,
      payloadExtras.prompt,
      payloadExtras.message,
      userText
    )
  );
  const actionLabel = firstText(
    payloadExtras.originalActionLabel,
    payloadExtras.actionLabel,
    payloadExtras.actionTitle,
    payloadExtras.title,
    payloadExtras.quickActionLabel,
    payloadExtras.situationLabel,
    payloadExtras.featureLabel,
    userText
  );
  const actionType = firstText(
    payloadExtras.originalActionType,
    payloadExtras.actionType,
    payloadExtras.topicId,
    payloadExtras.quickActionId,
    payloadExtras.featureAction
  );
  const originalStyle = firstText(
    payloadExtras.originalStyle,
    payloadExtras.styleLabel,
    payloadExtras.choiceLabel,
    payloadExtras.style,
    payloadExtras.choiceTone,
    payloadExtras.styleTone
  );
  const originalUserIntent = firstText(
    payloadExtras.originalUserIntent,
    payloadExtras.actionPrompt,
    payloadExtras.prompt,
    payloadExtras.message,
    userText
  );
  const groupId = firstText(
    payloadExtras.groupId,
    `${Date.now()}_${requestId}`
  );
  const parentGroupId = firstText(
    payloadExtras.parentGroupId,
    payloadExtras.parentMessageId
  );
  const profileMeta = firstText(
    payloadExtras.conversationProfileMeta,
    payloadExtras.profileMeta,
    buildConversationProfileMeta(targetGender, relationshipType)
  );
  const sourceUserMessage = firstText(payloadExtras.sourceUserMessage, payloadExtras.userVisibleMessage, userText);
  const rootActionType = firstText(
    payloadExtras.rootActionType,
    payloadExtras.originalActionType,
    actionType,
    inferredRoot.type
  );
  const rootActionLabel = firstText(
    payloadExtras.rootActionLabel,
    payloadExtras.originalActionLabel,
    inferredRoot.label,
    actionLabel
  );
  const rootStyleLabel = firstText(
    payloadExtras.rootStyleLabel,
    payloadExtras.rootStyle,
    payloadExtras.originalStyle,
    originalStyle
  );
  const rootUserIntent = firstText(
    payloadExtras.rootUserIntent,
    payloadExtras.originalUserIntent,
    originalUserIntent
  );
  const rootProfileMeta = firstText(
    payloadExtras.rootProfileMeta,
    payloadExtras.profileMeta,
    profileMeta
  );
  const rootSourceMessage = firstText(
    payloadExtras.rootSourceMessage,
    sourceUserMessage
  );
  const sourceGroupId = firstText(
    payloadExtras.sourceGroupId,
    payloadExtras.rootGroupId,
    groupId
  );

  return {
    actionType,
    actionLabel,
    originalActionType: actionType,
    originalActionLabel: actionLabel,
    originalMode: firstText(payloadExtras.originalMode, activeResolvedMode),
    originalStyle,
    originalUserIntent,
    sourceUserMessage,
    conversationProfileMeta: profileMeta,
    rootActionType,
    rootActionLabel,
    rootStyleLabel,
    rootUserIntent,
    rootProfileMeta,
    rootSourceMessage,
    groupId,
    parentGroupId,
    sourceGroupId,
    targetGender,
    relationshipType,
  };
}

export function createSendToEmy({
  messages, setMessages, setIsTyping, setUser, setLimitModalOpen,
  emyMode, setEmyMode, setSparksSessionActive, setSparksInputActive, setChatInputResetKey,
  setPendingMemoryDetail, setActiveMode, triggerLimitHint, getDailyLimit, getLocalDateKey,
  isMemoryCommandText, scrollToBottom, startAutoScroll, normalizeSparkOptions,
  buildFrontendSparkFallbackOptions, buildConversationPayload, ensureCurrentUser,
  targetGender, relationshipType = 'unknown', currentTitle, showConversationTitleToast, setCurrentTitle,
  isGenericAutomaticTitle, currentConvIdState, saveMutation, queryClient, setCurrentConvId,
  loadedConvIdRef, pendingCreditMessageRef, refreshAdaptiveSparksSuggestions, user,
  sparksMemory,
  selectedMemoryId = null,
  memoryLearningEnabled = false,
  sparksUseMemories = true,
  emyPersonalization = null,
  getEmyRequestId,
  isEmyRequestActive,
  releaseEmyRequest,
}) {
  return async function sendToEmy(userText, imageData = null, extraOptions = {}) {
    const requestId = typeof getEmyRequestId === 'function'
      ? getEmyRequestId()
      : `${Date.now()}_${Math.random().toString(16).slice(2)}`;

    if (requestId === null || typeof requestId === 'undefined') return;

    const isPremiumModeRequest = () => {
  const nextMode = String(extraOptions?.overrideMode || emyMode || '').trim();
  return nextMode === 'mind' || nextMode === 'insight';
};

const isRequestStillActive = () => (
  !extraOptions.signal?.aborted &&
  (typeof isEmyRequestActive !== 'function' || isEmyRequestActive(requestId))
);
    const releaseRequest = () => {
      if (typeof releaseEmyRequest === 'function') releaseEmyRequest(requestId);
    };

    if (isLocalDevAgentRequest(userText, extraOptions)) {
      const explicitDevRequest = isExplicitLocalDevAgentRequest(userText);
      const health = await getLocalDevAgentHealth();
      if (health || explicitDevRequest) {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const userMessage = {
          id: createLocalMessageId('user'),
          role: 'user',
          content: userText,
          timestamp: now,
          ownerUserId: user?.id || 'local-dev',
        };
        const assistantMessageId = createLocalMessageId('assistant');
        const agentMessage = {
          id: assistantMessageId,
          sourceUserMessageId: userMessage.id,
          role: 'assistant',
          content: health ? 'Vou cuidar dessa alteração com o agente de desenvolvimento.' : 'O agente local não está disponível neste computador.',
          timestamp: now,
          mode: 'dev_agent',
          ownerUserId: user?.id || 'local-dev',
        };
        setMessages([...messages, userMessage, agentMessage]);
        setTimeout(() => scrollToBottom('smooth'), 120);
        if (!health) {
          releaseRequest();
          return;
        }

        setIsTyping(true);
        try {
          const created = await createLocalDevAgentJob(userText);
          const finished = await waitForLocalDevAgentJob(created.id, {
            onProgress: (job) => {
              const progress = String(job?.progress || '').trim();
              if (!progress) return;
              setMessages((current) => current.map((message) =>
                message.id === assistantMessageId
                  ? { ...message, content: `Agente de desenvolvimento: ${progress}.` }
                  : message
              ));
            },
          });
          const finalContent = formatLocalDevAgentResult(finished);
          setMessages((current) => current.map((message) =>
            message.id === assistantMessageId
              ? { ...message, content: finalContent, devAgentJob: finished }
              : message
          ));
        } catch (error) {
          setMessages((current) => current.map((message) =>
            message.id === assistantMessageId
              ? { ...message, content: `Não consegui concluir com o agente local. ${error?.message || 'Erro desconhecido.'}` }
              : message
          ));
        } finally {
          setIsTyping(false);
          releaseRequest();
          setTimeout(() => scrollToBottom('smooth'), 120);
        }
        return;
      }
    }

    let currentUser;
    try {
      currentUser = await ensureCurrentUser();
    } catch (err) {
      releaseRequest();
      throw err;
    }
    if (!isRequestStillActive()) { releaseRequest(); return; }
    if (!currentUser?.id) { releaseRequest(); alert('Você precisa estar autenticado para enviar mensagens.'); return; }

    const currentPlan = String(currentUser?.plan || 'free').toLowerCase();
    const currentDailyLimit = typeof getDailyLimit === 'function' ? Number(getDailyLimit(currentPlan)) : 0;
    const currentMessagesToday = Number(currentUser?.messages_today || currentUser?.messagesToday || 0);
    const currentCredits = Number(currentUser?.credits || 0);
    const remainingDailyMessages = currentDailyLimit > 0
      ? Math.max(0, currentDailyLimit - Math.min(currentMessagesToday, currentDailyLimit))
      : Infinity;
    const isUsageBlocked =
      currentPlan !== 'deluxe' &&
      remainingDailyMessages <= 0 &&
      currentCredits <= 0 &&
      !extraOptions.forceUseCredits;

    if (isUsageBlocked) {
      pendingCreditMessageRef.current = null;
      setLimitModalOpen(true);
      releaseRequest();
      return;
    }

    const overrideMode = extraOptions.overrideMode || null;
    const usageRequestId = getUsageRequestId(extraOptions);
    const payloadExtras = omitClientControlledUsageFields(extraOptions.payloadExtras || {});
    const isWithoutContextRequest = Boolean(
      payloadExtras.withoutContext ||
      payloadExtras.noCustomContext ||
      payloadExtras.noUserContext ||
      payloadExtras.contextMode === 'without_context'
    );
    const forcedResponseMode = payloadExtras.forceResponseMode || overrideMode || null;
    const activeModeForIntent = overrideMode || emyMode;
    const preliminaryCurrentCounterpartMessage = extractCounterpartMessageFromText(userText);
    const preliminaryLatestCounterpartMessage = getLatestCounterpartMessage(messages, userText);
    const emyIntentClassification = classifyEmyUserIntent(userText, {
      payloadExtras,
      activeMode: activeModeForIntent,
      currentCounterpartMessage: preliminaryCurrentCounterpartMessage,
      latestCounterpartMessage: preliminaryLatestCounterpartMessage,
    });
    let updatedUser = { ...currentUser };

    if (!isRequestStillActive()) { releaseRequest(); return; }

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const safeImageBase64 = imageData?.imageBase64 ? await compressImageBase64(imageData.imageBase64) : null;
    if (!isRequestStillActive()) { releaseRequest(); return; }

    const timelineMessages = normalizeCreationTimelineEvents(payloadExtras.timelineEvents, {
      now,
      ownerUserId: currentUser.id,
    });
    const userMessage = {
      id: createLocalMessageId('user'),
      role: 'user',
      content: userText,
      imageUrl: imageData?.imageUrl || safeImageBase64 || null,
      imageBase64: safeImageBase64,
      timestamp: now,
      ownerUserId: currentUser.id,
      isAutomaticMindAction: Boolean(payloadExtras.automaticMindAction),
      automaticMindAction: Boolean(payloadExtras.automaticMindAction),
      automaticMindActionLabel: payloadExtras.automaticMindActionLabel || null,
      featureAction: payloadExtras.featureAction || null,
    };
    const messagesWithInsightUsage = markInsightActionUsedInMessages(
      messages,
      payloadExtras.insightActionUsage
    );
    const suppressVisibleUserMessage = Boolean(payloadExtras.suppressVisibleUserMessage) && !safeImageBase64;
    const newMessages = suppressVisibleUserMessage
      ? [...messagesWithInsightUsage, ...timelineMessages]
      : [...messagesWithInsightUsage, ...timelineMessages, userMessage];
    setMessages(newMessages);
    setIsTyping(true);

    const responseVisualStartedAt = Date.now();
    setTimeout(() => scrollToBottom('smooth'), 120);
    if ((overrideMode || emyMode) === 'sparks') { setEmyMode('sparks'); setSparksSessionActive(true); setSparksInputActive(false); }

    const activeResolvedMode = overrideMode || emyMode;

    const isExplicitSparksAction =
      payloadExtras?.adaptiveAction === 'generate_from_adaptive_choice' ||
      payloadExtras?.action === 'generate_from_adaptive_choice' ||
      payloadExtras?.adaptiveAction === 'generate_from_quick_action' ||
      payloadExtras?.action === 'generate_from_quick_action' ||
      payloadExtras?.adaptiveAction === 'refine_sparks_option' ||
      payloadExtras?.action === 'refine_sparks_option' ||
      payloadExtras?.featureAction === 'refine_sparks_option' ||
      payloadExtras?.source === 'adaptive_sparks';

    const isSparksRequest = activeResolvedMode === 'sparks' || isExplicitSparksAction;
    const shouldGenerateSparksOptions =
      isSparksRequest &&
      (
        Boolean(emyIntentClassification.shouldGenerateOptions) ||
        isExplicitSparksAction ||
        Boolean(payloadExtras?.forceGenerateOptions)
      );
    const isManualSparksTextRequest =
      activeResolvedMode === 'sparks' &&
      !isExplicitSparksAction &&
      !payloadExtras?.source &&
      !payloadExtras?.featureAction &&
      !payloadExtras?.quickActionId &&
      !payloadExtras?.actionId &&
      !payloadExtras?.actionType;

    const rawPersonalization =
      payloadExtras.emyPersonalization && typeof payloadExtras.emyPersonalization === 'object'
        ? payloadExtras.emyPersonalization
        : payloadExtras.personalization && typeof payloadExtras.personalization === 'object'
          ? payloadExtras.personalization
          : emyPersonalization && typeof emyPersonalization === 'object'
            ? emyPersonalization
            : null;
    const activePersonalization = rawPersonalization
      ? buildEmyPersonalizationPayload(rawPersonalization, activeResolvedMode)
      : null;
    const activeSparkPreferences = normalizeSparkPreferences(
      activeResolvedMode === 'sparks' || isSparksRequest
        ? (
            activePersonalization?.sparks ||
            payloadExtras.sparkPreferences ||
            rawPersonalization?.sparkPreferences ||
            rawPersonalization?.sparks
          )
        : {}
    );
    const personalizationPolicy = activePersonalization
      ? { personalization: activePersonalization }
      : {};

    const currentMemoryPreferences = readMemoryPreferences(currentUser.id);
    const sparksMemoryPolicy = buildMemoryRequest({
      enabled: sparksUseMemories && currentMemoryPreferences.enabled, learningEnabled: memoryLearningEnabled && currentMemoryPreferences.learningEnabled,
      selectedMemoryId: payloadExtras.selectedMemoryId || selectedMemoryId,
      snapshot: payloadExtras.memoryPolicy, personalization: activePersonalization,
      conversationId: currentConvIdState || null,
    });
    const shouldUseSelectedMemory = sparksMemoryPolicy.memoryPolicy.mode === 'pinned';
    const selectedMemoryText = shouldUseSelectedMemory ? String(sparksMemory || '') : '';
    const selectedMemoryRecord = shouldUseSelectedMemory
      ? { id: sparksMemoryPolicy.memoryPolicy.pinnedId, text: selectedMemoryText } : null;

    try {
      const conversationHistory = buildRecentConversationForEmy(messages);
      const recentGeneratedOptions = getRecentGeneratedOptionSets(messages);
      const lastGeneratedOptions = getLatestGeneratedOptions(messages);
      const previousGeneratedOptions = getPreviousGeneratedOptions(messages);
      const previousOptionGroups = recentGeneratedOptions.slice(-3);
      const recentUserMessages = getRecentUserMessages(messages, userText);
      const currentCounterpartMessage = extractCounterpartMessageFromText(userText);
      const latestCounterpartMessage = getLatestCounterpartMessage(messages, userText);
      const lastUserMessage = getLastUserMessage(messages);
      const recentAssistantOptions = getLastAssistantOptions(messages);
      const requestNonce = createRequestNonce(requestId);
      const inferredPayloadRootAction = inferRootActionFromText(
        firstText(
          payloadExtras.rootUserIntent,
          payloadExtras.originalUserIntent,
          payloadExtras.actionPrompt,
          payloadExtras.prompt,
          payloadExtras.message,
          userText
        )
      );
      const rootActionType = firstText(
        payloadExtras.rootActionType,
        payloadExtras.originalActionType,
        payloadExtras.actionType,
        payloadExtras.topicId,
        payloadExtras.quickActionId,
        payloadExtras.featureAction,
        inferredPayloadRootAction.type
      );
      const rootActionLabel = firstText(
        payloadExtras.rootActionLabel,
        payloadExtras.originalActionLabel,
        payloadExtras.actionLabel,
        payloadExtras.quickActionLabel,
        payloadExtras.title,
        inferredPayloadRootAction.label
      );
      const variationContext = {
        previousGeneratedOptions,
        previousOptionGroups,
        lastAssistantOptions: lastGeneratedOptions,
        avoidExactPhrases: previousGeneratedOptions,
        recentGeneratedOptions,
        generatedOptionsHistory: recentGeneratedOptions,
        lastGeneratedOptions,
        recentUserMessages,
        requestNonce,
        variationSeed: requestNonce,
        rootActionType,
        rootActionLabel,
        currentUserMessage: userText,
        latestUserMessage: userText,
        currentCounterpartMessage,
        latestCounterpartMessage,
        lastCounterpartMessage: latestCounterpartMessage,
        selectedOptionText: firstText(payloadExtras.selectedOptionText, payloadExtras.selectedMessage, payloadExtras.baseMessage),
        lastFocusedOptionText: firstText(payloadExtras.lastFocusedOptionText, payloadExtras.focusedOptionText, payloadExtras.selectedOptionText, payloadExtras.selectedMessage),
        focusedOptionText: firstText(payloadExtras.focusedOptionText, payloadExtras.lastFocusedOptionText, payloadExtras.selectedOptionText, payloadExtras.selectedMessage),
        latestSituationContext: [
          latestCounterpartMessage ? `Ultima fala da outra pessoa: "${latestCounterpartMessage}"` : '',
          lastUserMessage ? `Pedido anterior do usuario: ${lastUserMessage}` : '',
          recentAssistantOptions.length > 0 ? `Ultimas opcoes da Emy: ${recentAssistantOptions.join(' | ')}` : '',
        ].filter(Boolean).join('\n'),
        generationAttempt: getRepeatedRequestCount(messages, userText),
        requestTimestamp: new Date().toISOString(),
      };
      const insightContextState =
        activeResolvedMode === 'insight'
          ? getInsightContextState({
              explicitState: payloadExtras.insightContextState,
              explicitHasContext: payloadExtras.insightHasContext,
              hasImage: Boolean(safeImageBase64 || imageData?.imageUrl),
              texts: [
                payloadExtras.concreteInsightContext,
                payloadExtras.originalUserMessage,
                payloadExtras.sourceUserMessage,
                payloadExtras.rootSourceMessage,
                payloadExtras.contextText,
                userText,
              ],
            })
          : '';
      const remotePayloadExtras = { ...payloadExtras };
      delete remotePayloadExtras.insightActionUsage;
      delete remotePayloadExtras.emyPersonalization;
      delete remotePayloadExtras.personalization;
      delete remotePayloadExtras.personalizationInstructions;
      delete remotePayloadExtras.sparkPreferences;
      delete remotePayloadExtras.timelineEvents;
      delete remotePayloadExtras.emoji;
      delete remotePayloadExtras.emojiMode;
      delete remotePayloadExtras.emojiPreference;
      const payload = {
        message: payloadExtras.message || payloadExtras.internalPrompt || userText,
        mode: activeResolvedMode,
        requestId: usageRequestId,
        clientContext: {
          targetGender,
          relationshipType,
        },
        targetGender,
        relationshipType,
        relationship_type: relationshipType,
        targetRelationship: relationshipType,
        intentType: emyIntentClassification.type,
        intentContext: emyIntentClassification.context,
        intentReason: emyIntentClassification.reason,
        shouldGenerateOptions: shouldGenerateSparksOptions,
        needsExternalContext: emyIntentClassification.type === 'needs_external_context',
        conversationHistory,
        recentMessages: conversationHistory,
        ...(safeImageBase64 ? { imageBase64: safeImageBase64 } : {}),
        ...(activeResolvedMode === 'insight'
          ? {
              insightContextState,
              insightHasContext: insightContextState === 'with_context',
            }
          : {}),
        ...remotePayloadExtras,
        ...personalizationPolicy,
        ...sparksMemoryPolicy,
        ...variationContext,
      };

const parseEmyResponse = (res) => {
  const parsed = normalizeEmyResponsePayload(res.data, activeResolvedMode);
  if (!parsed || (!parsed.message && !parsed.reply && !Array.isArray(parsed.options))) {
    throw new Error('Resposta inválida da Emy');
  }
  return parsed;
};

const invokeEmyChat = async (nextPayload) => {
  if (nextPayload?.imageBase64) {
    try {
      const visualRes = await emyApi.functions.invoke('emy-orchestrator', {
        message: nextPayload.message || userText || 'Analise esta imagem.',
        capability: 'vision',
        imageBase64: nextPayload.imageBase64,
        conversationHistory: nextPayload.conversationHistory || nextPayload.recentMessages || [],
      }, { signal: extraOptions.signal, timeoutMs: 24000 });
      if (!isRequestStillActive()) return null;
      return parseEmyResponse(visualRes);
    } catch {
      // Preserve the established chat path as a fallback.
    }
  }
  const res = await emyApi.functions.invoke('emyChat', nextPayload, { signal: extraOptions.signal });
  if (!isRequestStillActive()) return null;
  return parseEmyResponse(res);
};

      const planForOptions = String(updatedUser?.plan || 'free').toLowerCase();
      const maxOptions = planForOptions === 'free' ? 3 : 4;
      const customContextText = firstText(
        payloadExtras?.customContext,
        payloadExtras?.contextText,
        payloadExtras?.manualContext,
        payloadExtras?.temporaryContext,
        payloadExtras?.extraContext,
        payloadExtras?.context
      );
      const fallbackSourceText = customContextText || payloadExtras?.prompt || payloadExtras?.baseMessage || payloadExtras?.quickActionLabel || payloadExtras?.message || userText || 'começar assunto';
      const buildNonRepeatingFallbackOptions = (extraAvoidOptions = []) => buildFrontendSparkFallbackOptions(fallbackSourceText, {
        amount: maxOptions,
        seed: requestNonce,
        latestCounterpartMessage,
        currentCounterpartMessage,
        conversationHistory,
        recentMessages: conversationHistory,
        selectedOptionText: variationContext.selectedOptionText,
        lastFocusedOptionText: variationContext.lastFocusedOptionText,
        followUpIntent: payloadExtras.followUpIntent,
        rootActionType,
        rootActionLabel,
        memoryContext: shouldUseSelectedMemory ? selectedMemoryText : '',
        selectedMemoryText: shouldUseSelectedMemory ? selectedMemoryText : '',
        selectedMemory: selectedMemoryRecord,
        selectedMemories: selectedMemoryRecord ? [selectedMemoryRecord] : [],
        customContext: customContextText,
        contextText: customContextText,
        manualContext: customContextText,
        withoutContext: isWithoutContextRequest,
        noCustomContext: isWithoutContextRequest,
        noUserContext: isWithoutContextRequest,
        sparkPreferences: activeSparkPreferences,
        avoidOptions: [
          ...flattenOptionSets(recentGeneratedOptions),
          ...lastGeneratedOptions,
          ...extraAvoidOptions,
        ],
      }).slice(0, maxOptions);
      const buildMessageStarterFallbackOptions = () =>
        MESSAGE_STARTER_FALLBACK_TEXTS
          .slice(0, maxOptions)
          .map((text) => ({ text, tag: '', tagType: '' }));

      const normalizeResponseOptions = (rawData, responseMode) => {
  let nextOptions = sanitizeSparkOptions(
    dedupeSparkOptions(normalizeSparkOptions(collectResponseOptionCandidates(rawData))),
    activePersonalization
  );

  if (responseMode === 'sparks') {
    const completeOptionsToPlanLimit = (options = [], { enforceContext = true } = {}) => {
      let completed = sanitizeSparkOptions(options, activePersonalization);

      if (enforceContext && customContextText) {
        completed = completed.filter((option) => optionMatchesCustomContext(option.text, customContextText));
      }

      completed = filterRepeatedSparkOptions(completed, previousGeneratedOptions);

      if (completed.length < maxOptions) {
        completed = [
          ...completed,
          ...buildNonRepeatingFallbackOptions(getOptionTexts(completed)),
        ];
        completed = sanitizeSparkOptions(dedupeSparkOptions(completed), activePersonalization);
        completed = filterWithoutContextOptions(completed, isWithoutContextRequest);
        completed = filterRepeatedSparkOptions(completed, previousGeneratedOptions);
      }

      if (completed.length < maxOptions && enforceContext) {
        return completeOptionsToPlanLimit(completed, { enforceContext: false });
      }

      return completed.slice(0, maxOptions);
    };

    nextOptions = nextOptions
      .map((option, index) => ({
        ...option,
        text: applySparkPreferencesToText(
          option.text,
          activeSparkPreferences,
          index
        ),
      }))
      .filter((option) => option.text);

    nextOptions = filterWithoutContextOptions(nextOptions, isWithoutContextRequest);
    nextOptions = completeOptionsToPlanLimit(nextOptions);

    nextOptions = sanitizeOptionTags(
      nextOptions.slice(0, maxOptions),
      rootActionType || fallbackSourceText
    );
  }

  return nextOptions;
};

let data = await invokeEmyChat(payload);

if (!isRequestStillActive()) return;
if (!data) throw new Error('Resposta vazia da Emy');

let responseMode =
        forcedResponseMode === 'mind' || forcedResponseMode === 'insight'
          ? forcedResponseMode
          : activeResolvedMode === 'mind' || activeResolvedMode === 'insight'
            ? activeResolvedMode
            : data?.resolvedMode || activeResolvedMode;

      const assistantText = String(data?.message || data?.reply || data?.content || '').trim();
      const assistantPromisesOptions = textPromisesOptions(assistantText);
      if (responseMode !== 'sparks' && activeResolvedMode === 'sparks' && assistantPromisesOptions) {
        responseMode = 'sparks';
      }

      let normalizedOptions = normalizeResponseOptions(data, responseMode);
      let sparkResponseType = String(data?.sparkResponseType || data?.spark_response_type || '').toLowerCase();
      let sparkResponseAllowsOptions = sparkResponseType === 'generate' || sparkResponseType === 'refine';

      if (!sparkResponseType && responseMode === 'sparks') {
        sparkResponseAllowsOptions = shouldGenerateSparksOptions || assistantPromisesOptions;
        sparkResponseType = sparkResponseAllowsOptions ? 'generate' : 'chat';
      }

      const shouldKeepSparksOptions =
        responseMode === 'sparks' &&
        sparkResponseAllowsOptions;

      if (!shouldKeepSparksOptions) {
        normalizedOptions = [];
      }

      const promisedOptionsWithoutCards =
        responseMode === 'sparks' &&
        shouldKeepSparksOptions &&
        normalizedOptions.length === 0 &&
        (assistantPromisesOptions || emyIntentClassification.shouldGenerateOptions);

      if (promisedOptionsWithoutCards) {
        normalizedOptions =
          emyIntentClassification.type === 'conversation_starter' && !customContextText
            ? buildMessageStarterFallbackOptions()
            : buildNonRepeatingFallbackOptions([]);
        data = {
          ...data,
          message: assistantText || 'Separei algumas opções para você.',
          reply: assistantText || 'Separei algumas opções para você.',
          fallbackOptionsInjected: true,
        };
      }

      const shouldGuardRepeatedOptions = responseMode === 'sparks' && shouldKeepSparksOptions && normalizedOptions.length > 0;

      if (shouldGuardRepeatedOptions && areOptionSetsIdentical(normalizedOptions, lastGeneratedOptions)) {
        const retryNonce = `${requestNonce}-retry`;
        const retryData = await invokeEmyChat({
          ...payload,
          antiRepeatRetry: true,
          rejectedOptions: getOptionTexts(normalizedOptions),
          lastGeneratedOptions,
          requestNonce: retryNonce,
          variationSeed: retryNonce,
          generationAttempt: Number(variationContext.generationAttempt || 1) + 1,
        });

        if (retryData && isRequestStillActive()) {
          const retryMode = retryData?.resolvedMode || responseMode;
          const retrySparkResponseType = String(retryData?.sparkResponseType || retryData?.spark_response_type || '').toLowerCase();
          const retryAllowsOptions =
            retrySparkResponseType === 'generate' ||
            retrySparkResponseType === 'refine' ||
            (!retrySparkResponseType && shouldKeepSparksOptions);
          const retryOptions = normalizeResponseOptions(retryData, retryMode);

          if (retryAllowsOptions && !areOptionSetsIdentical(retryOptions, lastGeneratedOptions)) {
            data = retryData;
            responseMode = retryMode;
            sparkResponseType = retrySparkResponseType || sparkResponseType;
            sparkResponseAllowsOptions = retryAllowsOptions;
            normalizedOptions = retryOptions;
          }
        }
      }

      if (shouldGuardRepeatedOptions && areOptionSetsIdentical(normalizedOptions, lastGeneratedOptions)) {
        normalizedOptions = buildNonRepeatingFallbackOptions(getOptionTexts(normalizedOptions));
        data = { ...data, antiRepeatFallbackUsed: true };
      }

      const sparkGroupContext = buildSparkGroupContext({
        payloadExtras,
        activeResolvedMode: responseMode,
        userText,
        targetGender,
        relationshipType,
        requestId,
      });

      if (responseMode === 'sparks' && normalizedOptions.length > 0) {
        normalizedOptions = normalizedOptions.map((option, index) => ({
          ...option,
          ...sparkGroupContext,
          optionIndex: index,
        }));
      }

      await waitForMinimumVisualDelay(responseVisualStartedAt, getMinimumVisualDelayMs({ mode: responseMode, isSparksRequest }));
      if (!isRequestStillActive()) return;

      const rawAssistantContent = data?.message || data?.reply || '';
      const cleanAssistantIntro =
        responseMode === 'sparks' && normalizedOptions.length > 0
          ? stripCopyableOptionsFromAssistantText(rawAssistantContent)
          : rawAssistantContent;
      const insightPayload =
        responseMode === 'insight'
          ? normalizeInsightPayload(data, rawAssistantContent, {
              ...payloadExtras,
              currentUserText: userText,
              originalUserMessage: payloadExtras.originalUserMessage || userText,
              insightContextState,
              insightHasContext: insightContextState === 'with_context',
              imageBase64: safeImageBase64,
              imageUrl: imageData?.imageUrl || '',
            })
          : null;
      const shouldUseTopicGuidanceIntro =
        responseMode === 'sparks' &&
        normalizedOptions.length > 0 &&
        isSparksTopicGuidanceQuestion(userText);
      const sparksAssistantIntro =
        responseMode === 'sparks' && normalizedOptions.length > 0
          ? buildSparksAssistantIntro({
              userText,
              payloadExtras,
              customContextText,
              hasMemory: Boolean(
                shouldUseSelectedMemory ||
                  selectedMemoryText ||
                  data?.memoryUsed ||
                  data?.memoryLabel
              ),
            })
          : '';
      const validatedAssistantIntro = responseMode === 'sparks' && normalizedOptions.length > 0
        ? normalizeEmySparksIntro(cleanAssistantIntro)
        : cleanAssistantIntro;
      const isRefinementResponse = Boolean(
        payloadExtras?.action === 'refine_sparks_option' ||
        payloadExtras?.adaptiveAction === 'refine_sparks_option' ||
        payloadExtras?.featureAction === 'refine_sparks_option'
      );
      const savedRefinementIntro =
        isRefinementResponse && responseMode === 'sparks' && normalizedOptions.length > 0
          ? getSavedRefinementReadyMessage(payloadExtras)
          : '';
      const safeContent = looksLikeRawEmyJson(rawAssistantContent)
        ? RAW_EMY_JSON_FALLBACK
        : savedRefinementIntro
          ? savedRefinementIntro
        : shouldUseTopicGuidanceIntro && !validatedAssistantIntro
          ? buildSparksTopicGuidanceIntro(userText)
        : insightPayload
          ? insightPayload.content
        : normalizedOptions.length === 0 && isOptionsHeaderText(cleanAssistantIntro)
          ? 'Me conta um pouco mais para eu te ajudar melhor.'
          : validatedAssistantIntro || sparksAssistantIntro || (normalizedOptions.length > 0 ? 'Escolhe a que combina mais:' : 'Aqui vai.');
      const assistantMessageId = createLocalMessageId('assistant');
      const emyMessage = { id: assistantMessageId, sourceUserMessageId: userMessage.id, role: 'assistant', content: safeContent, behavior: looksLikeRawEmyJson(rawAssistantContent) ? null : normalizeEmyBehavior(data?.behavior), conversationTitle: data?.conversationTitle || data?.title || null, options: normalizedOptions, insightActions: insightPayload?.actions || [], insightDetails: insightPayload?.details || '', insightContextState: insightPayload?.contextState || '', insightHasContext: Boolean(insightPayload?.hasContext), insightResponseCategory: insightPayload?.category || '', concreteInsightContext: payloadExtras.concreteInsightContext || '', originalUserMessage: responseMode === 'insight' ? payloadExtras.originalUserMessage || userText : userText, previousInsightText: responseMode === 'insight' ? rawAssistantContent : '', timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: responseMode, featureAction: payloadExtras?.featureAction || data?.featureAction || null, featureLabel: payloadExtras?.situationLabel || payloadExtras?.featureLabel || sparkGroupContext.actionLabel || null, sparkContext: sparkGroupContext, ...sparkGroupContext, memorySystemVersion: data?.memorySystemVersion || null, memoryContextV2: data?.memoryContextV2 || null, learningProposal: data?.learningProposal || null, memoryCommand: Boolean(data?.memoryCommand), memorySaved: Boolean(data?.memorySaved), memoryUsed: Boolean(data?.memoryUsed), memoryLabel: data?.memoryLabel || null, memoryPlan: data?.memoryPlan || null, memory: data?.memory || null, adaptiveSparks: Boolean(data?.adaptiveSparks), memoryNeedsDetail: Boolean(data?.memoryNeedsDetail), detailQuestion: data?.detailQuestion || null, pendingMemoryDetail: data?.pendingMemoryDetail || null, ownerUserId: currentUser.id };
      emyMessage.sparkContext = { ...emyMessage.sparkContext, memoryPolicy: data?.memoryContextV2?.policy || sparksMemoryPolicy.memoryPolicy };
      if (data?.memorySaved || data?.learningProposal) window.dispatchEvent(new CustomEvent('emy:memories-updated', { detail: { userId: currentUser.id } }));
      const finalMessages = [...newMessages, emyMessage];
      const isMemoryCommand = Boolean(data?.memoryCommand);
      const isAdaptiveDetailQuestion = Boolean(data?.adaptiveSparks && data?.memoryNeedsDetail && data?.pendingMemoryDetail);

      if (isAdaptiveDetailQuestion) { setPendingMemoryDetail(data.pendingMemoryDetail); setEmyMode('sparks'); setSparksSessionActive(false); setSparksInputActive(true); setActiveMode(null); } else if (data?.adaptiveSparks) { setPendingMemoryDetail(null); }
      if (isMemoryCommand) {
        setPendingMemoryDetail(null);
        setSparksSessionActive(false);
        setSparksInputActive(false);
        setActiveMode(null);
        refreshAdaptiveSparksSuggestions({ force: true });
      } else if (!isAdaptiveDetailQuestion && responseMode === 'sparks') {
        setEmyMode('sparks');
        setSparksSessionActive(true);
        if (isManualSparksTextRequest) {
          setSparksInputActive(true);
        } else {
          setSparksInputActive(false);
          setChatInputResetKey((prev) => prev + 1);
        }
      }
      if (!isRequestStillActive()) return;

      setMessages(finalMessages);
      startAutoScroll();

      // Surfaces such as the desktop mascot need the answer as soon as it is
      // visible in chat. Persistence/title/cache work below must not keep them
      // stuck in "processing" after the assistant message already exists.
      if (typeof extraOptions?.onAssistantReady === 'function') {
        try {
          const readyResult = extraOptions.onAssistantReady({
            userMessage,
            assistantMessage: emyMessage,
            finalMessages,
            mode: responseMode,
          });
          Promise.resolve(readyResult).catch(() => {});
        } catch {}
      }

      // The assistant answer already exists at this point. For surfaces that
      // explicitly opt in (desktop mascot), release the generation lock now so
      // the next turn can start while persistence/cache work continues.
      if (extraOptions?.releaseOnAssistantReady) {
        releaseRequest();
      }

      const usage = data?.usage && typeof data.usage === 'object' ? data.usage : {};
      const updatedLocalUser = applyLocalDevPlanOverride(buildUserFromUsage(updatedUser, usage));
      if (!isRequestStillActive()) return;

      setUser((prev) => ({ ...prev, ...updatedLocalUser }));
      window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: updatedLocalUser }));
      if (typeof triggerLimitHint === 'function') {
        const plan = String(updatedLocalUser?.plan || 'free').toLowerCase();
        const dailyLimit = typeof getDailyLimit === 'function' ? Number(getDailyLimit(plan)) : 0;
        const messagesToday = Number(updatedLocalUser?.messages_today || 0);
        const remainingMessages = dailyLimit > 0 ? Math.max(0, dailyLimit - messagesToday) : Infinity;

        if (plan !== 'deluxe' && remainingMessages <= 3) {
          triggerLimitHint(remainingMessages);
        }
      }

      if (!isRequestStillActive()) return;

      const saveData = buildConversationPayload({ finalMessages, emyMessage, userText, currentUser });
      const currentTitleBeforeSave = String(currentTitle || '').trim();
      const shouldUpdateVisibleTitle = Boolean(saveData.title) && !isGenericAutomaticTitle(saveData.title) && (!currentTitleBeforeSave || isGenericAutomaticTitle(currentTitleBeforeSave)) && saveData.title !== currentTitleBeforeSave;
      if (shouldUpdateVisibleTitle) { setCurrentTitle(saveData.title); showConversationTitleToast(currentTitleBeforeSave ? 'Conversa renomeada' : 'Conversa nomeada', saveData.title); }

      if (currentConvIdState) { saveMutation.mutate({ id: currentConvIdState, data: saveData }); }
      else {
        const created = await emyApi.entities.Conversation.create(saveData);
        const createdConversation = { ...created, ...saveData, id: created?.id };
        setCurrentConvId(created?.id);
        loadedConvIdRef.current = created?.id;
        queryClient.setQueryData(['conversations', currentUser?.id], (old = []) => [createdConversation, ...(Array.isArray(old) ? old : [])]);
        await queryClient.invalidateQueries({ queryKey: ['conversations', currentUser?.id] });
      }

      return {
        userMessage,
        assistantMessage: emyMessage,
        finalMessages,
        mode: responseMode,
      };
    } catch (err) {
      if (!isRequestStillActive()) return;

      const shouldUseLocalDevSparksFallback =
        isLocalDevPlanOverrideActive() &&
        shouldGenerateSparksOptions;

      if (isLimitError(err) && !shouldUseLocalDevSparksFallback) {
        const usage = getUsageFromError(err);
        const updatedLocalUser = applyLocalDevPlanOverride(buildUserFromUsage(updatedUser || user, usage));

        setUser((prev) => ({ ...prev, ...updatedLocalUser }));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: updatedLocalUser }));
        }

        const errorPlan = String(updatedLocalUser?.plan || 'free').toLowerCase();
        const errorDailyLimit = typeof getDailyLimit === 'function' ? Number(getDailyLimit(errorPlan)) : 0;
        const errorMessagesToday = Number(updatedLocalUser?.messages_today || updatedLocalUser?.messagesToday || 0);
        const errorCredits = Number(updatedLocalUser?.credits || 0);
        const trulyOutOfUsage =
          errorPlan !== 'deluxe' &&
          errorDailyLimit > 0 &&
          errorMessagesToday >= errorDailyLimit &&
          errorCredits <= 0;

        pendingCreditMessageRef.current = null;
        if (trulyOutOfUsage) setLimitModalOpen(true);
        return {
          userMessage,
          assistantMessage: fallbackEmyMessage,
          finalMessages,
          mode: 'sparks',
          fallbackUsed: true,
        };
      }
      const errorType = classifyEmyError(err);
      logChatSendFailure({
        mode: activeResolvedMode || emyMode,
        requestId,
        errorType,
        error: err,
      });

      if ((ENABLE_UNCHARGED_FRONTEND_SPARKS_FALLBACK || shouldUseLocalDevSparksFallback) && shouldGenerateSparksOptions) {
        const planForOptions = String(updatedUser?.plan || 'free').toLowerCase();
        const maxOptions = planForOptions === 'free' ? 3 : 4;
        const fallbackConversationHistory = buildRecentConversationForEmy(messages);
        const fallbackCurrentCounterpartMessage = extractCounterpartMessageFromText(userText);
        const fallbackLatestCounterpartMessage = getLatestCounterpartMessage(messages, userText);
        const fallbackRootAction = inferRootActionFromText(firstText(
          payloadExtras.rootActionType,
          payloadExtras.originalActionType,
          payloadExtras.actionType,
          payloadExtras.quickActionId,
          payloadExtras.quickActionLabel,
          payloadExtras.prompt,
          payloadExtras.message,
          userText
        ));
        const fallbackRootActionType = firstText(payloadExtras.rootActionType, payloadExtras.originalActionType, payloadExtras.actionType, payloadExtras.quickActionId, fallbackRootAction.type);
        const fallbackRootActionLabel = firstText(payloadExtras.rootActionLabel, payloadExtras.originalActionLabel, payloadExtras.actionLabel, payloadExtras.quickActionLabel, fallbackRootAction.label);
        const fallbackCustomContextText = firstText(
          payloadExtras?.customContext,
          payloadExtras?.contextText,
          payloadExtras?.manualContext,
          payloadExtras?.temporaryContext,
          payloadExtras?.extraContext,
          payloadExtras?.context
        );
        const fallbackOptions = buildFrontendSparkFallbackOptions(fallbackCustomContextText || payloadExtras?.prompt || payloadExtras?.baseMessage || payloadExtras?.quickActionLabel || userText || 'começar assunto', {
          amount: maxOptions,
          seed: `${Date.now()}-${requestId}`,
          latestCounterpartMessage: fallbackLatestCounterpartMessage,
          currentCounterpartMessage: fallbackCurrentCounterpartMessage,
          conversationHistory: fallbackConversationHistory,
          recentMessages: fallbackConversationHistory,
          selectedOptionText: firstText(payloadExtras.selectedOptionText, payloadExtras.selectedMessage, payloadExtras.baseMessage),
          lastFocusedOptionText: firstText(payloadExtras.lastFocusedOptionText, payloadExtras.focusedOptionText, payloadExtras.selectedOptionText, payloadExtras.selectedMessage),
          followUpIntent: payloadExtras.followUpIntent,
          rootActionType: fallbackRootActionType,
          rootActionLabel: fallbackRootActionLabel,
          memoryContext: shouldUseSelectedMemory ? selectedMemoryText : '',
          selectedMemoryText: shouldUseSelectedMemory ? selectedMemoryText : '',
          selectedMemory: selectedMemoryRecord,
          selectedMemories: selectedMemoryRecord ? [selectedMemoryRecord] : [],
          customContext: fallbackCustomContextText,
          contextText: fallbackCustomContextText,
          manualContext: fallbackCustomContextText,
          withoutContext: isWithoutContextRequest,
          noCustomContext: isWithoutContextRequest,
          noUserContext: isWithoutContextRequest,
          sparkPreferences: activeSparkPreferences,
          avoidOptions: flattenOptionSets(getRecentGeneratedOptionSets(messages)),
        }).slice(0, maxOptions);
        await waitForMinimumVisualDelay(responseVisualStartedAt, getMinimumVisualDelayMs({ mode: 'sparks', isSparksRequest: true }));
        if (!isRequestStillActive()) return;

        const sparkGroupContext = buildSparkGroupContext({
          payloadExtras,
          activeResolvedMode: 'sparks',
          userText,
          targetGender,
          relationshipType,
          requestId,
        });
        const safeFallbackOptions = filterWithoutContextOptions(fallbackOptions, isWithoutContextRequest);
        const fallbackEmyMessage = { role: 'assistant', content: safeFallbackOptions.length > 0 ? 'Separei algumas opções para você.' : getSafeChatErrorMessage({ mode: 'sparks', errorType }), options: sanitizeOptionTags(sanitizeSparkOptions(safeFallbackOptions, activePersonalization), fallbackRootActionType || payloadExtras?.rootActionType || payloadExtras?.actionType || payloadExtras?.quickActionLabel || userText).map((option, index) => ({ ...option, ...sparkGroupContext, optionIndex: index })), timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: 'sparks', sparkContext: sparkGroupContext, ...sparkGroupContext, fallbackUsed: true, fallbackReason: errorType, ownerUserId: currentUser.id };
        const finalMessages = [...newMessages, fallbackEmyMessage];
        if (!isRequestStillActive()) return;

        setMessages(finalMessages); setEmyMode('sparks'); setSparksSessionActive(true); setSparksInputActive(false); setChatInputResetKey((prev) => prev + 1); startAutoScroll();
        try {
          if (!isRequestStillActive()) return;

      const saveData = buildConversationPayload({ finalMessages, emyMessage: fallbackEmyMessage, userText, currentUser });
          if (currentConvIdState) { saveMutation.mutate({ id: currentConvIdState, data: saveData }); }
          else {
            const created = await emyApi.entities.Conversation.create(saveData);
            setCurrentConvId(created?.id); loadedConvIdRef.current = created?.id;
            queryClient.setQueryData(['conversations', currentUser?.id], (old = []) => [{ ...created, ...saveData, id: created?.id }, ...(Array.isArray(old) ? old : [])]);
          }
        } catch (saveFallbackErr) { console.error('[Sparks fallback] erro ao salvar conversa:', saveFallbackErr); }
        return;
      }
      if (!isRequestStillActive()) return;

      await waitForMinimumVisualDelay(responseVisualStartedAt, getMinimumVisualDelayMs({ mode: emyMode, isSparksRequest: false }));
      if (!isRequestStillActive()) return;

      const fallbackMode = activeResolvedMode || emyMode;
      const safeFallbackContent = getSafeChatErrorMessage({
        mode: fallbackMode,
        errorType,
        hasImage: Boolean(imageData || safeImageBase64),
      });
      const fallbackAssistantMessage =
        fallbackMode === 'insight'
          ? {
              role: 'assistant',
              content: safeFallbackContent,
              options: [],
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              mode: 'insight',
              insightContextState: 'without_context',
              insightHasContext: false,
              insightResponseCategory: 'error',
            }
          : {
              role: 'assistant',
              content: safeFallbackContent,
              options: [],
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              mode: emyMode,
            };

      const finalMessages = [...newMessages, fallbackAssistantMessage];
      setMessages(finalMessages);
      return {
        userMessage,
        assistantMessage: fallbackAssistantMessage,
        finalMessages,
        mode: fallbackMode,
        fallbackUsed: true,
      };
    } finally {
      if (isRequestStillActive()) {
        setIsTyping(false);
      }
      if (typeof releaseEmyRequest === 'function') {
        releaseEmyRequest(requestId);
      }
    }
  };
}

