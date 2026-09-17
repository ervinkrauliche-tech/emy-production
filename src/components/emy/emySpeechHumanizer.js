// @ts-nocheck
export const ENHANCED_VOICE_STORAGE_KEY = 'emy_enhanced_voice_enabled';
export const EMY_VOICE_SETTINGS_KEY = 'emy_voice_settings_v1';
export const EMY_VOICE_SETTINGS_CHANGED_EVENT = 'emy:voice-settings-changed';
export const MAX_HUMANIZED_SPEECH_LENGTH = 2200;
export const MAX_LEGACY_SPEECH_LENGTH = 2800;
export const EMY_CANONICAL_PROVIDER_VOICE = 'marin';

const EMY_CANONICAL_DELIVERY_CONTEXTS = new Set(['mascot', 'voice-call', 'scene']);

export const EMY_VOICE_EMOTIONS = Object.freeze({
  NEUTRAL: 'neutral',
  HAPPY: 'happy',
  EXCITED: 'excited',
  AFFECTIONATE: 'affectionate',
  SHY: 'shy',
  TEASING: 'teasing',
  SERIOUS: 'serious',
  SAD: 'sad',
  SLEEPY: 'sleepy',
  THINKING: 'thinking',
  ANNOYED: 'annoyed',
  WHISPER: 'whisper',
});

export const EMY_VOICE_PROFILES = Object.freeze({
  'emy-natural': Object.freeze({
    id: 'emy-natural',
    label: 'Natural',
    providerVoice: EMY_CANONICAL_PROVIDER_VOICE,
    instruction: 'Use uma voz natural, proxima e conversada, como a Emy falando ao vivo.',
  }),
  'emy-soft': Object.freeze({
    id: 'emy-soft',
    label: 'Suave',
    providerVoice: EMY_CANONICAL_PROVIDER_VOICE,
    instruction: 'Use uma voz mais baixa, macia e acolhedora, ainda mantendo a identidade da Emy.',
  }),
  'emy-energetic': Object.freeze({
    id: 'emy-energetic',
    label: 'Animada',
    providerVoice: EMY_CANONICAL_PROVIDER_VOICE,
    instruction: 'Use uma voz um pouco mais viva e sorridente, sem ficar infantil ou exagerada.',
  }),
  'emy-mature': Object.freeze({
    id: 'emy-mature',
    label: 'Madura',
    providerVoice: EMY_CANONICAL_PROVIDER_VOICE,
    instruction: 'Use uma voz um pouco mais calma, segura e madura, sem perder proximidade.',
  }),
});

export const DEFAULT_EMY_VOICE_SETTINGS = Object.freeze({
  enhancedVoiceEnabled: true,
  voiceProfile: 'emy-natural',
  speed: 'normal',
  expressiveness: 'normal',
  volume: 0.92,
  mascotSpeechMode: 'voice_only',
});

