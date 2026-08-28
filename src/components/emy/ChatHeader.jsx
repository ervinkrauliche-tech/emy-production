import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Menu,
  MoreVertical,
  X,
  Copy,
  Share2,
  Edit3,
  FolderPlus,
  Archive,
  RotateCcw,
  Trash2,
  Sparkles,
  Brain,
  MessageCircle,
  ClipboardCheck,
  CalendarCheck,
  Library,
  Clock3,
  TrendingUp,
  Crown,
  UserRound,
  Heart,
  Check,
} from 'lucide-react';

const THINKING_STATES = [
  'Pensando com você…',
  'Analisando sua situação…',
  'Lendo entre as linhas…',
  'Escolhendo as palavras certas…',
];

const EMY_PLUS_ITEMS = [
  { id: 'before_send', label: 'Antes de enviar', icon: ClipboardCheck },
  { id: 'checkin', label: 'Check-in', icon: CalendarCheck },
  { id: 'situations', label: 'Situações', icon: Library },
  { id: 'timeline', label: 'Linha do tempo', icon: Clock3 },
  { id: 'evolution', label: 'Minha evolução', icon: TrendingUp },
  { id: 'deluxe_plan', label: 'Plano Deluxe', icon: Crown, deluxe: true },
];

const EMY_MODES = [
  {
    id: 'insight',
    icon: Brain,
    label: 'Insight',
    visualTitle: 'Entender',
    name: 'Emy Insight',
    persona: 'Analista',
    desc: 'Lê sinais, contexto e intenção da conversa.',
    bestFor: 'prints, atitudes e dúvidas.',
    chips: ['Sinais', 'Contexto', 'Clareza'],
    preview: 'Ela parece interessada, mas ainda cautelosa.',
    color: '#A78BFA',
    bg: 'rgba(122,62,255,0.095)',
    border: 'rgba(167,139,250,0.20)',
    glow: 'rgba(122,62,255,0.13)',
    line: 'linear-gradient(180deg, rgba(167,139,250,0.95), rgba(122,62,255,0.20))',
  },
  {
    id: 'sparks',
    icon: Sparkles,
    label: 'Sparks',
    visualTitle: 'Criar mensagem',
    name: 'Emy Sparks',
    persona: 'Criadora',
    desc: 'Gera respostas naturais para você enviar.',
    bestFor: 'responder, flertar e convidar.',
    chips: ['Natural', 'Pronta', 'WhatsApp'],
    preview: 'essa foto ficou muito sua vibe',
    color: '#D4AF37',
    bg: 'rgba(212,175,55,0.085)',
    border: 'rgba(212,175,55,0.19)',
    glow: 'rgba(212,175,55,0.11)',
    line: 'linear-gradient(180deg, rgba(212,175,55,0.95), rgba(212,175,55,0.18))',
  },
  {
    id: 'mind',
    icon: MessageCircle,
    label: 'Mind',
    visualTitle: 'Conversar',
    name: 'Emy Mind',
    persona: 'Conselheira',
    desc: 'Desabafa, organiza ideias e decide com calma.',
    bestFor: 'ansiedade, desabafo e decisões.',
    chips: ['Calma', 'Apoio', 'Direção'],
    preview: 'me conta com calma o que aconteceu',
    color: '#C4B5FD',
    bg: 'rgba(122,62,255,0.085)',
    border: 'rgba(167,139,250,0.18)',
    glow: 'rgba(122,62,255,0.11)',
    line: 'linear-gradient(180deg, rgba(196,181,253,0.95), rgba(122,62,255,0.18))',
  },
];

const CONV_ITEMS = [
  { icon: Copy, label: 'Copiar conversa', id: 'copy_chat' },
  { icon: Share2, label: 'Compartilhar', id: 'share_chat' },

  { icon: Edit3, label: 'Editar nome', id: 'edit_title', dividerBefore: true },
  { icon: UserRound, label: 'Perfil da conversa', id: 'conversation_profile' },
  { icon: FolderPlus, label: 'Colocar em projeto', id: 'add_to_project' },
  { icon: Archive, label: 'Arquivar conversa', id: 'archive_chat' },

  { icon: RotateCcw, label: 'Reiniciar conversa', id: 'restart', dividerBefore: true },
  { icon: Trash2, label: 'Limpar chat', id: 'clear', danger: true },
];


const TARGET_GENDER_OPTIONS = [
  {
    id: 'woman',
    label: 'Ela',
    helper: 'Usar ela/dela',
    color: '#C4B5FD',
  },
  {
    id: 'man',
    label: 'Ele',
    helper: 'Usar ele/dele',
    color: '#93C5FD',
  },
  {
    id: 'neutral',
    label: 'Neutro',
    helper: 'Evitar ele/ela',
    color: '#A0A6B0',
  },
];

