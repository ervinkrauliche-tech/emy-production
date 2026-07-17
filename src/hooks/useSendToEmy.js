import { emyApi } from '@/api/emyBackendClient';

import { createEmyRequestId } from '@/utils/emyRequestId';
import { sanitizeOptionTags } from '@/utils/sparkFallbackOptions';
import {
  applySparkPreferencesToText,
  normalizeSparkPreferences,
} from '@/utils/sparkPreferences';

const isLimitError = (err) => {
  const s = err?.response?.status ?? err?.status ?? 0, d = err?.response?.data ?? err?.data ?? {}, m = String(err?.message ?? ''), dd = String(d?.details ?? '');
  return [402,429].includes(s) || [d?.error, m, dd].some(v => String(v||'').toLowerCase().includes('limit') || [402,429].some(n => String(v||'').includes(String(n))));
};
const getErrorDetail = (err) => { const d = err?.response?.data ?? err?.data ?? {}; return d?.details || d?.message || d?.error || err?.message || 'Erro desconhecido'; };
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
  next_step: {
    id: 'next_step',
    label: 'Próximo passo',
    prompt: 'Diga o próximo passo mais seguro e natural. Seja curto e prático.',
    mode: 'insight',
  },
  ideal_message: {
    id: 'ideal_message',
    label: 'Mensagem ideal',
    prompt: 'Crie mensagens curtas e naturais para responder essa situação.',
    mode: 'sparks',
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
  if (text.includes('meaning') || text.includes('significa') || text.includes('interpret')) return 'meaning';
  if (text.includes('next') || text.includes('proximo') || text.includes('passo')) return 'next_step';
  if (text.includes('ideal') || text.includes('mensagem') || text.includes('responder agora')) return 'ideal_message';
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
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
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

function buildInsightActions(actionId = '', hasDetails = false, rawActions = []) {
  const normalizedRaw = Array.isArray(rawActions)
    ? rawActions
        .map((action) => {
          const id = normalizeInsightActionId(action?.id || action?.action || action?.label);
          const definition = getInsightActionDefinition(id);
          if (!definition) return null;

          return {
            ...definition,
            ...action,
            id: definition.id,
            label: action?.label || definition.label,
            prompt: action?.prompt || definition.prompt,
            mode: action?.mode || definition.mode,
          };
        })
        .filter(Boolean)
    : [];

  if (normalizedRaw.length > 0) {
    return normalizedRaw.slice(0, 5);
  }

  let ids = ['signals', 'meaning', 'next_step', 'ideal_message'];

  if (actionId === 'signals') ids = ['next_step', 'ideal_message', 'risk'];
  else if (actionId === 'meaning') ids = ['signals', 'next_step', 'ideal_message'];
  else if (actionId === 'next_step') ids = ['ideal_message', 'softer', 'bolder'];
  else if (actionId === 'risk') ids = ['signals', 'next_step', 'ideal_message'];
  else if (actionId === 'details') ids = ['signals', 'next_step', 'ideal_message'];

  if (hasDetails && !ids.includes('details') && actionId !== 'details') {
    ids.push('details');
  }

  return ids
    .map(getInsightActionDefinition)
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
  const compact = compactInsightText(rawAssistantContent, actionId);
  const insightActions = buildInsightActions(
    actionId,
    Boolean(compact.details),
    rawData?.insightActions || rawData?.quickActions
  );

  return {
    content: compact.content || rawAssistantContent,
    details: compact.details,
    actions: insightActions,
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
  const value = String(personalization?.emoji || '').toLowerCase();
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

    const isRequestStillActive = () => {
      return typeof isEmyRequestActive !== 'function' || isEmyRequestActive(requestId);
    };
    const releaseRequest = () => {
      if (typeof releaseEmyRequest === 'function') releaseEmyRequest(requestId);
    };

    let currentUser;
    try {
      currentUser = await ensureCurrentUser();
    } catch (err) {
      releaseRequest();
      throw err;
    }
    if (!isRequestStillActive()) { releaseRequest(); return; }
    if (!currentUser?.id) { releaseRequest(); alert('Você precisa estar autenticado para enviar mensagens.'); return; }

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

    const userMessage = {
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
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsTyping(true);
    const responseVisualStartedAt = Date.now();
    setTimeout(() => scrollToBottom('smooth'), 120);
    if ((overrideMode || emyMode) === 'sparks') { setEmyMode('sparks'); setSparksSessionActive(true); setSparksInputActive(false); }

    const activeResolvedMode = overrideMode || emyMode;

    const isExplicitSparksAction =
      payloadExtras?.adaptiveAction === 'generate_from_quick_action' ||
      payloadExtras?.action === 'generate_from_quick_action' ||
      payloadExtras?.adaptiveAction === 'refine_sparks_option' ||
      payloadExtras?.action === 'refine_sparks_option' ||
      payloadExtras?.featureAction === 'refine_sparks_option' ||
      payloadExtras?.source === 'adaptive_sparks';

    const shouldGenerateSparksOptions =
      Boolean(emyIntentClassification.shouldGenerateOptions) ||
      isExplicitSparksAction ||
      Boolean(payloadExtras?.forceGenerateOptions);
    const isSparksRequest = activeResolvedMode === 'sparks' || isExplicitSparksAction;
    const isManualSparksTextRequest =
      activeResolvedMode === 'sparks' &&
      !isExplicitSparksAction &&
      !payloadExtras?.source &&
      !payloadExtras?.featureAction &&
      !payloadExtras?.quickActionId &&
      !payloadExtras?.actionId &&
      !payloadExtras?.actionType;

    const activeSparkPreferences = normalizeSparkPreferences(
      payloadExtras.sparkPreferences || emyPersonalization?.sparkPreferences
    );
    const activePersonalization =
      payloadExtras.emyPersonalization && typeof payloadExtras.emyPersonalization === 'object'
        ? payloadExtras.emyPersonalization
        : payloadExtras.personalization && typeof payloadExtras.personalization === 'object'
          ? payloadExtras.personalization
          : emyPersonalization && typeof emyPersonalization === 'object'
            ? emyPersonalization
            : null;
    const activePersonalizationInstructions = firstText(
      payloadExtras.personalizationInstructions,
      activePersonalization?.instructions
    );
    const personalizationPolicy = activePersonalization
      ? {
          emyPersonalization: activePersonalization,
          personalization: activePersonalization,
          personalizationInstructions: activePersonalizationInstructions,
        }
      : activePersonalizationInstructions
        ? { personalizationInstructions: activePersonalizationInstructions }
        : {};
    const sparkPreferencesPolicy = activeResolvedMode === 'sparks' || isSparksRequest
      ? { sparkPreferences: activeSparkPreferences }
      : {};

    const selectedMemoryFromPayload = firstText(
      payloadExtras.memoryContext,
      payloadExtras.selectedMemoryText,
      payloadExtras.sparksMemory,
      typeof payloadExtras.selectedMemory === 'string' ? payloadExtras.selectedMemory : '',
      payloadExtras.selectedMemory?.text,
      payloadExtras.selectedMemory?.memory_text,
      payloadExtras.activeMemory?.text,
      payloadExtras.activeMemory?.memory_text
    );
    const selectedMemoryText = firstText(
      selectedMemoryFromPayload,
      sparksUseMemories ? sparksMemory : ''
    );
    const shouldUseSelectedMemory = Boolean(
      (activeResolvedMode === 'sparks' || isSparksRequest) &&
      sparksUseMemories &&
      selectedMemoryText
    );
    const selectedMemoryRecord = shouldUseSelectedMemory
      ? { text: selectedMemoryText, memory_text: selectedMemoryText }
      : null;
    const sparksMemoryPolicy = activeResolvedMode === 'sparks' || isSparksRequest
      ? {
          memoryMode: shouldUseSelectedMemory ? 'single' : 'none',
          ignoreMemories: !shouldUseSelectedMemory,
          useMemories: shouldUseSelectedMemory,
          memoryEnabled: shouldUseSelectedMemory,
          memoryContext: shouldUseSelectedMemory ? selectedMemoryText : '',
          selectedMemoryText: shouldUseSelectedMemory ? selectedMemoryText : '',
          selectedMemory: selectedMemoryRecord,
          selectedMemories: selectedMemoryRecord ? [selectedMemoryRecord] : [],
          activeMemory: selectedMemoryRecord,
          memoryIds: [],
          memory: shouldUseSelectedMemory ? selectedMemoryText : '',
          sparksMemory: shouldUseSelectedMemory ? selectedMemoryText : '',
        }
      : {};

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
        ...payloadExtras,
        ...personalizationPolicy,
        ...sparkPreferencesPolicy,
        ...sparksMemoryPolicy,
        ...variationContext,
      };

      const parseEmyResponse = (res) => {
        const parsed = normalizeEmyResponsePayload(res.data, activeResolvedMode);
        if (!parsed || (!parsed.message && !parsed.reply && !Array.isArray(parsed.options))) throw new Error('Resposta inválida da Emy');
        return parsed;
      };

      const invokeEmyChat = async (nextPayload) => {
        const res = await emyApi.functions.invoke('emyChat', nextPayload);
        if (!isRequestStillActive()) return null;
        return parseEmyResponse(res);
      };

      const planForOptions = String(updatedUser?.plan || 'free').toLowerCase();
      const maxOptions = planForOptions === 'free' ? 3 : 5;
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
      if (!data || !isRequestStillActive()) return;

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
      const shouldKeepSparksOptions =
        responseMode === 'sparks' &&
        (shouldGenerateSparksOptions || assistantPromisesOptions);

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
          const retryOptions = normalizeResponseOptions(retryData, retryMode);

          if (!areOptionSetsIdentical(retryOptions, lastGeneratedOptions)) {
            data = retryData;
            responseMode = retryMode;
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
          ? normalizeInsightPayload(data, rawAssistantContent, payloadExtras)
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
      const safeContent = looksLikeRawEmyJson(rawAssistantContent)
        ? RAW_EMY_JSON_FALLBACK
        : shouldUseTopicGuidanceIntro
          ? buildSparksTopicGuidanceIntro(userText)
        : insightPayload
          ? insightPayload.content
        : normalizedOptions.length === 0 && isOptionsHeaderText(cleanAssistantIntro)
          ? 'Me conta um pouco mais para eu te ajudar melhor.'
          : sparksAssistantIntro || cleanAssistantIntro || (normalizedOptions.length > 0 ? 'Escolhe a que combina mais:' : 'Aqui vai.');
      const emyMessage = { role: 'assistant', content: safeContent, conversationTitle: data?.conversationTitle || data?.title || null, options: normalizedOptions, insightActions: insightPayload?.actions || [], insightDetails: insightPayload?.details || '', originalUserMessage: userText, previousInsightText: responseMode === 'insight' ? rawAssistantContent : '', timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: responseMode, featureAction: payloadExtras?.featureAction || data?.featureAction || null, featureLabel: payloadExtras?.situationLabel || payloadExtras?.featureLabel || sparkGroupContext.actionLabel || null, sparkContext: sparkGroupContext, ...sparkGroupContext, memoryCommand: Boolean(data?.memoryCommand), memorySaved: Boolean(data?.memorySaved), memoryUsed: Boolean(data?.memoryUsed), memoryLabel: data?.memoryLabel || null, memoryPlan: data?.memoryPlan || null, memory: data?.memory || null, adaptiveSparks: Boolean(data?.adaptiveSparks), memoryNeedsDetail: Boolean(data?.memoryNeedsDetail), detailQuestion: data?.detailQuestion || null, pendingMemoryDetail: data?.pendingMemoryDetail || null, ownerUserId: currentUser.id };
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

      const usage = data?.usage && typeof data.usage === 'object' ? data.usage : {};
      const updatedLocalUser = buildUserFromUsage(updatedUser, usage);
      if (!isRequestStillActive()) return;

      setUser((prev) => ({ ...prev, ...updatedLocalUser }));
      window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: updatedLocalUser }));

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
    } catch (err) {
      if (!isRequestStillActive()) return;

      if (isLimitError(err)) {
        pendingCreditMessageRef.current = null;
        setLimitModalOpen(true);
        return;
      }
      const errorDetail = getErrorDetail(err);
      if (ENABLE_UNCHARGED_FRONTEND_SPARKS_FALLBACK && shouldGenerateSparksOptions) {
        const planForOptions = String(updatedUser?.plan || 'free').toLowerCase();
        const maxOptions = planForOptions === 'free' ? 3 : 5;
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
        const fallbackEmyMessage = { role: 'assistant', content: safeFallbackOptions.length > 0 ? 'Separei algumas opções para você.' : 'Não consegui gerar opções agora. Tenta de novo em alguns segundos.', options: sanitizeOptionTags(sanitizeSparkOptions(safeFallbackOptions, activePersonalization), fallbackRootActionType || payloadExtras?.rootActionType || payloadExtras?.actionType || payloadExtras?.quickActionLabel || userText).map((option, index) => ({ ...option, ...sparkGroupContext, optionIndex: index })), timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: 'sparks', sparkContext: sparkGroupContext, ...sparkGroupContext, fallbackUsed: true, fallbackReason: errorDetail, ownerUserId: currentUser.id };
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

      setMessages([...newMessages, { role: 'assistant', content: `Não consegui responder agora. Detalhe: ${errorDetail}`, options: [], timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: emyMode }]);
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






