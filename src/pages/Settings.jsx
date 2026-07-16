import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  LogOut,
  Zap,
  Trash2,
  Gem,
  SlidersHorizontal,
  Bell,
  AlertTriangle,
  Info,
  Sparkles,
  ChevronRight,
  Check,
  X,
  Shield,
  Brain,
  LockKeyhole,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { emyApi } from '@/api/emyBackendClient';
import { createPageUrl } from '@/utils';
import {
  DEFAULT_SPARK_PREFERENCES,
  SPARK_PREFERENCE_GROUPS,
  normalizeSparkPreferences,
  applySparkPreferencesToText,
} from '@/utils/sparkPreferences';
import {
  CHAT_MESSAGE_TEXT_SIZE_OPTIONS,
  getStoredChatMessageTextSize,
  saveChatMessageTextSize,
} from '@/utils/chatAppearance';

const PERSONALIZATION_STORAGE_KEY = 'emy_personalization';

const DEFAULT_PERSONALIZATION = {
  tone: 'premium',
  responseLength: 'balanced',
  language: 'young',
  goal: 'conquer',
  emoji: 'few',
  honestFeedback: true,
  avoidLongTexts: true,
  anxietyGuard: true,
  useMemoriesWhenUseful: true,
  sparkPreferences: DEFAULT_SPARK_PREFERENCES,
};

const PERSONALIZATION_GROUPS = [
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
    key: 'emoji',
    title: 'Emojis',
    subtitle: 'Quanto emoji aparece nas respostas',
    options: [
      { value: 'none', label: 'Não usar emoji', description: 'Texto limpo, sem carinhas ou símbolos', example: 'Ideal para uma resposta mais séria e discreta' },
      { value: 'few', label: 'Usar pouco emoji', description: 'No máximo um emoji quando combinar', example: 'Mantém premium sem parecer seco' },
      { value: 'moderate', label: 'Usar emojis', description: 'Pode usar emojis para deixar mais expressivo', example: 'Bom para conversa leve, fofa ou divertida' },
    ],
  },
];

function normalizePersonalization(value = {}) {
  return {
    ...DEFAULT_PERSONALIZATION,
    ...(value || {}),
    honestFeedback:
      typeof value?.honestFeedback === 'boolean'
        ? value.honestFeedback
        : DEFAULT_PERSONALIZATION.honestFeedback,
    avoidLongTexts:
      typeof value?.avoidLongTexts === 'boolean'
        ? value.avoidLongTexts
        : DEFAULT_PERSONALIZATION.avoidLongTexts,
    anxietyGuard:
      typeof value?.anxietyGuard === 'boolean'
        ? value.anxietyGuard
        : DEFAULT_PERSONALIZATION.anxietyGuard,
    useMemoriesWhenUseful:
      typeof value?.useMemoriesWhenUseful === 'boolean'
        ? value.useMemoriesWhenUseful
        : DEFAULT_PERSONALIZATION.useMemoriesWhenUseful,
    sparkPreferences: normalizeSparkPreferences(value?.sparkPreferences),
  };
}

function getPersonalizationStorageKey(user) {
  return user?.id
    ? `${PERSONALIZATION_STORAGE_KEY}_${user.id}`
    : PERSONALIZATION_STORAGE_KEY;
}

function getProfileStorageKey(user) {
  if (!user?.id) return null;
  return `emy_profile_${user.id}`;
}

