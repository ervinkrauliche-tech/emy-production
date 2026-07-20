import {
  DEFAULT_SPARK_PREFERENCES,
  normalizeSparkPreferences,
} from '@/utils/sparkPreferences';

export const EMY_PERSONALIZATION_STORAGE_KEY = 'emy_personalization';

export const PERSONALIZATION_VERSION = 1;

export const DEFAULT_EMY_PERSONALIZATION = Object.freeze({
  version: PERSONALIZATION_VERSION,
  tone: 'premium',
  responseLength: 'balanced',
  language: 'young',
  goal: 'conquer',
  emojiLevel: 'few',
  honestFeedback: true,
  avoidLongTexts: true,
  anxietyGuard: true,
  useMemoriesWhenUseful: true,
  sparks: DEFAULT_SPARK_PREFERENCES,
});

export const PERSONALIZATION_GROUPS = [
  {
    key: 'tone',
    title: 'Tom da Emy',
    subtitle: 'Como ela fala com você',
    options: [
      { value: 'premium', label: 'Premium', description: 'Equilibrada, elegante e natural', example: 'Boa para respostas bonitas sem exagero' },
      { value: 'direct', label: 'Direta', description: 'Vai ao ponto, sem enrolar', example: 'Boa quando você quer decidir rápido' },
      { value: 'warm', label: 'Acolhedora', description: 'Mais calma, cuidadosa e humana', example: 'Boa para insegurança, ansiedade ou desabafo' },
      { value: 'strategic', label: 'Estratégica', description: 'Foco no melhor movimento', example: 'Boa para entender o que fazer depois' },
      { value: 'fun', label: 'Divertida', description: 'Mais leve, jovem e solta', example: 'Boa para conversas descontraídas' },
    ],
  },
  {
    key: 'responseLength',
    title: 'Tamanho das respostas',
    subtitle: 'Quanto a Emy desenvolve',
    options: [
      { value: 'quick', label: 'Rápidas', description: 'Curtas e objetivas', example: 'Uma resposta direta para usar agora' },
      { value: 'balanced', label: 'Equilibradas', description: 'Claras sem virar textão', example: 'Explica o suficiente sem cansar' },
      { value: 'detailed', label: 'Detalhadas', description: 'Mais contexto e análise', example: 'Mostra motivo, leitura e próximo passo' },
    ],
  },
  {
    key: 'language',
    title: 'Linguagem',
    subtitle: 'Jeito das palavras',
    options: [
      { value: 'young', label: 'Jovem', description: 'Natural e WhatsApp', example: 'Usa vc, tom leve e frases menos formais' },
      { value: 'neutral', label: 'Neutra', description: 'Mais universal', example: 'Funciona bem em quase qualquer situação' },
      { value: 'mature', label: 'Madura', description: 'Mais séria e calma', example: 'Boa para conversas delicadas ou importantes' },
      { value: 'elegant', label: 'Elegante', description: 'Mais refinada', example: 'Boa para não parecer comum ou impulsivo' },
    ],
  },
  {
    key: 'goal',
    title: 'Objetivo',
    subtitle: 'O que você quer melhorar',
    options: [
      { value: 'conquer', label: 'Conquistar', description: 'Criar conexão e interesse', example: 'Ajuda a puxar assunto e manter clima bom' },
      { value: 'answer_better', label: 'Responder melhor', description: 'Mensagens mais naturais', example: 'Ajuda a responder sem parecer forçado' },
      { value: 'understand_signals', label: 'Entender sinais', description: 'Ler atitudes e contexto', example: 'Ajuda a interpretar demora, sumiço ou mudança de tom' },
      { value: 'vent', label: 'Desabafar', description: 'Organizar sentimentos', example: 'Ajuda a clarear o que você está sentindo' },
      { value: 'anxiety', label: 'Evitar ansiedade', description: 'Não agir no impulso', example: 'Ajuda a esperar, respirar e escolher melhor' },
    ],
  },
  {
    key: 'emojiLevel',
    title: 'Emojis',
    subtitle: 'Quanto emoji aparece nas respostas',
    options: [
      { value: 'none', label: 'Não usar emoji', description: 'Texto limpo, sem carinhas ou símbolos', example: 'Ideal para uma resposta mais séria e discreta' },
      { value: 'few', label: 'Usar pouco emoji', description: 'No máximo um emoji quando combinar', example: 'Mantém premium sem parecer seco' },
      { value: 'moderate', label: 'Usar emojis', description: 'Pode usar emojis para deixar mais expressivo', example: 'Bom para conversa leve, fofa ou divertida' },
    ],
  },
];