const EMOTION_CONFIG = Object.freeze({
  [EMY_VOICE_EMOTIONS.NEUTRAL]: Object.freeze({
    energy: 0.42,
    speedRange: [0.97, 1.02],
    pitch: 0,
    pauseStyle: 'balanced',
    intensity: 0.4,
    instruction: 'Mantenha uma cadencia natural, sem soar como leitura formal.',
    markers: ['Hm...', 'Olha...', 'Ta...'],
  }),
  [EMY_VOICE_EMOTIONS.HAPPY]: Object.freeze({
    energy: 0.58,
    speedRange: [1, 1.05],
    pitch: 0.015,
    pauseStyle: 'light',
    intensity: 0.58,
    instruction: 'Soa contente e leve, com um sorriso discreto na voz.',
    markers: ['Ah...', 'Boa...', 'Olha...'],
  }),
  [EMY_VOICE_EMOTIONS.EXCITED]: Object.freeze({
    energy: 0.68,
    speedRange: [1.03, 1.08],
    pitch: 0.025,
    pauseStyle: 'quick',
    intensity: 0.7,
    instruction: 'Soa animada e presente, mas sem acelerar demais.',
    markers: ['Ah...', 'Nossa...', 'Ta...'],
  }),
  [EMY_VOICE_EMOTIONS.AFFECTIONATE]: Object.freeze({
    energy: 0.36,
    speedRange: [0.93, 0.98],
    pitch: 0.005,
    pauseStyle: 'soft',
    intensity: 0.44,
    instruction: 'Soa carinhosa e baixa, como uma conversa perto da pessoa.',
    markers: ['Ei...', 'Hm...', 'Olha...'],
  }),
  [EMY_VOICE_EMOTIONS.SHY]: Object.freeze({
    energy: 0.32,
    speedRange: [0.93, 0.99],
    pitch: 0.012,
    pauseStyle: 'soft',
    intensity: 0.38,
    instruction: 'Soa timida e doce, com pausas curtas e naturais.',
    markers: ['Ah...', 'Hm...', 'Ai...'],
  }),
  [EMY_VOICE_EMOTIONS.TEASING]: Object.freeze({
    energy: 0.54,
    speedRange: [0.98, 1.04],
    pitch: 0.012,
    pauseStyle: 'playful',
    intensity: 0.52,
    instruction: 'Soa levemente provocante e divertida, sem ironia pesada.',
    markers: ['Olha so...', 'Hm...', 'Ta...'],
  }),
  [EMY_VOICE_EMOTIONS.SERIOUS]: Object.freeze({
    energy: 0.34,
    speedRange: [0.94, 0.99],
    pitch: -0.006,
    pauseStyle: 'measured',
    intensity: 0.5,
    instruction: 'Soa calma e direta, com pausas medidas para o usuario acompanhar.',
    markers: ['Olha.', 'Ta.', 'Hm...'],
  }),
  [EMY_VOICE_EMOTIONS.SAD]: Object.freeze({
    energy: 0.26,
    speedRange: [0.91, 0.97],
    pitch: -0.01,
    pauseStyle: 'soft',
    intensity: 0.38,
    instruction: 'Soa sensivel e contida, sem dramatizar.',
    markers: ['Poxa...', 'Hm...', 'Ei...'],
  }),
  [EMY_VOICE_EMOTIONS.SLEEPY]: Object.freeze({
    energy: 0.22,
    speedRange: [0.9, 0.95],
    pitch: -0.006,
    pauseStyle: 'slow',
    intensity: 0.26,
    instruction: 'Soa mais baixa e lenta, como uma fala tranquila de fim de dia.',
    markers: ['Hm...', 'Ta...', 'Olha...'],
  }),
  [EMY_VOICE_EMOTIONS.THINKING]: Object.freeze({
    energy: 0.3,
    speedRange: [0.92, 0.98],
    pitch: -0.002,
    pauseStyle: 'thinking',
    intensity: 0.42,
    instruction: 'Soa pensativa, com pequenas pausas antes de conclusoes.',
    markers: ['Hm...', 'Pera...', 'Deixa eu pensar...'],
  }),
  [EMY_VOICE_EMOTIONS.ANNOYED]: Object.freeze({
    energy: 0.4,
    speedRange: [0.96, 1.01],
    pitch: -0.004,
    pauseStyle: 'dry',
    intensity: 0.46,
    instruction: 'Soa um pouco firme e seca, mas ainda respeitosa.',
    markers: ['Ta.', 'Olha.', 'Hm...'],
  }),
  [EMY_VOICE_EMOTIONS.WHISPER]: Object.freeze({
    energy: 0.18,
    speedRange: [0.9, 0.96],
    pitch: -0.004,
    pauseStyle: 'soft',
    intensity: 0.24,
    instruction: 'Soa quase sussurrada e bem suave, sem perder clareza.',
    markers: ['Ei...', 'Hm...', 'Olha...'],
  }),
});

const AI_SLOP_REWRITES = [
  [/^claro[!,.]?\s*/i, ''],
  [/^com certeza[!,.]?\s*/i, ''],
  [/^posso te ajudar com isso[!,.]?\s*/i, ''],
  [/^fico feliz em ajudar[!,.]?\s*/i, ''],
  [/espero que isso ajude[!,.]?/gi, ''],
  [/\b[eé] importante lembrar que\b/gi, 'So lembra que'],
  [/\bexistem algumas op[cç][oõ]es que podemos considerar\b/gi, 'Da pra pensar em alguns jeitos'],
  [/\baqui est[aã]o algumas\b/gi, 'Separei algumas'],
  [/\bentendo como voc[eê] se sente\b/gi, 'Eu entendi'],
  [/\bvamos explorar\b/gi, 'Vamos olhar'],
];

