import { emyApi } from '@/api/emyBackendClient';

import { sanitizeOptionTags } from '@/utils/sparkFallbackOptions';
import {
  applySparkPreferencesToText,
  normalizeSparkPreferences,
} from '@/utils/sparkPreferences';

const isLimitError = (err) => {
  const s = err?.response?.status ?? err?.status ?? 0, d = err?.response?.data ?? err?.data ?? {}, m = String(err?.message ?? ''), dd = String(d?.details ?? '');
  return [402,429].includes(s) || [d?.error, m, dd].some(v => String(v||'').toLowerCase().includes('limit') || [402,429].some(n => String(v||'').includes(n)));
};
const getErrorDetail = (err) => { const d = err?.response?.data ?? err?.data ?? {}; return d?.details || d?.message || d?.error || err?.message || 'Erro desconhecido'; };
const RAW_EMY_JSON_FALLBACK = 'Não consegui organizar essa resposta. Tenta gerar de novo.';
const MESSAGE_STARTER_FALLBACK_TEXTS = [
  'Oi, tava pensando em você e quis puxar assunto.',
  'Me conta uma coisa: como foi seu dia?',
  'Queria te mandar uma mensagem sem parecer aleatório, então aqui estou.',
  'Você apareceu na minha cabeça agora, aí resolvi mandar mensagem.',
  'Tava querendo conversar contigo. Tem um tempinho?',
];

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

function isTinyAccidentalInput(value = '', imageData = null, payloadExtras = {}) {
  if (imageData?.imageBase64 || imageData?.imageUrl) return false;

  const hasStructuredIntent = [
    payloadExtras?.internalPrompt,
    payloadExtras?.prompt,
    payloadExtras?.actionId,
    payloadExtras?.quickActionId,
    payloadExtras?.featureAction,
    payloadExtras?.adaptiveAction,
    payloadExtras?.action,
    payloadExtras?.source,
  ].some(Boolean);

  if (hasStructuredIntent) return false;

  const text = String(value || '').trim().replace(/\s+/g, '');
  if (!text) return false;

  if (/^[\p{L}\p{N}?!.,]$/u.test(text)) return true;
  if (/^[?!.,;:]+$/u.test(text) && text.length <= 3) return true;

  return Array.from(text).length <= 2 && !/[\p{L}\p{N}]/u.test(text);
}

function buildTinyAccidentalReply(value = '') {
  const text = String(value || '').trim();
  const normalized = text.replace(/\s+/g, '');
  const looksLikeSingleLetter = /^[\p{L}\p{N}]$/u.test(normalized);
  const looksLikeSymbolOnly = !looksLikeSingleLetter;

  if (looksLikeSymbolOnly) {
    const symbolReplies = [
      'Me manda um pouco mais de contexto para eu te ajudar melhor.',
      'Me conta rapidinho: vc quer puxar assunto, responder alguém ou melhorar uma mensagem?',
      'Escolhe uma direção para eu te ajudar melhor: puxar assunto, responder ou melhorar texto?',
    ];

    const symbolSeed = text
      .split('')
      .reduce((hash, char) => hash + char.charCodeAt(0), 0);

    return symbolReplies[Math.abs(symbolSeed) % symbolReplies.length];
  }

  const replies = [
    'Oii, acho que veio só uma letra. O que vc queria me contar?',
    'Oii, não entendi. Me manda um pouco mais de contexto?',
    'Oii, vc digitou errado ou era só isso mesmo?',
  ];

  const seed = text
    .split('')
    .reduce((hash, char) => hash + char.charCodeAt(0), 0);

  return replies[Math.abs(seed) % replies.length];
}