function getStoredProfile(user) {
  try {
    const key = getProfileStorageKey(user);
    if (!key) return {};

    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStoredProfile(user, patch = {}) {
  try {
    const key = getProfileStorageKey(user);
    if (!key) return;

    const current = getStoredProfile(user);
    localStorage.setItem(key, JSON.stringify({ ...current, ...patch }));
  } catch {}
}

function getStoredPersonalization(user) {
  try {
    const profile = getStoredProfile(user);
    const profilePersonalization =
      profile?.emyPersonalization || profile?.personalization;

    if (profilePersonalization) {
      return normalizePersonalization(profilePersonalization);
    }

    const raw =
      localStorage.getItem(getPersonalizationStorageKey(user)) ||
      localStorage.getItem(PERSONALIZATION_STORAGE_KEY);
    return raw ? normalizePersonalization(JSON.parse(raw)) : DEFAULT_PERSONALIZATION;
  } catch {
    return DEFAULT_PERSONALIZATION;
  }
}

function saveStoredPersonalization(user, personalization) {
  const normalized = normalizePersonalization(personalization);

  try {
    localStorage.setItem(
      getPersonalizationStorageKey(user),
      JSON.stringify(normalized)
    );
    saveStoredProfile(user, { emyPersonalization: normalized });

    window.dispatchEvent(
      new CustomEvent('emy:personalization-updated', {
        detail: normalized,
      })
    );
  } catch {}

  return normalized;
}

function getOptionLabel(groupKey, value) {
  const group = PERSONALIZATION_GROUPS.find((item) => item.key === groupKey);
  const option = group?.options?.find((item) => item.value === value);
  return option?.label || 'Padrão';
}

function getOptionDescription(groupKey, value) {
  const group = PERSONALIZATION_GROUPS.find((item) => item.key === groupKey);
  const option = group?.options?.find((item) => item.value === value);
  return option?.description || group?.subtitle || '';
}

function getSparkOptionLabel(groupKey, value) {
  const group = SPARK_PREFERENCE_GROUPS.find((item) => item.key === groupKey);
  return group?.options?.find((item) => item.value === value)?.label || 'Padrão';
}

function getPlanLabel(plan) {
  const value = String(plan || 'free').toLowerCase();

  if (value === 'premium') return 'Premium';
  if (value === 'deluxe') return 'Deluxe';

  return 'Gratuito';
}

function getPlanTone(plan) {
  const value = String(plan || 'free').toLowerCase();

  if (value === 'deluxe') return 'gold';
  if (value === 'premium') return 'purple';

  return 'default';
}

export default function Settings({ embedded = false, onClose } = {}) {
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    !embedded &&
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 767px)').matches
  );
  const [vibration, setVibration] = useState(
    () => localStorage.getItem('emy_vibration') !== 'false'
  );
  const [animations, setAnimations] = useState(
    () => localStorage.getItem('emy_animations') !== 'false'
  );
  const [notifications, setNotifications] = useState(
    () => localStorage.getItem('emy_notifications') !== 'false'
  );
  const [chatMessageTextSize, setChatMessageTextSize] = useState(() =>
    getStoredChatMessageTextSize()
  );

  const [personalization, setPersonalization] = useState(() =>
    getStoredPersonalization(null)
  );
  const [sparkPreferences, setSparkPreferences] = useState(() =>
    normalizeSparkPreferences(getStoredPersonalization(null).sparkPreferences)
  );
  const [sparkFeedback, setSparkFeedback] = useState('');

  const [user, setUser] = useState(null);
  const [activeSheet, setActiveSheet] = useState(null);
  const [activeSparkSheet, setActiveSparkSheet] = useState(null);
  const [activeSettingsSection, setActiveSettingsSection] = useState('');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const currentPlan = user?.plan || 'free';

  useEffect(() => {
    if (embedded || typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const handleChange = () => setIsMobileViewport(mediaQuery.matches);

    handleChange();

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, [embedded]);

  useEffect(() => {
    if (embedded || typeof window === 'undefined') return;

    const body = document.body;
    const html = document.documentElement;
    const scrollingElement = document.scrollingElement || html;
    const previousBodyOverflow = body.style.overflow;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverscroll = body.style.overscrollBehavior;
    const previousHtmlOverscroll = html.style.overscrollBehavior;

    const resetDocumentScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      scrollingElement.scrollTop = 0;
      html.scrollTop = 0;
      body.scrollTop = 0;
    };

    resetDocumentScroll();
    const frame = window.requestAnimationFrame(resetDocumentScroll);

    body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    html.style.overscrollBehavior = 'none';

    return () => {
      window.cancelAnimationFrame(frame);
      body.style.overflow = previousBodyOverflow;
      html.style.overflow = previousHtmlOverflow;
      body.style.overscrollBehavior = previousBodyOverscroll;
      html.style.overscrollBehavior = previousHtmlOverscroll;
    };
  }, [embedded]);

  useEffect(() => {
    emyApi.auth
      .me()
      .then((freshUser) => {
        const stored = getStoredPersonalization(freshUser);
        setUser(freshUser);
        setPersonalization(stored);
        setSparkPreferences(normalizeSparkPreferences(stored.sparkPreferences));
      })
      .catch(() => {});
  }, []);

  const updatePersonalization = (patch) => {
    setPersonalization((current) => {
      const next = normalizePersonalization({ ...current, ...patch });
      return saveStoredPersonalization(user, next);
    });
  };

  const showSparkFeedback = (message) => {
    setSparkFeedback(message);
    window.setTimeout(() => setSparkFeedback(''), 2200);
  };

  const handleSaveSparkPreferences = () => {
    const normalized = normalizeSparkPreferences(sparkPreferences);
    setSparkPreferences(normalized);
    updatePersonalization({ sparkPreferences: normalized });
    showSparkFeedback('Preferências salvas');
  };

  const handleRestoreSparkPreferences = () => {
    const defaults = normalizeSparkPreferences(DEFAULT_SPARK_PREFERENCES);
    setSparkPreferences(defaults);
    updatePersonalization({ sparkPreferences: defaults });
    showSparkFeedback('Padrão restaurado');
  };

  const handleVibrationChange = () => {
    const newVal = !vibration;
    setVibration(newVal);
    localStorage.setItem('emy_vibration', String(newVal));
  };

  const handleAnimationsChange = () => {
    const newVal = !animations;
    setAnimations(newVal);
    localStorage.setItem('emy_animations', String(newVal));
  };

  const handleNotificationsChange = () => {
    const newVal = !notifications;
    setNotifications(newVal);
    localStorage.setItem('emy_notifications', String(newVal));
  };

  const handleChatMessageTextSizeChange = (value) => {
    setChatMessageTextSize(saveChatMessageTextSize(value));
  };

  const conversationBelongsToCurrentUser = (conv) => {
    const msgs = Array.isArray(conv.messages) ? conv.messages : [];

    const userId = String(user?.id || '');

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
  };

  const handleDeleteMyConversations = async () => {
    if (!user?.id) {
      alert('Não foi possível identificar sua conta.');
      return;
    }

    const ok = window.confirm(
      'Tem certeza que deseja apagar todas as suas conversas? Essa ação não pode ser desfeita.'
    );

    if (!ok) return;

    try {
      const all = await emyApi.entities.Conversation.list?.({
        sort: '-updated_at',
        userId: user.id,
      });
      const conversations = Array.isArray(all) ? all : [];

      const myConversations = conversations.filter(conversationBelongsToCurrentUser);

      for (const conv of myConversations) {
        if (conv?.id) {
          await emyApi.entities.Conversation.delete(conv.id);
        }
      }

      alert(`${myConversations.length} conversas foram apagadas.`);
      window.dispatchEvent(new CustomEvent('emy:conversations-updated'));
      window.location.reload();
    } catch (err) {
      console.error('[Settings] erro ao apagar minhas conversas:', err);
      alert('Erro ao apagar suas conversas. Tente novamente.');
    }
  };

  const handleDeleteAccount = async () => {
    if (!user?.id) {
      alert('Não foi possível identificar sua conta.');
      return;
    }

    setDeletingAccount(true);

    try {
      const all = await emyApi.entities.Conversation.list?.({
        sort: '-updated_at',
        userId: user.id,
      });
      const conversations = Array.isArray(all) ? all : [];

      const myConversations = conversations.filter(conversationBelongsToCurrentUser);

      for (const conv of myConversations) {
        if (conv?.id) {
          await emyApi.entities.Conversation.delete(conv.id);
        }
      }

      try {
        await emyApi.auth.updateMe({
          deletion_requested: true,
          deletion_requested_at: new Date().toISOString(),
        });
      } catch (profileErr) {
        console.warn('[Settings] não consegui marcar deletion_requested:', profileErr);
      }

      alert(
        'Sua solicitação de exclusão foi registrada. Suas conversas foram removidas deste app.'
      );

      await emyApi.auth.logout();
      window.location.href = '/login';
    } catch (err) {
      console.error('[Settings] erro ao solicitar exclusão da conta:', err);
      alert('Erro ao solicitar exclusão da conta. Tente novamente.');
    } finally {
      setDeletingAccount(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem('emy_display_name');
      localStorage.removeItem('emy_avatar_preview');

      await emyApi.auth.logout();

      window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: null }));
      window.location.href = '/login';
    } catch (err) {
      console.error('[Settings] erro ao sair:', err);
      window.location.href = '/login';
    }
  };

  const sparkPreview = [
    'opa como vai',
    'e aí tudo certo',
    'tava sem celular kkk como vc tá',
  ].map((text, index) =>
    applySparkPreferencesToText(text, sparkPreferences, index)
  );
  const useDesktopFrame = !embedded && !isMobileViewport;
  const headerTitle = activeSettingsSection || 'Configurações';
  const headerSubtitle = activeSettingsSection
    ? 'Ajuste esta seção'
    : 'Preferências e personalização';
  const getSectionState = (title) => ({
    active: activeSettingsSection === title,
    onToggle: () =>
      setActiveSettingsSection((current) => (current === title ? '' : title)),
  });
  const settingsPanel = (
    <div
      className={
        embedded
          ? 'relative z-10 h-full max-h-full min-h-0 flex flex-col overflow-hidden'
          : isMobileViewport
            ? 'relative z-10 w-full h-full max-h-full min-h-0 overflow-hidden flex flex-col'
            : 'relative z-10 w-full max-w-[460px] h-[min(680px,calc(100dvh-42px))] rounded-[30px] overflow-hidden flex flex-col'
      }
      style={{
        background: useDesktopFrame
          ? 'linear-gradient(180deg, rgba(19,22,30,0.992), rgba(10,12,17,0.992))'
          : 'transparent',
        border: useDesktopFrame ? '1px solid rgba(255,255,255,0.085)' : 'none',
        boxShadow: useDesktopFrame
          ? '0 24px 64px rgba(0,0,0,0.70), 0 0 28px rgba(122,62,255,0.065)'
          : 'none',
      }}
    >
      <div
        className="absolute inset-x-0 top-0 h-28 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(19,22,30,0.96), rgba(13,15,21,0.62), rgba(13,15,21,0))',
          zIndex: 0,
        }}
      />

      <div
        className="relative z-30 flex items-start gap-3 px-5 pt-5 pb-4 flex-shrink-0 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(11,13,18,0.96), rgba(11,13,18,0.86), rgba(11,13,18,0))',
        }}
      >
        {embedded ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onClose}
            className="h-10 min-w-10 px-3 rounded-full flex items-center justify-center flex-shrink-0 pointer-events-auto"
            style={{
              color: '#F5F7FB',
              background: 'linear-gradient(180deg, rgba(20,23,31,0.95), rgba(13,15,21,0.92))',
              border: '1px solid rgba(255,255,255,0.075)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.045)',
            }}
            aria-label="Fechar configurações"
          >
            <X size={18} />
          </motion.button>
        ) : (
          <Link to={createPageUrl('Home')} className="inline-flex pointer-events-auto">
            <motion.div
              whileTap={{ scale: 0.9 }}
              className="h-10 min-w-10 px-3 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                color: '#F5F7FB',
                background: 'linear-gradient(180deg, rgba(20,23,31,0.95), rgba(13,15,21,0.92))',
                border: '1px solid rgba(255,255,255,0.075)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.045)',
              }}
              aria-label="Voltar"
            >
              <ArrowLeft size={18} />
            </motion.div>
          </Link>
        )}

        <div className="min-w-0 pt-0.5 text-left">
          <AnimatePresence mode="wait" initial={false}>
            <motion.h1
              key={headerTitle}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="text-[22px] font-extrabold text-white leading-tight"
            >
              {headerTitle}
            </motion.h1>
          </AnimatePresence>
          <p className="text-[11px] mt-1 truncate" style={{ color: '#8E95A8' }}>
            {headerSubtitle}
          </p>
        </div>
      </div>

      <div
        className="flex-1 min-h-0 overflow-y-auto hide-scrollbar relative z-10 px-5"
        style={{
          WebkitOverflowScrolling: 'touch',
          overscrollBehaviorY: 'contain',
          touchAction: 'pan-y',
          paddingBottom: embedded
            ? 'calc(20px + env(safe-area-inset-bottom))'
            : 'calc(22px + env(safe-area-inset-bottom))',
        }}
        onWheel={(event) => event.stopPropagation()}
        onTouchMove={(event) => event.stopPropagation()}
      >
        <SettingsSection title="Plano" icon={Gem} {...getSectionState('Plano')}>
          <SettingRow
            title="Plano atual"
            value={getPlanLabel(currentPlan)}
            valueTone={getPlanTone(currentPlan)}
            disabled
          />

          <Link
            to={createPageUrl('Subscription')}
            className="block"
            onClick={() => onClose?.()}
          >
            <SettingRow
              title="Ver planos e créditos"
              subtitle="Assinaturas e pacotes extras"
              icon={Zap}
              value=""
            />
          </Link>
        </SettingsSection>

        <SettingsSection
          title="Personalização"
          icon={Sparkles}
          badge="Novo"
          description="Ajuste o jeito que a Emy responde."
          {...getSectionState('Personalização')}
        >
          {PERSONALIZATION_GROUPS.map((group) => (
            <SettingRow
              key={group.key}
              title={group.title}
              subtitle={getOptionDescription(group.key, personalization[group.key]) || group.subtitle}
              value={getOptionLabel(group.key, personalization[group.key])}
              onClick={() => setActiveSheet(group)}
            />
          ))}
        </SettingsSection>

        <SettingsSection
          title="Personalizar respostas"
          icon={Sparkles}
          iconColor="#D4AF37"
          badge="Sparks"
          description="Escolha como a Emy escreve por você."
          premium
          {...getSectionState('Personalizar respostas')}
        >
          {SPARK_PREFERENCE_GROUPS.map((group) => (
            <SettingRow
              key={group.key}
              title={group.title}
              subtitle={group.subtitle}
              value={getSparkOptionLabel(group.key, sparkPreferences[group.key])}
              valueTone="spark"
              spacious
              onClick={() => setActiveSparkSheet(group)}
            />
          ))}

          <ToggleRow
            title="Evitar perguntas com cara de quiz"
            subtitle="Bloqueia perguntas formais ou com cara de entrevista"
            enabled={sparkPreferences.avoidQuizQuestions}
            onChange={() =>
              setSparkPreferences((current) => ({
                ...current,
                avoidQuizQuestions: !current.avoidQuizQuestions,
              }))
            }
          />

          <div
            className="mx-3 my-3 rounded-[16px] px-3.5 py-3"
            style={{
              background: 'linear-gradient(135deg, rgba(122,62,255,0.055), rgba(212,175,55,0.025))',
              border: '1px solid rgba(167,139,250,0.10)',
            }}
          >
            <p className="text-[10px] font-bold tracking-[0.08em]" style={{ color: '#B7A6E8' }}>
              Prévia
            </p>
            <div className="mt-2 space-y-1.5">
              {sparkPreview.map((text) => (
                <p key={text} className="text-[11.5px] leading-relaxed" style={{ color: '#A8ADBA' }}>
                  “{text}”
                </p>
              ))}
            </div>
          </div>

          <div
            className="flex items-center gap-2 px-3 py-3"
            style={{ borderTop: '1px solid rgba(255,255,255,0.035)' }}
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleRestoreSparkPreferences}
              className="flex-1 rounded-lg px-3 py-2.5 text-[11.5px] font-semibold"
              style={{
                color: '#9EA5B7',
                background: 'rgba(255,255,255,0.035)',
                border: '1px solid rgba(255,255,255,0.055)',
              }}
            >
              Restaurar padrão
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleSaveSparkPreferences}
              className="flex-1 rounded-lg px-3 py-2.5 text-[11.5px] font-bold"
              style={{
                color: '#17130A',
                background: '#D4AF37',
                border: '1px solid rgba(255,226,128,0.28)',
              }}
            >
              Salvar
            </motion.button>
          </div>

          {sparkFeedback && (
            <p
              className="px-3 pb-3 text-center text-[11px] font-semibold"
              style={{ color: '#D4AF37' }}
            >
              {sparkFeedback}
            </p>
          )}
        </SettingsSection>

        <SettingsSection title="Memória" icon={Brain} {...getSectionState('Memória')}>
          <Link
            to="/Memories"
            className="block"
            onClick={() => onClose?.()}
          >
            <SettingRow
              title="Gerenciar memórias"
              subtitle="Veja e edite o que a Emy lembra"
              value=""
            />
          </Link>
        </SettingsSection>

        <SettingsSection title="Como a Emy deve agir" icon={Shield} {...getSectionState('Como a Emy deve agir')}>
          <ToggleRow
            title="Ser sincera comigo"
            subtitle="Mesmo quando eu estiver errado"
            enabled={personalization.honestFeedback}
            onChange={() =>
              updatePersonalization({
                honestFeedback: !personalization.honestFeedback,
              })
            }
          />

          <ToggleRow
            title="Evitar textão"
            subtitle="Respostas mais diretas"
            enabled={personalization.avoidLongTexts}
            onChange={() =>
              updatePersonalization({
                avoidLongTexts: !personalization.avoidLongTexts,
              })
            }
          />

          <ToggleRow
            title="Evitar agir por ansiedade"
            subtitle="Ajuda a não mandar mensagem no impulso"
            enabled={personalization.anxietyGuard}
            onChange={() =>
              updatePersonalization({
                anxietyGuard: !personalization.anxietyGuard,
              })
            }
          />

          <ToggleRow
            title="Usar memórias úteis"
            subtitle="Só quando fizer sentido"
            enabled={personalization.useMemoriesWhenUseful}
            onChange={() =>
              updatePersonalization({
                useMemoriesWhenUseful: !personalization.useMemoriesWhenUseful,
              })
            }
          />
        </SettingsSection>

        <SettingsSection title="Preferências" icon={SlidersHorizontal} {...getSectionState('Preferências')}>
          <SegmentedRow
            title="Tamanho das mensagens"
            subtitle="Ajusta só o texto das bolhas do chat"
            value={chatMessageTextSize}
            options={CHAT_MESSAGE_TEXT_SIZE_OPTIONS}
            onChange={handleChatMessageTextSizeChange}
          />
          <ToggleRow
            title="Vibração ao copiar"
            enabled={vibration}
            onChange={handleVibrationChange}
          />

          <ToggleRow
            title="Animação de digitação"
            enabled={animations}
            onChange={handleAnimationsChange}
          />
        </SettingsSection>

        <SettingsSection title="Notificações" icon={Bell} {...getSectionState('Notificações')}>
          <ToggleRow
            title="Ativar notificações"
            enabled={notifications}
            onChange={handleNotificationsChange}
          />
        </SettingsSection>

        <SettingsSection title="Segurança" icon={LockKeyhole} iconColor="#D4AF37" {...getSectionState('Segurança')}>
          <SettingRow
            title="Alterar senha"
            subtitle="Atualize a senha da sua conta"
            value=""
            onClick={() => setShowChangePassword(true)}
            icon={LockKeyhole}
          />
        </SettingsSection>
        <SettingsSection title="Dados e privacidade" icon={Trash2} {...getSectionState('Dados e privacidade')}>
          <SettingRow
            title="Excluir conversas"
            subtitle="Remove o histórico deste app"
            value=""
            onClick={handleDeleteMyConversations}
          />

          <SettingRow
            title="Sair da conta"
            value=""
            onClick={() => setShowLogoutConfirm(true)}
            danger="red"
            icon={LogOut}
          />
        </SettingsSection>

        <SettingsSection title="Zona de perigo" icon={AlertTriangle} iconColor="#F87171" {...getSectionState('Zona de perigo')}>
          <SettingRow
            title="Solicitar exclusão da conta"
            subtitle="Registra a solicitação e remove suas conversas"
            value=""
            onClick={() => setShowDeleteConfirm(true)}
            danger="red"
          />
        </SettingsSection>

        <SettingsSection title="Sobre" icon={Info} {...getSectionState('Sobre')}>
          <div className="px-3 py-2.5">
            <p className="text-[13px] font-medium" style={{ color: '#D8DCE8' }}>
              Versão 1.0.0
            </p>
            <p className="text-[11.5px] mt-1 leading-relaxed" style={{ color: '#666D7D' }}>
              Emy é sua assistente de IA focada em relacionamentos, comunicação e
              interação social.
            </p>
          </div>
        </SettingsSection>
      </div>
    </div>
  );

  return (
    <div
      className={
        embedded
          ? 'relative h-full max-h-full min-h-0 flex flex-col overflow-hidden'
          : isMobileViewport
            ? 'fixed inset-0 z-50 h-[100dvh] max-h-[100dvh] min-h-0 flex flex-col overflow-hidden px-0'
            : 'fixed inset-0 z-50 h-[100dvh] max-h-[100dvh] min-h-0 flex items-center justify-center overflow-hidden px-4 py-5'
      }
      style={{
        height: embedded ? '100%' : undefined,
        minHeight: embedded ? 0 : '100dvh',
        maxHeight: embedded ? '100%' : undefined,
        paddingTop: embedded ? undefined : 'calc(env(safe-area-inset-top) + 20px)',
        paddingBottom: embedded ? undefined : 'calc(env(safe-area-inset-bottom) + 20px)',
        background: embedded ? 'transparent' : '#0B0D12',
        color: '#F5F7FB',
      }}
    >
      {!embedded && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(122,62,255,0.045) 0%, transparent 38%), radial-gradient(ellipse at 78% 70%, rgba(212,175,55,0.018) 0%, transparent 34%), #0B0D12',
            zIndex: 0,
          }}
        />
      )}

      {settingsPanel}

      <SelectionSheet
        group={activeSheet}
        value={activeSheet ? personalization[activeSheet.key] : ''}
        onClose={() => setActiveSheet(null)}
        onSelect={(value) => {
          if (!activeSheet) return;
          updatePersonalization({ [activeSheet.key]: value });
          setActiveSheet(null);
        }}
      />

      <SelectionSheet
        group={activeSparkSheet}
        value={activeSparkSheet ? sparkPreferences[activeSparkSheet.key] : ''}
        onClose={() => setActiveSparkSheet(null)}
        onSelect={(value) => {
          if (!activeSparkSheet) return;
          setSparkPreferences((current) =>
            normalizeSparkPreferences({
              ...current,
              [activeSparkSheet.key]: value,
            })
          );
          setActiveSparkSheet(null);
        }}
      />

      <ChangePasswordModal
        open={showChangePassword}
        user={user}
        onClose={() => setShowChangePassword(false)}
      />
      <ConfirmModal
        open={showLogoutConfirm}
        title="Sair da conta?"
        description="Você pode entrar novamente depois."
        confirmLabel="Sair"
        confirmTone="red"
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
      />

      <ConfirmModal
        open={showDeleteConfirm}
        title="Solicitar exclusão da conta?"
        description="Suas conversas serão removidas deste app agora. A exclusão definitiva da conta pode levar alguns dias."
        confirmLabel={deletingAccount ? 'Enviando...' : 'Solicitar'}
        confirmTone="red"
        disabled={deletingAccount}
        onCancel={() => {
          if (!deletingAccount) setShowDeleteConfirm(false);
        }}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}