const ALLOWED_VALUES = Object.fromEntries(
  PERSONALIZATION_GROUPS.map((group) => [
    group.key,
    new Set(group.options.map((option) => option.value)),
  ])
);

const VALUE_ALIASES = {
  responseLength: {
    response_length: 'responseLength',
  },
  emojiLevel: {
    emoji: 'emojiLevel',
    emojiMode: 'emojiLevel',
    emojiPreference: 'emojiLevel',
  },
  language: {
    languageStyle: 'language',
  },
  goal: {
    objective: 'goal',
  },
  sparks: {
    sparkPreferences: 'sparks',
  },
};

function getAliasedValue(source, key) {
  if (typeof source?.[key] !== 'undefined') return source[key];

  const aliases = Object.entries(VALUE_ALIASES)
    .filter(([, values]) => values && typeof values === 'object')
    .flatMap(([canonical, aliasesMap]) =>
      Object.entries(aliasesMap)
        .filter(([, target]) => target === key || canonical === key)
        .map(([alias]) => alias)
    );

  for (const alias of aliases) {
    if (typeof source?.[alias] !== 'undefined') return source[alias];
  }

  return undefined;
}

function normalizeEnum(source, key, fallback) {
  const value = String(getAliasedValue(source, key) || '').trim();
  return ALLOWED_VALUES[key]?.has(value) ? value : fallback;
}

function normalizeBoolean(source, key, fallback) {
  const value = source?.[key];
  return typeof value === 'boolean' ? value : fallback;
}

export function normalizeEmyPersonalization(value = {}) {
  const source = value && typeof value === 'object' ? value : {};
  const rawSparks = getAliasedValue(source, 'sparks');

  return {
    version: PERSONALIZATION_VERSION,
    tone: normalizeEnum(source, 'tone', DEFAULT_EMY_PERSONALIZATION.tone),
    responseLength: normalizeEnum(source, 'responseLength', DEFAULT_EMY_PERSONALIZATION.responseLength),
    language: normalizeEnum(source, 'language', DEFAULT_EMY_PERSONALIZATION.language),
    goal: normalizeEnum(source, 'goal', DEFAULT_EMY_PERSONALIZATION.goal),
    emojiLevel: normalizeEnum(source, 'emojiLevel', DEFAULT_EMY_PERSONALIZATION.emojiLevel),
    honestFeedback: normalizeBoolean(source, 'honestFeedback', DEFAULT_EMY_PERSONALIZATION.honestFeedback),
    avoidLongTexts: normalizeBoolean(source, 'avoidLongTexts', DEFAULT_EMY_PERSONALIZATION.avoidLongTexts),
    anxietyGuard: normalizeBoolean(source, 'anxietyGuard', DEFAULT_EMY_PERSONALIZATION.anxietyGuard),
    useMemoriesWhenUseful: normalizeBoolean(source, 'useMemoriesWhenUseful', DEFAULT_EMY_PERSONALIZATION.useMemoriesWhenUseful),
    sparks: normalizeSparkPreferences(rawSparks),
  };
}

export function getPersonalizationOptionLabel(groupKey, value) {
  const group = PERSONALIZATION_GROUPS.find((item) => item.key === groupKey);
  const option = group?.options?.find((item) => item.value === value);
  return option?.label || 'Padrão';
}

export function getPersonalizationOptionDescription(groupKey, value) {
  const group = PERSONALIZATION_GROUPS.find((item) => item.key === groupKey);
  const option = group?.options?.find((item) => item.value === value);
  return option?.description || group?.subtitle || '';
}

export function buildEmyPersonalizationPayload(personalization = {}, mode = '') {
  const normalized = normalizeEmyPersonalization(personalization);
  const resolvedMode = String(mode || '').trim().toLowerCase();
  const payload = { ...normalized };

  if (resolvedMode && resolvedMode !== 'sparks') {
    delete payload.sparks;
  }

  return payload;
}

export function buildEmyPersonalizationExtras(personalization = {}, mode = '') {
  return {
    personalization: buildEmyPersonalizationPayload(personalization, mode),
  };
}
