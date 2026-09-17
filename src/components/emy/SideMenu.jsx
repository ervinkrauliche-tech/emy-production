import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import {
  Search,
  Settings,
  Bot,
  Zap,
  Crown,
  Star,
  FolderOpen,
  MessageSquarePlus,
  Brain,
  Sparkles,
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Menu,
  UserRound,
  LogOut,
  Pin,
  Download,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import AccountScreen from './AccountScreen';
import SubscriptionOverlay from './SubscriptionOverlay';
import ProjectsOverlay from './ProjectsOverlay';
import SettingsPage from '@/pages/Settings';
import { emyApi } from '@/api/emyBackendClient';
import {
  createMemory,
  deleteMemory,
  listMemories,
  updateMemory,
} from '@/api/supabaseAdapters/memoryAdapter';
import { getEffectiveUserId } from '@/utils/getEffectiveUserId';
import SwipeableConvItem from './SwipeableConvItem';
import { useQueryClient } from '@tanstack/react-query';
import {
  getDesktopMascotStatus,
  hideDesktopMascot,
  isDesktopMascotNativeRuntime,
  readDesktopMascotPreferences,
  setDesktopMascotAlwaysOnTop,
  setDesktopMascotStartWithWindows,
  showDesktopMascot,
  subscribeDesktopMascotPreferences,
  subscribeDesktopMascotStatus,
  syncDesktopMascotAutostart,
} from '@/desktop/desktopMascotBridge';


const EMY_DESKTOP_INSTALL_URL = String(
  import.meta.env?.VITE_EMY_DESKTOP_DOWNLOAD_URL ||
  'https://qkupduukzqfiqqwwphlh.supabase.co/storage/v1/object/public/emy-downloads/windows/Emy-Setup-0.1.0.exe?download=Emy-Setup-0.1.0.exe'
).trim();

function openEmyDesktopInstaller() {
  if (typeof window === 'undefined' || !EMY_DESKTOP_INSTALL_URL) return;
  window.location.assign(EMY_DESKTOP_INSTALL_URL);
}


function getSafeErrorDetails(error) {
  return {
    message: error?.message,
    code: error?.code,
    status: error?.status,
    name: error?.name,
  };
}

function logDevError(label, error, level = 'error') {
  if (!import.meta.env.DEV) return;

  const logger = level === 'warn' ? console.warn : console.error;
  logger(label, getSafeErrorDetails(error));
}

function readLocalConversationProfile(conversationId) {
  try {
    if (!conversationId) return {};

    const raw = localStorage.getItem(`emy_conversation_profile_${String(conversationId)}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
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

  const localProfile = readLocalConversationProfile(conv.id);
  const targetSource =
    localProfile.targetGender ||
    localProfile.target_gender ||
    conv.targetGender ||
    conv.target_gender ||
    conv.conversationTargetGender ||
    conv.conversation_target_gender ||
    conv.target?.gender ||
    conv.target?.targetGender ||
    conv.targetLabel ||
    conv.target_label ||
    '';

  const relationshipSource =
    localProfile.relationshipType ||
    localProfile.relationship_type ||
    conv.relationshipType ||
    conv.relationship_type ||
    conv.conversationRelationshipType ||
    conv.conversation_relationship_type ||
    conv.relationshipLabel ||
    conv.relationship_label ||
    conv.relationship?.type ||
    conv.relationship?.relationshipType ||
    conv.conversation_relationship?.type ||
    '';

  const target = targetSource ? normalizeConversationTargetGender(targetSource) : '';
  const relationship = relationshipSource
    ? normalizeConversationRelationshipType(relationshipSource)
    : 'unknown';

  const targetLabel =
    target === 'woman' ? 'Ela' : target === 'man' ? 'Ele' : target === 'neutral' ? 'Neutro' : '';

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

  return [targetLabel, relationLabel].filter(Boolean).join(' Â· ');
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

function getMemoryStorageKey(user) {
  if (!user?.id) return 'emy_memories_guest';
  return `emy_memories_${user.id}`;
}

function normalizeMemoryText(value = '') {
  let text = String(value || '')
    .trim()
    .replace(/\s+/g, ' ');

  if (!text) return '';

  text = text
    .replace(/\bstar\s*wars\b/gi, 'Star Wars')
    .replace(/\bstarwars\b/gi, 'Star Wars')
    .replace(/\bemy\b/gi, 'Emy')
    .replace(/\bervin\b/gi, 'Ervin')
    .replace(/\s+([,.!?])/g, '$1');

  text = text.charAt(0).toUpperCase() + text.slice(1);

  if (!/[.!?]$/.test(text)) {
    text += '.';
  }

  return text;
}

function getMemoryLimitByPlan(plan = 'free') {
  const normalizedPlan = String(plan || 'free').toLowerCase();

  if (normalizedPlan === 'deluxe') return 50;
  if (normalizedPlan === 'premium') return 15;

  return 3;
}

async function callMemoryApi(payload) {
  const action = String(payload?.action || payload?.memoryAction || '').toLowerCase();
  const effectiveUserId = getEffectiveUserId(payload?.userId);

  if (action === 'list') {
    const memories = await listMemories(effectiveUserId);
    return { success: true, memories };
  }

  if (action === 'create') {
    const memory = await createMemory(effectiveUserId, payload.memoryText || payload.text, {
      source: payload.source || 'user',
      memoryType: payload.memoryType || payload.memory_type || 'manual',
    });

    return { success: true, memory };
  }

  if (action === 'update') {
    const memory = await updateMemory(payload.memoryId, {
      userId: effectiveUserId,
      memoryText: payload.memoryText || payload.text,
      source: payload.source,
      memoryType: payload.memoryType || payload.memory_type,
    });

    return { success: true, memory };
  }

  if (action === 'delete') {
    await deleteMemory(payload.memoryId, { userId: effectiveUserId });
    return { success: true };
  }

  const res = await emyApi.functions.invoke('emyChat', {
    ...payload,
    userId: effectiveUserId || payload.userId,
    memoryAction: payload.action,
    source: 'emy_memory',
  });

  let data = res?.data ?? res;

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      throw new Error(data || 'Resposta invÃ¡lida do servidor');
    }
  }

  if (!data) {
    throw new Error('Sem resposta do servidor');
  }

  if (data.success === false || data.error) {
    throw new Error(
      data.details?.error ||
        data.details?.message ||
        data.details ||
        data.error ||
        'Erro ao salvar memÃ³ria'
    );
  }

  return data;
}

function getEvolutionPlanCopy(plan = 'free') {
  const normalizedPlan = String(plan || 'free').toLowerCase();

  if (normalizedPlan === 'deluxe') {
    return {
      badge: 'Deluxe',
      label: 'Emy evoluindo',
      title: 'MemÃ³ria estratÃ©gica',
      subtitle: 'A Emy acompanha contexto, pessoas e estratÃ©gia.',
      modalTitle: 'Sua Emy estÃ¡ evoluindo no modo Deluxe',
      modalText:
        'No Deluxe, a Emy pode ficar mais precisa com o tempo, entendendo contexto, preferÃªncias e padrÃµes das suas conversas.',
      bullets: [
        'Lembra pessoas importantes e contextos recentes',
        'Entende melhor o estÃ¡gio da relaÃ§Ã£o',
        'Ajusta o tom conforme sua estratÃ©gia',
        'Cria respostas mais precisas e personalizadas',
      ],
      footer:
        'A memÃ³ria Deluxe foi pensada para deixar a Emy mais estratÃ©gica, humana e personalizada.',
    };
  }

  if (normalizedPlan === 'premium') {
    return {
      badge: 'Premium',
      label: 'Emy evoluindo',
      title: 'Aprendendo seu estilo',
      subtitle: 'A Emy percebe o tipo de resposta que vocÃª prefere.',
      modalTitle: 'Sua Emy estÃ¡ aprendendo seu estilo',
      modalText:
        'No Premium, a Emy usa suas escolhas para entender melhor seu tom, seu jeito de conversar e o tipo de mensagem que combina com vocÃª.',
      bullets: [
        'Aprende seu tom preferido',
        'Percebe mensagens que vocÃª mais escolhe',
        'Ajusta respostas para ficarem mais naturais',
        'Melhora sugestÃµes no modo Sparks',
      ],
      footer:
        'Quanto mais vocÃª usa, mais a Emy entende o estilo de resposta que parece seu.',
    };
  }

  return {
    badge: 'Free',
    label: 'Emy evoluindo',
    title: 'MemÃ³ria bÃ¡sica',
    subtitle: 'A Emy lembra o essencial para te responder melhor.',
    modalTitle: 'Sua Emy tem memÃ³ria bÃ¡sica',
    modalText:
      'No plano grÃ¡tis, a Emy guarda apenas informaÃ§Ãµes simples para manter a experiÃªncia leve e funcional.',
    bullets: [
      'Lembra o modo atual da Emy',
      'Usa o gÃªnero alvo escolhido',
      'MantÃ©m preferÃªncias simples de conversa',
      'EvoluÃ§Ã£o limitada no plano grÃ¡tis',
    ],
    footer:
      'Para uma Emy que aprende seu estilo com mais profundidade, use Premium ou Deluxe.',
  };
}

function EmyEvolutionCard({ onOpen, plan = 'free' }) {
  const copy = getEvolutionPlanCopy(plan);
  const normalizedPlan = String(plan || 'free').toLowerCase();
  const isDeluxe = normalizedPlan === 'deluxe';
  const isPremium = normalizedPlan === 'premium';

  const limit = getMemoryLimitByPlan(plan);
  const planColor = isDeluxe || isPremium ? '#D4AF37' : '#A78BFA';

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      onClick={onOpen}
      className="w-full mt-1 px-1 py-3 text-left relative overflow-hidden"
      style={{
        background: 'transparent',
        border: 'none',
        boxShadow: 'none',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 12% 20%, rgba(122,62,255,0.022), transparent 34%)',
        }}
      />

      <div className="relative z-10 flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-[12px] flex items-center justify-center flex-shrink-0"
          style={{
            background: 'transparent',
            border: 'none',
          }}
        >
          <Brain size={16} style={{ color: '#A78BFA', opacity: 0.9 }} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0">
            <span
              className="text-[9px] font-bold uppercase tracking-[0.16em]"
              style={{ color: '#777F92' }}
            >
              MemÃ³ria da Emy
            </span>

            <span
              className="text-[8.5px] font-bold uppercase px-1.5 py-[1px] rounded-full"
              style={{
                color: planColor,
                background:
                  isDeluxe || isPremium
                    ? 'rgba(212,175,55,0.065)'
                    : 'rgba(122,62,255,0.065)',
                border:
                  isDeluxe || isPremium
                    ? '1px solid rgba(212,175,55,0.13)'
                    : '1px solid rgba(167,139,250,0.13)',
              }}
            >
              {copy.badge}
            </span>
          </div>

          <h3
            className="text-[13.5px] font-bold leading-tight truncate"
            style={{ color: '#FFFFFF', letterSpacing: '-0.01em' }}
          >
            O que ela lembra sobre vocÃª
          </h3>
        </div>

        <div
          className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
          style={{
            background: 'transparent',
            border: 'none',
          }}
        >
          <ChevronRight size={15} style={{ color: '#8E95A8' }} />
        </div>
      </div>
    </motion.button>
  );
}

function EmyEvolutionModal({ isOpen, onClose, plan = 'free', user = null }) {
  const copy = getEvolutionPlanCopy(plan);
  const effectiveMemoryUserId = getEffectiveUserId(user);

  const [memories, setMemories] = useState([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [activeMemoryMenuId, setActiveMemoryMenuId] = useState(null);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const memoryLimit = getMemoryLimitByPlan(plan);
  const memoryCount = memories.length;
  const memoryLimitReached = memoryCount >= memoryLimit;
  const normalizedPlan = String(plan || 'free').toLowerCase();
  const isPremiumPlan = normalizedPlan === 'premium' || normalizedPlan === 'deluxe';
  const memoryProgress = memoryLimit > 0 ? Math.min(100, (memoryCount / memoryLimit) * 100) : 0;
  const emptyMemoryExamples = [
    'Ela gosta de Star Wars',
    'Ela estuda de manha',
    'Ela prefere respostas mais leves',
  ];
  const memoryPanelVariants = {
    hidden: {},
    show: {
      transition: {
        delayChildren: 0.04,
        staggerChildren: 0.045,
      },
    },
  };
  const memoryBlockVariants = {
    hidden: { opacity: 0, y: 8 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
    },
  };

  useEffect(() => {
    if (!isOpen) return;

    const loadMemories = async () => {
      try {
        if (!effectiveMemoryUserId) {
          setMemories([]);
          return;
        }

        const data = await callMemoryApi({
          action: 'list',
          userId: effectiveMemoryUserId,
        });

        setMemories(Array.isArray(data.memories) ? data.memories : []);
      } catch (err) {
        logDevError('[EmyMemory] erro ao carregar memÃ³rias', err);
        setMemories([]);
      }
    };

    loadMemories();

    setAdding(false);
    setDraft('');
    setEditingId(null);
    setEditText('');
    setActiveMemoryMenuId(null);
  }, [isOpen, effectiveMemoryUserId]);

  const handleAddMemory = async () => {
    const cleanText = normalizeMemoryText(draft);

    if (!cleanText || !effectiveMemoryUserId) return;

    if (memoryLimitReached) {
      alert(
        plan === 'free'
          ? 'VocÃª atingiu o limite de 3 memÃ³rias do plano Free.'
          : plan === 'premium'
          ? 'VocÃª atingiu o limite de 15 memÃ³rias do plano Premium.'
          : 'VocÃª atingiu o limite de 50 memÃ³rias do plano Deluxe.'
      );
      return;
    }

    try {
      const data = await callMemoryApi({
        action: 'create',
        userId: effectiveMemoryUserId,
        memoryText: cleanText,
      });

      const newMemory = data.memory;

      setMemories((prev) => [newMemory, ...prev].slice(0, memoryLimit));
      setDraft('');
      setAdding(false);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2200);

      window.dispatchEvent(
        new CustomEvent('emy:memories-updated', {
          detail: { action: 'created', memory: newMemory },
        })
      );
    } catch (err) {
      logDevError('[EmyMemory] erro ao adicionar memÃ³ria', err);
      alert(err?.message || 'NÃ£o consegui salvar essa memÃ³ria agora.');
    }
  };

  const handleStartEdit = (memory) => {
    setEditingId(memory.id);
    setEditText(memory.text);
    setAdding(false);
    setActiveMemoryMenuId(null);
  };

  const handleSaveEdit = async () => {
    const cleanText = normalizeMemoryText(editText);

    if (!cleanText || !editingId || !effectiveMemoryUserId) return;

    try {
      const data = await callMemoryApi({
        action: 'update',
        userId: effectiveMemoryUserId,
        memoryId: editingId,
        memoryText: cleanText,
      });

      const updatedMemory = data.memory;

      setMemories((prev) =>
        prev.map((memory) => (memory.id === editingId ? updatedMemory : memory))
      );

      setEditingId(null);
      setEditText('');

      window.dispatchEvent(
        new CustomEvent('emy:memories-updated', {
          detail: { action: 'updated' },
        })
      );
    } catch (err) {
      logDevError('[EmyMemory] erro ao editar memÃ³ria', err);
      alert(err?.message || 'NÃ£o consegui editar essa memÃ³ria agora.');
    }
  };

  const handleRemoveMemory = async (id) => {
    if (!id || !effectiveMemoryUserId) return;

    try {
      await callMemoryApi({
        action: 'delete',
        userId: effectiveMemoryUserId,
        memoryId: id,
      });

      setMemories((prev) => prev.filter((memory) => memory.id !== id));
      setActiveMemoryMenuId(null);

      window.dispatchEvent(
        new CustomEvent('emy:memories-updated', {
          detail: { action: 'deleted' },
        })
      );
    } catch (err) {
      logDevError('[EmyMemory] erro ao remover memÃ³ria', err);
      alert(err?.message || 'NÃ£o consegui remover essa memÃ³ria agora.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-[80]"
            style={{
              backgroundColor: 'rgba(0,0,0,0.70)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-4 right-4 top-1/2 z-[81] rounded-[30px] overflow-y-auto hide-scrollbar"
            style={{
              transform: 'translateY(-50%)',
              background:
                'linear-gradient(180deg, rgba(19,22,30,0.985), rgba(10,12,17,0.985))',
              border: '1px solid rgba(255,255,255,0.075)',
              boxShadow:
                '0 24px 64px rgba(0,0,0,0.66), 0 0 28px rgba(122,62,255,0.055)',
              maxWidth: 430,
              maxHeight: 'calc(100dvh - 42px)',
              margin: '0 auto',
            }}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: '-50%', scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              className="p-5"
              variants={memoryPanelVariants}
              initial="hidden"
              animate="show"
            >
              <motion.div variants={memoryBlockVariants} className="flex items-start gap-3 mb-4">
                <div
                  className="w-11 h-11 rounded-[18px] flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  <Brain size={20} style={{ color: '#A78BFA', opacity: 0.92 }} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: '#FFFFFF' }}
                    >
                      MemÃ³ria da Emy
                    </span>

                    <span
                      className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full"
                      style={{
                        color: isPremiumPlan ? '#D4AF37' : '#A78BFA',
                        background: isPremiumPlan
                          ? 'rgba(212,175,55,0.07)'
                          : 'rgba(122,62,255,0.07)',
                        border: isPremiumPlan
                          ? '1px solid rgba(212,175,55,0.14)'
                          : '1px solid rgba(167,139,250,0.14)',
                      }}
                    >
                      {copy.badge}
                    </span>
                  </div>

                  <h2
                    className="text-[20px] font-bold mt-1 tracking-[-0.025em]"
                    style={{ color: '#FFFFFF' }}
                  >
                    O que ela lembra
                  </h2>

                  <p
                    className="text-[12px] leading-relaxed mt-1"
                    style={{ color: '#FFFFFF' }}
                  >
                    PreferÃªncias, pessoas e detalhes que ajudam a Emy a responder melhor.
                  </p>
                </div>

                <button
                  onClick={onClose}
aria-label="Fechar painel"
                  className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'rgba(255,255,255,0.045)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    color: '#8E95A8',
                  }}
                >
                  <X size={16} />
                </button>
              </motion.div>

              <motion.div
                variants={memoryBlockVariants}
                className="rounded-[20px] px-3 py-3 mb-3"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.040), rgba(255,255,255,0.022))',
                  border: '1px solid rgba(255,255,255,0.065)',
                }}
              >
                <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold" style={{ color: '#FFFFFF' }}>
                    MemÃ³rias salvas
                  </p>
                  <p className="text-[10.5px] mt-0.5" style={{ color: '#8E95A8' }}>
                    VocÃª pode editar ou apagar quando quiser.
                  </p>
                </div>

                <span
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap"
                  style={{
                    color: memoryLimitReached ? '#D4AF37' : '#A78BFA',
                    background: memoryLimitReached
                      ? 'rgba(212,175,55,0.07)'
                      : 'rgba(122,62,255,0.065)',
                    border: memoryLimitReached
                      ? '1px solid rgba(212,175,55,0.14)'
                      : '1px solid rgba(167,139,250,0.13)',
                  }}
                >
                  {memoryCount} de {memoryLimit}
                </span>
                </div>

                <div
                  className="mt-3 h-1.5 rounded-full overflow-hidden"
                  style={{ background: 'rgba(255,255,255,0.055)' }}
                >
                  <motion.div
                    className="h-full rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${memoryProgress}%` }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      background: memoryLimitReached
                        ? 'linear-gradient(90deg, rgba(212,175,55,0.72), rgba(212,175,55,0.95))'
                        : 'linear-gradient(90deg, rgba(122,62,255,0.62), rgba(167,139,250,0.92))',
                    }}
                  />
                </div>
              </motion.div>

              {!adding && (
                <motion.button
                  variants={memoryBlockVariants}
                  whileTap={{ scale: memoryLimitReached ? 1 : 0.975 }}
                  disabled={memoryLimitReached}
                  onClick={() => {
                    if (memoryLimitReached) return;
                    setAdding(true);
                    setEditingId(null);
                    setDraft('');
                  }}
                  className="w-full h-11 rounded-[18px] flex items-center justify-center gap-2 mb-3"
                  style={{
                    background: memoryLimitReached
                      ? 'rgba(255,255,255,0.03)'
                      : memoryCount === 0
                      ? 'linear-gradient(135deg, rgba(122,62,255,0.34), rgba(212,175,55,0.16))'
                      : 'linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.022))',
                    border: memoryLimitReached
                      ? '1px solid rgba(255,255,255,0.06)'
                      : memoryCount === 0
                      ? '1px solid rgba(212,175,55,0.20)'
                      : '1px solid rgba(255,255,255,0.075)',
                    color: memoryLimitReached ? '#5F6676' : '#F5F7FB',
                    opacity: memoryLimitReached ? 0.78 : 1,
                    cursor: memoryLimitReached ? 'not-allowed' : 'pointer',
                    boxShadow:
                      !memoryLimitReached && memoryCount === 0
                        ? '0 10px 26px rgba(122,62,255,0.16)'
                        : 'none',
                  }}
                >
                  <Plus size={16} style={{ color: memoryLimitReached ? '#5F6676' : '#D4AF37' }} />

                  <span className="text-[13px] font-bold">
                    {!memoryLimitReached && memoryCount === 0 && 'Adicionar primeira mem\u00F3ria'}
                    {(memoryLimitReached || memoryCount !== 0) && (
                      <>
                    {memoryLimitReached ? 'Limite de memÃ³rias atingido' : 'Nova memÃ³ria'}
                      </>
                    )}
                  </span>
                </motion.button>
              )}

              <AnimatePresence>
                {savedFeedback && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="w-full flex items-center justify-center mb-3"
                  >
                    <span
                      className="text-[11.5px] font-semibold px-3 py-1.5 rounded-full"
                      style={{
                        background: 'rgba(122,62,255,0.065)',
                        border: '1px solid rgba(167,139,250,0.12)',
                        color: '#C4B5FD',
                      }}
                    >
                      Emy aprendeu algo novo
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {memoryLimitReached && !adding && (
                <div
                  className="rounded-[18px] px-3 py-3 mb-3"
                  style={{
                    background: 'rgba(212,175,55,0.055)',
                    border: '1px solid rgba(212,175,55,0.12)',
                  }}
                >
                  <p
                    className="text-[12px] leading-relaxed"
                    style={{ color: '#C9B56B' }}
                  >
                    {plan === 'free'
                      ? 'VocÃª atingiu o limite de 3 memÃ³rias do plano Free. Remova uma memÃ³ria ou evolua para Premium.'
                      : plan === 'premium'
                      ? 'VocÃª atingiu o limite de 15 memÃ³rias do plano Premium. Remova uma memÃ³ria ou evolua para Deluxe.'
                      : 'VocÃª atingiu o limite de 50 memÃ³rias do plano Deluxe. Remova uma memÃ³ria antiga para adicionar outra.'}
                  </p>
                </div>
              )}

              <AnimatePresence>
                {adding && (
                  <motion.div
                    initial={{ height: 0, opacity: 0, marginBottom: 0 }}
                    animate={{ height: 'auto', opacity: 1, marginBottom: 12 }}
                    exit={{ height: 0, opacity: 0, marginBottom: 0 }}
                    transition={{
                      height: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
                      opacity: { duration: 0.18, ease: 'easeOut' },
                      marginBottom: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                    }}
                    className="overflow-hidden"
                    style={{ pointerEvents: adding ? 'auto' : 'none' }}
                  >
                    <motion.div
                      initial={{ y: -6 }}
                      animate={{ y: 0 }}
                      exit={{ y: -6 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="rounded-[20px] p-3"
                      style={{
                        background: 'rgba(255,255,255,0.028)',
                        border: '1px solid rgba(255,255,255,0.06)',
                      }}
                    >
                    <label
                      className="block text-[10.5px] font-bold uppercase tracking-[0.16em] mb-2"
                      style={{ color: '#FFFFFF' }}
                    >
                      O que a Emy deve lembrar?
                    </label>

                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Ex: Ela gosta de Star Wars."
                      rows={3}
                      className="w-full bg-transparent resize-none outline-none text-[14px]"
                      style={{
                        color: '#F5F7FB',
                        lineHeight: 1.45,
                      }}
                    />

                    <p
                      className="text-[11px] mt-2"
                      style={{ color: '#8E95A8' }}
                    >
                      Salve apenas detalhes Ãºteis para prÃ³ximas respostas.
                    </p>

                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => {
                          setAdding(false);
                          setDraft('');
                        }}
                        className="flex-1 h-9 rounded-xl text-[12px] font-semibold"
                        style={{
                          background: 'rgba(255,255,255,0.035)',
                          color: '#8D93A5',
                          border: '1px solid rgba(255,255,255,0.055)',
                        }}
                      >
                        Cancelar
                      </button>

                      <button
                        onClick={handleAddMemory}
                        className="flex-1 h-9 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5"
                        style={{
                          background:
                            'linear-gradient(135deg, rgba(122,62,255,0.68), rgba(91,33,182,0.92))',
                          color: '#FFFFFF',
                        }}
                      >
                        <Check size={14} />
                        Salvar
                      </button>
                    </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex flex-col gap-2.5">
                {memories.length === 0 && !adding && (
                  <motion.div
                    variants={memoryBlockVariants}
                    className="rounded-[22px] px-4 py-6 text-center overflow-hidden relative"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 0%, rgba(122,62,255,0.10), transparent 58%), rgba(255,255,255,0.026)',
                      border: '1px solid rgba(255,255,255,0.065)',
                    }}
                  >
                    <div
                      className="w-10 h-10 rounded-[16px] flex items-center justify-center mx-auto mb-3"
                      style={{
                        background: 'rgba(255,255,255,0.035)',
                        border: '1px solid rgba(255,255,255,0.06)',
                      }}
                    >
                      <Brain size={17} style={{ color: '#FFFFFF' }} />
                    </div>

                    <p
                      className="text-[13.5px] font-bold"
                      style={{ color: '#D7DAE3' }}
                    >
                      Nenhuma memÃ³ria ainda
                    </p>

                    <p
                      className="text-[12px] mt-1 leading-relaxed"
                      style={{ color: '#8E95A8' }}
                    >
                      Adicione preferÃªncias, gostos ou detalhes importantes para a Emy lembrar.
                    </p>
                    <div className="mt-4 flex flex-col gap-2">
                      {emptyMemoryExamples.map((example, exampleIndex) => (
                        <motion.div
                          key={example}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.2,
                            delay: 0.08 + exampleIndex * 0.04,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="rounded-[15px] px-3 py-2 text-left"
                          style={{
                            background: 'rgba(255,255,255,0.035)',
                            border: '1px solid rgba(255,255,255,0.06)',
                          }}
                        >
                          <p className="text-[11.5px] font-semibold" style={{ color: '#DDE1EA' }}>
                            {example}
                          </p>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {memories.map((memory, index) => (
                  <motion.div
                    key={memory.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative rounded-[20px]"
                    style={{
                      background: 'rgba(255,255,255,0.027)',
                      border: '1px solid rgba(255,255,255,0.055)',
                    }}
                  >
                    {editingId === memory.id ? (
                      <div className="px-3 py-3">
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={2}
                          className="w-full bg-transparent resize-none outline-none text-[13.5px]"
                          style={{
                            color: '#F5F7FB',
                            lineHeight: 1.45,
                          }}
                        />

                        <div className="flex gap-2 mt-3">
                          <button
                            onClick={() => {
                              setEditingId(null);
                              setEditText('');
                            }}
                            className="flex-1 h-8 rounded-xl text-[12px] font-semibold"
                            style={{
                              background: 'rgba(255,255,255,0.035)',
                              color: '#8D93A5',
                              border: '1px solid rgba(255,255,255,0.055)',
                            }}
                          >
                            Cancelar
                          </button>

                          <button
                            onClick={handleSaveEdit}
                            className="flex-1 h-8 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5"
                            style={{
                              background:
                                'linear-gradient(135deg, rgba(122,62,255,0.68), rgba(91,33,182,0.92))',
                              color: '#FFFFFF',
                            }}
                          >
                            <Check size={13} />
                            Salvar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 px-3 py-3">
                        <div
                          className="w-5 flex items-center justify-center flex-shrink-0"
                          style={{
                            color: 'rgba(142,149,168,0.72)',
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          {index + 1}
                        </div>

                        <p
                          className="flex-1 min-w-0 text-[13.5px] leading-snug line-clamp-2"
                          style={{ color: '#D7DAE3' }}
                        >
                          {memory.text}
                        </p>

                        <button
                          onClick={() =>
                            setActiveMemoryMenuId((current) =>
                              current === memory.id ? null : memory.id
                            )
                          }
                          className="w-8 h-8 flex items-center justify-center flex-shrink-0"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color:
                              activeMemoryMenuId === memory.id
                                ? '#A78BFA'
                                : 'rgba(141,147,165,0.74)',
                          }}
                        >
                          â‹¯
                        </button>

                        <AnimatePresence>
                          {activeMemoryMenuId === memory.id && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.94, y: -4 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.94, y: -4 }}
                              transition={{ duration: 0.14 }}
                              className="absolute right-3 top-12 z-20 rounded-2xl overflow-hidden"
                              style={{
                                width: 150,
                                background: '#151821',
                                border: '1px solid rgba(255,255,255,0.075)',
                                boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
                              }}
                            >
                              <button
                                onClick={() => handleStartEdit(memory)}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-left"
                                style={{ borderBottom: '1px solid rgba(255,255,255,0.055)' }}
                              >
                                <Pencil size={13} style={{ color: '#A78BFA' }} />
                                <span className="text-[12px] font-semibold" style={{ color: '#E8EAF0' }}>
                                  Editar
                                </span>
                              </button>

                              <button
                                onClick={() => handleRemoveMemory(memory.id)}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-left"
                              >
                                <Trash2 size={13} style={{ color: '#F87171' }} />
                                <span className="text-[12px] font-semibold" style={{ color: '#F87171' }}>
                                  Apagar
                                </span>
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>

              <p
                className="text-[11px] mt-4 leading-relaxed"
                style={{ color: '#9CA3B4' }}
              >
                A Emy usa memÃ³rias com cuidado e apenas quando isso deixar a resposta mais Ãºtil.
              </p>

            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}


function CurrentPlanMiniCard({
  normalizedPlan,
  planLabel,
  planAccent,
  credits,
  onClick,
}) {
  const isDeluxe = normalizedPlan === 'deluxe';
  const isPremium = normalizedPlan === 'premium';

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-[20px] px-3.5 py-3 text-left"
      style={{
        background: isDeluxe
          ? 'linear-gradient(135deg, rgba(33,29,18,0.78), rgba(17,19,26,0.62))'
          : isPremium
          ? 'linear-gradient(135deg, rgba(41,31,72,0.60), rgba(17,19,26,0.62))'
          : 'linear-gradient(135deg, rgba(255,255,255,0.045), rgba(255,255,255,0.020))',
        border: isDeluxe
          ? '1px solid rgba(212,175,55,0.18)'
          : isPremium
          ? '1px solid rgba(167,139,250,0.16)'
          : '1px solid rgba(255,255,255,0.070)',
        boxShadow: '0 10px 24px rgba(0,0,0,0.18)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p
            className="text-[9.5px] font-bold uppercase tracking-[0.18em]"
            style={{ color: '#8E95A8' }}
          >
            Plano atual
          </p>

          <div className="mt-1 flex items-center gap-2 min-w-0">
            <span
              className="text-[15px] font-bold leading-tight truncate"
              style={{ color: '#FFFFFF' }}
            >
              {planLabel || 'Free'}
            </span>

            <span
              className="px-2 py-[2px] rounded-full text-[9px] font-bold uppercase tracking-[0.08em] flex-shrink-0"
              style={{
                color: planAccent,
                background: isDeluxe
                  ? 'rgba(212,175,55,0.075)'
                  : isPremium
                  ? 'rgba(122,62,255,0.075)'
                  : 'rgba(255,255,255,0.040)',
                border: isDeluxe
                  ? '1px solid rgba(212,175,55,0.16)'
                  : isPremium
                  ? '1px solid rgba(167,139,250,0.14)'
                  : '1px solid rgba(255,255,255,0.065)',
              }}
            >
              {planLabel || 'Free'}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-1.5">
            <Zap
              className="w-3 h-3 flex-shrink-0"
              style={{ color: isDeluxe ? '#D4AF37' : isPremium ? '#A78BFA' : '#8E95A8' }}
            />
            <span className="text-[11.5px]" style={{ color: 'rgba(245,247,251,0.72)' }}>
              {Number(credits || 0)} crÃ©ditos disponÃ­veis
            </span>
          </div>
        </div>

        <span
          className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{
            background: isDeluxe
              ? 'rgba(212,175,55,0.075)'
              : isPremium
              ? 'rgba(122,62,255,0.080)'
              : 'rgba(255,255,255,0.040)',
            border: isDeluxe
              ? '1px solid rgba(212,175,55,0.16)'
              : isPremium
              ? '1px solid rgba(167,139,250,0.14)'
              : '1px solid rgba(255,255,255,0.065)',
          }}
        >
          {isDeluxe ? (
            <Crown size={16} strokeWidth={2} style={{ color: '#F5D76E' }} />
          ) : isPremium ? (
            <Zap size={16} strokeWidth={2} style={{ color: '#A78BFA' }} />
          ) : (
            <Star size={16} strokeWidth={1.7} style={{ color: '#A0A6B0' }} />
          )}
        </span>
      </div>

      <p className="mt-2 text-[10.5px] font-medium" style={{ color: 'rgba(160,165,180,0.58)' }}>
        Toque para ver planos e crÃ©ditos
      </p>
    </button>
  );
}

function DesktopCollapsedRailButton({ icon: Icon, label, onClick, active = false }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      className="group relative flex h-8 w-8 items-center justify-center"
      style={{
        background: 'transparent',
        border: 'none',
        color: active ? '#F5F7FB' : '#E8EAF0',
        boxShadow: 'none',
      }}
      aria-label={label}
      title={label}
    >

      <AnimatedSideMenuIcon>
        <Icon
          size={16}
          strokeWidth={2}
          style={{
            opacity: active ? 1 : 0.74,
            transition: 'opacity 0.18s ease, color 0.18s ease',
          }}
        />
      </AnimatedSideMenuIcon>
    </motion.button>
  );
}


function AnimatedSideMenuIcon({ children, delay = 0 }) {
  return (
    <motion.span
      className="inline-flex items-center justify-center"
      initial={{ opacity: 0, rotate: -8, scale: 0.92 }}
      animate={{ opacity: 1, rotate: 0, scale: 1 }}
      transition={{ duration: 0.16, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.span>
  );
}

function StableProfileAvatar({
  avatarUrl,
  alt = 'Perfil',
  size = 34,
  fallbackSize = 17,
  withFrame = false,
}) {
  const safeSize = Number(size || 34);
  const safeFallbackSize = Number(fallbackSize || Math.max(13, safeSize - 10));

  return (
    <span
      className="rounded-full flex items-center justify-center overflow-hidden flex-shrink-0"
      style={{
        width: safeSize,
        height: safeSize,
        background: withFrame
          ? 'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.10), rgba(167,139,250,0.055) 40%, rgba(13,15,21,0.92) 100%)'
          : 'transparent',
        border: withFrame ? '1px solid rgba(167,139,250,0.20)' : 'none',
        boxShadow: withFrame ? 'inset 0 0 9px rgba(122,62,255,0.09)' : 'none',
        transform: 'translateZ(0)',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        willChange: 'auto',
        boxSizing: 'border-box',
      }}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={alt}
          width={safeSize}
          height={safeSize}
          draggable={false}
          decoding="async"
          loading="eager"
          className="rounded-full object-cover block select-none pointer-events-none"
          style={{
            width: '100%',
            height: '100%',
            minWidth: '100%',
            minHeight: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            borderRadius: 'inherit',
            opacity: 1,
            transform: 'translateZ(0)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        />
      ) : (
        <UserRound
          size={safeFallbackSize}
          strokeWidth={2}
          style={{ color: '#C4B5FD' }}
        />
      )}
    </span>
  );
}

function EmyMenuLogo({ size = 26 }) {
  return (
    <img
      src="/emy-logo-transparent.png?v=20260709"
      alt=""
      aria-hidden="true"
      draggable={false}
      className="block select-none pointer-events-none"
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        filter: 'drop-shadow(0 0 10px rgba(212,175,55,0.20)) drop-shadow(0 0 14px rgba(167,139,250,0.10))',
      }}
    />
  );
}

function requestDesktopMenuOpen() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('emy:request-menu-open-from-sidemenu'));
}

function requestProjectsOverlayOpen() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('emy:request-projects-overlay-open'));
}

function DesktopCollapsedRail({ onOpen, onNewChat, onOpenSettings }) {
  const navigate = useNavigate();

  const openMenu = () => {
    onOpen?.();
  };

  const goTo = (pageName) => {
    navigate(createPageUrl(pageName));
  };

  const topIcons = [
    {
      icon: Menu,
      label: 'Abrir menu',
      onClick: openMenu,
      active: false,
      top: 28,
    },
    {
      icon: UserRound,
      label: 'Perfil',
      onClick: openMenu,
      top: 82,
    },
    {
      icon: Brain,
      label: 'MemÃ³ria da Emy',
      onClick: openMenu,
      top: 136,
    },
    {
      icon: FolderOpen,
      label: 'Projetos',
      onClick: openMenu,
      top: 190,
    },
    {
      icon: Search,
      label: 'Buscar conversas',
      onClick: openMenu,
      top: 244,
    },
  ];

  return (
    <aside
      className="hidden lg:block absolute left-0 top-0 bottom-0 z-10 w-[72px]"
      style={{
        background: 'rgba(11,13,18,0.16)',
        borderRight: '1px solid rgba(255,255,255,0.018)',
      }}
    >
      {topIcons.map((item) => (
        <div
          key={item.label}
          className="absolute left-0 right-0 flex justify-center"
          style={{ top: item.top }}
        >
          <DesktopCollapsedRailButton
            icon={item.icon}
            label={item.label}
            onClick={item.onClick}
            active={item.active}
          />
        </div>
      ))}

      <div className="absolute left-0 right-0 bottom-[76px] flex justify-center">
        <DesktopCollapsedRailButton
          icon={MessageSquarePlus}
          label="Nova conversa"
          onClick={onNewChat}
        />
      </div>

      <div className="absolute left-0 right-0 bottom-6 flex justify-center">
        <DesktopCollapsedRailButton
  icon={Settings}
  label="ConfiguraÃ§Ãµes"
  onClick={() => onOpenSettings?.()}
/>
      </div>
    </aside>
  );
}


function DesktopExpandedRailMenu({
  onClose,
  onNewChat,
  onOpenSubscription,
  onOpenSettingsOverlay,
  setAccountOpen,
  setEvolutionOpen,
  user,
  firstName,
  userInitial,
  credits,
  plan,
  planLabel,
  planAccent,
  normalizedPlan,
  conversations = [],
  currentConvId,
  handleDelete,
  handleArchive,
  onConversationTitleChange,
  isConversationArchived,
}) {
  const navigate = useNavigate();

  const [, forceProfileRefresh] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const refresh = () => forceProfileRefresh((value) => value + 1);

    window.addEventListener('emy:conversation-profile-updated', refresh);
    window.addEventListener('storage', refresh);

    return () => {
      window.removeEventListener('emy:conversation-profile-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const goTo = (pageName) => {
    navigate(createPageUrl(pageName));
    onClose?.();
  };

  const openSettings = () => {
    if (onOpenSettingsOverlay) {
      onOpenSettingsOverlay();
      return;
    }

    goTo('Settings');
  };

  const railTopItems = [
    {
      icon: Menu,
      label: 'Fechar menu',
      onClick: onClose,
      top: 28,
    },
    {
      icon: UserRound,
      label: 'Perfil',
      onClick: () => setAccountOpen(true),
      top: 82,
    },
    {
      icon: Brain,
      label: 'MemÃ³ria da Emy',
      onClick: () => setEvolutionOpen(true),
      top: 136,
    },
    {
      icon: FolderOpen,
      label: 'Projetos',
      onClick: () => requestProjectsOverlayOpen(),
      top: 190,
    },
    {
      icon: Search,
      label: 'Buscar conversas',
      onClick: () => goTo('ChatHistory'),
      top: 244,
    },
  ];

  const visibleConversations = [...(Array.isArray(conversations) ? conversations : [])]
    .filter((conv) => !isConversationArchived?.(conv))
    .sort((a, b) => {
      const aPin = Boolean(a.pinned || a.is_pinned);
      const bPin = Boolean(b.pinned || b.is_pinned);
      if (aPin !== bPin) return aPin ? -1 : 1;
      const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
      const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
      return bTime - aTime;
    })
    .slice(0, 10);

  return (
    <div
      className="hidden lg:block relative h-full w-full overflow-hidden"
      style={{
        background: 'rgba(11,13,18,0.16)',
        borderRight: '1px solid rgba(255,255,255,0.018)',
      }}
    >
      <aside className="absolute left-0 top-0 bottom-0 w-[72px]">
        {railTopItems.map((item) => (
          <div
            key={item.label}
            className="absolute left-0 right-0 flex justify-center"
            style={{ top: item.top }}
          >
            <DesktopCollapsedRailButton
              icon={item.icon}
              label={item.label}
              onClick={item.onClick}
            />
          </div>
        ))}

        <div className="absolute left-0 right-0 bottom-[76px] flex justify-center">
          <DesktopCollapsedRailButton
            icon={MessageSquarePlus}
            label="Nova conversa"
            onClick={() => {
              onNewChat?.();
              onClose?.();
            }}
          />
        </div>

        <div className="absolute left-0 right-0 bottom-6 flex justify-center">
          <DesktopCollapsedRailButton
            icon={Settings}
            label="ConfiguraÃ§Ãµes"
            onClick={openSettings}
          />
        </div>
      </aside>

      <div
        className="absolute top-0 bottom-0 right-0"
        style={{
          left: 58,
          paddingRight: 14,
          paddingLeft: 0,
        }}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => setAccountOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setAccountOpen(true);
            }
          }}
          className="absolute left-0 right-0 h-11 flex items-center text-left"
          style={{
            top: 82,
            background: 'transparent',
            border: 'none',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-[15px] font-bold leading-tight truncate"
                style={{ color: '#F5F7FB', maxWidth: 116 }}
              >
                {firstName}
              </span>

              <span
                className="px-2 py-[2px] rounded-full text-[9px] font-bold uppercase tracking-[0.08em] flex-shrink-0"
                style={{
                  color: planAccent,
                  background:
                    normalizedPlan === 'deluxe'
                      ? 'rgba(212,175,55,0.070)'
                      : normalizedPlan === 'premium'
                      ? 'rgba(122,62,255,0.075)'
                      : 'rgba(255,255,255,0.040)',
                  border:
                    normalizedPlan === 'deluxe'
                      ? '1px solid rgba(212,175,55,0.16)'
                      : normalizedPlan === 'premium'
                      ? '1px solid rgba(167,139,250,0.14)'
                      : '1px solid rgba(255,255,255,0.065)',
                }}
              >
                {planLabel}
              </span>
            </div>

            <div className="flex items-center gap-1 mt-0.5">
              <Zap
                className="w-3 h-3 flex-shrink-0"
                style={{ color: '#B8961F' }}
              />
              <span className="text-[11.5px]" style={{ color: '#FFFFFF' }}>
                {Number(credits || 0)} crÃ©ditos
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              navigate(createPageUrl('Subscription'));
              onClose?.();
            }}
            className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{
              background: 'rgba(255,255,255,0.042)',
              border:
                normalizedPlan === 'deluxe'
                  ? '1px solid rgba(212,175,55,0.18)'
                  : normalizedPlan === 'premium'
                  ? '1px solid rgba(167,139,250,0.14)'
                  : '1px solid rgba(255,255,255,0.065)',
              boxShadow: 'none',
            }}
          >
            {normalizedPlan === 'deluxe' ? (
              <Crown size={16} strokeWidth={2} style={{ color: '#F5D76E' }} />
            ) : normalizedPlan === 'premium' ? (
              <Zap size={16} strokeWidth={2} style={{ color: '#A78BFA' }} />
            ) : (
              <Star size={16} strokeWidth={1.5} style={{ color: 'rgba(255,255,255,0.35)' }} />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setEvolutionOpen(true)}
          className="absolute left-0 right-0 h-11 flex items-center text-left"
          style={{
            top: 136,
            background: 'transparent',
            border: 'none',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-[10px] font-bold uppercase tracking-[0.16em]"
                style={{ color: '#8E95A8' }}
              >
                MemÃ³ria da Emy
              </span>

              <span
                className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full"
                style={{
                  color: normalizedPlan === 'deluxe' ? '#D4AF37' : '#A78BFA',
                  background:
                    normalizedPlan === 'deluxe'
                      ? 'rgba(212,175,55,0.07)'
                      : 'rgba(122,62,255,0.07)',
                  border:
                    normalizedPlan === 'deluxe'
                      ? '1px solid rgba(212,175,55,0.14)'
                      : '1px solid rgba(167,139,250,0.14)',
                }}
              >
                {planLabel}
              </span>
            </div>

            <p
              className="mt-0.5 text-[12.8px] font-bold leading-tight truncate"
              style={{ color: '#FFFFFF' }}
            >
              O que ela lembra sobre vocÃª
            </p>
          </div>

          <ChevronRight size={16} strokeWidth={2} style={{ color: '#6F7686' }} />
        </button>

        <div
          className="absolute left-0 right-0"
          style={{ top: 190 }}
        >
          <CurrentPlanMiniCard
            normalizedPlan={normalizedPlan}
            planLabel={planLabel}
            planAccent={planAccent}
            credits={credits}
            onClick={() => onOpenSubscription?.()}
          />
        </div>

        <button
          type="button"
          onClick={() => requestProjectsOverlayOpen()}
          className="absolute left-0 right-0 h-10 flex items-center text-left"
          style={{
            top: 306,
            background: 'transparent',
            border: 'none',
          }}
        >
          <span className="text-[13px] font-semibold" style={{ color: '#FFFFFF' }}>
            Projetos
          </span>
        </button>

        <button
          type="button"
          onClick={() => goTo('ChatHistory')}
          className="absolute left-0 right-0 h-10 flex items-center text-left"
          style={{
            top: 360,
            background: 'transparent',
            border: 'none',
          }}
        >
          <span className="text-[13px] font-semibold" style={{ color: '#FFFFFF' }}>
            Buscar conversas
          </span>
        </button>

        <div
          className="absolute right-0 text-[9.5px] font-semibold uppercase tracking-[0.16em]"
          style={{
            top: 414,
            left: -40,
            paddingLeft: 18,
            color: '#4A5265',
          }}
        >
          Conversas recentes
        </div>

        <div
          className="absolute right-0 overflow-y-auto hide-scrollbar"
          style={{
            top: 442,
            bottom: 104,
            left: -40,
            paddingLeft: 18,
            paddingRight: 2,
          }}
        >
          <div className="flex flex-col gap-0.5">
            {visibleConversations.map((conv) => (
              <SwipeableConvItem
                key={conv.id}
                conv={conv}
                profileMeta={getConversationProfileMeta(conv)}
                
                onClick={onClose}
                onDelete={handleDelete}
                onArchive={handleArchive}
                onTitleChange={onConversationTitleChange}
                onConversationTitleChange={onConversationTitleChange}
              />
            ))}

            {Array.isArray(conversations) && conversations.length > 10 && (
              <Link
                to={createPageUrl('ChatHistory')}
                onClick={onClose}
                className="block no-underline"
              >
                <p className="px-1 py-2 text-[12px]" style={{ color: '#4A5060' }}>
                  Ver todas â†’
                </p>
              </Link>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewChat?.();
            onClose?.();
          }}
          className="absolute right-0 flex items-center justify-center gap-2.5 rounded-2xl"
          style={{
            left: 0,
            bottom: 24,
            height: 42,
            background: 'linear-gradient(135deg, rgba(122,62,255,0.30), rgba(91,33,182,0.22))',
            border: '1px solid rgba(167,139,250,0.18)',
            boxShadow: 'none',
          }}
        >
          <MessageSquarePlus className="w-4 h-4 text-white" style={{ opacity: 1 }} />
          <span className="text-[14px] font-semibold text-white">
            Nova conversa
          </span>
        </button>
      </div>
    </div>
  );
}


function EmySideRow({
  icon: Icon,
  iconNode = null,
  title,
  subtitle,
  badge,
  badgeColor,
  onClick,
  strong = false,
  right = true,
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      onClick={onClick}
      className="w-full flex items-center gap-2.5 text-left rounded-[14px]"
      style={{
        minHeight: 42,
        background: 'transparent',
        border: 'none',
        color: '#FFFFFF',
      }}
    >
      <span
        className="w-7 h-7 flex-shrink-0 flex items-center justify-center"
        style={{ color: strong ? '#F5F7FB' : '#A0A6B0' }}
      >
        {iconNode || (
          <AnimatedSideMenuIcon>
            <Icon size={16} strokeWidth={2.05} />
          </AnimatedSideMenuIcon>
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 min-w-0">
          <span
            className="block truncate font-semibold leading-tight"
            style={{
              color: strong ? '#FFFFFF' : '#E8EAF0',
              fontSize: strong ? 13.5 : 13,
              letterSpacing: '-0.01em',
            }}
          >
            {title}
          </span>

          {badge && (
            <span
              className="px-1.5 py-[1px] rounded-full text-[8px] font-bold uppercase tracking-[0.08em] flex-shrink-0"
              style={{
                color: badgeColor || '#A0A6B0',
                background: 'rgba(255,255,255,0.040)',
                border: '1px solid rgba(255,255,255,0.060)',
              }}
            >
              {badge}
            </span>
          )}
        </span>

        {subtitle && (
          <span
            className="mt-0.5 block truncate text-[10.5px] leading-tight"
            style={{ color: '#737B8D' }}
          >
            {subtitle}
          </span>
        )}
      </span>

      {right && <ChevronRight size={14} strokeWidth={2} style={{ color: '#5F6678' }} />}
    </motion.button>
  );
}

function getVisibleSideConversations(conversations = [], isConversationArchived) {
  return [...(Array.isArray(conversations) ? conversations : [])]
    .filter((conv) => !isConversationArchived?.(conv))
    .sort((a, b) => {
      const aPin = Boolean(a.pinned || a.is_pinned);
      const bPin = Boolean(b.pinned || b.is_pinned);
      if (aPin !== bPin) return aPin ? -1 : 1;

      const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
      const bTime = new Date(b.updated_at || b.created_at || 0).getTime();

      return bTime - aTime;
    })
    .slice(0, 10);
}

function isNativeMobileShell() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function MascotToggleRow({ icon: Icon, title, subtitle, checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange?.(!checked)}
      className="w-full flex items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left"
      style={{
        minHeight: 44,
        background: checked ? 'rgba(212,175,55,0.070)' : 'rgba(255,255,255,0.020)',
        border: checked ? '1px solid rgba(212,175,55,0.18)' : '1px solid rgba(255,255,255,0.050)',
        color: disabled ? '#6B7280' : '#E8EAF0',
        opacity: disabled ? 0.62 : 1,
      }}
      aria-pressed={checked}
      disabled={disabled}
    >
      <span
        className="w-7 h-7 rounded-[11px] flex items-center justify-center flex-shrink-0"
        style={{
          color: checked ? '#D4AF37' : '#A0A6B0',
          background: checked ? 'rgba(212,175,55,0.075)' : 'rgba(255,255,255,0.025)',
          border: checked ? '1px solid rgba(212,175,55,0.16)' : '1px solid rgba(255,255,255,0.045)',
        }}
      >
        <Icon size={14} strokeWidth={2.05} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-semibold leading-tight">
          {title}
        </span>
        {subtitle && (
          <span className="mt-0.5 block truncate text-[10px] leading-tight" style={{ color: '#737B8D' }}>
            {subtitle}
          </span>
        )}
      </span>

      <span
        className="relative h-[20px] w-[34px] rounded-full flex-shrink-0"
        style={{
          background: checked ? 'rgba(212,175,55,0.95)' : 'rgba(255,255,255,0.070)',
          border: checked ? '1px solid rgba(212,175,55,0.32)' : '1px solid rgba(255,255,255,0.075)',
        }}
      >
        <span
          className="absolute top-1/2 h-[14px] w-[14px] rounded-full"
          style={{
            left: checked ? 16 : 3,
            transform: 'translateY(-50%)',
            background: checked ? '#171204' : '#B8BFCC',
            transition: 'left 180ms cubic-bezier(0.22, 1, 0.36, 1), background 180ms ease',
          }}
        />
      </span>
    </button>
  );
}

function MascotProfilePanel({
  mascotPrefs,
  mascotOpen,
  nativeAvailable,
  onBack,
  onToggleMascot,
  onInstallDesktopApp,
  onSetStartWithWindows,
  onSetAlwaysOnTop,
}) {
  const [busy, setBusy] = useState('');
  const isActive = Boolean(mascotOpen);
  const canUseMascot = Boolean(nativeAvailable);

  const run = async (key, action) => {
    if (busy) return;
    setBusy(key);
    try {
      await action?.();
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="px-2.5 py-2.5">
      <div className="flex items-center gap-2 px-0.5 pb-2">
        <button
          type="button"
          onClick={onBack}
          className="w-8 h-8 rounded-full flex items-center justify-center"
          style={{
            background: 'rgba(255,255,255,0.035)',
            border: '1px solid rgba(255,255,255,0.055)',
            color: '#E8EAF0',
          }}
          aria-label="Voltar"
          title="Voltar"
        >
          <ArrowLeft size={15} strokeWidth={2.15} />
        </button>

        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold leading-tight" style={{ color: '#F5F7FB' }}>
            Mascote da Emy
          </span>
          <span className="mt-0.5 block text-[10px] leading-tight" style={{ color: '#737B8D' }}>
            Recurso desktop
          </span>
        </span>
      </div>

      <button
        type="button"
        onClick={() => run('toggle', onToggleMascot)}
        className="mb-2.5 flex w-full items-center justify-center gap-2 rounded-[15px] px-3 py-2.5 text-[12.5px] font-bold"
        style={{
          minHeight: 42,
          color: !canUseMascot ? '#8E95A8' : isActive ? '#9EF0BD' : '#DDE2EC',
          background: !canUseMascot
            ? 'rgba(255,255,255,0.030)'
            : isActive
            ? 'rgba(48,209,120,0.10)'
            : 'rgba(255,255,255,0.045)',
          border: !canUseMascot
            ? '1px solid rgba(255,255,255,0.055)'
            : isActive
            ? '1px solid rgba(48,209,120,0.20)'
            : '1px solid rgba(255,255,255,0.075)',
          boxShadow: canUseMascot && isActive ? '0 10px 22px rgba(48,209,120,0.10)' : 'none',
          cursor: canUseMascot ? 'pointer' : 'not-allowed',
        }}
        disabled={busy === 'toggle' || !canUseMascot}
      >
        {isActive ? <EyeOff size={15} strokeWidth={2.05} /> : <Eye size={15} strokeWidth={2.05} />}
        {isActive ? 'Ocultar Mascote' : 'Mostrar Mascote'}
      </button>

      {!nativeAvailable && (
        <>
          <p className="mb-2 px-1 text-[10.5px] leading-snug" style={{ color: '#8E95A8' }}>
            O mascote funciona somente no app Emy instalado no computador. No navegador ele fica bloqueado.
          </p>
          <button
            type="button"
            onClick={onInstallDesktopApp}
            className="mb-2.5 flex w-full items-center justify-center gap-2 rounded-[15px] px-3 py-2.5 text-[12.5px] font-bold"
            style={{
              minHeight: 42,
              color: '#F5F7FB',
              background: 'linear-gradient(180deg, rgba(124,58,237,0.24), rgba(76,29,149,0.18))',
              border: '1px solid rgba(167,139,250,0.24)',
              boxShadow: '0 10px 24px rgba(76,29,149,0.18)',
            }}
          >
            <Download size={15} strokeWidth={2.1} />
            Instalar Emy no computador
          </button>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <MascotToggleRow
          icon={Bot}
          title="Ativar mascote"
          subtitle={isActive ? 'VisÃ­vel agora' : 'Janela flutuante'}
          checked={isActive}
          onChange={() => run('enabled', onToggleMascot)}
          disabled={busy === 'enabled' || !canUseMascot}
        />
        <MascotToggleRow
          icon={Pin}
          title="Sempre no topo"
          subtitle="MantÃ©m acima das janelas"
          checked={Boolean(mascotPrefs?.mascotAlwaysOnTop)}
          onChange={(next) => run('alwaysOnTop', () => onSetAlwaysOnTop?.(next))}
          disabled={busy === 'alwaysOnTop' || !nativeAvailable}
        />
        <MascotToggleRow
          icon={Zap}
          title="Iniciar com o Windows"
          subtitle="Usa integraÃ§Ã£o do desktop"
          checked={Boolean(mascotPrefs?.startMascotWithWindows)}
          onChange={(next) => run('startup', () => onSetStartWithWindows?.(next))}
          disabled={busy === 'startup' || !nativeAvailable}
        />
      </div>
    </div>
  );
}

function MobileProfileQuickMenu({
  user,
  avatarUrl = '',
  firstName,
  planLabel,
  planAccent,
  planIcon: PlanIcon,
  onProfile,
  onPlan,
  onPersonalization,
  onSettings,
  onHelp,
  onLogout,
  mascotPrefs = null,
  mascotOpen = false,
  mascotNativeAvailable = false,
  onToggleMascot,
  onInstallDesktopApp,
  onSetMascotStartWithWindows,
  onSetMascotAlwaysOnTop,
  placement = 'footer',
}) {
  const [activePanel, setActivePanel] = useState('menu');
  const isDesktopPlacement = placement === 'desktop';
  const displayName =
    user?.full_name ||
    user?.name ||
    user?.display_name ||
    user?.username ||
    firstName ||
    'Perfil';

  const safeAvatarUrl = avatarUrl || user?.avatar_url || '';

  const items = [
    { icon: PlanIcon, label: 'Plano', onClick: onPlan, color: planAccent || '#D4AF37' },
    { icon: Sparkles, label: 'PersonalizaÃ§Ã£o', onClick: onPersonalization, color: '#A78BFA' },
    { icon: Settings, label: 'ConfiguraÃ§Ãµes', onClick: onSettings, color: '#E8EAF0' },
    ...(isDesktopPlacement
      ? [{ icon: Bot, label: 'Mascote da Emy', onClick: () => setActivePanel('mascot'), color: '#D4AF37', dividerBefore: true }]
      : []),
    { icon: HelpCircle, label: 'Ajuda', onClick: onHelp, color: '#A0A6B0', dividerBefore: !isDesktopPlacement },
    { icon: LogOut, label: 'Sair', onClick: onLogout, color: '#F87171', danger: true },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.985, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: 6, scale: 0.985, filter: 'blur(4px)' }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={`${isDesktopPlacement ? 'fixed z-[80]' : 'absolute z-30'} overflow-hidden rounded-[20px]`}
      style={{
        ...(isDesktopPlacement
          ? {
              bottom: 112,
              left: 58,
              width: 272,
            }
          : {
              bottom: 'calc(88px + var(--emy-safe-bottom))',
              left: 20,
              width: 'min(292px, calc(100% - 40px))',
              maxWidth: 292,
            }),
        background:
          'linear-gradient(180deg, rgba(11,13,18,0.992), rgba(8,10,14,0.992))',
        border: '1px solid rgba(255,255,255,0.060)',
        boxShadow:
          '0 16px 42px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,255,255,0.025)',
      }}
    >
      {activePanel === 'mascot' && isDesktopPlacement ? (
        <MascotProfilePanel
          mascotPrefs={mascotPrefs}
          mascotOpen={mascotOpen}
          nativeAvailable={mascotNativeAvailable}
          onBack={() => setActivePanel('menu')}
          onToggleMascot={onToggleMascot}
          onInstallDesktopApp={onInstallDesktopApp}
          onSetStartWithWindows={onSetMascotStartWithWindows}
          onSetAlwaysOnTop={onSetMascotAlwaysOnTop}
        />
      ) : (
        <>
          <button
            type="button"
            onClick={onProfile}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left"
            style={{
              background: 'rgba(255,255,255,0.012)',
              border: 'none',
              borderBottom: '1px solid rgba(255,255,255,0.045)',
              color: '#F5F7FB',
            }}
          >
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.08), rgba(167,139,250,0.045) 42%, rgba(13,15,21,0.92) 100%)',
                border: '1px solid rgba(167,139,250,0.18)',
                boxShadow: 'inset 0 0 10px rgba(122,62,255,0.08)',
              }}
            >
              <StableProfileAvatar
                avatarUrl={safeAvatarUrl}
                alt={displayName}
                size={32}
                fallbackSize={15}
              />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-bold leading-tight" style={{ color: '#F5F7FB' }}>
                {displayName}
              </span>
              <span
                className="mt-0.5 block truncate text-[10px] font-medium leading-tight"
                style={{ color: planAccent || '#8E95A8' }}
              >
                {planLabel}
              </span>
            </span>

            <ChevronRight size={14} strokeWidth={2} style={{ color: '#5F6678' }} />
          </button>

          <div className="py-1">
            {items.map((item) => {
              const Icon = item.icon || Star;

              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left"
                  style={{
                    minHeight: 36,
                    background: 'transparent',
                    border: 'none',
                    borderTop: item.dividerBefore ? '1px solid rgba(255,255,255,0.045)' : 'none',
                    color: item.danger ? '#F87171' : '#E8EAF0',
                  }}
                >
                  <span
                    className="w-7 h-7 rounded-[11px] flex items-center justify-center flex-shrink-0"
                    style={{
                      color: item.color,
                      background: item.danger ? 'rgba(248,113,113,0.045)' : 'rgba(255,255,255,0.020)',
                      border: item.danger
                        ? '1px solid rgba(248,113,113,0.085)'
                        : '1px solid rgba(255,255,255,0.045)',
                    }}
                  >
                    <Icon size={14} strokeWidth={2.05} />
                  </span>

                  <span
                    className="text-[12.5px] font-semibold leading-none truncate"
                    style={{ color: item.danger ? '#F87171' : '#DDE1EA' }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </motion.div>
  );
}

function MobileCleanMenu({
  onClose,
  onNewChat,
  onOpenSettingsOverlay,
  onOpenSubscription,
  setAccountOpen,
  setEvolutionOpen,
  user,
  avatarUrl = '',
  firstName,
  userInitial,
  credits,
  planLabel,
  planAccent,
  normalizedPlan,
  conversations = [],
  handleDelete,
  handleArchive,
  onConversationTitleChange,
  isConversationArchived,
}) {
  const navigate = useNavigate();

  const [, forceProfileRefresh] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const refresh = () => forceProfileRefresh((value) => value + 1);

    window.addEventListener('emy:conversation-profile-updated', refresh);
    window.addEventListener('storage', refresh);

    return () => {
      window.removeEventListener('emy:conversation-profile-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isWideMenu, setIsWideMenu] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const updateMenuWidth = () => {
      const width = Number(window.visualViewport?.width || window.innerWidth || 0);
      const wide = width >= 768;

      setIsWideMenu(wide);
      if (!wide) setProfileMenuOpen(false);
    };

    updateMenuWidth();

    window.addEventListener('resize', updateMenuWidth);
    window.visualViewport?.addEventListener?.('resize', updateMenuWidth);

    return () => {
      window.removeEventListener('resize', updateMenuWidth);
      window.visualViewport?.removeEventListener?.('resize', updateMenuWidth);
    };
  }, []);

  const goTo = (pageName) => {
    navigate(createPageUrl(pageName));
    onClose?.();
  };

  const openSettings = () => {
    setProfileMenuOpen(false);

    goTo('Settings');
  };

  const visibleConversations = getVisibleSideConversations(conversations, isConversationArchived);

  const isDeluxe = normalizedPlan === 'deluxe';
  const isPremium = normalizedPlan === 'premium';
  const PlanIcon = isDeluxe ? Crown : isPremium ? Zap : Star;
  const planStatusText = isDeluxe
    ? `Ilimitado â€¢ ${Number(credits || 0)} crÃ©ditos pagos`
    : isPremium
    ? `200/dia â€¢ ${Number(credits || 0)} crÃ©ditos pagos`
    : `DiÃ¡rio grÃ¡tis â€¢ ${Number(credits || 0)} crÃ©ditos pagos`;
  const openProfile = () => {
    setProfileMenuOpen(false);
    setAccountOpen(true);
    onClose?.();
  };

  const handleHelp = () => {
    setProfileMenuOpen(false);
    window.location.href = 'mailto:ervinkrauliche@gmail.com?subject=Ajuda%20com%20a%20Emy';
  };

  const handleLogout = async () => {
    try {
      setProfileMenuOpen(false);
      localStorage.removeItem('emy_display_name');
      localStorage.removeItem('emy_avatar_preview');

      await emyApi.auth.logout();

      window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: null }));
      window.location.href = '/login';
    } catch (err) {
      logDevError('[SideMenu] erro ao sair', err);
      window.location.href = '/login';
    }
  };

  return (
    <div className="lg:hidden relative flex h-full w-full flex-col overflow-hidden" style={{ background: '#0B0D12' }}>
      <div className="flex items-center justify-between px-5 pt-6 pb-3 flex-shrink-0">
        <div>
          <p className="text-[26px] font-extrabold leading-none tracking-[-0.04em]" style={{ color: '#FFFFFF' }}>
            Emy
          </p>
          <p className="mt-0.5 text-[11px]" style={{ color: '#596173' }}>
            Menu da sua assistente
          </p>
        </div>

        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={onClose}
          className="w-10 h-10 flex items-center justify-center"
          style={{
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
            color: '#8E95A8',
          }}
          aria-label="Recolher menu"
        >
          <motion.div
            initial={{ opacity: 0, rotate: -8, scale: 0.92 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <Menu size={18} strokeWidth={2} />
          </motion.div>
        </motion.button>
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar px-5 pb-28">
        <div className="flex flex-col gap-0.5">
          <EmySideRow
            icon={Brain}
            title="MemÃ³ria da Emy"
            subtitle="O que ela lembra sobre vocÃª"
            onClick={() => setEvolutionOpen(true)}
            strong
          />

          <EmySideRow
            icon={isDeluxe ? Crown : isPremium ? Zap : Star}
            title="Plano atual"
            subtitle={planStatusText}
            badge={planLabel}
            badgeColor={planAccent}
            onClick={() => onOpenSubscription?.()}
            strong
          />

          <div className="my-0.5 h-px" style={{ background: 'rgba(255,255,255,0.035)' }} />

          <EmySideRow
            icon={MessageSquarePlus}
            title="Nova conversa"
            onClick={() => {
              onNewChat?.();
              onClose?.();
            }}
            strong
            right={false}
          />

          <EmySideRow
            icon={FolderOpen}
            title="Projetos"
            onClick={() => requestProjectsOverlayOpen()}
            right={false}
          />

          <EmySideRow
            icon={Search}
            title="Buscar conversas"
            onClick={() => goTo('ChatHistory')}
            right={false}
          />
        </div>

        <div className="mt-5">
          <p
            className="px-1 text-[9.5px] font-bold uppercase tracking-[0.18em]"
            style={{ color: '#4A5265' }}
          >
            Conversas recentes
          </p>

          <div className="mt-2 flex flex-col gap-0.5">
            {visibleConversations.length > 0 ? (
              visibleConversations.map((conv) => (
                  <SwipeableConvItem
                    key={conv.id}
                    conv={conv}
                profileMeta={getConversationProfileMeta(conv)}
                  onClick={onClose}
                  onDelete={handleDelete}
                  onArchive={handleArchive}
                  onTitleChange={onConversationTitleChange}
                  onConversationTitleChange={onConversationTitleChange}
                  hideActionButton
                  openActionsOnLongPress
                  />
                ))
            ) : (
              <div className="px-1 py-4">
                <p className="text-[13px]" style={{ color: '#596173' }}>
                  Nenhuma conversa recente ainda.
                </p>
              </div>
            )}

            {Array.isArray(conversations) && conversations.length > 10 && (
              <button
                type="button"
                onClick={() => goTo('ChatHistory')}
                className="px-1 py-3 text-left text-[12px]"
                style={{ color: '#737B8D' }}
              >
                Ver todas â†’
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        className="absolute left-0 right-0 bottom-0 z-40 px-5 pt-3 pb-4"
        style={{
          background: 'linear-gradient(180deg, rgba(11,13,18,0), rgba(11,13,18,0.92) 28%, #0B0D12 100%)',
          paddingBottom: 'calc(18px + var(--emy-safe-bottom))',
        }}
      >
        <AnimatePresence>
          {isWideMenu && profileMenuOpen && (
            <>
              <motion.button
                type="button"
                className="fixed inset-0 z-20 cursor-default"
                style={{ background: 'transparent', border: 'none' }}
                aria-label="Fechar menu de perfil"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setProfileMenuOpen(false)}
              />

              <MobileProfileQuickMenu
                user={user}
                avatarUrl={avatarUrl}
                firstName={firstName}
                planLabel={planLabel}
                planAccent={planAccent}
                planIcon={PlanIcon}
                onProfile={openProfile}
                onPlan={() => onOpenSubscription?.()}
                onPersonalization={openSettings}
                onSettings={openSettings}
                onHelp={handleHelp}
                onLogout={handleLogout}
              />
            </>
          )}
        </AnimatePresence>

        <div
          className="flex w-full items-center justify-between gap-2.5"
          style={{ maxWidth: isWideMenu ? 420 : 'none' }}
        >
          <button
            type="button"
            onClick={() => {
              if (isWideMenu) {
                setProfileMenuOpen((open) => !open);
                return;
              }

              setAccountOpen(true);
            }}
            className="flex-1 h-[52px] rounded-full flex items-center overflow-hidden text-left"
            style={{
              background:
                'linear-gradient(180deg, #161922, #0D0F15)',
              border: '1px solid rgba(255,255,255,0.075)',
              color: '#E8EAF0',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035)',
            }}
          >
            <span
              className="w-[52px] h-[52px] rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
              style={{
                marginLeft: -1,
                background:
                  'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.10), rgba(167,139,250,0.060) 38%, rgba(13,15,21,0.88) 100%)',
                border: '1px solid rgba(167,139,250,0.24)',
                boxShadow:
                  'inset 0 0 12px rgba(122,62,255,0.12), 0 0 12px rgba(122,62,255,0.05)',
              }}
            >
              <StableProfileAvatar
                avatarUrl={avatarUrl || user?.avatar_url || ''}
                alt={firstName || 'Perfil'}
                size={52}
                fallbackSize={22}
              />
            </span>

            <span className="min-w-0 flex-1 truncate pl-3 pr-3 text-[13px] font-semibold leading-none">
              {firstName?.split(' ')[0] || 'Perfil'}
            </span>
          </button>

          <button
            type="button"
            onClick={openSettings}
            className="w-[52px] h-[52px] rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              background: 'rgba(255,255,255,0.040)',
              border: '1px solid rgba(255,255,255,0.070)',
              color: '#E8EAF0',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.030)',
            }}
            aria-label="ConfiguraÃ§Ãµes"
            title="ConfiguraÃ§Ãµes"
          >
            <Settings size={17} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}

function DesktopMinimalRail({
  isOpen,
  onOpen,
  onClose,
  onNewChat,
  onOpenSettingsOverlay,
  onOpenSubscription,
  setAccountOpen,
  setEvolutionOpen,
  user,
  avatarUrl = '',
  firstName,
  userInitial,
  credits,
  planLabel,
  planAccent,
  normalizedPlan,
  conversations = [],
  handleDelete,
  handleArchive,
  onConversationTitleChange,
  isConversationArchived,
}) {
  const navigate = useNavigate();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mascotPrefs, setMascotPrefs] = useState(readDesktopMascotPreferences);
  const [mascotStatus, setMascotStatus] = useState({
    mascotOpen: false,
    native: false,
    nativeAvailable: isDesktopMascotNativeRuntime(),
    previewAvailable: false,
    requiresInstall: !isDesktopMascotNativeRuntime(),
  });
  const mascotIsOpen = Boolean(mascotStatus.mascotOpen);
  const mascotNativeAvailable = Boolean(mascotStatus.nativeAvailable || isDesktopMascotNativeRuntime());

  useEffect(() => {
    let mounted = true;

    const refreshMascotStatus = async () => {
      const status = await getDesktopMascotStatus();
      if (mounted) setMascotStatus(status);
    };

    const refreshAutostart = async () => {
      let prefs = await syncDesktopMascotAutostart();
      if (prefs.mascotEnabled && isDesktopMascotNativeRuntime()) {
        await showDesktopMascot();
        prefs = readDesktopMascotPreferences();
        await refreshMascotStatus();
      }
      if (mounted) setMascotPrefs(prefs);
    };

    const unsubscribePrefs = subscribeDesktopMascotPreferences((prefs) => {
      setMascotPrefs(prefs);
    });
    const unsubscribeStatus = subscribeDesktopMascotStatus((status) => {
      setMascotStatus((current) => ({ ...current, ...status }));
    });
    const statusTimer = window.setInterval(refreshMascotStatus, 2200);

    refreshMascotStatus();
    refreshAutostart();

    return () => {
      mounted = false;
      window.clearInterval(statusTimer);
      unsubscribePrefs();
      unsubscribeStatus();
    };
  }, []);

  const goTo = (pageName) => {
    setProfileMenuOpen(false);
    navigate(createPageUrl(pageName));
    if (isOpen) onClose?.();
  };

  const openSettings = () => {
    setProfileMenuOpen(false);

    if (onOpenSettingsOverlay) {
      onOpenSettingsOverlay();
      return;
    }

    goTo('Settings');
  };

  const visibleConversations = getVisibleSideConversations(conversations, isConversationArchived);
  const isDeluxe = normalizedPlan === 'deluxe';
  const isPremium = normalizedPlan === 'premium';
  const PlanIcon = isDeluxe ? Crown : isPremium ? Zap : Star;
  const planStatusText = isDeluxe
    ? `Ilimitado â€¢ ${Number(credits || 0)} crÃ©ditos pagos`
    : isPremium
    ? `200/dia â€¢ ${Number(credits || 0)} crÃ©ditos pagos`
    : `DiÃ¡rio grÃ¡tis â€¢ ${Number(credits || 0)} crÃ©ditos pagos`;

  const safeAvatarUrl = avatarUrl || user?.avatar_url || '';

  const openProfile = () => {
    setProfileMenuOpen(false);
    setAccountOpen(true);
    if (isOpen) onClose?.();
  };

  const handleHelp = () => {
    setProfileMenuOpen(false);
    window.location.href = 'mailto:ervinkrauliche@gmail.com?subject=Ajuda%20com%20a%20Emy';
  };

  const handleLogout = async () => {
    try {
      setProfileMenuOpen(false);
      localStorage.removeItem('emy_display_name');
      localStorage.removeItem('emy_avatar_preview');

      await emyApi.auth.logout();

      window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: null }));
      window.location.href = '/login';
    } catch (err) {
      logDevError('[SideMenu] erro ao sair', err);
      window.location.href = '/login';
    }
  };

  const handleNewChat = () => {
    onNewChat?.();
    if (isOpen) onClose?.();
  };

  const handleToggleMascot = async () => {
    if (mascotIsOpen) await hideDesktopMascot();
    else await showDesktopMascot();

    setMascotPrefs(readDesktopMascotPreferences());
    setMascotStatus(await getDesktopMascotStatus());
  };

  const handleInstallDesktopApp = () => {
    openEmyDesktopInstaller();
  };

  const handleSetMascotStartWithWindows = async (nextEnabled) => {
    const prefs = await setDesktopMascotStartWithWindows(nextEnabled);
    setMascotPrefs(prefs);
  };

  const handleSetMascotAlwaysOnTop = async (nextEnabled) => {
    const prefs = await setDesktopMascotAlwaysOnTop(nextEnabled);
    setMascotPrefs(prefs);
  };

  const mainItems = [
    {
      icon: Brain,
      title: 'MemÃ³ria da Emy',
      subtitle: 'O que ela lembra sobre vocÃª',
      onClick: () => setEvolutionOpen(true),
      strong: true,
      right: true,
    },
    {
      icon: PlanIcon,
      title: 'Plano atual',
      subtitle: planStatusText,
      badge: planLabel,
      badgeColor: planAccent,
      onClick: () => onOpenSubscription?.(),
      strong: true,
      right: true,
    },
    {
      icon: MessageSquarePlus,
      title: 'Nova conversa',
      onClick: handleNewChat,
      strong: true,
      right: false,
    },
    {
      icon: FolderOpen,
      title: 'Projetos',
      onClick: () => requestProjectsOverlayOpen(),
      right: false,
    },
    {
      icon: Search,
      title: 'Buscar conversas',
      onClick: () => goTo('ChatHistory'),
      right: false,
    },
  ];

  // PosiÃ§Ãµes sincronizadas entre o menu desktop fechado e aberto.
  // A ideia Ã©: ao expandir, os Ã­cones nÃ£o â€œsobemâ€ nem â€œcrescemâ€; o conteÃºdo sÃ³ nasce para a direita.
  const desktopRailTops = {
    menu: 34,
    memory: 91,
    plan: 135,
    newChat: 179,
    projects: 223,
    search: 267,
  };

  const railItems = [
    {
      type: 'logo',
      label: 'Abrir menu',
      onClick: () => onOpen?.(),
      top: desktopRailTops.menu,
    },
    {
      icon: Brain,
      label: 'MemÃ³ria da Emy',
      onClick: () => setEvolutionOpen(true),
      top: desktopRailTops.memory,
    },
    {
      icon: PlanIcon,
      label: 'Plano atual',
      onClick: () => onOpenSubscription?.(),
      top: desktopRailTops.plan,
    },
    {
      icon: MessageSquarePlus,
      label: 'Nova conversa',
      onClick: handleNewChat,
      top: desktopRailTops.newChat,
    },
    {
      icon: FolderOpen,
      label: 'Projetos',
      onClick: () => requestProjectsOverlayOpen(),
      top: desktopRailTops.projects,
    },
    {
      icon: Search,
      label: 'Buscar conversas',
      onClick: () => goTo('ChatHistory'),
      top: desktopRailTops.search,
    },
  ];

  const desktopOpenActionTops = [
    desktopRailTops.memory,
    desktopRailTops.plan,
    desktopRailTops.newChat,
    desktopRailTops.projects,
    desktopRailTops.search,
  ];
  const desktopOpenRowTopOffset = 5;
  const desktopRecentConversationsTop = desktopRailTops.search + 56;

  return (
    <div
      className="hidden md:block relative h-full w-full overflow-hidden"
      style={{
        background: '#0B0D12',
        borderRight: '1px solid rgba(255,255,255,0.020)',
      }}
    >
      <AnimatePresence>
        {profileMenuOpen && (
          <>
            <motion.button
              type="button"
              className="fixed inset-0 z-[70] cursor-default"
              style={{ background: 'transparent', border: 'none' }}
              aria-label="Fechar menu de perfil"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setProfileMenuOpen(false)}
            />

            <MobileProfileQuickMenu
              user={user}
              avatarUrl={safeAvatarUrl}
              firstName={firstName}
              planLabel={planLabel}
              planAccent={planAccent}
              planIcon={PlanIcon}
              onProfile={openProfile}
              onPlan={() => onOpenSubscription?.()}
              onPersonalization={openSettings}
              onSettings={openSettings}
              onHelp={handleHelp}
              onLogout={handleLogout}
              mascotPrefs={mascotPrefs}
              mascotOpen={mascotIsOpen}
              mascotNativeAvailable={mascotNativeAvailable}
              onToggleMascot={handleToggleMascot}
              onInstallDesktopApp={handleInstallDesktopApp}
              onSetMascotStartWithWindows={handleSetMascotStartWithWindows}
              onSetMascotAlwaysOnTop={handleSetMascotAlwaysOnTop}
              placement="desktop"
            />
          </>
        )}
      </AnimatePresence>

      {!isOpen ? (
        <aside className="absolute left-0 top-0 bottom-0 w-[72px]">
          {railItems.map((item) => {
            const Icon = item.icon;
            const isLogoButton = item.type === 'logo';

            return (
              <div key={item.label} className="absolute left-0 right-0 flex justify-center" style={{ top: item.top }}>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={item.onClick}
                  className={`${isLogoButton ? 'w-10 h-10' : 'w-8 h-8'} flex items-center justify-center`}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#E8EAF0',
                  }}
                  aria-label={item.label}
                  title={item.label}
                >
                  {isLogoButton ? (
                    <EmyMenuLogo />
                  ) : (
                    <AnimatedSideMenuIcon>
                      <Icon size={16} strokeWidth={2.05} style={{ opacity: 0.82 }} />
                    </AnimatedSideMenuIcon>
                  )}
                </motion.button>
              </div>
            );
          })}

          <div className="absolute left-0 right-0 bottom-[82px] flex justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setProfileMenuOpen((open) => !open)}
              className="w-8 h-8 flex items-center justify-center"
              style={{ background: 'transparent', border: 'none', color: '#E8EAF0' }}
              aria-label="Perfil"
              title="Perfil"
            >
              <StableProfileAvatar
                avatarUrl={safeAvatarUrl}
                alt={firstName || 'Perfil'}
                size={22}
                fallbackSize={14}
                withFrame
              />
            </motion.button>
          </div>

          <div className="absolute left-0 right-0 bottom-[124px] flex justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={mascotNativeAvailable ? handleToggleMascot : handleInstallDesktopApp}
              className="w-8 h-8 flex items-center justify-center"
              style={{
                background: 'transparent',
                border: 'none',
                color: mascotNativeAvailable && mascotIsOpen ? '#3DDC84' : '#8E95A8',
              }}
              aria-label={mascotNativeAvailable ? (mascotIsOpen ? 'Ocultar Mascote' : 'Mostrar Mascote') : 'Instalar Emy para usar o Mascote'}
              title={mascotNativeAvailable ? (mascotIsOpen ? 'Ocultar Mascote' : 'Mostrar Mascote') : 'Instalar Emy para usar o Mascote'}
            >
              <AnimatedSideMenuIcon>
                {mascotNativeAvailable
                  ? (mascotIsOpen ? <EyeOff size={16} strokeWidth={2.05} /> : <Bot size={16} strokeWidth={2.05} />)
                  : <Download size={16} strokeWidth={2.05} />}
              </AnimatedSideMenuIcon>
            </motion.button>
          </div>

          <div className="absolute left-0 right-0 bottom-[40px] flex justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={openSettings}
              className="w-8 h-8 flex items-center justify-center"
              style={{ background: 'transparent', border: 'none', color: '#E8EAF0' }}
              aria-label="ConfiguraÃ§Ãµes"
              title="ConfiguraÃ§Ãµes"
            >
              <AnimatedSideMenuIcon>
                <Settings size={16} strokeWidth={2.05} style={{ opacity: 0.82 }} />
              </AnimatedSideMenuIcon>
            </motion.button>
          </div>
        </aside>
      ) : (
        <motion.div
          key="desktop-expanded-content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex h-full w-full flex-col overflow-hidden"
          style={{ background: '#0B0D12' }}
        >
          <div className="absolute left-0 right-0 top-0 z-20 h-[86px] pointer-events-none">
            <div
              className="absolute flex items-center justify-between pointer-events-auto"
              style={{
                left: 16,
                right: 20,
                top: desktopRailTops.menu,
              }}
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onOpen?.()}
                className="w-10 h-10 flex items-center justify-center"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#E8EAF0',
                }}
                aria-label="Menu da Emy"
                title="Menu da Emy"
              >
                <EmyMenuLogo />
              </motion.button>

              <AnimatePresence>
                <motion.button
                  type="button"
                  key="desktop-menu-close"
                  whileTap={{ scale: 0.92 }}
                  onClick={onClose}
                  className="w-9 h-9 flex items-center justify-center rounded-full"
                  style={{
                    background: 'rgba(255,255,255,0.030)',
                    border: '1px solid rgba(255,255,255,0.055)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035)',
                    color: '#A7ADBA',
                  }}
                  aria-label="Fechar menu"
                  title="Fechar menu"
                  initial={{ opacity: 0, x: -6, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -6, scale: 0.96 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <X size={17} strokeWidth={2.1} />
                </motion.button>
              </AnimatePresence>
            </div>
          </div>

          <div className="absolute inset-0 overflow-y-auto hide-scrollbar px-5 pb-28">
            <div className="relative" style={{ height: 0 }}>
              {mainItems.map((item, index) => (
                <div
                  key={item.title}
                  className="absolute"
                  style={{
                    left: 2,
                    right: -2,
                    top: desktopOpenActionTops[index] - desktopOpenRowTopOffset,
                  }}
                >
                  <EmySideRow
                    icon={item.icon}
                    title={item.title}
                    subtitle={item.subtitle}
                    badge={item.badge}
                    badgeColor={item.badgeColor}
                    onClick={item.onClick}
                    strong={item.strong}
                    right={item.right}
                  />
                </div>
              ))}
            </div>

            <div style={{ paddingTop: desktopRecentConversationsTop }}>
              <p
                className="px-1 text-[9.5px] font-bold uppercase tracking-[0.18em]"
                style={{ color: '#4A5265' }}
              >
                Conversas recentes
              </p>

              <div className="mt-2 flex flex-col gap-0.5">
                {visibleConversations.length > 0 ? (
                  visibleConversations.map((conv) => (
                  <SwipeableConvItem
                    key={conv.id}
                    conv={conv}
                profileMeta={getConversationProfileMeta(conv)}
                      onClick={onClose}
                      onDelete={handleDelete}
                      onArchive={handleArchive}
                      onTitleChange={onConversationTitleChange}
                      onConversationTitleChange={onConversationTitleChange}
                      hideActionButton
                      openActionsOnLongPress
                  />
                ))
                ) : (
                  <div className="px-1 py-4">
                    <p className="text-[13px]" style={{ color: '#596173' }}>
                      Nenhuma conversa recente ainda.
                    </p>
                  </div>
                )}

                {Array.isArray(conversations) && conversations.length > 10 && (
                  <button
                    type="button"
                    onClick={() => goTo('ChatHistory')}
                    className="px-1 py-3 text-left text-[12px]"
                    style={{ color: '#737B8D' }}
                  >
                    Ver todas â†’
                  </button>
                )}
              </div>
            </div>
          </div>

          <div
            className="absolute left-0 right-0 bottom-0 z-40 px-5 pt-3 pb-4"
            style={{
              background: 'linear-gradient(180deg, rgba(11,13,18,0), rgba(11,13,18,0.92) 28%, #0B0D12 100%)',
              paddingBottom: 'calc(18px + var(--emy-safe-bottom))',
            }}
          >
            <div
              className="flex flex-col gap-1"
              style={{
                borderTop: '1px solid rgba(255,255,255,0.035)',
                paddingTop: 8,
              }}
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={mascotNativeAvailable ? handleToggleMascot : handleInstallDesktopApp}
                  className="flex w-full items-center gap-2.5 px-1.5 py-2 text-left"
                  style={{
                    minHeight: 42,
                    background: 'transparent',
                    border: 'none',
                    boxShadow: 'none',
                    color: '#F5F7FB',
                  }}
                  aria-label={mascotNativeAvailable ? (mascotIsOpen ? 'Ocultar Mascote' : 'Mostrar Mascote') : 'Instalar Emy'}
                  title={mascotNativeAvailable ? (mascotIsOpen ? 'Ocultar Mascote' : 'Mostrar Mascote') : 'Instalar Emy para usar o Mascote'}
                >
                  <span
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center"
                    style={{
                      color: mascotNativeAvailable && mascotIsOpen ? '#3DDC84' : '#8E95A8',
                    }}
                  >
                    <AnimatedSideMenuIcon>
                      {mascotNativeAvailable
                        ? (mascotIsOpen ? <EyeOff size={15} strokeWidth={2.1} /> : <Bot size={15} strokeWidth={2.1} />)
                        : <Download size={15} strokeWidth={2.1} />}
                    </AnimatedSideMenuIcon>
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold leading-tight">
                      {mascotNativeAvailable ? 'Mascote' : 'Instalar Emy'}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] leading-tight" style={{ color: '#7E879A' }}>
                      {mascotIsOpen ? 'VisÃ­vel no desktop' : 'Mostrar no desktop'}
                    </span>
                  </span>

                  <span className="flex h-[42px] w-[42px] flex-shrink-0 items-center justify-center">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background: mascotNativeAvailable && mascotIsOpen ? '#3DDC84' : '#737B8D',
                        boxShadow: mascotNativeAvailable && mascotIsOpen ? '0 0 10px rgba(48,209,120,0.34)' : 'none',
                      }}
                    />
                  </span>
                </motion.button>

              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => setProfileMenuOpen((open) => !open)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-2 text-left"
                  style={{
                    minHeight: 42,
                    background: 'transparent',
                    border: 'none',
                    boxShadow: 'none',
                    color: '#F5F7FB',
                  }}
                  aria-label="Perfil"
                  title="Perfil"
                >
                  <StableProfileAvatar
                    avatarUrl={safeAvatarUrl}
                    alt={firstName || 'Perfil'}
                    size={28}
                    fallbackSize={15}
                    withFrame
                  />

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold leading-tight">
                      {firstName?.split(' ')[0] || 'Perfil'}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] leading-tight" style={{ color: '#7E879A' }}>
                      Perfil
                    </span>
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={openSettings}
                  className="flex h-[42px] w-[42px] flex-shrink-0 items-center justify-center"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    boxShadow: 'none',
                    color: '#DDE2EC',
                  }}
                  aria-label="ConfiguraÃ§Ãµes"
                  title="ConfiguraÃ§Ãµes"
                >
                  <AnimatedSideMenuIcon>
                    <Settings size={17} strokeWidth={2.05} />
                  </AnimatedSideMenuIcon>
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default function SideMenu({
  isOpen,
  onOpen,
  onClose,
  onNewChat,
  onChangePassword,
  conversations,
  projects = [],
  activeProjectId,
  currentConvId,
  messagesToday = 0,
  dailyLimit = 10,
  resetCountdown = '00:00:00',
  onConversationTitleChange,
}) {

  const [accountOpen, setAccountOpen] = useState(false);
  const [settingsOverlayOpen, setSettingsOverlayOpen] = useState(false);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const [projectsOverlayOpen, setProjectsOverlayOpen] = useState(false);
  const [evolutionOpen, setEvolutionOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [projectMenuPos, setProjectMenuPos] = useState({ x: 0, y: 0 });
  const [user, setUser] = useState(null);
  const [editingProject, setEditingProject] = useState(null);
  const [dividerPos, setDividerPos] = useState(200);
  const [isDraggingDivider, setIsDraggingDivider] = useState(false);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pressTimer = useRef(null);
  const projectButtonRef = useRef(null);
  const containerRef = useRef(null);

  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const update = () => {
      const visualWidth = Number(window.visualViewport?.width || 0);
      const innerWidth = Number(window.innerWidth || 0);
      const screenWidth = Number(window.screen?.width || 0);

      // Importante:
      // antes o cÃ¡lculo usava a largura do #root, e em alguns celulares/WebViews
      // isso fazia o menu desktop aparecer como uma barra preta de 72px.
      // Agora desktop sÃ³ liga quando a largura real da janela tambÃ©m Ã© grande.
      const realWidth = visualWidth || innerWidth || screenWidth;

      setIsDesktop(realWidth >= 768 && !isNativeMobileShell());
    };

    update();

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener?.('resize', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener?.('resize', update);
    };
  }, []);

  const openSettingsOverlay = () => {
    setSettingsOverlayOpen(true);
    onClose?.();
  };

  const openSubscriptionOverlay = () => {
    setSubscriptionOpen(true);
    onClose?.();
  };

  const openProjectsOverlay = () => {
    setProjectsOverlayOpen(true);
    onClose?.();
  };

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleOpenProjectsOverlay = () => {
      openProjectsOverlay();
    };

    window.addEventListener('emy:request-projects-overlay-open', handleOpenProjectsOverlay);

    return () => {
      window.removeEventListener('emy:request-projects-overlay-open', handleOpenProjectsOverlay);
    };
  }, [onClose]);

  const activeProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId)
    : null;

  const isTrueValue = (value) => {
    return value === true || value === 'true' || value === 1 || value === '1';
  };

