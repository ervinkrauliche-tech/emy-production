// Emy Dark version
import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  Camera,
  Compass,
  Heart,
  HelpCircle,
  MessageCircle,
  PenLine,
  RefreshCw,
  Search,
  Shield,
  Smile,
  Sparkles,
} from 'lucide-react';

const MODE_CONFIG = {
  insight: {
    greeting: 'Tem algo acontecendo aqui…',
    sub: 'Vamos entender melhor antes de agir',
    shortcuts: [
      {
        id: 'analyze_conv',
        label: 'Analisar conversa',
        subtitle: 'Entender sinais e intenção',
        prompt: 'Peça para o usuário enviar a conversa, print ou resumo do que aconteceu antes de fazer qualquer análise.',
      },
      {
        id: 'send_print',
        label: 'Enviar print',
        subtitle: 'Analisar pela imagem',
        isFile: true,
      },
      {
        id: 'read_signals',
        label: 'Demonstrou interesse?',
        subtitle: 'Ler abertura e distância',
        prompt: 'Peça para o usuário enviar a mensagem, conversa ou situação concreta antes de dizer se a pessoa demonstrou interesse.',
      },
      {
        id: 'read_intent',
        label: 'O que quis dizer?',
        subtitle: 'Interpretar a mensagem',
        prompt: 'Peça para o usuário colar a mensagem da pessoa ou explicar o contexto antes de interpretar o que ela quis dizer.',
      },
    ],
  },

  sparks: {
    greeting: 'O que você quer comunicar?',
    sub: 'Me manda o contexto ou escolhe um caminho',
    shortcuts: [
      {
        id: 'responder',
        label: 'Responder mensagem',
        subtitle: 'Criar resposta para algo recebido',
        prompt: 'Ajude o usuário a responder uma mensagem recebida. Se ele ainda não enviou a mensagem ou contexto suficiente, peça esse contexto antes de criar respostas prontas.',
      },
      {
        id: 'puxar_assunto',
        label: 'Começar conversa',
        subtitle: 'Abrir um papo com alguém',
        prompt: 'Ajude o usuário a começar uma conversa com alguém. Se faltar saber quem é a pessoa, relação, canal ou contexto, peça esse detalhe antes de criar mensagens.',
      },
      {
        id: 'continuar',
        label: 'Continuar conversa',
        subtitle: 'Encontrar o próximo caminho',
        prompt: 'Ajude o usuário a continuar uma conversa. Se faltar a última fala ou o contexto do papo, peça isso antes de criar mensagens.',
      },
      {
        id: 'delicado',
        label: 'Falar algo delicado',
        subtitle: 'Dizer algo difícil com cuidado',
        prompt: 'Ajude o usuário a dizer algo delicado, sério ou sensível. Se faltar assunto, relação ou objetivo, peça esse contexto antes de criar mensagens.',
      },
      {
        id: 'outra_situacao',
        label: 'Outra situação',
        subtitle: 'Encontrar as palavras certas',
        prompt: 'Pergunte o que o usuário precisa comunicar e para quem, para depois ajudar a encontrar as palavras certas.',
      },
    ],
  },

  mind: {
    greeting: 'O que você precisa agora?',
    sub: 'Roteiro, desabafo ou ajuda para responder',
    shortcuts: [
      {
        id: 'roteiro',
        label: 'Roteiro',
        subtitle: 'Ação, expectativa e caminhos',
        prompt: 'Roteiro',
        recommended: true,
      },
      {
        id: 'desabafar',
        label: 'Desabafar',
        subtitle: 'Me escuta sem julgamento',
        prompt: 'Desabafar',
      },
      {
        id: 'guia_agora',
        label: 'O que faço agora?',
        subtitle: 'Me guia sem parecer apressado',
        prompt: 'O que faço agora?',
      },
      {
        id: 'como_responder',
        label: 'Como responder',
        subtitle: 'Me ajuda a escrever melhor',
        prompt: 'Como responder',
      },
      {
        id: 'entender_situacao',
        label: 'Entender situação',
        subtitle: 'O que isso pode significar?',
        prompt: 'Entender situação',
      },
    ],
  },
};