const PRONUNCIATION_REPLACEMENTS = [
  [/\bLive2D\b/g, 'laive two di'],
  [/\bOpenAI\b/g, 'Open A I'],
  [/\bIA\b/g, 'I A'],
  [/\bAPI\b/g, 'A P I'],
  [/\bJSON\b/g, 'jeison'],
  [/\bURL\b/g, 'link'],
  [/\bVite\b/g, 'vait'],
  [/\bTauri\b/g, 'tauri'],
  [/\bSupabase\b/g, 'supa base'],
];

const LIST_PREFIXES = ['Primeiro, ', 'Depois, ', 'Em seguida, ', 'Por fim, '];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function stableHash(value = '') {
  const text = String(value || '');
  let hash = 2166136261;

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return Math.abs(hash >>> 0);
}

function normalizeText(value = '') {
  return String(value || '')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim();
}

function normalizeInlineWhitespace(value = '') {
  return String(value || '')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\s+\n/g, '\n')
    .replace(/\n\s+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function safeJsonParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function canUseBrowserStorage() {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

function normalizeSpeedSetting(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (['slow', 'lenta'].includes(normalized)) return 'slow';
  if (['fast', 'rapida', 'quick'].includes(normalized)) return 'fast';
  return 'normal';
}

function normalizeExpressivenessSetting(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (['low', 'baixa'].includes(normalized)) return 'low';
  if (['high', 'alta'].includes(normalized)) return 'high';
  return 'normal';
}

export function normalizeVoiceProfileId(_value) {
  // Emy now has one canonical timbre on every surface. Keep legacy profile IDs
  // readable in stored settings, but always resolve playback to the natural Marin voice.
  return DEFAULT_EMY_VOICE_SETTINGS.voiceProfile;
}

export function normalizeVoiceSettings(value = {}) {
  const source = value && typeof value === 'object' ? value : {};
  const enhancedSource =
    source.enhancedVoiceEnabled ?? source.enhancedVoice ?? DEFAULT_EMY_VOICE_SETTINGS.enhancedVoiceEnabled;
  const enhancedValue = String(enhancedSource).trim().toLowerCase();

  return {
    enhancedVoiceEnabled: ![false, '0', 'false', 'off', 'no'].includes(enhancedSource) &&
      !['0', 'false', 'off', 'no'].includes(enhancedValue),
    voiceProfile: normalizeVoiceProfileId(source.voiceProfile),
    speed: normalizeSpeedSetting(source.speed),
    expressiveness: normalizeExpressivenessSetting(source.expressiveness),
    volume: clamp(Number(source.volume ?? DEFAULT_EMY_VOICE_SETTINGS.volume) || 0, 0, 1),
    mascotSpeechMode: String(source.mascotSpeechMode || DEFAULT_EMY_VOICE_SETTINGS.mascotSpeechMode),
  };
}

export function readEmyVoiceSettings() {
  if (!canUseBrowserStorage()) return { ...DEFAULT_EMY_VOICE_SETTINGS };

  const rawSettings = window.localStorage.getItem(EMY_VOICE_SETTINGS_KEY);
  const parsed = rawSettings ? safeJsonParse(rawSettings) : null;
  const legacyFlag = window.localStorage.getItem(ENHANCED_VOICE_STORAGE_KEY);
  const merged = {
    ...DEFAULT_EMY_VOICE_SETTINGS,
    ...(parsed && typeof parsed === 'object' ? parsed : {}),
  };

  if (legacyFlag != null) {
    merged.enhancedVoiceEnabled = !['0', 'false', 'off'].includes(String(legacyFlag).trim().toLowerCase());
  }

  return normalizeVoiceSettings(merged);
}

export function writeEmyVoiceSettings(patch = {}) {
  const nextSettings = normalizeVoiceSettings({
    ...readEmyVoiceSettings(),
    ...(patch && typeof patch === 'object' ? patch : {}),
  });

  if (canUseBrowserStorage()) {
    window.localStorage.setItem(EMY_VOICE_SETTINGS_KEY, JSON.stringify(nextSettings));
    window.localStorage.setItem(ENHANCED_VOICE_STORAGE_KEY, String(nextSettings.enhancedVoiceEnabled));
    window.dispatchEvent(new CustomEvent(EMY_VOICE_SETTINGS_CHANGED_EVENT, { detail: nextSettings }));
  }

  return nextSettings;
}

export function isEnhancedVoiceEnabled(override) {
  if (typeof override === 'boolean') return override;
  if (override != null) return !['0', 'false', 'off'].includes(String(override).trim().toLowerCase());

  const envFlag = import.meta.env?.VITE_EMY_ENHANCED_VOICE_ENABLED;
  if (envFlag != null) {
    return !['0', 'false', 'off'].includes(String(envFlag).trim().toLowerCase());
  }

  return readEmyVoiceSettings().enhancedVoiceEnabled;
}

export function getEmyVoiceProfiles() {
  return Object.values(EMY_VOICE_PROFILES);
}

export function getEmyVoiceProfile(profileId) {
  return EMY_VOICE_PROFILES[normalizeVoiceProfileId(profileId)] || EMY_VOICE_PROFILES['emy-natural'];
}

export function sanitizeSpeechText(value = '') {
  let text = normalizeText(value);

  if (!text) return '';

  const compact = text.replace(/\s+/g, ' ').trim();
  const looksLikeJson =
    compact.length > 120 &&
    ((compact.startsWith('{') && compact.includes('":')) ||
      (compact.startsWith('[') && compact.includes('":')));

  if (looksLikeJson) {
    return 'Eu deixei os detalhes tecnicos no chat pra voce ver.';
  }

  text = text.replace(/```[\s\S]*?```/g, ' Eu deixei o trecho de codigo no chat pra voce ver ');
  text = text.replace(/\[([^\]]+)]\((?:https?:\/\/|mailto:)[^)]+\)/gi, '$1');
  text = text.replace(/https?:\/\/[^\s)]+/gi, ' o link esta no chat ');
  text = text.replace(/\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, ' o e-mail esta no chat ');
  text = text.replace(/`([^`]{1,90})`/g, '$1');
  text = text.replace(/`[^`]*`/g, 'um detalhe tecnico');
  text = text.replace(/[*_~]/g, '');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/?[^>]+>/g, ' ');
  text = text.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '');

  let listIndex = 0;
  const lines = text
    .split('\n')
    .map((line) => {
      let clean = line.trim();

      if (!clean) {
        listIndex = 0;
        return '';
      }

      if (/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(clean)) return '';

      clean = clean
        .replace(/^#{1,6}\s+/, '')
        .replace(/^>\s?/, '')
        .replace(/\s*\|\s*/g, ', ')
        .trim();

      const bullet = clean.match(/^[-+*]\s+(.*)$/);
      if (bullet) {
        const prefix = LIST_PREFIXES[Math.min(listIndex, LIST_PREFIXES.length - 1)] || '';
        listIndex += 1;
        return `${prefix}${bullet[1].trim()}`;
      }

      const numbered = clean.match(/^(\d+)[.)]\s+(.*)$/);
      if (numbered) {
        const numberIndex = Math.max(Number(numbered[1]) - 1, 0);
        const prefix = LIST_PREFIXES[Math.min(numberIndex, LIST_PREFIXES.length - 1)] || '';
        listIndex = numberIndex + 1;
        return `${prefix}${numbered[2].trim()}`;
      }

      listIndex = 0;
      return clean;
    })
    .filter(Boolean);

  text = lines.join('. ');
  text = text
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([.!?]){3,}/g, '$1$1$1')
    .replace(/\.{4,}/g, '...')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