const getLocalArchivedConversationIds = () => {
  try {
    const raw = localStorage.getItem('emy_archived_conversation_ids');
    const ids = raw ? JSON.parse(raw) : [];

    return new Set(Array.isArray(ids) ? ids.map(String) : []);
  } catch {
    return new Set();
  }
};

const isConversationArchived = (conv) => {
  const localArchivedIds = getLocalArchivedConversationIds();

  return (
    isTrueValue(conv?.archived) ||
    isTrueValue(conv?.is_archived) ||
    localArchivedIds.has(String(conv?.id))
  );
};

  const projectConvs = activeProject
    ? conversations.filter(
        (c) =>
          !isConversationArchived(c) &&
          (activeProject.conversation_ids || []).includes(c.id)
      )
    : [];

  const loadUser = async () => {
    try {
      const session = await emyApi.auth.getSession();

      if (!session?.user) {
        setUser(null);
        return;
      }

      const u = await emyApi.auth.me();
      const storedProfile = getStoredProfile(u);

      setUser((prev) => {
        const stableAvatarUrl =
          storedProfile?.avatar_url ||
          u?.avatar_url ||
          prev?.avatar_url ||
          prev?.avatarPreview ||
          '';

        return {
          ...prev,
          ...u,
          ...storedProfile,
          avatar_url: stableAvatarUrl || undefined,
          credits:
            typeof u?.credits !== 'undefined'
              ? Number(u.credits ?? 0)
              : Number(prev?.credits ?? 0),
          plan:
            typeof u?.plan !== 'undefined'
              ? u.plan || 'free'
              : prev?.plan || 'free',
        };
      });
    } catch (err) {
      logDevError('[SideMenu] erro ao carregar user', err);
      setUser(null);
    }
  };

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    if (isOpen) loadUser();
  }, [isOpen]);

  useEffect(() => {
    const handleUserUpdated = (event) => {
      if (event?.detail) {
        const storedProfile = getStoredProfile(event.detail);

        setUser((prevUser) => {
          const stableAvatarUrl =
            storedProfile?.avatar_url ||
            event.detail?.avatar_url ||
            prevUser?.avatar_url ||
            prevUser?.avatarPreview ||
            '';

          return {
            ...prevUser,
            ...event.detail,
            ...storedProfile,
            avatar_url: stableAvatarUrl || undefined,
            credits: Number(event?.detail?.credits ?? prevUser?.credits ?? 0),
            plan: event?.detail?.plan || prevUser?.plan || 'free',
          };
        });

        return;
      }

      loadUser();
    };

    const handleFocus = () => {
      loadUser();
    };

    window.addEventListener('emy:user-updated', handleUserUpdated);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('emy:user-updated', handleUserUpdated);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const handleDelete = async (id) => {
    try {
      const deletingCurrentChat = String(id) === String(currentConvId);

      onClose?.();

      if (deletingCurrentChat) {
        onNewChat?.();

        window.dispatchEvent(
          new CustomEvent('emy:conversation-deleted', {
            detail: { id },
          })
        );

        navigate(createPageUrl('Home'));
      }

      await emyApi.entities.Conversation.delete(id);

      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      await queryClient.invalidateQueries({
        queryKey: ['conversations', user?.id],
      });
    } catch (err) {
      logDevError('[SideMenu] erro ao apagar conversa', err);
      alert('NÃ£o consegui apagar essa conversa agora.');
    }
  };


  const handleArchive = async (id) => {
    if (!id) return;

    try {
      try {
        await emyApi.entities.Conversation.update(id, {
          archived: true,
          is_archived: true,
          archived_at: new Date().toISOString(),
        });
      } catch (updateErr) {
        logDevError('[SideMenu] nÃ£o consegui marcar conversa arquivada no servidor', updateErr, 'warn');
      }

      try {
        const key = 'emy_archived_conversation_ids';
        const raw = localStorage.getItem(key);
        const ids = raw ? JSON.parse(raw) : [];
        const nextIds = Array.from(
          new Set([...(Array.isArray(ids) ? ids.map(String) : []), String(id)])
        );
        localStorage.setItem(key, JSON.stringify(nextIds));
      } catch {}

      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      await queryClient.invalidateQueries({
        queryKey: ['conversations', user?.id],
      });

      window.dispatchEvent(
        new CustomEvent('emy:conversation-archived', {
          detail: { id },
        })
      );

      if (String(id) === String(currentConvId)) {
        onClose?.();
      }
    } catch (err) {
      logDevError('[SideMenu] erro ao arquivar conversa', err);
      alert('NÃ£o consegui arquivar essa conversa agora.');
    }
  };

  useEffect(() => {
    if (!isDraggingDivider) return;

    const handleMouseMove = (e) => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const newPos = Math.max(120, Math.min(400, e.clientY - rect.top - 130));
        setDividerPos(newPos);
      }
    };

    const handleMouseUp = () => setIsDraggingDivider(false);

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingDivider]);

  const handleDragEnd = async (result) => {
    if (!result.destination || !activeProject) return;
    if (result.destination.droppableId !== 'project-area') return;

    const convId = result.draggableId.replace('conv-', '');
    const conv = conversations.find((c) => c.id === convId);
    if (!conv) return;

    const updatedConvIds = [...(activeProject.conversation_ids || [])];

    if (!updatedConvIds.includes(convId)) {
      updatedConvIds.push(convId);
      await emyApi.entities.Project.update(activeProject.id, {
        conversation_ids: updatedConvIds,
      });
      queryClient.invalidateQueries({ queryKey: ['projects', user?.id] });
    }
  };

  const storedProfile = getStoredProfile(user);
  const rawAvatarUrl = storedProfile?.avatar_url || user?.avatar_url || '';
  const stableAvatarUrlRef = useRef('');

  if (rawAvatarUrl) {
    stableAvatarUrlRef.current = rawAvatarUrl;
  }

  const stableAvatarUrl = rawAvatarUrl || stableAvatarUrlRef.current;

  const displayName =
    storedProfile.full_name ||
    storedProfile.name ||
    user?.full_name ||
    user?.name ||
    user?.display_name ||
    user?.username ||
    user?.email?.split('@')[0] ||
    'Conta';

  const firstName = displayName.split(' ')[0];
  const userInitial = displayName.charAt(0)?.toUpperCase() || '?';
  const credits = Number(user?.credits ?? 0);
  const plan = user?.plan || 'free';
  const normalizedPlan = String(plan || 'free').toLowerCase();
  const planLabel =
    normalizedPlan === 'deluxe'
      ? 'Deluxe'
      : normalizedPlan === 'premium'
      ? 'Premium'
      : 'Free';
  const planAccent =
    normalizedPlan === 'deluxe'
      ? '#D4AF37'
      : normalizedPlan === 'premium'
      ? '#A78BFA'
      : '#8E95A8';
  const isFreePlan = plan === 'free';

  // LÃ“GICA CORRETA:
  // messagesToday = mensagens usadas hoje
  // O contador deve crescer: 0/10, 1/10, 2/10 ... 10/10
  const safeDailyLimit = Number.isFinite(Number(dailyLimit))
    ? Number(dailyLimit)
    : 10;

  const usedToday = Math.min(Number(messagesToday || 0), safeDailyLimit);
  const remainingToday = Math.max(0, safeDailyLimit - usedToday);

  const usagePercent =
    safeDailyLimit > 0
      ? Math.min(100, (usedToday / safeDailyLimit) * 100)
      : 0;

  return (
    <>
      <AnimatePresence>
        {isDesktop && (isOpen || isDesktop) && (
          <>
            <motion.div
              className="fixed inset-0 z-40 md:hidden"
              style={{
                backgroundColor: 'rgba(3,5,10,0.36)',
                backdropFilter: 'blur(7px)',
                WebkitBackdropFilter: 'blur(7px)',
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
            />

            <motion.div
              ref={containerRef}
              className="fixed top-0 left-0 bottom-0 z-50 overflow-hidden"
              style={{
                top: isDesktop ? 0 : 'var(--emy-safe-top)',
                bottom: isDesktop ? 0 : 'var(--emy-safe-bottom)',
                width: isDesktop ? (isOpen ? 326 : 72) : '86vw',
                maxWidth: isDesktop ? (isOpen ? 326 : 72) : 360,
                backgroundColor: '#0B0D12',
                boxShadow: isDesktop
                  ? isOpen
                    ? '18px 0 58px rgba(0,0,0,0.34)'
                    : 'none'
                  : '18px 0 44px rgba(0,0,0,0.42)',
                pointerEvents: isDesktop ? 'auto' : undefined,
              }}
              initial={isDesktop ? false : { x: '-100%' }}
              animate={isDesktop ? { width: isOpen ? 326 : 72, maxWidth: isOpen ? 326 : 72 } : { x: 0 }}
              exit={isDesktop ? undefined : { x: '-100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            >
              {isDesktop ? (
                <DesktopMinimalRail
                  isOpen={isOpen}
                  onOpen={onOpen || requestDesktopMenuOpen}
                  onClose={onClose}
                  onNewChat={onNewChat}
                  onOpenSettingsOverlay={openSettingsOverlay}
                  onOpenSubscription={openSubscriptionOverlay}
                  setAccountOpen={setAccountOpen}
                  setEvolutionOpen={setEvolutionOpen}
                  user={user}
                  avatarUrl={stableAvatarUrl}
                  firstName={firstName}
                  userInitial={userInitial}
                  credits={credits}
                  planLabel={planLabel}
                  planAccent={planAccent}
                  normalizedPlan={normalizedPlan}
                  conversations={conversations}
                  handleDelete={handleDelete}
                  handleArchive={handleArchive}
                  onConversationTitleChange={onConversationTitleChange}
                  isConversationArchived={isConversationArchived}
                />
              ) : (
                <MobileCleanMenu
                  onClose={onClose}
                  onNewChat={onNewChat}
                  onOpenSettingsOverlay={openSettingsOverlay}
                  onOpenSubscription={openSubscriptionOverlay}
                  setAccountOpen={setAccountOpen}
                  setEvolutionOpen={setEvolutionOpen}
                  user={user}
                  avatarUrl={stableAvatarUrl}
                  firstName={firstName}
                  userInitial={userInitial}
                  credits={credits}
                  planLabel={planLabel}
                  planAccent={planAccent}
                  normalizedPlan={normalizedPlan}
                  conversations={conversations}
                  handleDelete={handleDelete}
                  handleArchive={handleArchive}
                  onConversationTitleChange={onConversationTitleChange}
                  isConversationArchived={isConversationArchived}
                />
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {projectMenuOpen && activeProject && (
          <>
            <motion.div
              className="fixed inset-0 z-[59]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setProjectMenuOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -8 }}
              transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="fixed z-[60] rounded-2xl overflow-hidden"
              style={{
                left: projectMenuPos.x,
                top: projectMenuPos.y + 50,
                minWidth: 220,
                background: '#151821',
                border: '1px solid rgba(122,62,255,0.132)',
                boxShadow:
                  '0 8px 32px rgba(0,0,0,0.6), 0 0 16px rgba(122,62,255,0.056)',
              }}
            >
              {[
                { emoji: 'âœï¸', label: 'Editar nome', action: 'edit' },
                { emoji: 'ðŸŽ¨', label: 'Mudar cor', action: 'color' },
                { emoji: 'ðŸŽ­', label: 'Trocar Ã­cone', action: 'icon' },
                {
                  emoji: 'ðŸšª',
                  label: 'Fechar projeto',
                  action: 'close',
                  danger: false,
                },
                {
                  emoji: 'ðŸ—‘ï¸',
                  label: 'Excluir projeto',
                  action: 'delete',
                  danger: true,
                },
              ].map((item, i) => (
                <motion.button
                  key={item.action}
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  onClick={() => {
                    setProjectMenuOpen(false);

                    if (item.action === 'close') {
                      navigate(createPageUrl('Home'));
                      onClose();
                    } else if (item.action === 'delete') {
                      if (
                        confirm(
                          `Tem certeza que quer excluir "${activeProject.name}"?`
                        )
                      ) {
                        emyApi.entities.Project.delete(activeProject.id);
                        queryClient.invalidateQueries({ queryKey: ['projects'] });
                        navigate(createPageUrl('Home'));
                        onClose();
                      }
                    } else if (
                      item.action === 'edit' ||
                      item.action === 'color' ||
                      item.action === 'icon'
                    ) {
                      setEditingProject(activeProject);
                    }
                  }}
                  className="w-full flex items-center gap-3 px-4 text-left active:bg-white/5"
                  style={{
                    minHeight: 52,
                    borderBottom:
                      i < 4 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                    color: item.danger ? '#EF4444' : '#D8DCE8',
                  }}
                >
                  <span className="text-[18px] flex-shrink-0">{item.emoji}</span>
                  <span className="text-[14px] font-medium">{item.label}</span>
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {settingsOverlayOpen && (
          <motion.div
            className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden px-4 py-5"
            style={{
              background:
                'radial-gradient(circle at 50% 46%, rgba(167,139,250,0.045), transparent 30%), rgba(3,5,9,0.72)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSettingsOverlayOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.965 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.965 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[460px] overflow-hidden rounded-[30px]"
              style={{
                height: 'min(680px, calc(100dvh - 42px))',
                background:
                  'linear-gradient(180deg, #13161E, #0A0C11)',
                border: '1px solid rgba(255,255,255,0.085)',
                boxShadow:
                  '0 24px 64px rgba(0,0,0,0.70), 0 0 28px rgba(122,62,255,0.065)',
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="h-full overflow-y-auto hide-scrollbar">
                <SettingsPage
                  embedded
                  onClose={() => setSettingsOverlayOpen(false)}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AccountScreen
        isOpen={accountOpen}
        onClose={() => setAccountOpen(false)}
        onOpenSubscription={openSubscriptionOverlay}
        onChangePassword={() => {
          setAccountOpen(false);
          onClose();
          onChangePassword?.();
        }}
      />

      <SubscriptionOverlay
        isOpen={subscriptionOpen}
        onClose={() => setSubscriptionOpen(false)}
        user={user}
      />

      <ProjectsOverlay
        isOpen={projectsOverlayOpen}
        onClose={() => setProjectsOverlayOpen(false)}
      />

      <EmyEvolutionModal
        isOpen={evolutionOpen}
        onClose={() => setEvolutionOpen(false)}
        plan={plan}
        user={user}
      />
    </>
  );
}