const MIND_EXTRA_ACTIONS = [
  {
    id: 'conversa_dificil',
    label: 'Conversa difícil',
    subtitle: 'Falar sem piorar o clima',
    prompt: 'Conversa difícil',
  },
  {
    id: 'pedir_desculpa',
    label: 'Pedir desculpa',
    subtitle: 'Reconhecer sem se humilhar',
    prompt: 'Pedir desculpa',
  },
  {
    id: 'sem_assunto',
    label: 'Sem assunto',
    subtitle: 'Reabrir conversa leve',
    prompt: 'Sem assunto',
  },
  {
    id: 'fazer_falar_mais',
    label: 'Fazer falar mais',
    subtitle: 'Perguntas que abrem espaço',
    prompt: 'Fazer ela falar mais',
  },
  {
    id: 'voltar_assunto',
    label: 'Voltar assunto',
    subtitle: 'Retomar sem ficar estranho',
    prompt: 'Voltar assunto',
  },
  {
    id: 'acalmar_clima',
    label: 'Acalmar clima',
    subtitle: 'Baixar tensão da conversa',
    prompt: 'Acalmar clima',
  },
  {
    id: 'perguntar_sem_pressao',
    label: 'Perguntar sem pressão',
    subtitle: 'Ser claro sem cobrar',
    prompt: 'Perguntar sem pressão',
  },
  {
    id: 'sinais_interesse',
    label: 'Sinais de interesse',
    subtitle: 'Entender abertura dela',
    prompt: 'Sinais de interesse',
  },
  {
    id: 'organizar_sentimentos',
    label: 'Organizar sentimentos',
    subtitle: 'Entender o que estou sentindo',
    prompt: 'Organizar sentimentos',
  },
  {
    id: 'jeito_carinho',
    label: 'Jeito carinhoso',
    subtitle: 'Falar com mais cuidado',
    prompt: 'Jeito carinhoso',
  },
];

const DEFAULT_ADAPTIVE_SPARKS = [
  {
    id: 'adaptive_default_recommended',
    title: 'Responder mensagem',
    subtitle: 'Criar resposta para algo recebido',
    tag: 'Recomendado',
    tagType: 'purple',
    recommended: true,
    prompt: 'Ajude o usuário a responder uma mensagem recebida. Se ele ainda não enviou a mensagem ou contexto suficiente, peça esse contexto antes de criar respostas prontas.',
    topicId: 'reply',
    topicLabel: 'resposta',
    needsDetail: false,
  },
  {
    id: 'adaptive_default_continue',
    title: 'Começar conversa',
    subtitle: 'Abrir papo com alguém',
    tag: '',
    tagType: '',
    recommended: false,
    prompt: 'Ajude o usuário a começar uma conversa com alguém. Se faltar saber quem é a pessoa, relação, canal ou contexto, peça esse detalhe antes de criar mensagens.',
    topicId: 'default',
    topicLabel: 'conversa',
    needsDetail: false,
  },
  {
    id: 'adaptive_default_invite',
    title: 'Continuar conversa',
    subtitle: 'Encontrar o próximo caminho',
    tag: '',
    tagType: '',
    recommended: false,
    prompt: 'Ajude o usuário a continuar uma conversa. Se faltar a última fala ou o contexto do papo, peça isso antes de criar mensagens.',
    topicId: 'default',
    topicLabel: 'conversa',
    needsDetail: false,
  },
  {
    id: 'adaptive_default_bold',
    title: 'Falar algo delicado',
    subtitle: 'Dizer algo difícil com cuidado',
    tag: '',
    tagType: '',
    recommended: false,
    prompt: 'Ajude o usuário a dizer algo delicado, sério ou sensível. Se faltar assunto, relação ou objetivo, peça esse contexto antes de criar mensagens.',
    topicId: 'default',
    topicLabel: 'delicado',
    needsDetail: false,
  },
  {
    id: 'adaptive_default_style',
    title: 'Outra situação',
    subtitle: 'Explicar livremente',
    tag: '',
    tagType: '',
    recommended: false,
    prompt: 'Pergunte o que o usuário precisa comunicar e para quem, para depois ajudar a encontrar as palavras certas.',
    topicId: 'default',
    topicLabel: 'outra situacao',
    needsDetail: false,
  },
];