const RELATIONSHIP_TYPE_OPTIONS = [
  { id: 'unknown', label: 'Não definido', helper: 'Tom neutro', color: '#A0A6B0' },
  { id: 'crush', label: 'Paquera', helper: 'Leve e curioso', color: '#C4B5FD' },
  { id: 'situationship', label: 'Ficante', helper: 'Natural, sem pesar', color: '#D4AF37' },
  { id: 'dating', label: 'Namoro', helper: 'Cuidado e clareza', color: '#6EE7B7' },
  { id: 'ex', label: 'Ex', helper: 'Cautela e limite', color: '#FCA5A5' },
  { id: 'friendship', label: 'Amizade', helper: 'Sem romantizar', color: '#93C5FD' },
  { id: 'other', label: 'Outro', helper: 'Ajuste livre', color: '#8E95A8' },
];

function normalizeTargetGender(value) {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (['woman', 'female', 'mulher', 'menina', 'ela', 'feminino', 'girl'].includes(text)) {
    return 'woman';
  }

  if (['man', 'male', 'homem', 'menino', 'ele', 'masculino', 'boy'].includes(text)) {
    return 'man';
  }

  return 'neutral';
}

function normalizeRelationshipType(value) {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (['crush', 'paquera', 'interesse'].includes(text)) return 'crush';
  if (['situationship', 'ficante', 'ficando', 'rolo'].includes(text)) return 'situationship';
  if (['dating', 'namoro', 'namorada', 'namorado', 'relacionamento'].includes(text)) return 'dating';
  if (['ex', 'ex_namoro', 'ex-namoro'].includes(text)) return 'ex';
  if (['friendship', 'amizade', 'amiga', 'amigo'].includes(text)) return 'friendship';
  if (['other', 'outro', 'outra'].includes(text)) return 'other';

  return 'unknown';
}

function getTargetOption(value) {
  const id = normalizeTargetGender(value);
  return TARGET_GENDER_OPTIONS.find((item) => item.id === id) || TARGET_GENDER_OPTIONS[2];
}

function getRelationshipOption(value) {
  const id = normalizeRelationshipType(value);
  return RELATIONSHIP_TYPE_OPTIONS.find((item) => item.id === id) || RELATIONSHIP_TYPE_OPTIONS[0];
}

