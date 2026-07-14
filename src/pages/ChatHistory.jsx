import React from 'react';
import { emyApi } from '@/api/emyBackendClient';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, MessageSquare, Search, MoreVertical, Clock3, Pencil, X } from 'lucide-react';
import { format } from 'date-fns';
import ConversationMenu from '@/components/emy/ConversationMenu';
import { normalizeConversationTitle } from '@/utils/conversationUtils';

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

  return 'Antigas';
}

function groupConversations(conversations = []) {
  const groups = ['Hoje', 'Ontem', 'Esta semana', 'Antigas'].map((label) => ({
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

  const targetLabel = target === 'woman' ? 'Ela' : target === 'man' ? 'Ele' : 'Neutro';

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

  return (
    <Link
      to={createPageUrl('Home') + `?chat=${conv.id}`}
      className="block no-underline"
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
        className="flex items-center gap-3 px-3 py-2.5 rounded-[18px]"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.026), rgba(255,255,255,0.012))',
          border: editingMode
            ? '1px solid rgba(212,175,55,0.14)'
            : '1px solid rgba(255,255,255,0.046)',
          boxShadow: editingMode
            ? '0 10px 22px rgba(0,0,0,0.16), 0 0 14px rgba(212,175,55,0.04)'
            : '0 8px 20px rgba(0,0,0,0.12)',
        }}
      >
        <div
          className="w-8 h-8 rounded-[13px] flex-shrink-0 flex items-center justify-center"
          style={{
            background: isPinned ? 'rgba(212,175,55,0.050)' : 'rgba(122,62,255,0.035)',
            border: isPinned
              ? '1px solid rgba(212,175,55,0.10)'
              : '1px solid rgba(167,139,250,0.075)',
          }}
        >
          <MessageSquare
            className="w-[15px] h-[15px]"
            style={{ color: isPinned ? 'rgba(212,175,55,0.78)' : 'rgba(167,139,250,0.78)' }}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <p className="text-[13px] font-bold text-white truncate">
              {normalizeConversationTitle(conv.title)}
            </p>

            {profileMeta && (
              <span
                className="px-1.5 py-[1px] rounded-full text-[8px] font-bold whitespace-nowrap flex-shrink-0"
                style={{
                  color: '#8E95A8',
                  background: 'rgba(255,255,255,0.030)',
                  border: '1px solid rgba(255,255,255,0.045)',
                }}
              >
                {profileMeta}
              </span>
            )}

            {isPinned && (
              <span
                className="px-1.5 py-[1px] rounded-full text-[8px] font-bold uppercase flex-shrink-0"
                style={{
                  color: '#D4AF37',
                  background: 'rgba(212,175,55,0.065)',
                  border: '1px solid rgba(212,175,55,0.12)',
                }}
              >
                Fixada
              </span>
            )}
          </div>

          <p className="text-[10.5px] mt-0.5 truncate" style={{ color: '#737B8D' }}>
            {conv.last_message_preview || 'Sem mensagens'}
          </p>

          <p className="text-[9.5px] mt-0.5" style={{ color: '#4A5265' }}>
            {format(getConversationDate(conv), 'dd/MM • HH:mm')}
          </p>
        </div>

        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onOpenMenu?.(conv.id);
          }}
          className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#737B8D',
          }}
          aria-label="Abrir menu da conversa"
        >
          {editingMode ? <Pencil className="w-3 h-3" /> : <MoreVertical className="w-3.5 h-3.5" />}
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
            initial={{ opacity: 0, y: -6, scale: 0.96, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -5, scale: 0.96, filter: 'blur(4px)' }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-4 top-[58px] z-[71] w-[216px] overflow-hidden rounded-[20px]"
            style={{
              background:
                'linear-gradient(180deg, rgba(18,21,29,0.985), rgba(9,11,16,0.985))',
              border: '1px solid rgba(255,255,255,0.070)',
              boxShadow:
                '0 18px 48px rgba(0,0,0,0.56), 0 0 22px rgba(122,62,255,0.055)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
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
  const [headerMenuOpen, setHeaderMenuOpen] = React.useState(false);
  const [editingMode, setEditingMode] = React.useState(false);
  const searchInputRef = React.useRef(null);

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

      const title = normalizeConversationTitle(conv.title, '').toLowerCase();
      const preview = String(conv.last_message_preview || '').toLowerCase();
      const profileMeta = getConversationProfileMeta(conv).toLowerCase();

      return title.includes(query) || preview.includes(query) || profileMeta.includes(query);
    })
    .sort((a, b) => {
      const aPin = Boolean(a.pinned || a.is_pinned);
      const bPin = Boolean(b.pinned || b.is_pinned);
      if (aPin !== bPin) return aPin ? -1 : 1;

      return getConversationDate(b).getTime() - getConversationDate(a).getTime();
    });

  const grouped = groupConversations(filtered);

  return (
    <div
      className="fixed inset-0 z-[80] h-[100dvh] max-h-[100dvh] min-h-0 overflow-hidden flex flex-col px-0 py-0"
      style={{ backgroundColor: '#0B0D12' }}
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
        initial={{ opacity: 0, y: 14, scale: 0.985, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex h-full max-h-full min-h-0 w-full flex-col overflow-hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(19,22,30,0.985), rgba(9,11,16,0.985))',
          border: '1px solid rgba(255,255,255,0.075)',
          boxShadow:
            '0 26px 80px rgba(0,0,0,0.58), 0 0 34px rgba(122,62,255,0.045)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
        }}
      >
        <div
          className="relative z-30 flex items-center gap-3 px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-2.5 flex-shrink-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(19,22,30,0.92), rgba(19,22,30,0.58), rgba(19,22,30,0.18))',
            borderBottom: '1px solid rgba(255,255,255,0.045)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
          }}
        >
          <Link to={createPageUrl('Home')} className="no-underline">
            <motion.div
              whileTap={{ scale: 0.92 }}
              aria-label="Voltar"
            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                backgroundColor: 'rgba(255,255,255,0.032)',
                border: '1px solid rgba(255,255,255,0.060)',
                boxShadow: '0 10px 24px rgba(0,0,0,0.20)',
              }}
            >
              <ArrowLeft className="w-[17px] h-[17px]" style={{ color: '#E8EAF0' }} />
            </motion.div>
          </Link>

          <div className="min-w-0 flex-1">
            <h1 className="text-[19px] font-extrabold tracking-[-0.035em] leading-tight text-white">
              Conversas
            </h1>
            <p className="text-[10.5px] mt-0.5" style={{ color: '#596173' }}>
              Histórico organizado pela Emy
            </p>
          </div>

          <div className="relative flex items-center gap-2">
            {editingMode && (
              <motion.span
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold"
                style={{
                  color: '#D4AF37',
                  background: 'rgba(212,175,55,0.060)',
                  border: '1px solid rgba(212,175,55,0.13)',
                }}
              >
                Editando
              </motion.span>
            )}

            <motion.button
              whileTap={{ scale: 0.90 }}
              type="button"
              onClick={() => setHeaderMenuOpen((current) => !current)}
              className="w-7 h-7 flex items-center justify-center"
              style={{
                background: 'transparent',
                border: 'none',
                color: headerMenuOpen ? '#D4AF37' : '#8E95A8',
              }}
              aria-label="Opções das conversas"
            >
              <MoreVertical size={17} strokeWidth={2.15} />
            </motion.button>

            <HeaderConversationMenu
              open={headerMenuOpen}
              editingMode={editingMode}
              onToggleEditing={() => setEditingMode((current) => !current)}
              onClose={() => setHeaderMenuOpen(false)}
              onFocusSearch={() => {
                setTimeout(() => searchInputRef.current?.focus?.(), 40);
              }}
            />
          </div>
        </div>

        <div className="px-5 py-2.5 flex-shrink-0">
          <motion.div
            animate={{
              borderColor: search.trim()
                ? 'rgba(167,139,250,0.18)'
                : 'rgba(255,255,255,0.060)',
            }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-2.5 px-3.5 h-10 rounded-full"
            style={{
              backgroundColor: 'rgba(17,19,26,0.70)',
              border: '1px solid rgba(255,255,255,0.060)',
              boxShadow: search.trim() ? '0 0 18px rgba(122,62,255,0.08)' : 'none',
            }}
          >
            <Search className="w-3.5 h-3.5" style={{ color: '#8E95A8' }} />
            <input
              ref={searchInputRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar conversas..."
              className="flex-1 bg-transparent text-white text-[12.5px] placeholder:text-[#596173] outline-none"
            />
          </motion.div>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-5"
          style={{
            WebkitOverflowScrolling: 'touch',
            overscrollBehaviorY: 'contain',
            paddingBottom: 'calc(18px + env(safe-area-inset-bottom))',
          }}
        >
          {isLoading ? (
            <div className="space-y-2 mt-2">
              {[1, 2, 3, 4, 5].map((item) => (
                <motion.div
                  key={item}
                  className="h-[64px] rounded-[20px] animate-pulse"
                  style={{ backgroundColor: 'rgba(255,255,255,0.035)' }}
                />
              ))}
            </div>
          ) : grouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div
                className="w-14 h-14 rounded-[22px] flex items-center justify-center mb-4"
                style={{
                  background: 'rgba(255,255,255,0.030)',
                  border: '1px solid rgba(255,255,255,0.055)',
                }}
              >
                {search ? (
                  <Search className="w-6 h-6" style={{ color: '#596173' }} />
                ) : (
                  <MessageSquare className="w-6 h-6" style={{ color: '#596173' }} />
                )}
              </div>

              <p className="text-sm font-semibold" style={{ color: '#A0A6B0' }}>
                {search ? 'Nenhuma conversa encontrada' : 'Nenhuma conversa ainda'}
              </p>

              <p className="text-[11px] mt-1" style={{ color: '#596173' }}>
                {search ? 'Tente outro termo de busca.' : 'Quando conversar, tudo aparece aqui.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {grouped.map((group) => (
                <section key={group.label}>
                  <div className="flex items-center gap-2 px-1 mb-1.5">
                    <Clock3 size={11} strokeWidth={2} style={{ color: '#596173' }} />
                    <p
                      className="text-[9px] font-bold uppercase tracking-[0.17em]"
                      style={{ color: '#596173' }}
                    >
                      {group.label}
                    </p>
                    <div className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.040)' }} />
                  </div>

                  <div className="space-y-1.5">
                    <AnimatePresence initial={false}>
                      {group.items.map((conv, index) => (
                        <motion.div
                          key={conv.id}
                          initial={{ opacity: 0, y: 10, filter: 'blur(3px)' }}
                          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                          exit={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
                          transition={{
                            delay: Math.min(index * 0.035, 0.18),
                            duration: 0.22,
                          }}
                        >
                          <ConversationCard conv={conv} onOpenMenu={setMenuOpen} editingMode={editingMode} />

                          <ConversationMenu
                            conv={conv}
                            isOpen={menuOpen === conv.id}
                            onClose={() => setMenuOpen(null)}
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