function getActionIcon(itemId = '') {
  const icons = {
    roteiro: Compass,
    desabafar: Heart,
    guia_agora: Sparkles,
    como_responder: PenLine,
    entender_situacao: Search,

    conversa_dificil: MessageCircle,
    pedir_desculpa: Shield,
    sem_assunto: Sparkles,
    fazer_falar_mais: MessageCircle,
    voltar_assunto: RefreshCw,
    acalmar_clima: Smile,
    perguntar_sem_pressao: HelpCircle,
    sinais_interesse: Search,
    organizar_sentimentos: Brain,
    jeito_carinho: Heart,

    analyze_conv: MessageCircle,
    send_print: Camera,
    read_signals: Search,
    read_intent: Brain,

    puxar_assunto: Sparkles,
    responder: RefreshCw,
    convidar: Heart,
    cantadas: Sparkles,
  };

  return icons[itemId] || MessageCircle;
}

function getAdaptiveTagStyle(tagType = '') {
  const styles = {
    purple: {
      bg: 'rgba(122,62,255,0.075)',
      border: 'rgba(167,139,250,0.18)',
      color: '#C4B5FD',
      dot: '#A78BFA',
      glow: 'rgba(122,62,255,0.06)',
    },
    gold: {
      bg: 'rgba(212,175,55,0.10)',
      border: 'rgba(212,175,55,0.22)',
      color: '#D4AF37',
      dot: '#D4AF37',
      glow: 'rgba(212,175,55,0.16)',
    },
    green: {
      bg: 'rgba(52,211,153,0.08)',
      border: 'rgba(52,211,153,0.18)',
      color: '#6EE7B7',
      dot: '#34D399',
      glow: 'rgba(52,211,153,0.12)',
    },
    red: {
      bg: 'rgba(239,68,68,0.08)',
      border: 'rgba(248,113,113,0.20)',
      color: '#FCA5A5',
      dot: '#F87171',
      glow: 'rgba(239,68,68,0.12)',
    },
  };

  return (
    styles[tagType] || {
      bg: 'rgba(255,255,255,0.045)',
      border: 'rgba(255,255,255,0.08)',
      color: '#D7DAE3',
      dot: '#6B7280',
      glow: 'rgba(255,255,255,0.06)',
    }
  );
}

