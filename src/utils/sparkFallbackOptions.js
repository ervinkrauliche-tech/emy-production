// src/utils/sparkFallbackOptions.js
// Fallbacks da Emy Sparks: mensagens curtas, brasileiras e copiaveis.

const POOLS = {
  start_topic: [
    'do nada lembrei de você agora',
    'e aí, sumida kkk como cê tá?',
    'não sei por quê, mas você parece ter umas histórias boas kkk',
    'me diz uma coisa rápida',
    'tu tem cara de quem some e volta como se nada tivesse acontecido kkk',
    'vim puxar assunto antes que eu perca a coragem',
    'você apareceu na minha cabeça e eu resolvi não ignorar',
    'tenho uma teoria sobre você, mas ainda falta uma pista',
    'você parece tranquila, mas eu desconfio um pouco dessa pose kkk',
    'cheguei sem roteiro, mas com vontade de conversar',
  ],

  keep_interest: [
    'pera, agora fiquei curioso',
    'não joga essa informação e some não kkk',
    'tá, mas essa parte aí você vai ter que explicar melhor',
    'continua, agora eu quero saber onde isso foi parar',
    'calma, você não pode soltar isso e sair assim',
    'agora fiquei na dúvida real',
    'não para nessa parte não kkk',
    'espera, essa parte ficou boa demais pra parar',
    'você falou isso como se fosse pouca coisa kkk',
    'vai, me dá a versão sem resumir',
  ],

  ask_out: [
    'bora fazer alguma coisa essa semana?',
    'qualquer dia desses a gente podia tomar um café',
    'se eu te chamasse pra sair de leve essa semana, você iria?',
    'bora marcar algo sem muita enrolação?',
    'tenho uma ideia: a gente podia sair um dia desses',
    'acho que a gente devia testar esse papo pessoalmente',
    'bora tomar alguma coisa e ver se esse papo é bom ao vivo também?',
    'vou jogar a ideia: a gente podia sair um dia desses',
  ],

  bold: [
    'confesso que conversar com vc ta sendo bom demais',
    'vou admitir uma coisa: fico feliz quando vejo mensagem sua',
    'to gostando de te conhecer, de verdade',
    'acho que esse papo ainda pode ficar melhor',
    'vc consegue deixar a conversa leve sem esforco',
    'tem alguma coisa no nosso papo que me prende um pouco',
    'nao vou mentir, eu gosto quando vc aparece',
    'vc tem um jeito que da vontade de continuar conversando',
  ],

  reply: [
    'to bem sim, so meio na correria kkk e voce, melhorou um pouco?',
    'to bem tambem. mas e voce, ta melhorzinha?',
    'to tranquilo. fiquei pensando aqui se voce ja melhorou um pouco',
    'to bem sim kkk mas agora quero saber se voce ja ta melhor',
    'to de boa, obrigado por perguntar. e voce, conseguiu descansar?',
    'to bem, so naquela correria normal. mas voce ta melhor?',
    'to tranquilo por aqui. e voce, como ta se sentindo agora?',
    'to bem sim. mas me fala de voce, melhorou nem que seja um pouco?',
  ],

  praise: [
    'vc tem um jeito bom de conversar, sabia?',
    'não sei explicar, mas vc passa uma vibe boa',
    'gosto desse teu jeito leve de falar as coisas',
    'vc tem uma presença boa, mesmo por mensagem',
    'tem uma coisa no teu jeito que prende atenção',
    'gosto quando vc aparece por aqui, o papo fica melhor',
    'vc tem uma beleza meio difícil de ignorar',
    'seu jeito deixa a conversa mais fácil',
  ],

  ask_instagram: [
    'me passa teu insta depois? prometo não julgar as fotos antigas kkk',
    'qual é teu insta? acho que seu perfil deve combinar com esse mistério todo',
    'me manda teu insta, fiquei curioso pra te conhecer fora daqui também',
    'se não for invasivo, me passa teu insta?',
    'bora trocar insta? acho mais fácil continuar por lá',
    'me passa teu @ depois, quero ver se tua energia é a mesma nas fotos',
    'qual teu insta? prometo chegar sem entrevista por lá',
    'me passa teu insta, se vc estiver confortável',
  ],

  instagram_story_reply: [
    'essa foto ficou boa demais, onde foi isso?',
    'tá vivendo bem demais hein kkk',
    'não sei o contexto, mas essa foto entregou vibe boa',
    'esse story ficou com cara de dia bom',
    'essa aí eu precisei responder, ficou boa demais',
    'o contexto eu não tenho, mas a curiosidade veio',
    'essa foto tem uma vibe boa demais',
    'onde foi isso? fiquei curioso real',
  ],

  instagram_highlight_reply: [
    'esse destaque aqui me deixou curioso kkk onde foi?',
    'tava olhando seus destaques e esse rolê aí chamou atenção',
    'esse lugar aí parece ter sido bom demais',
    'esse destaque entregou mais personalidade do que muita bio',
    'preciso admitir que esse destaque me prendeu um pouco',
    'esse rolê dos destaques parece ter história',
    'esse destaque aqui merecia um contexto melhor kkk',
    'essa parte dos teus destaques ficou boa demais',
  ],

  instagram_post_comment: [
    'essa foto ficou muito sua vibe',
    'aqui você acertou demais',
    'essa ficou com cara de capa de playlist',
    'essa foto tem uma energia muito boa',
    'essa ficou simples e boa demais',
    'não vou mentir, essa foto combinou muito contigo',
    'essa ficou daquelas que dá vontade de perguntar o contexto',
    'essa aqui ficou forte sem precisar forçar',
  ],

  instagram_profile_hook: [
    'vi uma coisa no teu perfil que me deixou curioso',
    'teu perfil passa uma vibe específica, mas ainda tô tentando descobrir qual',
    'tem uma coisa no teu perfil que entrega muito sua personalidade kkk',
    'olhei teu perfil e fiquei com uma teoria sobre você',
    'teu perfil tem cara de quem rende assunto bom',
    'tem um detalhe no teu perfil que eu não consegui ignorar',
    'teu perfil passa uma vibe tranquila, mas eu desconfio um pouco kkk',
    'vi teu perfil e agora fiquei querendo entender a história por trás',
  ],

  instagram_reaction_reply: [
    'essa reação aí foi aprovação ou só educação? kkk',
    'vou interpretar essa reação como sinal positivo',
    'curtiu então? agora fiquei curioso',
    'essa reação contou como resposta ou ainda falta contexto? kkk',
    'vou aceitar essa reação como um começo de conversa',
    'essa curtida aí me deixou com uma dúvida boa',
    'não sei se foi sem querer, mas vou aproveitar a brecha kkk',
    'essa reação veio em boa hora',
  ],

  rekindle: [
    'sumiu do meu mapa, mas resolvi aparecer sem cobrança kkk',
    'passei aqui só pra ver se vc ainda lembra que eu existo',
    'vou fingir naturalidade e puxar assunto de novo',
    'do nada lembrei do nosso papo e achei justo voltar aqui',
    'não vou mentir, deu vontade de saber como vc tá',
    'apareci sem motivo sério, só vontade de conversar um pouco',
    'acho que deixei esse papo esfriar demais, então vim corrigir',
    'ei, ainda posso voltar pra essa conversa ou perdi o prazo? kkk',
  ],

  good_morning: [
    'bom diaa, espero que teu dia seja leve hoje',
    'bom dia, só passando pra desejar um dia bom mesmo',
    'bom dia. hoje eu acordei lembrando de vc',
    'bom dia, bonita. espero que vc tenha dormido bem',
    'bom diaa, que seu dia seja tranquilo e sem gente chata',
    'bom dia, linda. não vou mentir, lembrei de vc cedo hoje',
    'bom diaa, só passando pra lembrar que vc é bonita até quando some',
    'bom dia, bonita. espero que teu dia combine contigo',
    'bom dia. vc tem uma beleza meio difícil de ignorar',
    'bom dia, linda. tentei pensar em algo normal, mas vc atrapalha',
  ],

  post_date: [
    'gostei de hoje, foi leve de um jeito bom',
    'cheguei em casa pensando que nosso papo foi melhor do que eu esperava',
    'curti te ver hoje, de verdade',
    'hoje foi bom. gostei da sua companhia',
    'gostei do nosso encontro, acho que a gente combinou bem ao vivo',
    'foi bom te encontrar hoje, fiquei com vontade de repetir',
    'curti hoje. vc é ainda melhor ao vivo',
    'cheguei bem e queria dizer que gostei de ter te visto',
  ],

  apologize: [
    'pensei melhor e vi que eu podia ter lidado com isso de um jeito melhor',
    'desculpa por como eu falei, não era pra soar daquele jeito',
    'eu errei nessa parte e queria te pedir desculpa de verdade',
    'não quero transformar isso em drama, só reconhecer que eu podia ter feito melhor',
    'desculpa. eu entendi teu lado melhor agora',
    'fui mal por aquilo, assumo que passei do ponto',
    'queria te pedir desculpa sem enrolar: eu errei no jeito',
    'não quero justificar, só pedir desculpa e tentar fazer melhor',
  ],

  light_flirt: [
    'confesso que conversar com vc ta sendo a melhor parte do meu dia',
    'vc sempre consegue me fazer sorrir, sabia?',
    'acho que a conversa ta boa, mas ainda pode ficar melhor',
    'to gostando de te conhecer. vc parece bem interessante',
    'vou admitir uma coisa: fico feliz quando vejo uma mensagem sua',
    'gosto do jeito que nosso papo vai acontecendo',
    'tem alguma coisa nessa conversa que me deixa curioso',
    'vc deixa o papo leve de um jeito bom',
  ],

  date_idea: [
    'a gente podia tomar um café sem pressa qualquer dia desses',
    'tenho uma ideia simples: comida boa e uma conversa sem roteiro',
    'bora fazer um rolê leve essa semana, sem muita produção?',
    'a gente podia escolher um lugar tranquilo e ver se o papo rende ao vivo',
    'topa um café ou alguma coisa simples um dia desses?',
    'acho que um rolê curto combinaria com a gente',
    'se sua semana deixar, a gente podia marcar algo leve',
    'vou jogar uma ideia: um lugar gostoso, conversa boa e zero pressão',
  ],

  disliked_ending: [
    'sério? eu também achei esse final meio nada a ver kkk',
    'simmm, parecia que faltou alguma coisa né?',
    'pior que eu também esperava mais desse final',
    'eu também não curti muito não kkk ficou meio sem graça',
    'nossa, total. o começo prometeu mais do que entregou',
    'também achei meio estranho kkk parecia que faltou fechar direito',
    'sim, eu fiquei com a mesma sensação. terminou meio jogado né?',
    'eu também não comprei muito esse final não kkk',
  ],

  anxiety: [
    'calma kkk respira antes de mandar outra',
    'eu esperaria um pouco antes de falar mais',
    'não manda no impulso não, deixa a pessoa respirar',
    'segura um pouco. Se ela quiser, ela volta',
    'melhor não parecer que você ficou preso nisso',
  ],

  generic: [
    'do nada lembrei de você agora',
    'e aí, sumida kkk como cê tá?',
    'me diz uma coisa rápida',
    'tu tem cara de quem some e volta como se nada tivesse acontecido kkk',
    'não sei por quê, mas você parece ter umas histórias boas kkk',
  ],
};