function SettingsSection({
  title,
  description,
  icon: Icon,
  iconColor = '#8E95A8',
  badge = '',
  premium = false,
  children,
  active,
  onToggle,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const isControlled = typeof active === 'boolean';
  const open = isControlled ? active : internalOpen;
  const handleToggle = () => {
    if (typeof onToggle === 'function') {
      onToggle();
      return;
    }

    setInternalOpen((value) => !value);
  };

  const contentMotion = shouldReduceMotion
    ? {
        initial: { height: 0, opacity: 0 },
        animate: { height: 'auto', opacity: 1 },
        exit: { height: 0, opacity: 0 },
        transition: { duration: 0.01 },
      }
    : {
        initial: 'closed',
        animate: 'open',
        exit: 'closed',
        variants: {
          closed: {
            height: 0,
            opacity: 0,
            transition: {
              height: { duration: 0.22, ease: [0.4, 0, 0.2, 1] },
              opacity: { duration: 0.12, ease: 'easeIn' },
              staggerChildren: 0.025,
              staggerDirection: -1,
            },
          },
          open: {
            height: 'auto',
            opacity: 1,
            transition: {
              height: { duration: 0.30, ease: [0.22, 1, 0.36, 1] },
              opacity: { duration: 0.16, ease: 'easeOut' },
              delayChildren: 0.06,
              staggerChildren: 0.04,
            },
          },
        },
      };

  const itemVariants = shouldReduceMotion
    ? undefined
    : {
        closed: { opacity: 0, y: -6 },
        open: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
        },
      };

  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="mb-2 rounded-[22px] overflow-hidden"
      style={{
        background: open
          ? 'linear-gradient(180deg, rgba(12,14,19,0.99), rgba(9,11,16,0.99))'
          : 'linear-gradient(180deg, rgba(12,14,19,0.98), rgba(9,11,16,0.98))',
        border: open
          ? premium
            ? '1px solid rgba(167,139,250,0.24)'
            : '1px solid rgba(255,255,255,0.11)'
          : '1px solid rgba(255,255,255,0.055)',
        boxShadow: open
          ? 'inset 0 1px 0 rgba(255,255,255,0.035), 0 -10px 26px rgba(122,62,255,0.055)'
          : 'inset 0 1px 0 rgba(255,255,255,0.020)',
      }}
    >
      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        onClick={handleToggle}
        className={`w-full px-3 flex items-center gap-3 text-left ${premium ? 'min-h-[66px] py-2' : 'min-h-[52px]'}`}
        style={{
          background: 'transparent',
          border: 'none',
        }}
      >
        {Icon && (
          <span
            className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              background: 'rgba(255,255,255,0.026)',
              border: '1px solid rgba(255,255,255,0.050)',
              color: iconColor,
            }}
          >
            <Icon size={14} strokeWidth={2} />
          </span>
        )}

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 min-w-0">
            <span
              className={`block truncate font-extrabold ${premium ? 'text-[15px] tracking-normal' : 'text-[10px] uppercase tracking-[0.20em]'}`}
              style={{ color: open ? '#F5F7FB' : 'rgba(160,166,180,0.72)' }}
            >
              {title}
            </span>

            {badge && (
              <span
                className="px-2 py-0.5 rounded-full text-[9px] font-bold flex-shrink-0"
                style={{
                  color: premium ? '#C9BDF4' : '#C4B5FD',
                  background: premium ? 'rgba(122,62,255,0.055)' : 'rgba(122,62,255,0.085)',
                  border: premium ? '1px solid rgba(167,139,250,0.11)' : '1px solid rgba(167,139,250,0.14)',
                }}
              >
                {badge}
              </span>
            )}
          </span>

          {description && open && (
            <span className="mt-1 block truncate text-[11px]" style={{ color: '#6F7688' }}>
              {description}
            </span>
          )}
        </span>

        <motion.span
          className="w-5 h-5 flex items-center justify-center flex-shrink-0"
          animate={{ rotate: open ? 90 : 0 }}
          transition={{ duration: 0.18 }}
          style={{ color: '#737B8D' }}
        >
          <ChevronRight size={16} strokeWidth={2} />
        </motion.span>
      </motion.button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            {...contentMotion}
            className="overflow-hidden origin-top"
            style={{
              borderTop: '1px solid rgba(255,255,255,0.045)',
              willChange: 'height, opacity',
            }}
          >
            <motion.div
              style={{
                background: 'rgba(0,0,0,0.010)',
              }}
              variants={shouldReduceMotion ? undefined : {
                closed: {},
                open: { transition: { staggerChildren: 0.04 } },
              }}
            >
              {React.Children.toArray(children).map((child, index) => (
                <motion.div key={child?.key || index} variants={itemVariants}>
                  {child}
                </motion.div>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

function SettingRow({
  title,
  subtitle = '',
  value = '',
  onClick,
  disabled = false,
  valueTone = 'default',
  spacious = false,
  danger = '',
  icon: Icon,
}) {
  const clickable = Boolean(onClick) && !disabled;

  const valueStyle =
    valueTone === 'spark'
      ? {
          color: '#D8CEF7',
          background: 'linear-gradient(135deg, rgba(122,62,255,0.060), rgba(212,175,55,0.028))',
          border: '1px solid rgba(167,139,250,0.12)',
        }
      : valueTone === 'gold'
      ? {
          color: '#D4AF37',
          background: 'rgba(212,175,55,0.065)',
          border: '1px solid rgba(212,175,55,0.13)',
        }
      : valueTone === 'purple'
      ? {
          color: '#A78BFA',
          background: 'rgba(122,62,255,0.060)',
          border: '1px solid rgba(167,139,250,0.12)',
        }
      : {
          color: '#A0A6B0',
          background: 'rgba(255,255,255,0.025)',
          border: '1px solid rgba(255,255,255,0.045)',
        };

  const titleColor =
    danger === 'red' ? '#F87171' : danger === 'gold' ? '#D4AF37' : '#E8EAF0';

  return (
    <motion.button
      type="button"
      whileTap={clickable ? { scale: 0.985 } : undefined}
      onClick={onClick}
      disabled={!clickable}
      className={`w-full flex items-center justify-between gap-3 px-3 text-left ${spacious ? 'py-3' : 'py-2'}`}
      style={{
        minHeight: spacious ? 54 : 44,
        borderTop: '1px solid rgba(255,255,255,0.035)',
        opacity: disabled ? 0.9 : 1,
        background: 'transparent',
      }}
    >
      <div className="min-w-0 flex-1 flex items-center gap-2.5">
        {Icon && (
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              background: danger === 'red' ? 'rgba(239,68,68,0.060)' : 'rgba(255,255,255,0.028)',
              border: danger === 'red' ? '1px solid rgba(239,68,68,0.12)' : '1px solid rgba(255,255,255,0.050)',
              color: titleColor,
            }}
          >
            <Icon size={13} strokeWidth={2} />
          </span>
        )}

        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold truncate" style={{ color: titleColor }}>
            {title}
          </p>

          {subtitle && (
            <p className="text-[10.5px] mt-0.5 truncate" style={{ color: '#5F6678' }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {value && (
          <span
            className="max-w-[118px] truncate px-2 py-1 rounded-full text-[10.5px] font-semibold"
            style={valueStyle}
          >
            {value}
          </span>
        )}

        {clickable && (
          <ChevronRight size={14} strokeWidth={2} style={{ color: '#4F5668' }} />
        )}
      </div>
    </motion.button>
  );
}

function ToggleRow({ title, subtitle = '', enabled, onChange }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      onClick={onChange}
      className="w-full flex items-center justify-between gap-3 px-3 py-2 text-left"
      style={{
        minHeight: 44,
        borderTop: '1px solid rgba(255,255,255,0.035)',
        background: 'transparent',
      }}
    >
      <div className="min-w-0">
        <p
          className="text-[12px] font-semibold"
          style={{ color: enabled ? '#E8EAF0' : '#8D94A5' }}
        >
          {title}
        </p>

        {subtitle && (
          <p className="text-[10.5px] mt-0.5" style={{ color: '#5F6678' }}>
            {subtitle}
          </p>
        )}
      </div>

      <div
        className="w-[40px] h-[24px] rounded-full flex items-center px-[2px] transition-all flex-shrink-0"
        style={{
          background: enabled
            ? 'linear-gradient(135deg, rgba(122,62,255,0.20), rgba(255,255,255,0.08))'
            : 'rgba(255,255,255,0.055)',
          border: enabled
            ? '1px solid rgba(167,139,250,0.16)'
            : '1px solid rgba(255,255,255,0.065)',
          boxShadow: enabled ? '0 0 10px rgba(122,62,255,0.045)' : 'none',
        }}
      >
        <motion.div
          className="w-[20px] h-[20px] rounded-full"
          style={{
            background: enabled ? '#A78BFA' : '#303644',
            boxShadow: '0 4px 10px rgba(0,0,0,0.28)',
          }}
          animate={{ x: enabled ? 16 : 0 }}
          transition={{ duration: 0.18 }}
        />
      </div>
    </motion.button>
  );
}

function SegmentedRow({ title, subtitle = '', value, options = [], onChange }) {
  return (
    <div
      className="w-full px-3 py-2.5"
      style={{
        minHeight: 58,
        borderTop: '1px solid rgba(255,255,255,0.035)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold" style={{ color: '#E8EAF0' }}>
            {title}
          </p>

          {subtitle && (
            <p className="text-[10.5px] mt-0.5" style={{ color: '#5F6678' }}>
              {subtitle}
            </p>
          )}
        </div>

        <div
          className="grid grid-cols-3 gap-1 rounded-full p-1 flex-shrink-0"
          style={{
            width: 168,
            background: 'rgba(255,255,255,0.035)',
            border: '1px solid rgba(255,255,255,0.055)',
          }}
        >
          {options.map((option) => {
            const active = option.value === value;

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChange(option.value)}
                className="h-7 rounded-full text-[10.5px] font-bold transition-colors"
                style={{
                  color: active ? '#0B0D12' : '#A0A6B0',
                  background: active
                    ? 'linear-gradient(135deg, #D4AF37, #F5D77A)'
                    : 'transparent',
                  boxShadow: active ? '0 6px 14px rgba(212,175,55,0.14)' : 'none',
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SelectionSheet({ group, value, onClose, onSelect }) {
  const open = Boolean(group);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40"
            style={{
              background: 'rgba(0,0,0,0.54)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-0 right-0 bottom-0 z-50 px-4 pt-3 pb-5"
            initial={{ y: 280, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 280, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className="mx-auto max-w-md rounded-[28px] overflow-hidden"
              style={{
                background:
                  'linear-gradient(180deg, rgba(12,14,19,0.99), rgba(9,11,16,0.99))',
                border: '1px solid rgba(255,255,255,0.070)',
                boxShadow: '0 -18px 52px rgba(0,0,0,0.50)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
                <div>
                  <p className="text-[16px] font-bold" style={{ color: '#F5F7FB' }}>
                    {group?.title}
                  </p>
                  <p className="text-[12px] mt-1" style={{ color: '#7A8090' }}>
                    {group?.subtitle}
                  </p>
                </div>

                <motion.button
                  whileTap={{ scale: 0.92 }}
                  aria-label="Fechar seleção"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'rgba(255,255,255,0.055)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    color: '#9EA5B7',
                  }}
                >
                  <X size={16} />
                </motion.button>
              </div>

              <div className="px-2 pb-2">
                {group?.options?.map((option) => {
                  const selected = option.value === value;

                  return (
                    <motion.button
                      key={option.value}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => onSelect(option.value)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-3 rounded-[18px] text-left"
                      style={{
                        background: selected
                          ? 'linear-gradient(135deg, rgba(122,62,255,0.10), rgba(255,255,255,0.025))'
                          : 'transparent',
                        border: selected
                          ? '1px solid rgba(167,139,250,0.18)'
                          : '1px solid transparent',
                      }}
                    >
                      <div className="min-w-0">
                        <p
                          className="text-[13.5px] font-semibold"
                          style={{ color: selected ? '#F4F0FF' : '#D8DCE8' }}
                        >
                          {option.label}
                        </p>

                        <p className="text-[11.5px] mt-0.5" style={{ color: '#70788A' }}>
                          {option.description}
                        </p>

                        {option.example && (
                          <p className="text-[10.5px] mt-1 leading-snug" style={{ color: '#5F6678' }}>
                            {option.example}
                          </p>
                        )}
                      </div>

                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{
                          background: selected ? 'rgba(122,62,255,0.10)' : 'rgba(255,255,255,0.04)',
                          border: selected
                            ? '1px solid rgba(167,139,250,0.18)'
                            : '1px solid rgba(255,255,255,0.06)',
                        }}
                      >
                        {selected && <Check size={14} style={{ color: '#A78BFA' }} />}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ChangePasswordModal({ open, user, onClose }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setSuccess('');
    setSaving(false);
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!user?.id) {
      setError('Faça login novamente para alterar sua senha.');
      return;
    }

    if (!newPassword.trim() || !confirmPassword.trim()) {
      setError('Digite e confirme sua nova senha.');
      return;
    }

    if (newPassword.length < 6) {
      setError('A nova senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('As senhas não combinam.');
      return;
    }

    setSaving(true);

    try {
      await emyApi.auth.changePassword({ newPassword });
      setSuccess('Senha atualizada com sucesso.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const message = String(err?.message || '').toLowerCase();
      if (message.includes('session') || message.includes('jwt') || message.includes('auth')) {
        setError('Sua sessão expirou. Entre novamente e tente mudar a senha.');
      } else if (message.includes('password')) {
        setError('Não foi possível atualizar a senha. Tente uma senha diferente.');
      } else {
        setError('Não foi possível atualizar a senha agora. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50"
        style={{
          backgroundColor: 'rgba(0,0,0,0.62)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => {
          if (!saving) onClose?.();
        }}
      />

      <motion.form
        onSubmit={handleSubmit}
        className="fixed left-1/2 top-1/2 z-50 rounded-[26px] px-5 py-5 w-[calc(100vw-36px)] max-w-sm"
        style={{
          background: 'linear-gradient(180deg, rgba(12,14,19,0.99), rgba(9,11,16,0.99))',
          border: '1px solid rgba(255,255,255,0.09)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.52)',
        }}
        initial={{ scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
        animate={{ scale: 1, opacity: 1, x: '-50%', y: '-50%' }}
        exit={{ scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-[16px] font-bold text-white">Alterar senha</p>
            <p className="text-[12px] mt-1 leading-relaxed" style={{ color: '#7A8090' }}>
              Crie uma nova senha para sua conta da Emy.
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            disabled={saving}
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center flex-shrink-0"
            style={{ color: '#9EA5B7', opacity: saving ? 0.5 : 1 }}
            aria-label="Fechar alteração de senha"
          >
            <X size={18} />
          </motion.button>
        </div>

        <label className="block mb-3">
          <span className="block text-[11px] font-bold mb-1.5" style={{ color: '#A0A6B0' }}>
            Nova senha
          </span>
          <input
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Digite sua nova senha"
            className="w-full h-11 rounded-[16px] px-3 text-[14px] outline-none"
            style={{
              color: '#F5F7FB',
              background: 'rgba(255,255,255,0.045)',
              border: '1px solid rgba(255,255,255,0.080)',
            }}
          />
        </label>

        <label className="block mb-3">
          <span className="block text-[11px] font-bold mb-1.5" style={{ color: '#A0A6B0' }}>
            Confirmar nova senha
          </span>
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Repita a nova senha"
            className="w-full h-11 rounded-[16px] px-3 text-[14px] outline-none"
            style={{
              color: '#F5F7FB',
              background: 'rgba(255,255,255,0.045)',
              border: '1px solid rgba(255,255,255,0.080)',
            }}
          />
        </label>

        {(error || success) && (
          <p
            className="text-[12px] leading-relaxed mb-4 font-semibold"
            style={{ color: error ? '#FCA5A5' : '#D4AF37' }}
          >
            {error || success}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={saving}
            onClick={onClose}
            className="flex-1 px-3 py-2.5 rounded-xl text-[13px] font-medium"
            style={{
              backgroundColor: 'rgba(255,255,255,0.06)',
              color: '#A0A6B0',
              opacity: saving ? 0.5 : 1,
            }}
          >
            Cancelar
          </motion.button>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            disabled={saving}
            className="flex-1 px-3 py-2.5 rounded-xl text-[13px] font-semibold"
            style={{
              background: 'linear-gradient(135deg, rgba(122,62,255,0.92), rgba(212,175,55,0.68))',
              border: '1px solid rgba(255,255,255,0.12)',
              color: '#FFFFFF',
              opacity: saving ? 0.62 : 1,
            }}
          >
            {saving ? 'Salvando...' : 'Salvar nova senha'}
          </motion.button>
        </div>
      </motion.form>
    </AnimatePresence>
  );
}
function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  confirmTone = 'red',
  disabled = false,
  onCancel,
  onConfirm,
}) {
  if (!open) return null;

  const confirmStyle =
    confirmTone === 'red'
      ? {
          backgroundColor: 'rgba(239,68,68,0.15)',
          border: '1px solid rgba(239,68,68,0.3)',
          color: '#F87171',
        }
      : {
          backgroundColor: 'rgba(212,175,55,0.12)',
          border: '1px solid rgba(212,175,55,0.24)',
          color: '#D4AF37',
        };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50"
        style={{
          backgroundColor: 'rgba(0,0,0,0.62)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
      />

      <motion.div
        className="fixed left-1/2 top-1/2 z-50 rounded-[24px] px-5 py-5 max-w-xs w-[calc(100vw-40px)]"
        style={{
          background: 'linear-gradient(180deg, rgba(12,14,19,0.99), rgba(9,11,16,0.99))',
          border: '1px solid rgba(255,255,255,0.09)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.48)',
        }}
        initial={{ scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
        animate={{ scale: 1, opacity: 1, x: '-50%', y: '-50%' }}
        exit={{ scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-[15px] font-semibold text-white mb-2">{title}</p>

        {description && (
          <p className="text-[12px] leading-relaxed mb-5" style={{ color: '#7A8090' }}>
            {description}
          </p>
        )}

        <div className="flex gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            disabled={disabled}
            onClick={onCancel}
            className="flex-1 px-3 py-2.5 rounded-xl text-[13px] font-medium"
            style={{
              backgroundColor: 'rgba(255,255,255,0.06)',
              color: '#A0A6B0',
              opacity: disabled ? 0.5 : 1,
            }}
          >
            Cancelar
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            disabled={disabled}
            onClick={onConfirm}
            className="flex-1 px-3 py-2.5 rounded-xl text-[13px] font-semibold"
            style={{
              ...confirmStyle,
              opacity: disabled ? 0.6 : 1,
            }}
          >
            {confirmLabel}
          </motion.button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