function ShortcutCard({
  item,
  index,
  onSelect,
  fileRef,
  disabled,
  compact = false,
}) {
  const [pressed, setPressed] = useState(false);

  const isPrimary = Boolean(item?.recommended || index === 0);
  const Icon = getActionIcon(item?.id);

  const label = String(item?.label || item?.title || '').trim();
  const subtitle = String(item?.subtitle || item?.description || '').trim();

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: disabled ? 0.38 : 1, y: 0 }}
      transition={{
        delay: Math.min(index * 0.035, 0.18),
        duration: 0.24,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileTap={!disabled ? { scale: 0.978 } : {}}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;

        if (item.isFile) {
          fileRef?.current?.click();
          return;
        }

        setPressed(true);

        setTimeout(() => {
          const label = String(item?.label || item?.title || item?.prompt || '').trim();
          const subtitle = String(item?.subtitle || item?.description || '').trim();
          const visibleText = label || String(item?.prompt || '').trim();
          const actionId = item?.id || visibleText;

          const internalPrompt = [
            `O usuario clicou no card "${visibleText}".`,
            subtitle ? `Descricao do card: ${subtitle}.` : '',
            item?.prompt ? `Intencao original do card: ${item.prompt}.` : '',
            'Use a Emy/persona ativa e o contexto recente da conversa.',
            'Nao trate isso como texto digitado manualmente.',
          ].filter(Boolean).join('\n');

          onSelect?.({
            ...item,
            source: 'empty_chat_action',
            actionId,
            visibleText,
            internalPrompt,
          });
        }, 180);
      }}
      className="relative w-full rounded-[19px] text-left lg:text-center overflow-hidden"
      style={{
        minHeight: compact ? 54 : 60,
        padding: compact ? '8px 14px' : '9px 14px',
        background: pressed
          ? 'rgba(122,62,255,0.075)'
          : isPrimary
          ? 'linear-gradient(135deg, rgba(21,24,33,0.86), rgba(17,19,26,0.72))'
          : 'rgba(21,24,33,0.72)',
        border: pressed
          ? '1px solid rgba(122,62,255,0.20)'
          : isPrimary
          ? '1px solid rgba(122,62,255,0.09)'
          : '1px solid rgba(255,255,255,0.065)',
        boxShadow: isPrimary && !pressed
          ? '0 0 18px rgba(122,62,255,0.06), 0 8px 20px rgba(0,0,0,0.16)'
          : '0 6px 16px rgba(0,0,0,0.18)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        transition: 'background 0.18s ease, border 0.18s ease, box-shadow 0.18s ease',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      {isPrimary && !compact && (
        <span
          className="absolute right-3 top-2 inline-flex items-center gap-1 rounded-full px-2 py-[2px] text-[9.5px] font-semibold leading-none"
          style={{
            background: 'rgba(122,62,255,0.055)',
            border: '1px solid rgba(167,139,250,0.16)',
            color: 'rgba(196,181,253,0.86)',
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: '#A78BFA', opacity: 0.72 }}
          />
          Recomendado
        </span>
      )}

      <div className="flex items-center gap-3 lg:justify-center lg:gap-2 lg:text-center">
        <span
          className="flex h-[24px] w-[18px] lg:w-[24px] flex-shrink-0 items-center justify-center"
          style={{
            color: pressed
              ? 'rgba(196,181,253,0.92)'
              : isPrimary
              ? 'rgba(196,181,253,0.72)'
              : 'rgba(160,165,180,0.56)',
          }}
        >
          <Icon size={compact ? 15 : 16} strokeWidth={1.85} />
        </span>

        <div className="min-w-0 flex-1 lg:flex-none lg:text-center lg:max-w-[360px]">
          <span
            className="block truncate lg:whitespace-nowrap lg:text-center font-semibold leading-tight"
            style={{
              fontSize: compact ? 13 : 14,
              color: pressed ? '#EDE9FE' : isPrimary ? '#E4E7EF' : '#C9CEDA',
              letterSpacing: '-0.01em',
            }}
          >
            {pressed ? 'Pensando…' : label}
          </span>

          {subtitle && !pressed ? (
            <span
              className="mt-0.5 block truncate lg:whitespace-nowrap lg:text-center leading-tight"
              style={{
                fontSize: compact ? 10.5 : 11.5,
                color: 'rgba(160,165,180,0.52)',
                letterSpacing: '-0.005em',
              }}
            >
              {subtitle}
            </span>
          ) : null}
        </div>
      </div>
    </motion.button>
  );
}

