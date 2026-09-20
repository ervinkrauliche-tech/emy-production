import React from 'react';
import { emyApi } from '@/api/emyBackendClient';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  CalendarDays,
  Eye,
  MessageSquare,
  MessagesSquare,
  Trash2,
  Pencil,
  Search,
  SearchX,
  Sparkles,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import ConversationMenu from '@/components/emy/ConversationMenu';
import { getConversationDisplayTitle } from '@/utils/conversationUtils';

function getConversationDate(conv = {}) {
  const value =
    conv.updated_at ||
    conv.updated_date ||
    conv.updatedAt ||
    conv.created_at ||
    conv.created_date ||
    conv.createdAt ||
    null;

  const date = value ? new Date(value) : null;

  return date && !Number.isNaN(date.getTime()) ? date : new Date(0);
}

function getDateGroup(conv = {}) {
  const date = getConversationDate(conv);
  const now = new Date();

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);

  if (diffDays <= 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';
  if (diffDays <= 7) return 'Esta semana';

  return 'Mais antigas';
}

function groupConversations(conversations = []) {
  const groups = ['Hoje', 'Ontem', 'Esta semana', 'Mais antigas'].map((label) => ({
    label,
    items: [],
  }));

  (Array.isArray(conversations) ? conversations : []).forEach((conv) => {
    const label = getDateGroup(conv);
    const group = groups.find((item) => item.label === label) || groups[groups.length - 1];
    group.items.push(conv);
  });

  return groups.filter((group) => group.items.length > 0);
}

function normalizeConversationMode(value = '') {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (text.includes('spark') || text.includes('criar') || text.includes('mensagem')) return 'sparks';
  if (text.includes('insight') || text.includes('anal')) return 'insight';
  if (text.includes('mind') || text.includes('conselh') || text.includes('desabaf')) return 'mind';

  return '';
}

function getConversationMode(conv = {}) {
  const direct = normalizeConversationMode(
    conv.mode ||
      conv.emyMode ||
      conv.emy_mode ||
      conv.persona ||
      conv.personaId ||
      conv.currentPersona ||
      conv.current_persona ||
      ''
  );

  if (direct) return direct;

  const messages = Array.isArray(conv.messages) ? conv.messages : [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const messageMode = normalizeConversationMode(
      messages[index]?.mode ||
        messages[index]?.selectedEmy ||
        messages[index]?.currentPersona ||
        messages[index]?.personaId ||
        ''
    );

    if (messageMode) return messageMode;
  }

  return 'chat';
}

function getModeMeta(mode = 'chat') {
  const normalized = normalizeConversationMode(mode) || mode;
  const metas = {
    sparks: {
      label: 'Sparks',
      icon: Sparkles,
      color: '#D4AF37',
      bg: 'rgba(212,175,55,0.075)',
      border: 'rgba(212,175,55,0.16)',
    },
    mind: {
      label: 'Mind',
      icon: Brain,
      color: '#A78BFA',
      bg: 'rgba(122,62,255,0.075)',
      border: 'rgba(167,139,250,0.15)',
    },
    insight: {
      label: 'Insight',
      icon: Eye,
      color: '#8BD3FF',
      bg: 'rgba(86,190,255,0.075)',
      border: 'rgba(139,211,255,0.15)',
    },
    chat: {
      label: 'Chat',
      icon: MessageSquare,
      color: '#AEB6C8',
      bg: 'rgba(255,255,255,0.038)',
      border: 'rgba(255,255,255,0.07)',
    },
  };

  return metas[normalized] || metas.chat;
}

function getConversationPreview(conv = {}) {
  const direct = String(conv.last_message_preview || conv.preview || '').trim();
  if (direct) return direct;

  const messages = Array.isArray(conv.messages) ? conv.messages : [];
  const lastReadable = [...messages].reverse().find((message) => {
    const content = String(message?.content || '').trim();
    return content && content !== '[object Object]';
  });

  return String(lastReadable?.content || 'Sem mensagens').replace(/\s+/g, ' ').trim();
}

function isArchivedConversation(conv = {}) {
  if (conv.archived === true || conv.is_archived === true) return true;

  try {
    const raw = localStorage.getItem('emy_archived_conversation_ids');
    const ids = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) && ids.map(String).includes(String(conv.id));
  } catch {
    return false;
  }
}

