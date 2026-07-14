export const DEFAULT_SPARK_PREFERENCES = Object.freeze({
  generalStyle: 'real_whatsapp',
  openingStyle: 'varied',
  responseTone: 'light',
  messageLength: 'short',
  abbreviations: 'light',
  punctuation: 'loose',
  capitalization: 'lowercase',
  avoidQuizQuestions: true,
});

export const SPARK_PREFERENCE_GROUPS = [
  {
    key: 'generalStyle',
    title: 'Estilo da Emy',
    subtitle: 'Personalidade geral das respostas',
    options: [
      { value: 'natural', label: 'Natural', description: 'Simples e espontânea' },
      { value: 'real_whatsapp', label: 'WhatsApp real', description: 'Com cara de conversa de verdade' },
      { value: 'loose', label: 'Leve e solta', description: 'Mais descontraída e casual' },
      { value: 'confident', label: 'Mais confiante', description: 'Segura e com atitude' },
      { value: 'charming', label: 'Mais charmosa', description: 'Charme e flerte sutil' },
    ],
  },
  {
    key: 'openingStyle',
    title: 'Jeito de começar',
    subtitle: 'Como a Emy inicia as mensagens',
    options: [
      { value: 'direct', label: 'Direto', description: 'como vc tá' },
      { value: 'varied', label: 'Variado', description: 'Mistura opa, oii, e aí e fala' },
      { value: 'casual', label: 'Casual', description: 'e aí tudo certo' },
      { value: 'hook', label: 'Puxador de assunto', description: 'Começa com um gancho natural' },
    ],
  },
  {
    key: 'responseTone',
    title: 'Tom das respostas',
    subtitle: 'Energia e clima da mensagem',
    options: [
      { value: 'neutral', label: 'Neutro', description: 'Calmo e sem exagero' },
      { value: 'light', label: 'Leve', description: 'Natural e gostoso de responder' },
      { value: 'funny', label: 'Divertido', description: 'Humor espontâneo' },
      { value: 'flirty', label: 'Flertando', description: 'Interesse com sutileza' },
      { value: 'bold', label: 'Mais ousado', description: 'Mais atitude e provocação' },
    ],
  },
  {
    key: 'messageLength',
    title: 'Tamanho das mensagens',
    subtitle: 'Comprimento das sugestões',
    options: [
      { value: 'short', label: 'Curtas', description: 'Rápidas de mandar' },
      { value: 'medium', label: 'Médias', description: 'Um pouco mais de contexto' },
      { value: 'complete', label: 'Mais completas', description: 'Desenvolvem melhor a ideia' },
    ],
  },
  {
    key: 'abbreviations',
    title: 'Abreviações',
    subtitle: 'Quanto a Emy encurta as palavras',
    options: [
      { value: 'almost_never', label: 'Quase nunca', description: 'Evita vc, cê e tá' },
      { value: 'light', label: 'Leve', description: 'Usa vc e tá quando combina' },
      { value: 'natural', label: 'Natural', description: 'Usa vc, cê, tá e pra' },
      { value: 'loose', label: 'Mais solto', description: 'Pode usar pq, tb, tava e tô' },
    ],
  },
  {
    key: 'punctuation',
    title: 'Pontuação',
    subtitle: 'Quanto a Emy revisa a pontuação',
    options: [
      { value: 'loose', label: 'Mais solta', description: 'opa como vai' },
      { value: 'balanced', label: 'Equilibrada', description: 'opa, como vai?' },
      { value: 'polished', label: 'Mais certinha', description: 'Opa, como vai?' },
    ],
  },
  {
    key: 'capitalization',
    title: 'Letra inicial',
    subtitle: 'Como a resposta começa',
    options: [
      { value: 'auto', label: 'Tanto faz', description: 'A Emy acompanha o contexto' },
      { value: 'uppercase', label: 'Começar com maiúscula', description: 'Primeira letra em maiúscula' },
      { value: 'lowercase', label: 'Começar com minúscula', description: 'Mais casual no WhatsApp' },
    ],
  },
];

const ALLOWED_VALUES = Object.fromEntries(
  SPARK_PREFERENCE_GROUPS.map((group) => [
    group.key,
    new Set(group.options.map((option) => option.value)),
  ])
);

const LEGACY_MAPPINGS = {
  generalStyle: {
    polite: 'natural',
    bold: 'confident',
    dry: 'natural',
    funny: 'loose',
  },
  openingStyle: {
    varied: 'varied',
    natural: 'casual',
    cute: 'casual',
    direct: 'direct',
    none: 'direct',
  },
  abbreviations: {
    no: 'almost_never',
    yes: 'natural',
  },
  punctuation: {
    low: 'loose',
    normal: 'balanced',
  },
  messageLength: {
    varied: 'complete',
  },
};

export function normalizeSparkPreferences(value = {}) {
  const source = value && typeof value === 'object' ? value : {};
  const migrated = {
    ...source,
    openingStyle: source.openingStyle || LEGACY_MAPPINGS.openingStyle[source.greetingStyle],
  };
  const normalized = { ...DEFAULT_SPARK_PREFERENCES };

  Object.entries(ALLOWED_VALUES).forEach(([key, allowed]) => {
    const raw = migrated[key];
    const mapped = LEGACY_MAPPINGS[key]?.[raw] || raw;
    if (allowed.has(mapped)) normalized[key] = mapped;
  });

  normalized.avoidQuizQuestions =
    typeof source.avoidQuizQuestions === 'boolean'
      ? source.avoidQuizQuestions
      : DEFAULT_SPARK_PREFERENCES.avoidQuizQuestions;

  return normalized;
}