function AdaptiveSparksCard({ item, index, loading, onSelect }) {
  const [pressed, setPressed] = useState(false);
  const tagStyle = getAdaptiveTagStyle(item?.tagType);
  const hasTag = Boolean(item?.tag || item?.recommended || item?.needsDetail);

  const title = String(item?.title || item?.label || 'Criar mensagem personalizada').trim();
  const subtitle = String(
    item?.subtitle ||
      item?.description ||
      (item?.needsDetail ? 'A Emy vai pedir um detalhe antes' : '')
  ).trim();

  const isFirst = index === 0;

  return (
    <motion.button
      key={item?.id || `${title}-${index}`}
      type="button"
      disabled={loading}
      onClick={() => {
        if (loading) return;
        setPressed(true);
        setTimeout(() => {
          onSelect?.(item);
        }, 180);
      }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: loading ? 0.55 : 1, y: 0 }}
      transition={{
        delay: 0.04 + index * 0.04,
        duration: 0.24,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileTap={!loading ? { scale: 0.978 } : {}}
      className="relative w-full text-left rounded-[19px] px-3.5 py-2.5 overflow-hidden"
      style={{
        background: isFirst
          ? 'linear-gradient(135deg, rgba(21,24,33,0.86), rgba(17,19,26,0.72))'
          : 'rgba(21,24,33,0.72)',
        border: isFirst
          ? '1px solid rgba(122,62,255,0.09)'
          : '1px solid rgba(255,255,255,0.06)',
        boxShadow: isFirst
          ? '0 0 18px rgba(122,62,255,0.06)'
          : '0 6px 16px rgba(0,0,0,0.18)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      <div className="flex items-center gap-2.5 lg:justify-center lg:gap-2 lg:text-center">
        <div className="min-w-0 flex-1 lg:flex-none lg:text-center lg:max-w-[360px]">
          {hasTag && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-[2px] text-[9.5px] font-semibold mb-1.5 lg:absolute lg:right-3 lg:top-2 lg:mb-0"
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

          <p
            className="text-[13.5px] font-semibold leading-snug truncate"
            style={{ color: pressed ? '#EDE9FE' : isFirst ? '#E4E7EF' : '#C9CEDA' }}
          >
            {pressed ? 'Preparando…' : title}
          </p>

          {subtitle ? (
            <p
              className="text-[11px] leading-snug mt-0.5 truncate"
              style={{ color: 'rgba(160,165,180,0.55)' }}
            >
              {subtitle}
            </p>
          ) : null}
        </div>

        <span
          className="text-[11px] flex-shrink-0"
          style={{ color: 'rgba(160,165,180,0.35)' }}
        >
          {item?.needsDetail ? '?' : '→'}
        </span>
      </div>
    </motion.button>
  );
}

function AdaptiveSparksEmptyState({
  suggestions = [],
  loading = false,
  onSuggestionClick,
  onManualInput,
}) {
  const items =
    Array.isArray(suggestions) && suggestions.length > 0
      ? suggestions
      : DEFAULT_ADAPTIVE_SPARKS;

  return (
    <div
      className="flex flex-col px-1 pb-4"
      style={{ paddingTop: 'calc(var(--emy-safe-top) + 88px)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className="mb-4"
      >
        <p
          className="text-center text-[18px] font-semibold leading-tight"
          style={{ color: '#F5F7FB', letterSpacing: '-0.02em' }}
        >
          O que você quer comunicar?
        </p>

        <p
          className="text-center text-[12px] mt-1.5 leading-snug"
          style={{ color: 'rgba(160,165,180,0.55)' }}
        >
          A Emy entende o contexto antes de sugerir o que dizer.
        </p>
      </motion.div>

      <div className="flex flex-col gap-2">
        {items.slice(0, 5).map((item, index) => (
          <AdaptiveSparksCard
            key={item?.id || `${item?.title}-${index}`}
            item={item}
            index={index}
            loading={loading}
            onSelect={onSuggestionClick}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={onManualInput}
        className="mx-auto mt-3 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium"
        style={{
          color: 'rgba(160,165,180,0.55)',
          background: 'rgba(255,255,255,0.035)',
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        Escrever do meu jeito
      </button>
    </div>
  );
}

export default function EmptyChat({
  onSuggestionClick,
  onModeSelect,
  emyMode = 'sparks',

  // Campos opcionais para a Emy Sparks evolutiva.
  // Se o Home.jsx passar essas props, este componente mostra os cards personalizados.
  adaptiveSuggestions = [],
  adaptiveLoading = false,
  onAdaptiveSuggestionClick,
  onManualInput,
}) {
  const fileRef = useRef(null);
  const extraActionsRef = useRef(null);

  const [active, setActive] = useState(false);
  const [mindActionsOpen, setMindActionsOpen] = useState(false);

  const config = MODE_CONFIG[emyMode] || MODE_CONFIG.sparks;
  const isMind = emyMode === 'mind';

  useEffect(() => {
    if (!mindActionsOpen) return;

    const timer = setTimeout(() => {
      extraActionsRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 130);

    return () => clearTimeout(timer);
  }, [mindActionsOpen]);

  useEffect(() => {
    if (!isMind) {
      setMindActionsOpen(false);
    }
  }, [isMind]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    if (file && onModeSelect) {
      onModeSelect({ id: 'screenshot', file });
    }

    e.target.value = '';
  };

  const handleSelect = (item) => {
    if (!item || active) return;

    const label = String(item?.label || item?.title || item?.visibleText || item?.prompt || '').trim();
    const subtitle = String(item?.subtitle || item?.description || '').trim();
    const visibleText = String(item?.visibleText || label || item?.prompt || '').trim();
    const actionId = item?.actionId || item?.id || visibleText;

    const internalPrompt = String(item?.internalPrompt || [
      `O usuario clicou no card "${visibleText}".`,
      subtitle ? `Descricao do card: ${subtitle}.` : '',
      item?.prompt ? `Intencao original do card: ${item.prompt}.` : '',
      emyMode === 'insight'
        ? 'Se este card pedir analise, sinais, interesse ou interpretacao sem trazer uma mensagem/conversa concreta, nao invente. Peça em uma frase curta para o usuario enviar o print, mensagem ou resumo do que esta acontecendo.'
        : '',
      'Use a Emy/persona ativa e o contexto recente da conversa.',
      'Nao trate isso como texto digitado manualmente.',
    ].filter(Boolean).join('\n')).trim();

    if (!visibleText) return;

    setActive(true);

    onSuggestionClick?.({
      ...item,
      source: item?.source || 'empty_chat_action',
      actionId,
      visibleText,
      internalPrompt,
    });
  };

  const handleAdaptiveSelect = (item) => {
    if (!item || adaptiveLoading || active) return;

    if (onAdaptiveSuggestionClick) {
      onAdaptiveSuggestionClick(item);
      return;
    }

    const prompt =
      item.prompt ||
      item.message ||
      item.title ||
      item.label ||
      'Crie mensagens prontas para enviar.';

    onSuggestionClick?.(prompt);
  };

  const handleManualInput = () => {
    if (onManualInput) {
      onManualInput();
    }
  };

  const shouldUseAdaptiveSparks =
    emyMode === 'sparks' &&
    (typeof onAdaptiveSuggestionClick === 'function' ||
      Array.isArray(adaptiveSuggestions));

  if (shouldUseAdaptiveSparks) {
    return (
      <AdaptiveSparksEmptyState
        suggestions={adaptiveSuggestions}
        loading={adaptiveLoading || active}
        onSuggestionClick={handleAdaptiveSelect}
        onManualInput={handleManualInput}
      />
    );
  }

  return (
    <div className="flex flex-col items-center px-1 pt-2 pb-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={emyMode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-4 px-2"
        >
          <p
            className="text-[16px] font-semibold leading-tight mb-1.5"
            style={{ color: 'rgba(235,233,245,0.86)', letterSpacing: '-0.02em' }}
          >
            {config.greeting}
          </p>

          <p
            className="text-[12px] leading-snug"
            style={{ color: 'rgba(150,156,168,0.55)' }}
          >
            {config.sub}
          </p>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence mode="wait">
        <motion.div
          key={emyMode + '-list'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="w-full flex flex-col gap-2"
        >
          {config.shortcuts.map((item, index) => (
            <ShortcutCard
              key={item.id}
              item={item}
              index={index}
              onSelect={handleSelect}
              fileRef={fileRef}
              disabled={active}
            />
          ))}
        </motion.div>
      </AnimatePresence>

      {isMind && (
        <>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setMindActionsOpen((prev) => !prev)}
            className="mt-3 rounded-full px-4 py-2 text-[11.5px] font-semibold"
            style={{
              color: 'rgba(196,181,253,0.78)',
              background: 'rgba(122,62,255,0.075)',
              border: '1px solid rgba(122,62,255,0.06)',
              boxShadow: '0 8px 18px rgba(0,0,0,0.18)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
            }}
          >
            {mindActionsOpen ? 'Fechar ações' : 'Ações'}
          </motion.button>

          <AnimatePresence>
            {mindActionsOpen && (
              <motion.div
                ref={extraActionsRef}
                initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: 4, filter: 'blur(4px)' }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 w-full flex flex-col gap-2"
              >
                {MIND_EXTRA_ACTIONS.map((item, index) => (
                  <ShortcutCard
                    key={item.id}
                    item={item}
                    index={index}
                    onSelect={handleSelect}
                    fileRef={fileRef}
                    disabled={active}
                    compact
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