const TAG_ALIASES = {
  'mais natural': 'Mais natural',
  'mais leve': 'Mais leve',
  'boa pra continuar': 'Boa pra continuar',
  'boa para continuar': 'Boa pra continuar',
  'boa pra flertar': 'Boa pra flertar',
  'boa para flertar': 'Boa pra flertar',
  'mais ousada': 'Mais ousada',
  'mais ousado': 'Mais ousada',
  'melhor opcao': 'Melhor opção',
  'melhor opção': 'Melhor opção',
  recomendado: 'Melhor opção',
  recomendada: 'Melhor opção',
};

const DEFAULT_TAG_TYPES = {
  'Mais natural': 'gold',
  'Mais leve': 'gold',
  'Boa pra continuar': 'green',
  'Boa pra flertar': 'red',
  'Mais ousada': 'red',
  'Melhor opção': 'purple',
};

const ALLOWED_TAG_TYPES = new Set(['', 'purple', 'gold', 'red', 'green']);

const BAD_PATTERNS = [
  /ilumina (o )?meu dia/i,
  /radiante/i,
  /bel[ií]ssima/i,
  /t[aã]o incr[ií]vel quanto voc[eê]/i,
  /banda de rock/i,
  /pedindo bis/i,
  /fila do p[aã]o/i,
  /cantada pronta/i,
  /se voc[eê] pudesse/i,
  /se pudesse/i,
  /qual personagem/i,
  /qual superpoder/i,
  /qual comida/i,
  /se sua vida fosse/i,
  /se a sua vida fosse/i,
  /legume/i,
  /anima[cç][aã]o/i,
  /quiz/i,
  /vi algo que me lembrou de voc[eê]/i,
  /vamos conversar/i,
  /posso conhecer mais sobre voc[eê]/i,
  /conhecer mais sobre voc[eê]/i,
  /voc[eê] tem algo especial/i,
  /tem algo especial em voc[eê]/i,
  /me chama aten[cç][aã]o/i,
  /qual foi a [uú]ltima coisa que.*rir/i,
  /preciso de uma boa hist[oó]ria/i,
  /s[eé]rie ou filme/i,
  /filme que voc[eê] est[aá] viciado/i,
  /o que voc[eê] pensa sobre isso/i,
  /me conta sua hist[oó]ria/i,
  /quero saber.*me conta/i,
  /frustrante/i,
  /decepcionante/i,
  /impactante/i,
  /complexo/i,
  /perspectiva/i,
  /impactante/i,
  /voc[eê] [eé] do time/i,
  /vc [eé] do time/i,
  /qual parte .* gostou/i,
  /o que .*mudaria/i,
  /conte-me/i,
  /gostaria de/i,
  /poderia/i,
  /me conta um detalhe bom do seu dia/i,
  /se eu tivesse que adivinhar/i,
  /me fala uma opini[aã]o/i,
];