function isShortGreetingInput(value = '', imageData = null, payloadExtras = {}) {
  if (imageData?.imageBase64 || imageData?.imageUrl) return false;

  const hasStructuredIntent = [
    payloadExtras?.internalPrompt,
    payloadExtras?.prompt,
    payloadExtras?.actionId,
    payloadExtras?.quickActionId,
    payloadExtras?.featureAction,
    payloadExtras?.adaptiveAction,
    payloadExtras?.action,
    payloadExtras?.source,
  ].some(Boolean);

  if (hasStructuredIntent) return false;

  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return false;

  const shortGreetings = new Set([
    'oi',
    'oii',
    'oiii',
    'ola',
    'opa',
    'e ai',
    'eai',
    'fala',
    'salve',
    'bom dia',
    'boa tarde',
    'boa noite',
    'tudo bem',
    'td bem',
    'tudo bom',
    'td bom',
    'como voce esta',
    'como vc esta',
    'como voce ta',
    'como vc ta',
  ]);

  return shortGreetings.has(text);
}

function buildShortGreetingReply(value = '') {
  const text = String(value || '').trim();
  const replies = [
    'Oii! Estou pronta pra te ajudar. Me conta: você quer responder alguém, puxar assunto ou melhorar uma mensagem?',
    'Tudo sim. Me conta o que você precisa resolver agora.',
    'Bom dia! Quer ajuda para mandar uma mensagem, responder alguém ou começar uma conversa?',
  ];

  const seed = text
    .split('')
    .reduce((hash, char) => hash + char.charCodeAt(0), 0);

  return replies[Math.abs(seed) % replies.length];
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

function getModeExplanationResponse(value = '', currentMode = '') {
  const text = normalizeIntentText(value);

  if (/\b(qual|que)\s+modo\b.*\b(usar|escolher|devo|melhor)\b/.test(text)) {
    return [
      'Depende do que você quer passar:',
      '',
      '- Quer segurança? Usa Neutro.',
      '- Quer parecer espontâneo? Usa Natural.',
      '- Quer puxar assunto leve? Usa Engraçado.',
      '- Quer ir direto ao ponto? Usa Direto.',
      '- Quer ser mais doce? Usa Carinhoso.',
      '- Quer flertar ou passar confiança? Usa Ousado.',
      '',
      'Se você me contar a situação, eu escolho o melhor modo pra você.',
    ].join('\n');
  }

  if (/\bsparks\b/.test(text)) {
    return 'A Emy Sparks cria opções prontas para você escolher, copiar ou ajustar o tom. Ela é boa quando você quer mandar uma mensagem para alguém, continuar uma conversa, puxar assunto ou testar jeitos diferentes de responder.';
  }

  if (/\bmind\b/.test(text)) {
    return 'A Emy Mind é mais reflexiva. Ela ajuda quando você precisa entender melhor a situação, organizar o que está sentindo e pensar no melhor caminho antes de mandar qualquer mensagem.';
  }

  if (/\binsight\b/.test(text)) {
    return 'A Emy Insight analisa sinais, contexto e intenção. Ela é boa quando você quer entender o que a outra pessoa quis dizer, se existe interesse ou qual próximo passo faz mais sentido.';
  }

  if (/\bneutro\b/.test(text)) {
    return 'O modo Neutro cria respostas equilibradas: nem frias, nem exageradas. É o melhor quando você quer uma mensagem segura, natural e que funcione em quase qualquer situação.';
  }

  if (/\bousad[oa]\b/.test(text)) {
    return 'O modo Ousado deixa a mensagem mais confiante e provocante, mas sem passar do ponto. É bom para flerte leve ou quando você quer demonstrar atitude.';
  }

  if (/\bcarinhos[oa]\b/.test(text)) {
    return 'O modo Carinhoso deixa a mensagem mais doce, acolhedora e próxima. É bom quando você quer demonstrar cuidado sem parecer exagerado.';
  }

  if (/\bdireto\b/.test(text)) {
    return 'O modo Direto vai ao ponto. Ele cria respostas mais curtas e claras, boas para quando você não quer enrolar.';
  }

  if (/\bengracad[oa]\b/.test(text)) {
    return 'O modo Engraçado tenta deixar a conversa mais leve, divertida e menos travada. É bom para puxar assunto ou quebrar o gelo.';
  }

  if (/\bnatural\b/.test(text)) {
    return 'O modo Natural deixa a mensagem com cara de conversa real, como se você tivesse escrito no WhatsApp sem parecer robótico.';
  }

  if (/\b(esse|este|atual)\s+modo\b/.test(text)) {
    if (currentMode === 'mind') {
      return 'A Emy Mind é mais reflexiva. Ela ajuda quando você precisa entender melhor a situação, organizar o que está sentindo e pensar no melhor caminho antes de mandar qualquer mensagem.';
    }
    if (currentMode === 'insight') {
      return 'A Emy Insight analisa sinais, contexto e intenção. Ela é boa quando você quer entender o que a outra pessoa quis dizer, se existe interesse ou qual próximo passo faz mais sentido.';
    }
    if (currentMode === 'sparks') {
      return 'A Emy Sparks cria opções prontas para você escolher, copiar ou ajustar o tom. Ela é boa quando você quer mandar uma mensagem para alguém, continuar uma conversa, puxar assunto ou testar jeitos diferentes de responder.';
    }
  }

  return [
    'Os modos mudam o tom da mensagem que eu vou criar pra você.',
    '',
    'Neutro: bom quando você quer uma resposta segura, equilibrada e sem exagero.',
    'Natural: bom quando quer parecer mais espontâneo, como uma conversa real.',
    'Engraçado: bom para deixar o clima mais leve e puxar assunto sem pressão.',
    'Direto: bom quando você quer responder sem enrolar.',
    'Carinhoso: bom quando quer soar mais doce, atencioso ou próximo.',
    'Ousado: bom quando quer mais confiança, provocação leve ou flerte.',
    '',
    'Na dúvida, usa Neutro. Se quiser soar mais humano e casual, usa Natural.',
  ].join('\n');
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

function sanitizeSparkOptions(options = [], personalization = null) {
  return (Array.isArray(options) ? options : [])
    .map((option) => ({
      ...(option && typeof option === 'object' ? option : {}),
      text: sanitizeSparkOptionText(getOptionText(option), personalization),
    }))
    .filter((option) => option.text);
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

  if (source.includes('soft_flirt') || source.includes('light_flirt') || source.includes('flertar_leve') || source.includes('flerte leve')) {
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
    const forceUseCredits = Boolean(extraOptions.forceUseCredits);
    const payloadExtras = extraOptions.payloadExtras || {};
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
    const intentDoesNotConsumeCredit = [
      'needs_external_context',
      'greeting',
      'mode_explanation',
    ].includes(emyIntentClassification.type);

    const isLocalMemoryCommand = isMemoryCommandText(userText);
    const today = getLocalDateKey(new Date());
    const resetAt = new Date().toISOString();
    const lastReset = getLocalDateKey(currentUser.last_reset_at);
    let messagesUsed = Number(currentUser.messages_today || 0);
    let updatedUser = { ...currentUser };

    if (lastReset !== today) {
      try {
        await emyApi.auth.updateMe({ messages_today: 0, last_reset_at: resetAt });
        updatedUser = { ...updatedUser, messages_today: 0, last_reset_at: resetAt };
        messagesUsed = 0;
        setUser(updatedUser);
        window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: { ...updatedUser, messages_today: 0, last_reset_at: resetAt } }));
      } catch (resetErr) { console.error('[Home] erro ao resetar contador diário:', resetErr); }
    }

    if (!isRequestStillActive()) { releaseRequest(); return; }

    let creditsToConsume = 0;
    if (updatedUser.plan === 'free') creditsToConsume = (messagesUsed >= 10 || forceUseCredits) ? 1 : 0;
    else if (updatedUser.plan === 'premium') creditsToConsume = 1;
    else if (updatedUser.plan === 'deluxe') creditsToConsume = 0;
    if (isLocalMemoryCommand) creditsToConsume = 0;
    if (intentDoesNotConsumeCredit) creditsToConsume = 0;
    if (!isLocalMemoryCommand && updatedUser.plan === 'free' && creditsToConsume > 0) triggerLimitHint();
    if (!isLocalMemoryCommand && creditsToConsume > 0 && Number(updatedUser.credits || 0) <= 0) { releaseRequest(); setLimitModalOpen(true); return; }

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
      const isTinyInputFallback = isTinyAccidentalInput(userText, imageData, payloadExtras);
      const isGreetingFallback =
        emyIntentClassification.type === 'greeting' ||
        isShortGreetingInput(userText, imageData, payloadExtras);
      const isModeExplanationFallback = emyIntentClassification.type === 'mode_explanation';
      const localTextFallback = isTinyInputFallback
        ? buildTinyAccidentalReply(userText)
        : isModeExplanationFallback
          ? getModeExplanationResponse(userText, activeResolvedMode)
          : isGreetingFallback
            ? buildShortGreetingReply(userText)
            : '';
      const shouldUseSimpleTextFallback = Boolean(localTextFallback);

      if (shouldUseSimpleTextFallback) {
        await waitForMinimumVisualDelay(responseVisualStartedAt, 450);
        if (!isRequestStillActive()) return;

        const emyMessage = {
          role: 'assistant',
          content: localTextFallback,
          options: [],
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          mode: activeResolvedMode,
          ownerUserId: currentUser.id,
          tinyInputFallback: isTinyInputFallback,
          shortGreetingFallback: isGreetingFallback,
          modeExplanationFallback: isModeExplanationFallback,
        };
        const finalMessages = [...newMessages, emyMessage];
        setMessages(finalMessages);
        startAutoScroll();

        const newMessagesCount = isLocalMemoryCommand || intentDoesNotConsumeCredit ? messagesUsed : messagesUsed + 1;
        const finalCredits = Number(updatedUser.credits || 0);
        await emyApi.auth.updateMe({
          messages_today: newMessagesCount,
          credits: finalCredits,
        });
        if (!isRequestStillActive()) return;

        const updatedLocalUser = {
          ...updatedUser,
          messages_today: newMessagesCount,
          credits: finalCredits,
        };
        setUser((prev) => ({ ...prev, ...updatedLocalUser }));
        window.dispatchEvent(
          new CustomEvent('emy:user-updated', {
            detail: {
              ...updatedLocalUser,
              messages_today: newMessagesCount,
              credits: finalCredits,
            },
          })
        );

        if (!isRequestStillActive()) return;

        const saveData = buildConversationPayload({
          finalMessages,
          emyMessage,
          userText,
          currentUser,
        });

        if (currentConvIdState) {
          saveMutation.mutate({ id: currentConvIdState, data: saveData });
        } else {
          const created = await emyApi.entities.Conversation.create(saveData);
          const createdConversation = { ...created, ...saveData, id: created?.id };
          setCurrentConvId(created?.id);
          loadedConvIdRef.current = created?.id;
          queryClient.setQueryData(
            ['conversations', currentUser?.id],
            (old = []) => [
              createdConversation,
              ...(Array.isArray(old) ? old : []),
            ]
          );
          await queryClient.invalidateQueries({
            queryKey: ['conversations', currentUser?.id],
          });
        }

        return;
      }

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
        userId: currentUser.id,
        message: payloadExtras.message || payloadExtras.internalPrompt || userText,
        mode: activeResolvedMode,
        targetGender,
        relationshipType,
        relationship_type: relationshipType,
        targetRelationship: relationshipType,
        plan: updatedUser.plan || 'free',
        usingCredits: creditsToConsume > 0,
        intentType: emyIntentClassification.type,
        intentContext: emyIntentClassification.context,
        intentReason: emyIntentClassification.reason,
        shouldGenerateOptions: shouldGenerateSparksOptions,
        needsExternalContext: emyIntentClassification.type === 'needs_external_context',
        noUsageCharge: intentDoesNotConsumeCredit,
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
          if (customContextText) {
            nextOptions = nextOptions.filter((option) => optionMatchesCustomContext(option.text, customContextText));
          }
          nextOptions = filterRepeatedSparkOptions(nextOptions, previousGeneratedOptions);

          if (nextOptions.length < maxOptions) {
            nextOptions = [
              ...nextOptions,
              ...buildNonRepeatingFallbackOptions(getOptionTexts(nextOptions)),
            ];
            nextOptions = sanitizeSparkOptions(nextOptions, activePersonalization);
            if (customContextText) {
              nextOptions = nextOptions.filter((option) => optionMatchesCustomContext(option.text, customContextText));
            }
            nextOptions = filterRepeatedSparkOptions(nextOptions, previousGeneratedOptions);
          }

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
      const safeContent = looksLikeRawEmyJson(rawAssistantContent)
        ? RAW_EMY_JSON_FALLBACK
        : normalizedOptions.length === 0 && isOptionsHeaderText(rawAssistantContent)
          ? 'Me conta um pouco mais para eu te ajudar melhor.'
          : rawAssistantContent || (normalizedOptions.length > 0 ? 'Separei algumas opções para você.' : 'Aqui vai.');
      const emyMessage = { role: 'assistant', content: safeContent, conversationTitle: data?.conversationTitle || data?.title || null, options: normalizedOptions, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: responseMode, featureAction: payloadExtras?.featureAction || data?.featureAction || null, featureLabel: payloadExtras?.situationLabel || payloadExtras?.featureLabel || sparkGroupContext.actionLabel || null, sparkContext: sparkGroupContext, ...sparkGroupContext, memoryCommand: Boolean(data?.memoryCommand), memorySaved: Boolean(data?.memorySaved), memoryUsed: Boolean(data?.memoryUsed), memoryLabel: data?.memoryLabel || null, memoryPlan: data?.memoryPlan || null, memory: data?.memory || null, adaptiveSparks: Boolean(data?.adaptiveSparks), memoryNeedsDetail: Boolean(data?.memoryNeedsDetail), detailQuestion: data?.detailQuestion || null, pendingMemoryDetail: data?.pendingMemoryDetail || null, ownerUserId: currentUser.id };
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

      const supabaseMessagesToday = typeof data?.messagesToday !== 'undefined' ? Number(data.messagesToday) : typeof data?.messages_today !== 'undefined' ? Number(data.messages_today) : null;
      const shouldSkipUsageCount = isMemoryCommand || isAdaptiveDetailQuestion || intentDoesNotConsumeCredit;
      const newMessagesCount = shouldSkipUsageCount ? messagesUsed : supabaseMessagesToday !== null && !Number.isNaN(supabaseMessagesToday) ? supabaseMessagesToday : messagesUsed + 1;
      let finalCredits = shouldSkipUsageCount ? Number(updatedUser.credits || 0) : typeof data?.credits !== 'undefined' ? Number(data.credits) : creditsToConsume > 0 ? Math.max(0, Number(updatedUser.credits || 0) - creditsToConsume) : Number(updatedUser.credits || 0);
      if (!isRequestStillActive()) return;

      await emyApi.auth.updateMe({ messages_today: newMessagesCount, credits: finalCredits });
      if (!isRequestStillActive()) return;
      const updatedLocalUser = { ...updatedUser, messages_today: newMessagesCount, credits: finalCredits };
      setUser((prev) => ({ ...prev, ...updatedLocalUser }));
      window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: { ...updatedLocalUser, messages_today: newMessagesCount, credits: finalCredits } }));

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
        const avail = Number(updatedUser?.credits ?? currentUser?.credits ?? user?.credits ?? 0);
        pendingCreditMessageRef.current = (!forceUseCredits && avail > 0 && !isLocalMemoryCommand) ? { userText, imageData, extraOptions: { ...extraOptions, forceUseCredits: true } } : null;
        setLimitModalOpen(true);
        return;
      }
      const errorDetail = getErrorDetail(err);
      if (shouldGenerateSparksOptions) {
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
        const fallbackEmyMessage = { role: 'assistant', content: fallbackOptions.length > 0 ? 'Separei algumas opções para você.' : 'Não consegui gerar opções agora. Tenta de novo em alguns segundos.', options: sanitizeOptionTags(sanitizeSparkOptions(fallbackOptions, activePersonalization), fallbackRootActionType || payloadExtras?.rootActionType || payloadExtras?.actionType || payloadExtras?.quickActionLabel || userText).map((option, index) => ({ ...option, ...sparkGroupContext, optionIndex: index })), timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: 'sparks', sparkContext: sparkGroupContext, ...sparkGroupContext, fallbackUsed: true, fallbackReason: errorDetail, ownerUserId: currentUser.id };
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