function ConversationProfileSheet({
  open,
  targetGender = 'neutral',
  relationshipType = 'unknown',
  onTargetGenderChange,
  onRelationshipTypeChange,
  onClose,
}) {
  const [draftTarget, setDraftTarget] = useState(() => normalizeTargetGender(targetGender));
  const [draftRelationship, setDraftRelationship] = useState(() =>
    normalizeRelationshipType(relationshipType)
  );

  useEffect(() => {
    if (!open) return;

    setDraftTarget(normalizeTargetGender(targetGender));
    setDraftRelationship(normalizeRelationshipType(relationshipType));
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const selectedTarget = draftTarget;
  const selectedRelationship = draftRelationship;

  const targetCopy = getTargetOption(selectedTarget);
  const relationshipCopy = getRelationshipOption(selectedRelationship);
  const relationshipDefined = selectedRelationship !== 'unknown';

  const handleTarget = (id) => {
    const normalized = normalizeTargetGender(id);

    setDraftTarget(normalized);
    onTargetGenderChange?.(normalized);
  };

  const handleRelationship = (id) => {
    const normalized = normalizeRelationshipType(id);

    setDraftRelationship(normalized);
    onRelationshipTypeChange?.(normalized);
  };

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="conversation-profile-backdrop"
        className="fixed inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        style={{
          zIndex: 100000,
          background: 'rgba(0,0,0,0.55)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      />

      <motion.div
        key="conversation-profile-sheet"
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="fixed left-0 right-0 px-4"
        onClick={(event) => event.stopPropagation()}
        style={{
          bottom: 0,
          zIndex: 100001,
          paddingBottom: 'calc(16px + var(--emy-safe-bottom))',
        }}
      >
        <div
          className="mx-auto w-full max-w-[430px] rounded-[30px] overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(22,25,34,0.992), rgba(9,11,16,0.992))',
            border: '1px solid rgba(255,255,255,0.080)',
            boxShadow:
              '0 -24px 68px rgba(0,0,0,0.68), 0 0 28px rgba(122,62,255,0.060)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
          }}
        >
          <div className="flex justify-center pt-2.5">
            <div
              className="w-10 h-1 rounded-full"
              style={{ background: 'rgba(255,255,255,0.12)' }}
            />
          </div>

          <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className="text-[17px] font-black tracking-[-0.025em]"
                style={{ color: '#F5F7FB' }}
              >
                Perfil da conversa
              </p>
              <p className="text-[12px] mt-1 leading-snug" style={{ color: '#8E95A8' }}>
                Vale só para esta conversa. Ajuda a Emy a acertar pessoa e tom.
              </p>
            </div>

            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                background: 'rgba(255,255,255,0.040)',
                border: '1px solid rgba(255,255,255,0.060)',
                color: '#8E95A8',
              }}
              aria-label="Fechar perfil da conversa"
            >
              <X size={16} />
            </motion.button>
          </div>

          <div className="px-4 pb-4">
            <div
              className="mb-4 rounded-[22px] px-3.5 py-3 flex items-center justify-between gap-3"
              style={{
                background:
                  'linear-gradient(135deg, rgba(122,62,255,0.070), rgba(255,255,255,0.018))',
                border: '1px solid rgba(167,139,250,0.12)',
              }}
            >
              <div className="min-w-0">
                <p
                  className="text-[10px] font-bold uppercase tracking-[0.16em]"
                  style={{ color: '#6F7686' }}
                >
                  Usando nesta conversa
                </p>
                <p
                  className="mt-1 text-[13.5px] font-black truncate"
                  style={{ color: '#F5F7FB' }}
                >
                  {targetCopy.label}
                  {relationshipDefined ? ` · ${relationshipCopy.label}` : ''}
                </p>
              </div>

              <span
                className="h-9 w-9 rounded-[15px] flex items-center justify-center flex-shrink-0"
                style={{
                  background: relationshipDefined
                    ? 'rgba(212,175,55,0.075)'
                    : 'rgba(255,255,255,0.035)',
                  border: relationshipDefined
                    ? '1px solid rgba(212,175,55,0.14)'
                    : '1px solid rgba(255,255,255,0.060)',
                  color: relationshipDefined ? '#D4AF37' : '#8E95A8',
                }}
              >
                {relationshipDefined ? <Heart size={15} strokeWidth={2.1} /> : <UserRound size={15} strokeWidth={2.1} />}
              </span>
            </div>

            <p
              className="text-[10px] font-bold uppercase tracking-[0.18em] mb-2"
              style={{ color: '#5F6678' }}
            >
              Pessoa
            </p>

            <div className="grid grid-cols-3 gap-2">
              {TARGET_GENDER_OPTIONS.map((item) => {
                const selected = item.id === selectedTarget;

                return (
                  <motion.button
                    key={item.id}
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => handleTarget(item.id)}
                    className="h-[58px] rounded-[18px] flex flex-col items-center justify-center gap-1 relative"
                    style={{
                      background: selected ? 'rgba(122,62,255,0.10)' : 'rgba(255,255,255,0.024)',
                      border: selected
                        ? '1px solid rgba(167,139,250,0.22)'
                        : '1px solid rgba(255,255,255,0.052)',
                      color: selected ? item.color : '#8E95A8',
                      boxShadow: selected ? '0 0 18px rgba(122,62,255,0.060)' : 'none',
                    }}
                  >
                    {selected && (
                      <span
                        className="absolute top-2 right-2 h-4 w-4 rounded-full flex items-center justify-center"
                        style={{
                          background: 'rgba(167,139,250,0.14)',
                          border: '1px solid rgba(167,139,250,0.22)',
                        }}
                      >
                        <Check size={10} strokeWidth={2.3} />
                      </span>
                    )}

                    <UserRound size={14} strokeWidth={2.1} />
                    <span className="text-[12px] font-bold leading-none">{item.label}</span>
                    <span className="text-[9px] font-semibold leading-none" style={{ color: '#737B8D' }}>
                      {item.helper}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 mt-4 mb-2">
              <p
                className="text-[10px] font-bold uppercase tracking-[0.18em]"
                style={{ color: '#5F6678' }}
              >
                Relação
              </p>

              {relationshipDefined && (
                <button
                  type="button"
                  onClick={() => handleRelationship('unknown')}
                  className="text-[10px] font-bold rounded-full px-2 py-1"
                  style={{
                    background: 'rgba(255,255,255,0.030)',
                    border: '1px solid rgba(255,255,255,0.050)',
                    color: '#737B8D',
                  }}
                >
                  limpar
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {RELATIONSHIP_TYPE_OPTIONS.filter((item) => item.id !== 'unknown').map((item) => {
                const selected = item.id === selectedRelationship;

                return (
                  <motion.button
                    key={item.id}
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => handleRelationship(item.id)}
                    className="h-[56px] rounded-[18px] px-3 flex items-center gap-2 text-left relative"
                    style={{
                      background: selected ? 'rgba(212,175,55,0.078)' : 'rgba(255,255,255,0.024)',
                      border: selected
                        ? '1px solid rgba(212,175,55,0.16)'
                        : '1px solid rgba(255,255,255,0.050)',
                      color: selected ? item.color : '#8E95A8',
                      boxShadow: selected ? '0 0 16px rgba(212,175,55,0.045)' : 'none',
                    }}
                  >
                    <span
                      className="h-8 w-8 rounded-[13px] flex items-center justify-center flex-shrink-0"
                      style={{
                        background: selected ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.024)',
                        border: selected
                          ? `1px solid ${item.color}33`
                          : '1px solid rgba(255,255,255,0.045)',
                      }}
                    >
                      {selected ? <Check size={13} strokeWidth={2.2} /> : <Heart size={13} strokeWidth={2.1} />}
                    </span>

                    <span className="min-w-0">
                      <span
                        className="block text-[12.5px] font-bold truncate"
                        style={{ color: selected ? '#F5F7FB' : '#DDE1EA' }}
                      >
                        {item.label}
                      </span>
                      <span className="block text-[10px] mt-0.5 truncate" style={{ color: '#737B8D' }}>
                        {item.helper}
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {!relationshipDefined && (
              <p
                className="mt-2 text-[10.5px] leading-snug"
                style={{ color: '#6F7686' }}
              >
                Sem relação definida, a Emy mantém o tom mais neutro.
              </p>
            )}

            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full h-11 rounded-[18px] text-[13px] font-bold"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.060), rgba(255,255,255,0.030))',
                border: '1px solid rgba(255,255,255,0.075)',
                color: '#F5F7FB',
              }}
            >
              Concluir
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

function ModeSheet({ open, currentModeId, onClose, onSelect }) {
  const shouldReduceMotion = useReducedMotion();
  const [draftModeId, setDraftModeId] = useState(currentModeId || 'sparks');

  useEffect(() => {
    if (!open) return;
    setDraftModeId(currentModeId || 'sparks');
  }, [open, currentModeId]);

  if (typeof document === 'undefined') return null;

  const sheetMotion = shouldReduceMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.01 },
      }
    : {
        initial: { y: 54, opacity: 0, scale: 0.982 },
        animate: { y: 0, opacity: 1, scale: 1 },
        exit: { y: 58, opacity: 0, scale: 0.985 },
        transition: { type: 'spring', damping: 28, stiffness: 310, mass: 0.82 },
      };

  const listVariants = shouldReduceMotion
    ? undefined
    : {
        hidden: {},
        visible: { transition: { delayChildren: 0.08, staggerChildren: 0.055 } },
        exit: { transition: { staggerChildren: 0.035, staggerDirection: -1 } },
      };

  const itemVariants = shouldReduceMotion
    ? undefined
    : {
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
        },
        exit: {
          opacity: 0,
          y: 7,
          transition: { duration: 0.14, ease: [0.4, 0, 0.2, 1] },
        },
      };

  const draftMode = EMY_MODES.find((mode) => mode.id === draftModeId) || EMY_MODES[1];

  const handleConfirm = () => {
    onSelect?.(draftModeId);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0"
            style={{
              zIndex: 99990,
              background: 'rgba(0,0,0,0.50)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              willChange: 'opacity',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.2, ease: 'easeOut' }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-0 right-0 bottom-0 px-4 pt-3"
            style={{
              zIndex: 99991,
              paddingBottom: 'calc(18px + var(--emy-safe-bottom))',
              willChange: 'transform, opacity',
            }}
            {...sheetMotion}
            onClick={(event) => event.stopPropagation()}
          >
            <motion.div
              className="mx-auto max-w-md rounded-[30px] overflow-hidden"
              style={{
                maxHeight: 'calc(100dvh - 22px)',
                background:
                  'radial-gradient(circle at 50% -20%, rgba(122,62,255,0.16), transparent 38%), linear-gradient(180deg, rgba(19,22,30,0.985), rgba(9,11,16,0.985))',
                border: '1px solid rgba(255,255,255,0.085)',
                boxShadow:
                  '0 -22px 64px rgba(0,0,0,0.62), 0 0 34px rgba(122,62,255,0.075), inset 0 1px 0 rgba(255,255,255,0.035)',
                backdropFilter: 'blur(18px)',
                WebkitBackdropFilter: 'blur(18px)',
              }}
              variants={listVariants}
              initial={shouldReduceMotion ? undefined : 'hidden'}
              animate={shouldReduceMotion ? undefined : 'visible'}
              exit={shouldReduceMotion ? undefined : 'exit'}
            >
              <div className="flex justify-center pt-2.5">
                <div
                  className="w-11 h-1 rounded-full"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0.08), rgba(255,255,255,0.22), rgba(255,255,255,0.08))',
                  }}
                />
              </div>

              <motion.div
                className="px-4 pt-4 pb-3 flex items-start justify-between gap-3"
                variants={itemVariants}
              >
                <div className="min-w-0">
                  <p className="text-[17px] font-black tracking-[-0.025em]" style={{ color: '#F5F7FB' }}>
                    Escolha sua Emy
                  </p>
                  <p className="text-[12px] mt-1 leading-snug" style={{ color: '#8E95A8' }}>
                    Cada modo muda só as próximas respostas.
                  </p>
                </div>

                <motion.button
                  whileTap={{ scale: 0.92 }}
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'rgba(255,255,255,0.040)',
                    border: '1px solid rgba(255,255,255,0.060)',
                    color: '#8E95A8',
                  }}
                  aria-label="Fechar seletor de modo"
                >
                  <X size={16} />
                </motion.button>
              </motion.div>

              <motion.div className="px-3 pb-3 flex max-h-[calc(100dvh-196px)] flex-col gap-2 overflow-y-auto hide-scrollbar" variants={listVariants}>
                {EMY_MODES.map((mode) => {
                  const isActive = currentModeId === mode.id;
                  const isSelected = draftModeId === mode.id;
                  const ModeIcon = mode.icon;

                  return (
                    <motion.button
                      key={mode.id}
                      type="button"
                      variants={itemVariants}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => setDraftModeId(mode.id)}
                      className="w-full rounded-[23px] px-3.5 py-3 flex items-start gap-3 text-left relative overflow-hidden"
                      style={{
                        minHeight: 128,
                        background: isSelected
                          ? `linear-gradient(135deg, ${mode.bg}, rgba(255,255,255,0.024))`
                          : 'linear-gradient(135deg, rgba(255,255,255,0.028), rgba(255,255,255,0.014))',
                        border: isSelected
                          ? `1px solid ${mode.border}`
                          : '1px solid rgba(255,255,255,0.052)',
                        boxShadow: isSelected
                          ? `0 0 24px ${mode.glow}, 0 12px 28px rgba(0,0,0,0.22)`
                          : '0 8px 18px rgba(0,0,0,0.12)',
                      }}
                    >
                      <div
                        className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full"
                        style={{
                          background: isSelected ? mode.line : 'rgba(255,255,255,0.045)',
                          opacity: isSelected ? 1 : 0.35,
                        }}
                      />

                      <span
                        className="w-11 h-11 rounded-[18px] flex items-center justify-center flex-shrink-0"
                        style={{
                          color: isSelected ? mode.color : '#8E95A8',
                          background: isSelected
                            ? `linear-gradient(180deg, ${mode.bg}, rgba(255,255,255,0.020))`
                            : 'rgba(255,255,255,0.030)',
                          border: isSelected
                            ? `1px solid ${mode.border}`
                            : '1px solid rgba(255,255,255,0.055)',
                          boxShadow: isSelected ? `inset 0 0 14px ${mode.bg}` : 'none',
                        }}
                      >
                        <ModeIcon size={19} strokeWidth={2} />
                      </span>

                      <span className="flex flex-col flex-1 min-w-0">
                        <span className="flex items-center justify-between gap-2 min-w-0">
                          <span className="min-w-0">
                            <span
                              className="block text-[16px] font-black leading-tight truncate"
                              style={{
                                color: isSelected ? '#FFFFFF' : '#F5F7FB',
                                letterSpacing: '-0.025em',
                              }}
                            >
                              {mode.visualTitle}
                            </span>

                            <span
                              className="mt-0.5 block text-[10.5px] font-bold uppercase tracking-[0.10em] truncate"
                              style={{ color: isSelected ? mode.color : '#6F7686' }}
                            >
                              {mode.name} · {mode.persona}
                            </span>
                          </span>

                          {isActive && (
                            <span
                              className="px-2 py-[3px] rounded-full text-[9px] font-black uppercase tracking-[0.08em] flex-shrink-0"
                              style={{
                                color: mode.color,
                                background: mode.bg,
                                border: `1px solid ${mode.border}`,
                              }}
                            >
                              Em uso
                            </span>
                          )}
                        </span>

                        <span
                          className="text-[11.5px] mt-1.5 truncate"
                          style={{
                            color: isSelected
                              ? 'rgba(245,247,251,0.76)'
                              : 'rgba(160,165,180,0.64)',
                          }}
                        >
                          {mode.desc}
                        </span>

                        <span
                          className="text-[10.5px] mt-0.5 truncate"
                          style={{
                            color: isSelected
                              ? 'rgba(212,216,226,0.62)'
                              : 'rgba(120,128,144,0.58)',
                          }}
                        >
                          Melhor para: {mode.bestFor}
                        </span>

                        <span className="flex items-center gap-1.5 mt-2 overflow-hidden">
                          {mode.chips.map((chip) => (
                            <span
                              key={chip}
                              className="px-2 py-[2px] rounded-full text-[9.5px] font-semibold"
                              style={{
                                color: isSelected ? mode.color : '#7E8798',
                                background: isSelected ? mode.bg : 'rgba(255,255,255,0.023)',
                                border: isSelected
                                  ? `1px solid ${mode.border}`
                                  : '1px solid rgba(255,255,255,0.038)',
                              }}
                            >
                              {chip}
                            </span>
                          ))}
                        </span>

                        <span
                          className="mt-2 block rounded-[15px] px-3 py-2 text-[11px] font-semibold leading-snug"
                          style={{
                            color: isSelected ? 'rgba(245,247,251,0.82)' : 'rgba(160,165,180,0.64)',
                            background: isSelected ? 'rgba(255,255,255,0.042)' : 'rgba(255,255,255,0.020)',
                            border: isSelected
                              ? `1px solid ${mode.border}`
                              : '1px solid rgba(255,255,255,0.040)',
                          }}
                        >
                          “{mode.preview}”
                        </span>
                      </span>
                    </motion.button>
                  );
                })}
              </motion.div>

              <motion.div
                className="px-4 pb-4 pt-1"
                variants={itemVariants}
                style={{
                  background:
                    'linear-gradient(180deg, rgba(9,11,16,0), rgba(9,11,16,0.94) 34%, rgba(9,11,16,0.99))',
                }}
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={handleConfirm}
                  className="h-11 w-full rounded-[18px] text-[13px] font-black"
                  style={{
                    color: '#0B0D12',
                    background: `linear-gradient(135deg, ${draftMode.color}, rgba(255,255,255,0.82))`,
                    boxShadow: `0 14px 30px rgba(0,0,0,0.28), 0 0 20px ${draftMode.glow}`,
                  }}
                >
                  Usar esta Emy
                </motion.button>
              </motion.div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}