const FORMAL_WORDS = [
  'vamos conversar',
  'posso conhecer',
  'gostaria',
  'poderia',
  'conte-me',
  'me conte',
  'preciso de uma boa história',
  'me chama atenção',
  'frustrante',
  'decepcionante',
  'impactante',
  'complexo',
  'perspectiva',
  'radiante',
  'belíssima',
  'belissima',
  'ilumina meu dia',
  'tão incrível quanto você',
  'tao incrivel quanto voce',
  'banda de rock',
  'pedindo bis',
  'fila do pão',
  'fila do pao',
  'você é do time',
  'voce e do time',
  'vc e do time',
  'qual parte você mais gostou',
  'qual parte vc mais gostou',
  'o que você mudaria',
  'o que vc mudaria',
];

function cleanText(value = '') {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([?.!,])/g, '$1')
    .trim();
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

function naturalizeOptionVoice(value = '') {
  const variants = ['vc', 'vc', 'vc', 'vc', 'você', 'voce', 'cê', 'oce'];
  const variant = variants[hashText(value) % variants.length];

  return String(value || '')
    .replace(/(^|[\s([{'"“‘])voc[eê](?=$|[\s.,?!;:)\]}'"”’])/gi, (_match, prefix) => `${prefix}${variant}`)
    .replace(/\.\s+(vc|você|voce|cê|oce)(?=$|[\s.,?!;:)\]}'"”’])/gi, ', $1')
    .replace(/\s+\?/g, '?')
    .replace(/\.+$/g, '')
    .trim();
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
    .replace(/\bbelíssima\b/gi, 'bonita');
}

function stripEmojiFromOptionText(value = '') {
  return naturalizeOptionVoice(softenExclamationMarks(cleanText(casualizeRoboticSparkText(value))))
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\p{Emoji_Modifier}/gu, '')
    .replace(/\p{Emoji_Component}/gu, '')
    .replace(/[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '')
    .replace(/[\u{20E3}\u{FE00}-\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([?.!,;:])/g, '$1')
    .trim();
}

function hashText(value = '') {
  const text = String(value || '');
  let hash = 0;

  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }

  return hash;
}

function rotatePool(pool, seedText = '') {
  const list = Array.isArray(pool) ? [...pool] : [];
  if (list.length === 0) return [];

  const start = hashText(seedText) % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
}

function normalizeForCompare(value = '') {
  return stripEmojiFromOptionText(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/["']/g, '')
    .replace(/[.!?]+$/g, '')
    .trim();
}

function isGenericInterviewQuestion(text = '') {
  const normalized = normalizeForCompare(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const genericPatterns = [
    /\bse voce pudesse\b/,
    /\bse pudesse\b/,
    /\bquem voce escolheria\b/,
    /\bem qualquer epoca\b/,
    /\bpara qualquer lugar\b/,
    /\bonde seria\b/,
    /\bjantar com qualquer pessoa famosa\b/,
    /\bqual personagem\b/,
    /\bqual superpoder\b/,
    /\bqual comida\b/,
    /\blegume\b/,
    /\banimacao\b/,
    /\bqual e (a sua|sua) comida\b/,
    /\bqual e (o seu|seu) filme\b/,
    /\bqual e (a sua|sua) musica\b/,
    /\bqual e (o seu|seu) livro\b/,
    /\bqual e (a sua|sua) serie\b/,
    /\bqual foi a maior vergonha\b/,
    /\bse (a )?sua vida fosse\b/,
    /\bse (o )?seu dia tivesse um titulo\b/,
    /\bpergunta (seria|dificil|aleatoria)\b/,
  ];

  return genericPatterns.some((pattern) => pattern.test(normalized));
}

function optionText(value) {
  return typeof value === 'string' ? value : value?.text;
}

function buildAvoidSet(values = []) {
  return new Set(
    (Array.isArray(values) ? values : [])
      .flatMap((item) => (Array.isArray(item) ? item : [item]))
      .map(optionText)
      .map(normalizeForCompare)
      .filter(Boolean)
  );
}

export function detectSparkIntent(text = '') {
  const lower = String(text || '').toLowerCase();

  if (
    lower.includes('praise') ||
    lower.includes('compliment') ||
    lower.includes('elogiar') ||
    lower.includes('elogio')
  ) {
    return 'praise';
  }

  if (lower.includes('instagram_story_reply') || (lower.includes('instagram') && lower.includes('story'))) {
    return 'instagram_story_reply';
  }

  if (lower.includes('instagram_highlight_reply') || lower.includes('destaque')) {
    return 'instagram_highlight_reply';
  }

  if (lower.includes('instagram_post_comment') || lower.includes('comentar foto') || lower.includes('foto/post') || lower.includes('post')) {
    return 'instagram_post_comment';
  }

  if (lower.includes('instagram_profile_hook') || lower.includes('perfil')) {
    return 'instagram_profile_hook';
  }

  if (lower.includes('instagram_reaction_reply') || lower.includes('reação') || lower.includes('reacao') || lower.includes('curtida')) {
    return 'instagram_reaction_reply';
  }

  if (
    lower.includes('ask_instagram') ||
    lower.includes('pedir_instagram') ||
    lower.includes('instagram') ||
    lower.includes('insta')
  ) {
    return 'ask_instagram';
  }

  if (
    lower.includes('rekindle') ||
    lower.includes('revive') ||
    lower.includes('reacender') ||
    lower.includes('esfriou')
  ) {
    return 'rekindle';
  }

  if (
    lower.includes('good_morning') ||
    lower.includes('bom_dia') ||
    lower.includes('bom dia')
  ) {
    return 'good_morning';
  }

  if (
    lower.includes('post_date') ||
    lower.includes('after_date') ||
    lower.includes('pos_encontro') ||
    lower.includes('pós-encontro') ||
    lower.includes('pos encontro') ||
    lower.includes('pós encontro')
  ) {
    return 'post_date';
  }

  if (
    lower.includes('apologize') ||
    lower.includes('apology') ||
    lower.includes('pedir_desculpa') ||
    lower.includes('pedir desculpa') ||
    lower.includes('desculpa')
  ) {
    return 'apologize';
  }

  if (
    lower.includes('light_flirt') ||
    lower.includes('soft_flirt') ||
    lower.includes('flertar') ||
    lower.includes('flerte') ||
    lower.includes('flertar_leve') ||
    lower.includes('flerte leve')
  ) {
    return 'light_flirt';
  }

  if (
    lower.includes('date_idea') ||
    lower.includes('ideia_de_encontro') ||
    lower.includes('ideia de encontro')
  ) {
    return 'date_idea';
  }

  if (
    lower.includes('chamar pra sair') ||
    lower.includes('chamar para sair') ||
    lower.includes('sair') ||
    lower.includes('encontro') ||
    lower.includes('convidar')
  ) {
    return 'ask_out';
  }

  if (
    lower.includes('manter') ||
    lower.includes('continuar') ||
    lower.includes('interesse') ||
    lower.includes('não deixar morrer') ||
    lower.includes('nao deixar morrer') ||
    lower.includes('deixar morrer')
  ) {
    return 'keep_interest';
  }

  if (
    lower.includes('ousad') ||
    lower.includes('atitude') ||
    lower.includes('provocar')
  ) {
    return 'bold';
  }

  if (
    lower.includes('responder') ||
    lower.includes('resposta') ||
    lower.includes('ela disse') ||
    lower.includes('ele disse') ||
    lower.includes('mensagem dela') ||
    lower.includes('mensagem dele')
  ) {
    return 'reply';
  }

  if (
    lower.includes('visualizou') &&
    (
      lower.includes('assunto') ||
      lower.includes('falar') ||
      lower.includes('escola') ||
      lower.includes('aconteceu') ||
      lower.includes('aconteceu com nos') ||
      lower.includes('aconteceu com a gente')
    )
  ) {
    return 'start_topic';
  }

  if (
    lower.includes('ansios') ||
    lower.includes('demorou') ||
    lower.includes('visualizou') ||
    lower.includes('não respondeu') ||
    lower.includes('nao respondeu')
  ) {
    return 'anxiety';
  }

  if (
    lower.includes('começar') ||
    lower.includes('comecar') ||
    lower.includes('puxar assunto') ||
    lower.includes('assunto') ||
    lower.includes('iniciar')
  ) {
    return 'start_topic';
  }

  return 'generic';
}

function normalizeTagLabel(value = '') {
  return TAG_ALIASES[normalizeForCompare(value)] || '';
}

function normalizeTagType(value = '', tag = '') {
  const raw = String(value || '').trim().toLowerCase();
  if (ALLOWED_TAG_TYPES.has(raw)) return raw;
  return DEFAULT_TAG_TYPES[tag] || '';
}

function optionSuggestsBoldTag(text = '') {
  const lower = normalizeForCompare(text);

  return [
    'ousad',
    'flert',
    'provoc',
    'problema',
    'perig',
    'cuidado',
    'te ver',
    'curioso demais',
  ].some((item) => lower.includes(item));
}

function getTagDistribution(intent = '', options = []) {
  const normalizedIntent = intent === 'start_subject' ? 'start_topic' : intent === 'more_bold' ? 'bold' : intent === 'reply_message' ? 'reply' : intent;
  const hasBoldOption = options.some((option) => optionSuggestsBoldTag(option?.text || option));
  const isInstagramIntent = [
    'instagram_story_reply',
    'instagram_highlight_reply',
    'instagram_post_comment',
    'instagram_profile_hook',
    'instagram_reaction_reply',
  ].includes(normalizedIntent);

  if (normalizedIntent === 'keep_interest' || normalizedIntent === 'reply' || normalizedIntent === 'rekindle' || isInstagramIntent) {
    return [
      { tag: 'Boa pra continuar', tagType: 'green' },
      { tag: 'Mais leve', tagType: 'gold' },
      ...(hasBoldOption ? [{ tag: 'Mais ousada', tagType: 'red' }] : []),
    ];
  }

  if (normalizedIntent === 'bold' || normalizedIntent === 'light_flirt') {
    return [
      { tag: 'Boa pra flertar', tagType: 'red' },
      { tag: 'Mais natural', tagType: 'gold' },
      { tag: 'Mais ousada', tagType: 'red' },
    ];
  }

  if (normalizedIntent === 'ask_out' || normalizedIntent === 'date_idea' || normalizedIntent === 'ask_instagram') {
    return [
      { tag: 'Mais natural', tagType: 'gold' },
      { tag: 'Boa pra continuar', tagType: 'green' },
      { tag: 'Mais leve', tagType: 'gold' },
    ];
  }

  return [
    { tag: 'Mais natural', tagType: 'gold' },
    { tag: 'Boa pra continuar', tagType: 'green' },
    { tag: 'Boa pra flertar', tagType: 'red' },
  ];
}

export function sanitizeOptionTags(options = [], intentText = '') {
  const source = Array.isArray(options) ? options : [];
  const normalizedOptions = source
    .map((option) => ({
      ...(option && typeof option === 'object' ? option : {}),
      text: optionText(option),
    }))
    .filter((option) => cleanText(option.text));
  const usedLabels = new Set();
  const usedTypes = new Set();
  let taggedCount = 0;

  return normalizedOptions.map((option) => {
    const selectedTag = normalizeTagLabel(
      option.badge ||
        option.tone ||
        option.style ||
        ''
    );
    const selectedTagType = normalizeTagType(option.tagType, selectedTag);
    const tagKey = selectedTag.toLowerCase();
    const shouldHideTag =
      !selectedTag ||
      taggedCount >= 3 ||
      usedLabels.has(tagKey) ||
      (selectedTagType && usedTypes.has(selectedTagType));

    if (!shouldHideTag) {
      taggedCount += 1;
      usedLabels.add(tagKey);
      if (selectedTagType) usedTypes.add(selectedTagType);
    }

    return {
      ...option,
      tag: shouldHideTag ? '' : selectedTag,
      tagType: shouldHideTag ? '' : selectedTagType,
    };
  });
}

function hasBadPattern(text = '') {
  const clean = cleanText(text);
  const lower = clean.toLowerCase();

  if (!clean) return true;
  if (isGenericInterviewQuestion(clean)) return true;
  if (BAD_PATTERNS.some((pattern) => pattern.test(clean))) return true;
  if (FORMAL_WORDS.some((word) => lower.includes(word))) return true;
  if (clean.length > 92 && !lower.includes('kkkk')) return true;

  return false;
}

function replacementFor(text = '', context = '') {
  const intent = detectSparkIntent(`${context} ${text}`);
  const pool = POOLS[intent] || POOLS.generic;
  return rotatePool(pool, `${context} ${text}`)[0] || POOLS.generic[0];
}

export function naturalizeSparkOptionText(text = '', context = '') {
  const clean = stripEmojiFromOptionText(text);

  if (hasBadPattern(clean)) {
    return replacementFor(clean, context);
  }

  let next = clean;

  next = next.replace(/\bpara\b/gi, 'pra');
  next = next.replace(/\bestou\b/gi, 'tô');
  next = next.replace(/\bestá\b/gi, 'tá');
  next = next.replace(/\bvocê está\b/gi, 'cê tá');
  next = next.replace(/\bVoc[eê] est[aá]\b/g, 'cê tá');
  next = next.replace(/\bnão é\?/gi, 'né?');

  if (next.length < 70 && !/[?!…]$/.test(next)) {
    next = next.replace(/\.$/, '');
  }

  return next;
}

function getLatestCounterpartMessage(userText = '', options = {}) {
  const direct = cleanText(
    options.latestCounterpartMessage ||
    options.currentCounterpartMessage ||
    options.lastCounterpartMessage ||
    ''
  );

  if (direct) return direct;

  const quoted = [];
  const quoteRegex = /["'“”‘’]([^"'“”‘’]{2,260})["'“”‘’]/g;
  let match = quoteRegex.exec(String(userText || ''));
  while (match) {
    quoted.push(cleanText(match[1]));
    match = quoteRegex.exec(String(userText || ''));
  }

  return quoted[quoted.length - 1] || '';
}

function isSimpleCounterpartQuestion(text = '') {
  const lower = normalizeForCompare(text);

  return [
    'e vc como ta',
    'e voce como ta',
    'vc como ta',
    'voce como ta',
    'e voce',
    'e vc',
    'como foi seu dia',
    'tudo bem',
    'melhorou',
    'ta melhor',
    'esta melhor',
  ].some((cue) => lower.includes(cue));
}

function isDislikedEndingContext(text = '') {
  const lower = normalizeForCompare(text);
  return (
    (lower.includes('nao gostei') || lower.includes('nao curti') || lower.includes('achei ruim') || lower.includes('esperava mais')) &&
    (lower.includes('final') || lower.includes('fim') || lower.includes('terminou'))
  );
}

function isSeriesContext(text = '') {
  const lower = normalizeForCompare(text);

  return [
    'stranger things',
    'netflix',
    'serie',
    'assistindo',
    'assistir',
    'vendo serie',
    'to vendo',
    'estou vendo',
    'o que estou fazendo',
    'oque estou fazendo',
  ].some((cue) => lower.includes(cue));
}

function buildSeriesFallbackPool(userText = '') {
  const lower = normalizeForCompare(userText);
  const show = lower.includes('stranger') ? 'stranger things' : 'essa série';

  return [
    `to vendo ${show} aqui e acabei entrando numa teoria meio nada a ver`,
    `to vendo ${show} e tem uma cena que eu precisava comentar com alguem kkk`,
    `to numa missao importante aqui: descobrir se ${show} ainda me prende`,
    `to vendo ${show} e lembrando que eu sou pessimo pra assistir sem comentar tudo`,
    `to vendo ${show} aqui e ja achei um detalhe estranho demais pra ignorar`,
    `to fingindo que vou ver so um episodio de ${show}, mas a gente sabe como isso acaba`,
    `to vendo ${show} e agora quero saber se vc tambem fica criando teoria do nada`,
    `to assistindo ${show} e tentando decidir se isso aqui e nostalgia ou vicio mesmo`,
  ];
}

function extractCustomContextTopic(context = '') {
  return cleanText(context)
    .replace(/^sobre\s+/i, '')
    .replace(/^contexto\s*:?\s*/i, '')
    .replace(/^tema\s*:?\s*/i, '')
    .trim();
}

function buildCustomContextFallbackPool(context = '') {
  const topic = extractCustomContextTopic(context);
  const lower = normalizeForCompare(topic);

  if (!topic) return [];

  if (lower.includes('star wars')) {
    return [
      'vi uma coisa de Star Wars e lembrei de vc kkk',
      'me diz uma coisa: vc e mais Jedi ou Sith?',
      'tenho uma teoria sobre vc e Star Wars, mas preciso confirmar',
      'vc parece o tipo de pessoa que defenderia Star Wars com argumentos serios',
      'qual cena de Star Wars vc nunca cansa de rever?',
      'se vc tivesse que escolher um lado da Forca, qual seria?',
      'acho que seu gosto por Star Wars diz mais sobre vc do que parece kkk',
      'pergunta importante: vc aceitaria maratonar Star Wars ou ia reclamar no meio?',
    ];
  }

  return [
    `vi uma coisa sobre ${topic} e lembrei de vc kkk`,
    `me diz uma coisa sobre ${topic}: vc curte mesmo ou so acha interessante?`,
    `tenho uma teoria sobre vc e ${topic}, mas preciso confirmar`,
    `${topic} parece um assunto que renderia uma conversa boa contigo`,
    `pergunta rapida: qual sua parte favorita de ${topic}?`,
    `acho que ${topic} combina com uma conversa meio aleatoria agora`,
    `vc parece o tipo de pessoa que teria uma opiniao forte sobre ${topic}`,
    `se eu puxar assunto sobre ${topic}, vc entra no papo ou foge?`,
  ];
}

function isNextStepIntent(options = {}) {
  return String(options.followUpIntent || options.action || options.adaptiveAction || '').toLowerCase() === 'next_step';
}

function buildNextStepFallbackPool(options = {}) {
  const selected = cleanText(options.selectedOptionText || options.lastFocusedOptionText || options.focusedOptionText || '');
  const lower = normalizeForCompare(selected);

  if (lower.includes('adivinhar') || lower.includes('chutar') || lower.includes('por onde eu comeco')) {
    return [
      'deixa eu chutar: teu dia foi corrido, mas vc fingiu que tava tudo sob controle',
      'vou começar pelo básico: hoje vc tá mais cansada do que quer admitir',
      'acho que seu dia teve cara de "só queria chegar em casa e sumir um pouco"',
      'posso começar pelo seu humor de hoje ou isso já entrega demais?',
      'vou tentar adivinhar seu dia em uma frase: muita coisa acontecendo e pouca paciência sobrando',
      'meu chute é que vc teve um dia cheio, mas tentou parecer plena kkk',
      'deixa eu adivinhar: vc prometeu descansar e acabou resolvendo mil coisas',
      'vou começar arriscando baixo: hoje sua paciência durou menos que o normal',
    ];
  }

  if (selected) {
    return [
      `${selected} e se ela entrar na brincadeira, vc puxa mais um detalhe`,
      `eu mandaria isso e depois esperaria ela te dar uma brecha pra continuar`,
      `o próximo passo é manter leve: responde no mesmo clima e não explica demais`,
      `continua pela mesma ideia, só deixando espaço pra ela brincar junto`,
      `manda uma continuação curta, sem mudar de assunto nem parecer roteiro`,
    ];
  }

  return [];
}

function buildReplyFallbackPool(userText = '', options = {}) {
  const latestCounterpartMessage = getLatestCounterpartMessage(userText, options);

  if (isDislikedEndingContext(`${latestCounterpartMessage} ${userText}`)) {
    return POOLS.disliked_ending;
  }

  if (isSimpleCounterpartQuestion(latestCounterpartMessage || userText)) {
    return [
      'to bem sim, so meio na correria kkk e voce, melhorou um pouco?',
      'to tranquilo. mas e voce, ja ta melhorzinha?',
      'to bem tambem, obrigado por perguntar. e voce, ta descansando?',
      'to de boa kkk mas agora quero saber se voce ja ta melhor',
      'to bem sim. mas me fala de voce, como ta se sentindo agora?',
      'to tranquilo por aqui. voce conseguiu descansar um pouco?',
      'to bem, so naquela correria normal. e voce, melhorou?',
      'to bem sim kkk fiquei mais curioso pra saber se voce ta melhor',
    ];
  }

  return POOLS.reply;
}

export function buildFrontendSparkFallbackOptions(userText = '', options = {}) {
  const intent = options.intent || detectSparkIntent(`${options.rootActionType || options.actionType || options.quickActionId || ''} ${userText}`);
  const nextStepPool = isNextStepIntent(options) ? buildNextStepFallbackPool(options) : [];
  const withoutContext = Boolean(options.withoutContext || options.noCustomContext || options.noUserContext || options.contextMode === 'without_context');
  const customContext = cleanText(
    withoutContext
      ? ''
      : options.customContext ||
          options.contextText ||
          options.manualContext ||
          options.temporaryContext ||
          options.extraContext ||
          options.context ||
          ''
  );
  const customContextPool = customContext ? buildCustomContextFallbackPool(customContext) : [];
  const pool = nextStepPool.length > 0
    ? nextStepPool
    : customContextPool.length > 0
    ? customContextPool
    : !withoutContext && isSeriesContext(`${userText} ${options.latestSituationContext || ''}`)
    ? buildSeriesFallbackPool(userText)
    : intent === 'reply'
    ? withoutContext ? POOLS.reply : buildReplyFallbackPool(userText, options)
    : POOLS[intent] || POOLS.generic;
  const amount = Number(options.amount || 6);
  const seed = String(options.seed || options.variationSeed || '');
  const avoidSet = buildAvoidSet(options.avoidOptions || options.recentOptions || []);
  const rotated = rotatePool(pool, `${intent}:${userText}:${seed}`);
  const filtered = rotated.filter((text) => !avoidSet.has(normalizeForCompare(text)) && !hasBadPattern(text));
  const source = [...filtered];
  const selectedSet = new Set(source.map(normalizeForCompare));

  if (source.length < amount) {
    rotated.forEach((text) => {
      const key = normalizeForCompare(text);
      if (source.length >= amount || selectedSet.has(key) || avoidSet.has(key) || hasBadPattern(text)) return;
      source.push(text);
      selectedSet.add(key);
    });
  }

  return sanitizeOptionTags(source.slice(0, amount).map((text) => ({
    text: stripEmojiFromOptionText(text),
    tag: '',
    tagType: '',
  })), intent);
}

export default buildFrontendSparkFallbackOptions;
