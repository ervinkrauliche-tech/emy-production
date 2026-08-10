import React from 'react';
import { motion } from 'framer-motion';
import { Pencil, UserRound, Heart, Sparkles } from 'lucide-react';
import { normalizeConversationTitle } from '@/utils/conversationUtils';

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

function getTargetLabel(value) {
  const normalized = normalizeTargetGender(value);

  if (normalized === 'woman') return 'Ela';
  if (normalized === 'man') return 'Ele';

  return 'Neutro';
}

function getRelationshipLabel(value) {
  const normalized = normalizeRelationshipType(value);

  const labels = {
    unknown: 'Relação não definida',
    crush: 'Paquera',
    situationship: 'Ficante',
    dating: 'Namoro',
    ex: 'Ex',
    friendship: 'Amizade',
    other: 'Outro',
  };

  return labels[normalized] || labels.unknown;
}

function SparksFirstThinkingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="flex justify-start my-3"
      style={{ marginLeft: 6 }}
    >
      <div
        className="inline-flex items-center gap-2 rounded-full px-3.5 py-2"
        style={{
          background:
            'linear-gradient(180deg, rgba(29,32,43,0.78), rgba(17,19,28,0.70))',
          border: '1px solid rgba(255,255,255,0.095)',
          boxShadow:
            '0 10px 26px rgba(0,0,0,0.26), 0 0 18px rgba(122,62,255,0.055)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
        }}
      >
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full"
          style={{
            background: 'rgba(212,175,55,0.10)',
            border: '1px solid rgba(212,175,55,0.16)',
            color: '#D4AF37',
          }}
        >
          <Sparkles size={11.5} strokeWidth={2.25} />
        </span>

        <span
          className="text-[11.5px] font-bold"
          style={{ color: 'rgba(245,247,251,0.84)' }}
        >
          Gerando opções
        </span>

        <div className="flex items-center gap-1">
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              className="block rounded-full"
              style={{
                width: 4,
                height: 4,
                background: dot === 1 ? 'rgba(212,175,55,0.76)' : 'rgba(167,139,250,0.52)',
              }}
              animate={{ opacity: [0.35, 1, 0.35], y: [0, -2, 0] }}
              transition={{
                duration: 0.85,
                repeat: Infinity,
                delay: dot * 0.13,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function ConversationTitleHeader({
  currentTitle,
  onEditClick,
  targetGender = 'neutral',
  relationshipType = 'unknown',
  onProfileClick,
  messageCount = 0,
  hasVisibleOptions = false,
  titleIsGeneric = false,
  usageChip = null,
  creationChips = [],
}) {
  const safeTitle = currentTitle ? normalizeConversationTitle(currentTitle) : '';
  const hasSavedTitle = Boolean(safeTitle && !titleIsGeneric);
  const hasMessages = Number(messageCount || 0) > 0;
  const displayTitle = hasSavedTitle
    ? safeTitle
    : hasVisibleOptions
      ? 'Escolha uma resposta'
      : hasMessages
        ? 'Conversa em andamento'
        : 'O que aconteceu?';
  const subtitle = hasSavedTitle
    ? 'A Emy organizou essa conversa'
    : hasVisibleOptions
      ? 'A Emy separou algumas opções para você'
      : hasMessages
        ? 'A Emy está analisando o melhor caminho'
        : 'Me conta o contexto para a Emy te ajudar';

  const targetLabel = getTargetLabel(targetGender);
  const relationshipLabel = getRelationshipLabel(relationshipType);
  const hasRelationship = normalizeRelationshipType(relationshipType) !== 'unknown';
  const profileLabel = hasRelationship
    ? `${targetLabel} · ${relationshipLabel}`
    : targetLabel;

  const handleProfileClick = () => {
    if (onProfileClick) {
      onProfileClick();
      return;
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('emy:open-conversation-profile'));
    }
  };

  return (
    <motion.div
      key={displayTitle}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="mb-5 flex justify-center text-center"
    >
      <div className="relative w-full max-w-[390px] px-11">
        <h1
          className="mx-auto text-[21px] font-semibold leading-[1.12] tracking-[-0.02em]"
          style={{
            color: '#F5F7FB',
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
          }}
        >
          {displayTitle}
        </h1>

        <button
          type="button"
          onClick={onEditClick}
          aria-label="Editar título"
          className="absolute right-1 top-0 rounded-full flex items-center justify-center"
          style={{
            width: 30,
            height: 30,
            color: '#D4AF37',
            background: 'rgba(212,175,55,0.06)',
            border: '1px solid rgba(212,175,55,0.16)',
            boxShadow: '0 8px 18px rgba(0,0,0,0.18)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
        >
          <Pencil size={13} strokeWidth={2} />
        </button>

        <p
          className="mt-1.5 text-[12px] font-medium"
          style={{ color: 'rgba(142,149,168,0.72)' }}
        >
          {subtitle}
        </p>

        {Array.isArray(creationChips) && creationChips.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            {creationChips.map((chip, index) => (
              <span
                key={`${chip}-${index}`}
                className="inline-flex max-w-[150px] items-center rounded-full px-2.5 py-1 text-[10px] font-extrabold leading-none"
                style={{
                  color: index === creationChips.length - 1 ? '#D4AF37' : 'rgba(232,235,244,0.82)',
                  background: 'rgba(11,13,18,0.42)',
                  border: index === creationChips.length - 1
                    ? '1px solid rgba(212,175,55,0.18)'
                    : '1px solid rgba(255,255,255,0.055)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                }}
              >
                <span className="truncate">{chip}</span>
              </span>
            ))}
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleProfileClick}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1"
            style={{
              background: 'rgba(255,255,255,0.026)',
              border: '1px solid rgba(255,255,255,0.050)',
              color: hasRelationship ? '#D4AF37' : '#8E95A8',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
            aria-label="Abrir perfil da conversa"
          >
            <UserRound size={11.5} strokeWidth={2} />
            <span className="text-[10.5px] font-bold leading-none">
              {profileLabel}
            </span>
            {hasRelationship && <Heart size={10.5} strokeWidth={2} />}
          </button>

          {usageChip}
        </div>
      </div>
    </motion.div>
  );
}

export { SparksFirstThinkingIndicator };
export default ConversationTitleHeader;