function EmyPlusPanel({ open, onSelect, currentPlan = 'free' }) {
  if (!open) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: 6, scale: 0.97, filter: 'blur(4px)' }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="fixed left-3 right-3 top-[62px] z-[99980] rounded-[22px] overflow-hidden mx-auto"
      style={{
        width: 'auto',
        maxWidth: 348,
        background:
          'radial-gradient(circle at 18% 0%, rgba(122,62,255,0.11), transparent 34%), rgba(17,19,26,0.96)',
        border: '1px solid rgba(255,255,255,0.070)',
        boxShadow: '0 18px 48px rgba(0,0,0,0.58)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      }}
    >
      <div className="px-3 pt-3 pb-2">
        <p
          className="px-1 text-[9.5px] font-bold uppercase tracking-[0.18em]"
          style={{ color: 'rgba(196,181,253,0.64)' }}
        >
          Emy+
        </p>

        <div className="mt-2 grid grid-cols-2 gap-2">
          {EMY_PLUS_ITEMS.map((item) => {
            const Icon = item.icon;
            const locked = item.deluxe && currentPlan !== 'deluxe';

            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onSelect?.(item.id)}
                className="h-9 rounded-[14px] px-2.5 flex items-center gap-2 text-left"
                style={{
                  background: locked
                    ? 'rgba(212,175,55,0.045)'
                    : 'rgba(255,255,255,0.030)',
                  border: locked
                    ? '1px solid rgba(212,175,55,0.12)'
                    : '1px solid rgba(255,255,255,0.060)',
                  color: locked ? 'rgba(212,175,55,0.86)' : '#E8EAF0',
                }}
              >
                <Icon size={14} strokeWidth={2} style={{ flexShrink: 0 }} />
                <span className="text-[11px] font-bold truncate">
                  {item.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

export default function ChatHeader({
  onMenuOpen,
  topMenuExpanded = false,
  onAction,
  messages = [],
  isTyping = false,
  emyMode = 'sparks',
  onEmyModeChange,
  onFeatureAction,
  currentPlan = 'free',
  targetGender = 'neutral',
  onTargetGenderChange,
  relationshipType = 'unknown',
  onRelationshipTypeChange,
}) {
  const [modeOpen, setModeOpen] = useState(false);
  const [convOpen, setConvOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const [isDesktop, setIsDesktop] = useState(false);

  const convRef = useRef(null);

  const currentMode = EMY_MODES.find((mode) => mode.id === emyMode) || EMY_MODES[1];
  const CurrentModeIcon = currentMode.icon;

  useEffect(() => {
    if (!isTyping) {
      setStatusIndex(0);
      return undefined;
    }

    const timer = setInterval(() => {
      setStatusIndex((index) => (index + 1) % THINKING_STATES.length);
    }, 2000);

    return () => clearInterval(timer);
  }, [isTyping]);

  useEffect(() => {
    const handler = (event) => {
      if (convRef.current && !convRef.current.contains(event.target)) {
        setConvOpen(false);
      }

      const modeRoot = document.querySelector('[data-emy-top-control="true"]');
      if (modeRoot && !modeRoot.contains(event.target)) {
        setPlusOpen(false);
      }
    };

    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);

    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, []);


  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const openProfile = () => {
      setProfileOpen(true);
      setConvOpen(false);
      setModeOpen(false);
      setPlusOpen(false);
    };

    window.addEventListener('emy:open-conversation-profile', openProfile);

    return () => {
      window.removeEventListener('emy:open-conversation-profile', openProfile);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const update = () => {
      // Mantém o ChatHeader sincronizado com o rail lateral.
      // O rail aparece a partir do tablet/desktop; então o botão de menu do chat
      // só deve existir no celular, evitando duplicação quando o navegador está com zoom.
      const hasSideRail =
        window.matchMedia?.('(min-width: 768px)').matches ?? window.innerWidth >= 768;

      setIsDesktop(Boolean(hasSideRail));
    };

    update();

    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener?.('resize', update);

    return () => {
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener?.('resize', update);
    };
  }, []);

  const handleModeSelect = (id) => {
    setModeOpen(false);
    setPlusOpen(false);
    setProfileOpen(false);
    onEmyModeChange?.(id);
  };

  const handlePlusSelect = (id) => {
    setPlusOpen(false);
    setModeOpen(false);
    setConvOpen(false);
    setProfileOpen(false);
    onFeatureAction?.(id);
  };

  const handleConvAction = (id) => {
    setConvOpen(false);

    if (id === 'conversation_profile') {
      setProfileOpen(true);
      return;
    }

    if (id === 'copy_chat') {
      const text = messages
        .map((message) => `${message.role === 'user' ? 'Você' : 'Emy'}: ${message.content}`)
        .join('\n\n');

      navigator.clipboard.writeText(text).catch(() => {});
      onAction?.({ type: 'copied_chat', text });
      return;
    }

    onAction?.({ type: id });
  };

  const statusText = THINKING_STATES[statusIndex % THINKING_STATES.length];

  const conversationActions = (
    <>
          <motion.button
            whileTap={{ scale: 1.05 }}
            onClick={() => {
              setConvOpen((value) => !value);
              setModeOpen(false);
              setPlusOpen(false);
            }}
            className="w-10 h-10 flex items-center justify-center"
            style={{
              background: 'transparent',
              border: 'none',
              boxShadow: 'none',
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none',
            }}
            aria-label="Opções da conversa"
          >
            <AnimatePresence mode="wait" initial={false}>
              {convOpen ? (
                <motion.div
                  key="x"
                  initial={{ rotate: -60, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 60, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <X className="w-[17px] h-[17px]" style={{ color: '#D4AF37' }} />
                </motion.div>
              ) : (
                <motion.div
                  key="dots"
                  initial={{ rotate: 60, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -60, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <MoreVertical className="w-[18px] h-[18px]" style={{ color: '#A0A6B0' }} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.button>

          <AnimatePresence>
            {convOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.18 }}
                className="absolute right-0 top-full mt-2 z-50 rounded-[22px] overflow-hidden p-2"
                style={{
                  minWidth: 218,
                  background:
                    'linear-gradient(180deg, rgba(11,13,18,0.985), rgba(9,11,16,0.985))',
                  border: '1px solid rgba(255,255,255,0.065)',
                  boxShadow:
                    '0 18px 48px rgba(0,0,0,0.54), 0 0 18px rgba(122,62,255,0.035)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                }}
              >
                {CONV_ITEMS.map((item, index) => (
                  <motion.button
                    key={item.id}
                    onClick={() => handleConvAction(item.id)}
                    className="w-full flex items-center gap-3 px-3 text-left rounded-[15px]"
                    style={{
                      minHeight: 42,
                      marginTop: item.dividerBefore ? 6 : 0,
                      paddingTop: item.dividerBefore ? 7 : undefined,
                      borderTop: item.dividerBefore
                        ? '1px solid rgba(255,255,255,0.055)'
                        : 'none',
                      borderBottom: 'none',
                      background: 'transparent',
                    }}
                  >
                    <item.icon
                      size={16}
                      className="flex-shrink-0"
                      style={{
                        color: item.danger ? '#EF4444' : '#A0A6B0',
                        opacity: item.danger ? 0.95 : 0.82,
                      }}
                    />

                    <span
                      className="text-[13px] font-bold"
                      style={{
                        color: item.danger ? '#EF4444' : '#F5F7FB',
                      }}
                    >
                      {item.label}
                    </span>
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
    </>
  );

  return (
    <>
      <div className="relative z-[60] w-full flex items-center justify-between gap-2 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
        <motion.button
          whileTap={{ scale: 0.94 }}
          animate={{ y: topMenuExpanded ? 58 : 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => {
            window.dispatchEvent(new CustomEvent('emy:physical-react', {
              detail: topMenuExpanded ? { reset: true } : { direction: 1 },
            }));
            window.dispatchEvent(new CustomEvent('emy:toggle-top-navigation'));
            setConvOpen(false);
            setModeOpen(false);
            setPlusOpen(false);
          }}
          className="md:hidden w-10 h-10 flex items-center justify-center flex-shrink-0"
          style={{
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
          }}
          data-emy-character-look-disabled="true"
          aria-label="Abrir menu superior"
        >
          <Menu className="w-[18px] h-[18px]" style={{ color: '#E8EAF0' }} />
        </motion.button>

        <div
          className="flex-1 flex justify-start min-w-0 pl-1 md:col-start-2 md:flex-none md:justify-center md:pl-0 relative"
          data-emy-top-control="true"
        >
          <motion.div
            animate={{
              width: isTyping ? 216 : 132,
              height: isTyping ? 46 : 40,
            }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-start rounded-[22px] px-1.5 pr-3 relative overflow-hidden text-left"
            style={{
              background:
                'linear-gradient(180deg, rgba(22,25,34,0.92), rgba(13,15,21,0.84))',
              border: '1px solid rgba(255,255,255,0.075)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              boxShadow:
                '0 10px 26px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.035), 0 0 10px rgba(122,62,255,0.04)',
            }}
            aria-label="Controle da Emy"
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 24% 50%, ${currentMode.glow}, transparent 44%)`,
                opacity: 0.9,
              }}
            />

            <motion.button
              type="button"
              whileTap={{ scale: 0.90 }}
              onClick={(event) => {
                event.stopPropagation();
                setPlusOpen((value) => !value);
                setModeOpen(false);
                setConvOpen(false);
              }}
              animate={{ scale: isTyping ? [1, 1.035, 1] : 1 }}
              transition={{
                duration: 1.8,
                repeat: isTyping ? Infinity : 0,
                ease: 'easeInOut',
              }}
              className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                marginRight: 8,
                background:
                  plusOpen
                    ? 'linear-gradient(180deg, rgba(122,62,255,0.16), rgba(255,255,255,0.035))'
                    : 'linear-gradient(180deg, rgba(255,255,255,0.055), rgba(255,255,255,0.025))',
                border: plusOpen
                  ? '1px solid rgba(167,139,250,0.24)'
                  : `1px solid ${currentMode.border}`,
                color: plusOpen ? '#C4B5FD' : currentMode.color,
                boxShadow: plusOpen
                  ? '0 0 16px rgba(122,62,255,0.14)'
                  : `inset 0 0 14px ${currentMode.bg}, 0 0 10px ${currentMode.glow}`,
              }}
              aria-label="Abrir Emy+"
            >
              <CurrentModeIcon size={15} strokeWidth={2} />
            </motion.button>

            <button
              type="button"
              onClick={() => {
                setModeOpen(true);
                setConvOpen(false);
                setPlusOpen(false);
              }}
              className="relative z-10 flex flex-1 flex-col items-start justify-center min-w-0 text-left"
              aria-label={`Modo atual: ${currentMode.label}. Tocar para trocar modo.`}
            >
              <span
                className="text-[14px] font-bold leading-tight text-left inline-flex items-center gap-1.5"
                style={{
                  color: '#F5F7FB',
                  letterSpacing: '-0.01em',
                }}
              >
                Emy
                <span
                  className="text-[10px] font-black leading-none"
                  style={{ color: currentMode.color }}
                >
                  {emyMode === 'sparks' ? '✦' : emyMode === 'insight' ? '⌁' : '◌'}
                </span>
              </span>

              <div
                className="relative h-[12px] w-[148px] mt-0.5 overflow-hidden"
                style={{ display: isTyping ? 'block' : 'none' }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {isTyping && (
                    <motion.span
                      key={statusText}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 text-[10px] font-medium whitespace-nowrap overflow-hidden text-ellipsis leading-[12px] text-left"
                      style={{ color: '#A78BFA' }}
                    >
                      {statusText}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </button>
          </motion.div>

          <AnimatePresence>
            {plusOpen && (
              <EmyPlusPanel
                open={plusOpen}
                currentPlan={currentPlan}
                onSelect={handlePlusSelect}
              />
            )}
          </AnimatePresence>
        </div>

        {isDesktop && typeof document !== 'undefined'
          ? createPortal(
              <div
                className="fixed top-4 right-4 z-[99999]"
                ref={convRef}
                style={{
                  position: 'fixed',
                  top: 16,
                  right: 16,
                  zIndex: 99999,
                }}
              >
                {conversationActions}
              </div>,
              document.body
            )
          : (
              <div className="relative flex-shrink-0" ref={convRef}>
                {conversationActions}
              </div>
            )}
      </div>

      <ConversationProfileSheet
        open={profileOpen}
        targetGender={targetGender}
        relationshipType={relationshipType}
        onTargetGenderChange={onTargetGenderChange}
        onRelationshipTypeChange={onRelationshipTypeChange}
        onClose={() => setProfileOpen(false)}
      />

      <ModeSheet
        open={modeOpen}
        currentModeId={emyMode}
        onClose={() => setModeOpen(false)}
        onSelect={handleModeSelect}
      />
    </>
  );
}