function normalizeConversationTargetGender(value) {
  const raw = typeof value === 'object'
    ? value?.gender || value?.targetGender || value?.value || value?.id
    : value;

  const text = String(raw || '')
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

function normalizeConversationRelationshipType(value) {
  const raw = typeof value === 'object'
    ? value?.type || value?.relationshipType || value?.value || value?.id || value?.label
    : value;

  const text = String(raw || '')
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

function getConversationProfileMeta(conv) {
  if (!conv) return '';

  const target = normalizeConversationTargetGender(
    conv.targetGender ||
      conv.target_gender ||
      conv.conversationTargetGender ||
      conv.conversation_target_gender ||
      conv.target?.gender ||
      conv.target?.targetGender ||
      conv.targetLabel ||
      conv.target_label ||
      'neutral'
  );

  const relationship = normalizeConversationRelationshipType(
    conv.relationshipType ||
      conv.relationship_type ||
      conv.conversationRelationshipType ||
      conv.conversation_relationship_type ||
      conv.relationshipLabel ||
      conv.relationship_label ||
      conv.relationship?.type ||
      conv.relationship?.relationshipType ||
      conv.conversation_relationship?.type ||
      'unknown'
  );

  const targetLabel = target === 'woman' ? 'Ela' : target === 'man' ? 'Ele' : '';

  const relationLabels = {
    unknown: '',
    crush: 'Paquera',
    situationship: 'Ficante',
    dating: 'Namoro',
    ex: 'Ex',
    friendship: 'Amizade',
    other: 'Outro',
  };

  const relationLabel = relationLabels[relationship] || '';

  return [targetLabel, relationLabel].filter(Boolean).join(' · ');
}

function ConversationCard({ conv, onOpenMenu, editingMode = false }) {
  const isPinned = Boolean(conv.pinned || conv.is_pinned);
  const profileMeta = getConversationProfileMeta(conv);
  const modeMeta = getModeMeta(getConversationMode(conv));
  const ModeIcon = modeMeta.icon;
  const messageCount = Array.isArray(conv.messages) ? conv.messages.length : 0;

  return (
    <Link
      to={createPageUrl('Home') + `?chat=${conv.id}`}
      className="block no-underline"
      data-emy-feed-swipe-surface="true"
      onClick={(event) => {
        if (!editingMode) return;

        event.preventDefault();
        event.stopPropagation();
        onOpenMenu?.(conv.id);
      }}
    >
      <motion.div
        whileTap={{ scale: 0.985 }}
        whileHover={{ y: -1 }}
        className="group relative flex items-start gap-2.5 overflow-hidden rounded-[18px] px-3 py-3"
        style={{
          background:
            'radial-gradient(ellipse at -8% -18%, rgba(212,175,55,0.30) 0%, rgba(212,175,55,0.13) 20%, rgba(212,175,55,0.045) 42%, transparent 70%), rgba(9,11,16,0.52)',
          border: editingMode
            ? '1px solid rgba(212,175,55,0.18)'
            : '1px solid rgba(255,255,255,0.065)',
          borderColor: editingMode ? 'rgba(212,175,55,0.20)' : 'rgba(255,255,255,0.065)',
          legacyBoxShadow: editingMode
            ? '0 14px 28px rgba(0,0,0,0.22), 0 0 18px rgba(212,175,55,0.06)'
            : '0 12px 28px rgba(0,0,0,0.20)',
          boxShadow: 'none',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        <div
          className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center"
          style={{
            background: modeMeta.bg,
            border: isPinned
              ? '1px solid rgba(212,175,55,0.18)'
              : `1px solid ${modeMeta.border}`,
            boxShadow: 'none',
            border: 'none',
            background: 'transparent',
          }}
        >
          <ModeIcon className="w-[18px] h-[18px]" style={{ color: modeMeta.color }} strokeWidth={2.05} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="min-w-0 truncate text-[13.5px] font-extrabold leading-tight text-white">
                {getConversationDisplayTitle(conv)}
              </p>
              <span
                className="inline-flex h-[18px] flex-shrink-0 items-center gap-1 rounded-full px-1.5 text-[8.5px] font-black uppercase tracking-[0.04em]"
                style={{
                  color: modeMeta.color,
                  background: modeMeta.bg,
                  border: `1px solid ${modeMeta.border}`,
                }}
              >
                <ModeIcon className="h-2.5 w-2.5 flex-shrink-0" strokeWidth={2.2} />
                {modeMeta.label}
              </span>
            </div>

            <span className="text-[10px] font-medium tabular-nums flex-shrink-0" style={{ color: '#677084' }}>
              {format(getConversationDate(conv), 'HH:mm')}
            </span>
          </div>

          <p className="text-[11.5px] mt-1 truncate leading-snug" style={{ color: '#8991A4' }}>
            {getConversationPreview(conv)}
          </p>

          <div className="mt-2 flex min-w-0 items-center gap-1.5 text-[9px] font-bold" style={{ color: '#596173' }}>
            {profileMeta && (
              <span className="min-w-0 truncate">
                {profileMeta}
              </span>
            )}

            {messageCount > 0 && (
              <span className="flex-shrink-0">
                {profileMeta ? '• ' : ''}
                {messageCount} msgs
              </span>
            )}

            {isPinned && (
              <span
                className="rounded-full px-1.5 py-[2px] text-[8px] font-bold uppercase flex-shrink-0"
                style={{
                  color: '#D4AF37',
                  background: 'rgba(212,175,55,0.070)',
                  border: '1px solid rgba(212,175,55,0.13)',
                }}
              >
                Fixada
              </span>
            )}
          </div>
        </div>

        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onOpenMenu?.(conv.id);
          }}
          className="w-8 h-8 flex items-center justify-center flex-shrink-0"
          style={{
            background: 'transparent',
            border: 'none',
            color: editingMode ? '#D4AF37' : '#A0A6B0',
          }}
          aria-label="Abrir menu da conversa"
        >
          <Pencil className="w-3.5 h-3.5" />
        </motion.button>
      </motion.div>
    </Link>
  );
}


function HeaderConversationMenu({
  open,
  editingMode,
  onToggleEditing,
  onClose,
  onFocusSearch,
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            className="fixed inset-0 z-[70] cursor-default"
            style={{ background: 'transparent', border: 'none' }}
            aria-label="Fechar menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -5, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-4 top-[58px] z-[71] w-[216px] overflow-hidden rounded-[20px]"
            style={{
              background:
                'linear-gradient(180deg, rgba(18,21,29,0.985), rgba(9,11,16,0.985))',
              border: '1px solid rgba(255,255,255,0.070)',
              boxShadow:
                '0 18px 48px rgba(0,0,0,0.56), 0 0 22px rgba(122,62,255,0.055)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                onToggleEditing?.();
                onClose?.();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-3 text-left"
              style={{
                background: editingMode ? 'rgba(212,175,55,0.065)' : 'transparent',
                border: 'none',
                borderBottom: '1px solid rgba(255,255,255,0.045)',
                color: editingMode ? '#D4AF37' : '#E8EAF0',
              }}
            >
              <span
                className="h-8 w-8 rounded-[12px] flex items-center justify-center flex-shrink-0"
                style={{
                  background: editingMode
                    ? 'rgba(212,175,55,0.075)'
                    : 'rgba(255,255,255,0.032)',
                  border: editingMode
                    ? '1px solid rgba(212,175,55,0.14)'
                    : '1px solid rgba(255,255,255,0.055)',
                }}
              >
                {editingMode ? <X size={14} strokeWidth={2.1} /> : <Pencil size={14} strokeWidth={2.1} />}
              </span>

              <span className="min-w-0">
                <span className="block text-[12.5px] font-bold leading-tight">
                  {editingMode ? 'Sair da edição' : 'Editar conversas'}
                </span>
                <span className="mt-0.5 block text-[10px] leading-tight" style={{ color: '#737B8D' }}>
                  {editingMode ? 'Voltar ao modo normal' : 'Toque em uma conversa para abrir ações'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onFocusSearch?.();
                onClose?.();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-3 text-left"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#E8EAF0',
              }}
            >
              <span
                className="h-8 w-8 rounded-[12px] flex items-center justify-center flex-shrink-0"
                style={{
                  background: 'rgba(255,255,255,0.032)',
                  border: '1px solid rgba(255,255,255,0.055)',
                }}
              >
                <Search size={14} strokeWidth={2.1} />
              </span>

              <span className="min-w-0">
                <span className="block text-[12.5px] font-bold leading-tight">
                  Buscar conversa
                </span>
                <span className="mt-0.5 block text-[10px] leading-tight" style={{ color: '#737B8D' }}>
                  Ir direto para a busca
                </span>
              </span>
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}


export default function ChatHistory() {
  const [search, setSearch] = React.useState('');
  const [menuOpen, setMenuOpen] = React.useState(null);
  const [editingMode, setEditingMode] = React.useState(false);
  const searchInputRef = React.useRef(null);
  const [searchOpen, setSearchOpen] = React.useState(false);

  React.useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  }, []);

  const { data: user = null } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => emyApi.auth.me(),
  });

  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['conversations', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const res = await emyApi.entities.Conversation.list({
        sort: '-updated_date',
        limit: 80,
        userId: user.id,
      });
      const all = Array.isArray(res) ? res : [];

      return all.filter((conv) => {
        if (isArchivedConversation(conv)) return false;

        const msgs = Array.isArray(conv.messages) ? conv.messages : [];

        const userId = String(user.id || '');

        return (
          String(conv.user_id || '') === userId ||
          String(conv.userId || '') === userId ||
          msgs.some((msg) => {
            return (
              String(msg.ownerUserId || '') === userId ||
              String(msg.user_id || '') === userId ||
              String(msg.userId || '') === userId
            );
          })
        );
      });
    },
  });

  const filtered = conversations
    .filter((conv) => {
      const query = search.trim().toLowerCase();
      if (!query) return true;

      const title = getConversationDisplayTitle(conv, '').toLowerCase();
      const preview = getConversationPreview(conv).toLowerCase();
      const profileMeta = getConversationProfileMeta(conv).toLowerCase();
      const modeLabel = getModeMeta(getConversationMode(conv)).label.toLowerCase();

      return (
        title.includes(query) ||
        preview.includes(query) ||
        profileMeta.includes(query) ||
        modeLabel.includes(query)
      );
    })
    .sort((a, b) => {
      const aPin = Boolean(a.pinned || a.is_pinned);
      const bPin = Boolean(b.pinned || b.is_pinned);
      if (aPin !== bPin) return aPin ? -1 : 1;

      return getConversationDate(b).getTime() - getConversationDate(a).getTime();
    });

  const grouped = groupConversations(filtered);
  const recentCount = conversations.filter((conv) => getDateGroup(conv) === 'Hoje').length;

  return (
    <div
      className="fixed inset-0 z-[80] h-[100dvh] max-h-[100dvh] min-h-0 overflow-hidden flex items-stretch justify-center md:items-center p-0 md:p-6 lg:p-8"
      data-emy-feed-swipe-surface="true"
      style={{
        backgroundColor: '#0B0D12',
        touchAction: 'pan-y',
        overscrollBehaviorX: 'contain',
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 24% 18%, rgba(122,62,255,0.085), transparent 32%), radial-gradient(circle at 76% 82%, rgba(212,175,55,0.052), transparent 34%), linear-gradient(180deg, rgba(11,13,18,1), rgba(8,10,14,1))',
        }}
      />

      <div
        className="absolute inset-0 pointer-events-none opacity-[0.34]"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px), linear-gradient(rgba(255,255,255,0.014) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(circle at center, black, transparent 74%)',
          WebkitMaskImage: 'radial-gradient(circle at center, black, transparent 74%)',
        }}
      />

      <motion.main
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex h-full max-h-full min-h-0 w-full flex-col overflow-hidden md:h-[min(760px,calc(100dvh-48px))] md:max-w-[470px] md:rounded-[34px]"
        style={{
          background:
            'transparent',
          border: 'none',
          boxShadow:
            'none',
        }}
      >
        <div className="absolute inset-x-0 top-0 z-30 px-5 pt-5 pb-8 md:pt-[86px] pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.42) 50%, rgba(0,0,0,0.14) 76%, transparent 100%)' }}>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="hidden">
                <span
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full"
                  style={{
                    color: '#D4AF37',
                    background: 'rgba(212,175,55,0.080)',
                    border: '1px solid rgba(212,175,55,0.15)',
                    boxShadow: '0 0 18px rgba(212,175,55,0.07)',
                  }}
                >
                  <MessagesSquare size={14} strokeWidth={2.15} />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: '#7C8497' }}>

                </span>
              </div>

              <h1 className="truncate text-[25px] font-black leading-none text-white">
                Conversas
              </h1>
              <p className="mt-1 text-[12px] font-medium" style={{ color: '#8E95A8' }}>
                Seu histórico com a Emy
              </p>
            </div>

            <div
              className="pointer-events-auto flex flex-shrink-0 items-center gap-3"
              style={{
                background: 'transparent',
                border: 'none',
              }}
            >
              <span className="text-[11px] font-semibold" style={{ color: '#8E95A8' }}><strong className="font-extrabold text-white">{conversations.length}</strong> mensagens</span>
              <span className="block text-[9px] font-bold uppercase tracking-[0.08em]" style={{ color: '#747D91' }}>
                <button type="button" onClick={() => { setSearchOpen((value) => !value); setTimeout(() => searchInputRef.current?.focus(), 0); }} className="flex h-9 w-9 items-center justify-center" style={{ color: searchOpen || search.trim() ? '#D4AF37' : '#A0A6B0', background: 'transparent', border: 'none' }} aria-label="Pesquisar conversas"><Search className="h-5 w-5" /></button>
              </span>
            </div>
          </div>

          <motion.div
            animate={{
              borderColor: search.trim()
                ? 'rgba(212,175,55,0.22)'
                : 'rgba(255,255,255,0.070)',
            }}
            transition={{ duration: 0.2 }}
            className={`${searchOpen ? 'flex' : 'hidden'} items-center gap-2.5 h-11 rounded-full px-3.5 pointer-events-auto`}
            style={{
              background:
                'linear-gradient(135deg, rgba(20,23,31,0.78), rgba(10,12,18,0.78))',
              border: '1px solid rgba(255,255,255,0.070)',
              boxShadow: search.trim()
                ? '0 0 22px rgba(212,175,55,0.07), 0 12px 28px rgba(0,0,0,0.18)'
                : '0 10px 24px rgba(0,0,0,0.16)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
          >
            <Search className="w-4 h-4" style={{ color: search.trim() ? '#D4AF37' : '#8E95A8' }} />
            <input
              ref={searchInputRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por assunto, pessoa ou mensagem..."
              className="flex-1 bg-transparent text-white text-[12.5px] placeholder:text-[#596173] outline-none"
            />
          </motion.div>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-5 pt-[132px] md:pt-[180px]"
          data-emy-feed-swipe-surface="true"
          style={{
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-y',
            overscrollBehaviorY: 'contain',
            paddingBottom: 'calc(96px + env(safe-area-inset-bottom))',
          }}
        >
          {isLoading ? (
            <div className="space-y-2 mt-2">
              {[1, 2, 3, 4, 5].map((item) => (
                <motion.div
                  key={item}
                  className="h-[82px] rounded-[22px] animate-pulse"
                  style={{ backgroundColor: 'rgba(255,255,255,0.035)' }}
                />
              ))}
            </div>
          ) : grouped.length === 0 ? (
            <div className="flex min-h-[54dvh] flex-col items-center justify-center px-6 py-16 text-center">
              <div
                className="w-16 h-16 rounded-[24px] flex items-center justify-center mb-4"
                style={{
                  color: search ? '#8E95A8' : '#D4AF37',
                  background: search ? 'rgba(255,255,255,0.035)' : 'rgba(212,175,55,0.075)',
                  border: search ? '1px solid rgba(255,255,255,0.060)' : '1px solid rgba(212,175,55,0.16)',
                  boxShadow: search ? 'none' : '0 0 24px rgba(212,175,55,0.08)',
                }}
              >
                {search ? (
                  <SearchX className="w-7 h-7" />
                ) : (
                  <Sparkles className="w-7 h-7" />
                )}
              </div>

              <p className="text-[16px] font-black text-white">
                {search ? 'Nenhuma conversa encontrada' : 'Nenhuma conversa ainda'}
              </p>

              <p className="mt-2 max-w-[260px] text-[12px] leading-relaxed" style={{ color: '#8E95A8' }}>
                {search ? 'Tente buscar por outro termo.' : 'Comece falando com a Emy para criar seu primeiro histórico.'}
              </p>

              {!search && (
                <Link
                  to={createPageUrl('Home')}
                  className="mt-5 inline-flex h-10 items-center justify-center rounded-full px-5 text-[12px] font-black text-black no-underline"
                  style={{
                    background: 'linear-gradient(135deg, #F7D84E, #D4AF37)',
                    boxShadow: '0 12px 28px rgba(212,175,55,0.16)',
                  }}
                >
                  Abrir Emy
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {grouped.map((group) => (
                <section key={group.label}>
                  <div className="flex items-center gap-2 px-1 mb-2">
                    <CalendarDays size={12} strokeWidth={2} style={{ color: '#697286' }} />
                    <p
                      className="text-[9px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: '#697286' }}
                    >
                      {group.label}
                    </p>
                    <span className="text-[9px] font-bold" style={{ color: '#424A5C' }}>
                      {group.items.length}
                    </span>
                    <div
                      className="h-px flex-1"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(212,175,55,0.12), rgba(255,255,255,0.035), transparent)',
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <AnimatePresence initial={false}>
                      {group.items.map((conv, index) => (
                        <motion.div
                          key={conv.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          transition={{
                            delay: Math.min(index * 0.035, 0.18),
                            duration: 0.22,
                          }}
                          className="relative"
                        >
                          <ConversationCard conv={conv} onOpenMenu={setMenuOpen} editingMode={editingMode} />

                          <ConversationMenu
                            conv={conv}
                            isOpen={menuOpen === conv.id}
                            onClose={() => setMenuOpen(null)}
                            variant="popover"
                          />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </motion.main>
    </div>
  );
}