export function buildSparkPreferencesInstructions(value = {}) {
  const prefs = normalizeSparkPreferences(value);
  const labels = {
    generalStyle: {
      natural: 'escreva de forma natural e espontânea',
      real_whatsapp: 'escreva como uma conversa real de WhatsApp',
      loose: 'escreva de forma leve e solta',
      confident: 'escreva com confiança e atitude',
      charming: 'use charme e flerte sutil',
    },
    openingStyle: {
      direct: 'comece direto pelo assunto',
      varied: 'varie entre opa, oii, e aí, fala e opções sem cumprimento',
      casual: 'use começos casuais e simples',
      hook: 'comece com um gancho que desperte curiosidade',
    },
    responseTone: {
      neutral: 'mantenha energia neutra e calma',
      light: 'mantenha o tom leve',
      funny: 'use humor espontâneo quando encaixar',
      flirty: 'use flerte natural e sutil',
      bold: 'use mais atitude e provocação leve',
    },
    messageLength: {
      short: 'gere mensagens curtas',
      medium: 'gere mensagens médias',
      complete: 'gere mensagens mais completas sem virar textão',
    },
    abbreviations: {
      almost_never: 'quase não use abreviações',
      light: 'use vc e tá quando fizer sentido',
      natural: 'use vc, cê, tá e pra com naturalidade',
      loose: 'pode usar pq, tb, tava e tô sem exagerar',
    },
    punctuation: {
      loose: 'use pouca pontuação e evite vírgulas formais',
      balanced: 'use pontuação equilibrada',
      polished: 'use pontuação mais revisada sem soar formal',
    },
    capitalization: {
      auto: 'adapte maiúsculas ao contexto',
      uppercase: 'comece as opções com letra maiúscula',
      lowercase: 'comece as opções com letra minúscula',
    },
  };

  return [
    labels.generalStyle[prefs.generalStyle],
    labels.openingStyle[prefs.openingStyle],
    labels.responseTone[prefs.responseTone],
    labels.messageLength[prefs.messageLength],
    labels.abbreviations[prefs.abbreviations],
    labels.punctuation[prefs.punctuation],
    labels.capitalization[prefs.capitalization],
    prefs.avoidQuizQuestions
      ? 'bloqueie perguntas com cara de quiz ou entrevista'
      : 'não priorize perguntas de quiz; use apenas contexto real',
  ].join('; ');
}

function trimToLength(text, maxLength) {
  if (text.length <= maxLength) return text;
  const sliced = text.slice(0, maxLength + 1);
  const cut = sliced.lastIndexOf(' ');
  return (cut > 28 ? sliced.slice(0, cut) : sliced.slice(0, maxLength)).trim();
}

export function applySparkPreferencesToText(value = '', preferences = {}, index = 0) {
  const prefs = normalizeSparkPreferences(preferences);
  let text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';

  text = text
    .replace(/^(oi+|ol[aá]+|e a[ií]|ei|opa|fala)\s*,\s*/i, '$1 ')
    .replace(
      /^(oi+|ol[aá]+|e a[ií]|ei|opa|fala)\s+([\p{L}])/iu,
      (_match, greeting, next) =>
        `${greeting.toLocaleLowerCase('pt-BR')} ${next.toLocaleLowerCase('pt-BR')}`
    );

  if (prefs.openingStyle === 'direct') {
    text = text.replace(/^(?:oi+|ol[aá]+|e a[ií]|ei|opa|fala)\s+/i, '');
  }

  if (prefs.abbreviations === 'natural' || prefs.abbreviations === 'loose') {
    text = text
      .replace(/\bvoc[eê]\b/gi, 'vc')
      .replace(/\best[aá]\b/gi, 'tá')
      .replace(/\bestava\b/gi, 'tava')
      .replace(/\bpara\b/gi, 'pra');
  }
  if (prefs.abbreviations === 'loose') {
    text = text
      .replace(/\bporque\b/gi, 'pq')
      .replace(/\btamb[eé]m\b/gi, 'tb')
      .replace(/\bestou\b/gi, 'tô');
  } else if (prefs.abbreviations === 'almost_never') {
    text = text
      .replace(/\bvc\b/gi, 'você')
      .replace(/\bc[eê]\b/gi, 'você')
      .replace(/\bt[aá]\b/gi, 'está')
      .replace(/\btava\b/gi, 'estava')
      .replace(/\bpra\b/gi, 'para')
      .replace(/\bpro\b/gi, 'para o');
  }

  const kkkFitsStyle =
    ['real_whatsapp', 'loose'].includes(prefs.generalStyle) &&
    ['light', 'funny', 'flirty'].includes(prefs.responseTone);
  if (!kkkFitsStyle) text = text.replace(/\s*k{3,}\b/gi, '');

  if (prefs.punctuation === 'loose') {
    text = text.replace(/,\s+/g, ' ').replace(/[.?!]+$/g, '');
  } else if (prefs.punctuation === 'polished' && !/[.!?]$/.test(text)) {
    text = `${text}.`;
  }

  const maxLength =
    prefs.messageLength === 'short'
      ? 96
      : prefs.messageLength === 'medium'
        ? 150
        : 220;
  text = trimToLength(text, maxLength);

  if (prefs.capitalization === 'uppercase') {
    text = text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1);
  } else if (prefs.capitalization === 'lowercase') {
    text = text.charAt(0).toLocaleLowerCase('pt-BR') + text.slice(1);
  }

  return text.replace(/\s+/g, ' ').trim();
}