function reduceAiSlop(value = '') {
  let text = value;

  AI_SLOP_REWRITES.forEach(([pattern, replacement]) => {
    text = text.replace(pattern, replacement);
  });

  return text
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function applyPronunciationDictionary(value = '') {
  let text = value;

  PRONUNCIATION_REPLACEMENTS.forEach(([pattern, replacement]) => {
    text = text.replace(pattern, replacement);
  });

  return text;
}

function countWords(value = '') {
  return String(value || '').trim().split(/\s+/).filter(Boolean).length;
}

function shouldAvoidPrefix(value = '') {
  return /^(hm|ah|ai|olha|pera|ta|ei|poxa|sim|nao sei|s[eé]rio|boa)\b/i.test(value.trim());
}

function chooseMarker(text, emotion) {
  const config = EMOTION_CONFIG[emotion] || EMOTION_CONFIG[EMY_VOICE_EMOTIONS.NEUTRAL];
  const markers = config.markers || [];
  if (!markers.length) return '';

  return markers[stableHash(`${emotion}:${text}`) % markers.length];
}

function addNaturalCadence(value = '', emotion = EMY_VOICE_EMOTIONS.NEUTRAL) {
  let text = value.trim();
  const words = countWords(text);

  if (!text || words <= 6) return text;

  if (!shouldAvoidPrefix(text) && stableHash(`${emotion}:marker:${text}`) % 100 < (words > 45 ? 62 : 42)) {
    text = `${chooseMarker(text, emotion)} ${text}`;
  }

  if (words > 26 && !text.includes('...')) {
    text = text.replace(/([,;])\s+/, '$1... ');
  }

  return text;
}

export function inferVoiceEmotion(value = '', {
  requestedEmotion,
  mode = '',
  context = '',
} = {}) {
  const requested = String(requestedEmotion || '').trim().toLowerCase();
  if (Object.values(EMY_VOICE_EMOTIONS).includes(requested)) return requested;

  const text = String(value || '').toLowerCase();
  const words = countWords(value);
  const normalizedMode = String(mode || '').toLowerCase();
  const normalizedContext = String(context || '').toLowerCase();

  if (/^n[aã]o sei\b/i.test(text)) return EMY_VOICE_EMOTIONS.THINKING;
  if (words <= 3 && !text.includes('!')) return EMY_VOICE_EMOTIONS.NEUTRAL;
  if (/\b(sono|cansad|dormir|boa noite|noite)\b/i.test(text)) return EMY_VOICE_EMOTIONS.SLEEPY;
  if (/\b(triste|poxa|sinto muito|doeu|machuc|chorei|saudade)\b/i.test(text)) return EMY_VOICE_EMOTIONS.SAD;
  if (/\b(serio|importante|cuidado|risco|atencao|problema)\b/i.test(text)) return EMY_VOICE_EMOTIONS.SERIOUS;
  if (/\b(hm|talvez|acho que|pensando|deixa eu pensar)\b/i.test(text)) return EMY_VOICE_EMOTIONS.THINKING;
  if (/\b(kkk|haha|rsrs|brincando|provoca|sumid)\b/i.test(text)) return EMY_VOICE_EMOTIONS.TEASING;
  if (/\b(fofo|carinho|calma|fica comigo|eu entendi|ei)\b/i.test(text)) return EMY_VOICE_EMOTIONS.AFFECTIONATE;
  if (/\b(nossa|amei|boa|perfeito|conseguiu)\b/i.test(text) || /!{1,2}/.test(text)) {
    return EMY_VOICE_EMOTIONS.HAPPY;
  }

  if (normalizedContext === 'voice-call') return EMY_VOICE_EMOTIONS.AFFECTIONATE;
  if (normalizedMode === 'insight') return EMY_VOICE_EMOTIONS.SERIOUS;
  if (normalizedMode === 'sparks' && /\b(ideia|ideias|mensagem|mensagens|resposta|respostas|puxar assunto)\b/i.test(text)) {
    return EMY_VOICE_EMOTIONS.HAPPY;
  }

  return EMY_VOICE_EMOTIONS.NEUTRAL;
}

function limitSpeechLength(value = '', maxLength = MAX_HUMANIZED_SPEECH_LENGTH, suffix = ' Eu deixei o resto escrito no chat pra voce ver.') {
  const text = String(value || '').trim();
  if (text.length <= maxLength) return text;

  const targetLength = Math.max(80, maxLength - suffix.length);
  const hardSlice = text.slice(0, targetLength);
  const lastSentence = Math.max(
    hardSlice.lastIndexOf('. '),
    hardSlice.lastIndexOf('! '),
    hardSlice.lastIndexOf('? '),
  );
  const slice = lastSentence > 120 ? hardSlice.slice(0, lastSentence + 1) : hardSlice.replace(/\s+\S*$/, '');

  return `${slice.trim()}${suffix}`;
}

export function humanizeSpeechText(value = '', options = {}) {
  const sanitized = sanitizeSpeechText(value);
  const deliveryContext = String(options.context || '').trim().toLowerCase();
  if (EMY_CANONICAL_DELIVERY_CONTEXTS.has(deliveryContext)) {
    return limitSpeechLength(applyPronunciationDictionary(sanitized), options.maxLength || MAX_HUMANIZED_SPEECH_LENGTH);
  }
  const reduced = reduceAiSlop(sanitized);
  const emotion = inferVoiceEmotion(reduced || sanitized, options);
  const cadenced = addNaturalCadence(reduced || sanitized, emotion);
  const pronounced = applyPronunciationDictionary(cadenced);

  return limitSpeechLength(pronounced, options.maxLength || MAX_HUMANIZED_SPEECH_LENGTH);
}

function getSpeedMultiplier(setting) {
  if (setting === 'slow') return 0.95;
  if (setting === 'fast') return 1.05;
  return 1;
}

function getExpressivenessOffset(setting) {
  if (setting === 'low') return -0.14;
  if (setting === 'high') return 0.16;
  return 0;
}

export function getLive2DPoseForVoiceEmotion(emotion) {
  switch (emotion) {
    case EMY_VOICE_EMOTIONS.THINKING:
    case EMY_VOICE_EMOTIONS.SERIOUS:
    case EMY_VOICE_EMOTIONS.ANNOYED:
      return 'thinking';
    case EMY_VOICE_EMOTIONS.HAPPY:
    case EMY_VOICE_EMOTIONS.EXCITED:
    case EMY_VOICE_EMOTIONS.TEASING:
      return 'idea';
    case EMY_VOICE_EMOTIONS.AFFECTIONATE:
    case EMY_VOICE_EMOTIONS.SHY:
      return 'explaining';
    default:
      return 'default';
  }
}

export function getLive2DVisualStateForVoiceEmotion(emotion) {
  switch (emotion) {
    case EMY_VOICE_EMOTIONS.THINKING:
    case EMY_VOICE_EMOTIONS.SERIOUS:
    case EMY_VOICE_EMOTIONS.ANNOYED:
      return 'thinking';
    case EMY_VOICE_EMOTIONS.SAD:
    case EMY_VOICE_EMOTIONS.SLEEPY:
      return 'sad';
    case EMY_VOICE_EMOTIONS.HAPPY:
    case EMY_VOICE_EMOTIONS.EXCITED:
    case EMY_VOICE_EMOTIONS.AFFECTIONATE:
    case EMY_VOICE_EMOTIONS.SHY:
    case EMY_VOICE_EMOTIONS.TEASING:
      return 'idea';
    default:
      return 'idle';
  }
}

function buildTtsInstructions({ emotion, profile, pauseStyle, expressiveness }) {
  const config = EMOTION_CONFIG[emotion] || EMOTION_CONFIG[EMY_VOICE_EMOTIONS.NEUTRAL];
  const expressiveLine =
    expressiveness === 'high'
      ? 'Use um pouco mais de expressao e pequenas variacoes naturais.'
      : expressiveness === 'low'
        ? 'Mantenha a expressao discreta e a fala mais limpa.'
        : 'Use expressao natural, sem exagerar.';

  return [
    'Fale em portugues brasileiro como a Emy, de forma humana, proxima e conversada.',
    'Identidade vocal: voz feminina jovem-adulta, macia, clara e acolhedora, com brilho leve e sem soar infantil.',
    'Fale perto, como numa conversa intima, nunca como locutora nem como assistente generica.',
    'Use uma cadencia natural e um pouco suave, com finais de frase relaxados, micro-pausas organicas e pequenas variacoes de ritmo.',
    'Evite diccao excessivamente perfeita, leitura formal ou interpretacao teatral.',
    profile.instruction,
    config.instruction,
    expressiveLine,
    `Estilo de pausa: ${pauseStyle}.`,
    'Nao leia markdown, codigo, URLs, JSON, listas artificiais ou caracteres de formatacao como texto literal.',
    'Evite soar como uma assistente generica; preserve o sentido do texto sem inventar informacao nova.',
  ].join(' ');
}

export function VoiceDirector({
  text = '',
  speechText = '',
  emotion,
  voiceProfile,
  voiceSettings,
  mode,
  context,
} = {}) {
  const settings = normalizeVoiceSettings({
    ...readEmyVoiceSettings(),
    ...(voiceSettings && typeof voiceSettings === 'object' ? voiceSettings : {}),
  });
  const profile = getEmyVoiceProfile(voiceProfile || settings.voiceProfile);
  const directedEmotion = inferVoiceEmotion(speechText || text, {
    requestedEmotion: emotion,
    mode,
    context,
  });
  const config = EMOTION_CONFIG[directedEmotion] || EMOTION_CONFIG[EMY_VOICE_EMOTIONS.NEUTRAL];
  const noise = (stableHash(`${directedEmotion}:${profile.id}:${speechText || text}`) % 1000) / 1000;
  const [minSpeed, maxSpeed] = config.speedRange;
  const baseSpeed = minSpeed + (maxSpeed - minSpeed) * noise;
  const speed = clamp(round(baseSpeed * getSpeedMultiplier(settings.speed), 3), 0.86, 1.12);
  const expressivenessOffset = getExpressivenessOffset(settings.expressiveness);
  const intensity = clamp(config.intensity + expressivenessOffset, 0.12, 0.9);
  const energy = clamp(config.energy + expressivenessOffset * 0.7, 0.1, 0.9);

  return {
    emotion: directedEmotion,
    energy,
    speed,
    pitch: clamp(round(config.pitch * (1 + expressivenessOffset), 3), -0.06, 0.06),
    volume: settings.volume,
    pauseStyle: config.pauseStyle,
    intensity,
    voiceProfile: profile.id,
    voiceProfileLabel: profile.label,
    voice: profile.providerVoice,
    instructions: buildTtsInstructions({
      emotion: directedEmotion,
      profile,
      pauseStyle: config.pauseStyle,
      expressiveness: settings.expressiveness,
    }),
    live2d: {
      emotion: directedEmotion,
      poseState: getLive2DPoseForVoiceEmotion(directedEmotion),
      visualState: getLive2DVisualStateForVoiceEmotion(directedEmotion),
    },
  };
}

export function buildSpeechChunks(value = '', maxChunkLength = 460) {
  const text = String(value || '').trim();
  if (!text) return [];

  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
  const chunks = [];
  let current = '';

  sentences.forEach((sentence) => {
    const next = sentence.trim();
    if (!next) return;

    if ((current + ' ' + next).trim().length > maxChunkLength && current) {
      chunks.push(current.trim());
      current = next;
      return;
    }

    current = [current, next].filter(Boolean).join(' ');
  });

  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export function createEmySpeechPlan(text = '', options = {}) {
  const originalText = String(text || '').replace(/\s+/g, ' ').trim();
  const settings = normalizeVoiceSettings({
    ...readEmyVoiceSettings(),
    ...(options.voiceSettings && typeof options.voiceSettings === 'object' ? options.voiceSettings : {}),
  });
  const enhancedOverride = options.enhancedVoiceEnabled ?? options.voiceSettings?.enhancedVoiceEnabled;
  const enhanced = enhancedOverride != null
    ? isEnhancedVoiceEnabled(enhancedOverride)
    : isEnhancedVoiceEnabled();
  const speechText = enhanced
    ? humanizeSpeechText(text, options)
    : limitSpeechLength(originalText, MAX_LEGACY_SPEECH_LENGTH, '');
  const director = enhanced
    ? VoiceDirector({
        text: originalText,
        speechText,
        emotion: options.emotion,
        voiceProfile: options.voiceProfile,
        voiceSettings: settings,
        mode: options.mode,
        context: options.context,
      })
    : {
        emotion: EMY_VOICE_EMOTIONS.NEUTRAL,
        energy: 0.4,
        speed: 1,
        pitch: 0,
        volume: 1,
        pauseStyle: 'legacy',
        intensity: 0.4,
        voiceProfile: 'emy-natural',
        voiceProfileLabel: EMY_VOICE_PROFILES['emy-natural'].label,
        voice: EMY_CANONICAL_PROVIDER_VOICE,
        instructions: '',
        live2d: {
          emotion: EMY_VOICE_EMOTIONS.NEUTRAL,
          poseState: 'default',
          visualState: 'idle',
        },
      };

  return {
    enhanced,
    originalText,
    speechText,
    chunks: buildSpeechChunks(speechText),
    provider: 'openai',
    model: 'gpt-4o-mini-tts',
    ttsSupports: {
      instructions: true,
      speed: true,
      pitch: false,
      ssml: false,
      emotionParameter: false,
    },
    ...director,
  };
}

export function createVoiceABTest(text = '', options = {}) {
  return {
    old: createEmySpeechPlan(text, { ...options, enhancedVoiceEnabled: false }),
    enhanced: createEmySpeechPlan(text, { ...options, enhancedVoiceEnabled: true }),
  };
}
