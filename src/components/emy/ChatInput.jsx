import { MemoryPolicyControls } from './MemoryKnowledgePanel';
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Send,
  Mic,
  Square,
  Plus,
  X,
  Image,
  Camera,
  FolderOpen,
  Pencil,
  Brain,
  Check,
  Trash2,
  Save,
  BookmarkPlus,
  UserRound,
  Heart,
  Sparkles,
  PhoneCall,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useIsMobile } from '../../hooks/use-mobile';
import { emyApi } from '@/api/emyBackendClient';
import { getMicrophoneErrorMessage } from './speechRecognition';
import {
  createRecordedMascotRecognition,
  mascotAudioBlobToBase64,
} from '@/desktop/mascotRecordedRecognition';

async function transcribeChatInputRecording(blob, mimeType) {
  const audioBase64 = await mascotAudioBlobToBase64(blob);
  const { data } = await emyApi.functions.invoke('emy-transcribe', { audioBase64, mimeType });
  const text = String(data?.text || '').trim();
  if (!text) throw new Error(data?.error || 'transcription_empty');
  return text;
}

const MOBILE_BREAKPOINT = 768;
const CHAT_MENU_BUBBLE_BACKGROUND = 'linear-gradient(180deg, rgba(20,23,31,0.985), rgba(9,11,16,0.985))';
const CHAT_MENU_BUBBLE_BORDER = '1px solid rgba(255,255,255,0.075)';
const CHAT_MENU_BUBBLE_SHADOW = '0 18px 44px rgba(0,0,0,0.50), 0 0 22px rgba(122,62,255,0.055)';

function getIsMobileViewport() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < MOBILE_BREAKPOINT;
}

const ACTION_ITEMS = [
  { id: 'attach', label: 'Digitar' },
  { id: 'image', label: 'Imagem' },
  { id: 'audio', label: 'Áudio' },
];

function closeMobileNavigationMenu() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('emy:close-top-navigation'));
}

function ImageSubMenu({ onGallery, onCamera, onClose }) {
  return (
    <>
      <motion.div
        className="fixed inset-0 z-30"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 6, scale: 0.97 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="absolute bottom-full left-4 mb-2 flex flex-col overflow-hidden z-40 rounded-[18px]"
        style={{
          background: 'rgba(17,19,26,0.96)',
          border: '1px solid rgba(167,139,250,0.18)',
          boxShadow:
            '0 8px 28px rgba(0,0,0,0.55), 0 0 16px rgba(122,62,255,0.07)',
          minWidth: 180,
        }}
      >
        <motion.button
          whileTap={{ scale: 0.95 }}
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onGallery?.();
            setTimeout(onClose, 80);
          }}
          className="flex items-center gap-3 px-4 py-3.5 text-left"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
        >
          <Image size={18} style={{ color: '#A78BFA', opacity: 0.9 }} />
          <span
            className="text-[14px] font-medium"
            style={{ color: '#E8EAF0' }}
          >
            Escolher da galeria
          </span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.95 }}
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onCamera?.();
            setTimeout(onClose, 80);
          }}
          className="flex items-center gap-3 px-4 py-3.5 text-left"
        >
          <Camera size={18} style={{ color: '#A78BFA', opacity: 0.9 }} />
          <span
            className="text-[14px] font-medium"
            style={{ color: '#E8EAF0' }}
          >
            Tirar foto
          </span>
        </motion.button>
      </motion.div>
    </>
  );
}

const IDEAS_SHORTCUTS = [
  { id: 'puxar_assunto', label: 'Puxar assunto' },
  { id: 'cantadas', label: 'Cantadas' },
  { id: 'convidar_sair', label: 'Convidar' },
  { id: 'pos_encontro', label: 'Pós encontro' },
];

const isIdeasMode = (mode) => mode === 'ideas';

function IdeasBar({ onModeSelect, onOpenText, disabled, fileRef, cameraRef, onStartVoiceCall = null }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const [activeShortcut, setActiveShortcut] = useState(null);
  const [imageSubOpen, setImageSubOpen] = useState(false);
  const containerRef = useRef(null);
  const isMobile = useIsMobile() || getIsMobileViewport();
  const actionItems = [
    ...ACTION_ITEMS,
    ...(typeof onStartVoiceCall === 'function'
      ? [{ id: 'voice_call', label: 'Conversa por voz' }]
      : []),
  ];

  useEffect(() => {
    if (!disabled) setActiveShortcut(null);
  }, [disabled]);

  useEffect(() => {
    if (!actionsOpen) return;

    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setActionsOpen(false);
        setImageSubOpen(false);
      }
    };

    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);

    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, [actionsOpen]);

  const handleActionSelect = (id) => {
    if (id === 'attach') {
      setActionsOpen(false);
      setImageSubOpen(false);
      onOpenText?.();
      return;
    }

    if (id === 'image') {
      setImageSubOpen(true);
      return;
    }

    if (id === 'audio') {
      setActionsOpen(false);
      setImageSubOpen(false);
      onOpenText?.();

      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('emy:start-mic'));
      }, 180);
      return;
    }

    if (id === 'voice_call') {
      setActionsOpen(false);
      setImageSubOpen(false);
      onStartVoiceCall?.();
      return;
    }
  };

  return (
    <div
      className="relative w-full px-4 pb-3 pt-2"
      ref={containerRef}
      style={{
        paddingBottom: 2,
      }}
    >
      <AnimatePresence>
        {actionsOpen && !imageSubOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}
              onClick={() => setActionsOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-full left-4 mb-3 flex flex-col gap-2 px-3 py-3 rounded-[20px] z-40"
              style={{
                background: 'rgba(17,19,26,0.96)',
                border: '1px solid rgba(167,139,250,0.18)',
                boxShadow:
                  '0 8px 28px rgba(0,0,0,0.55), 0 0 16px rgba(122,62,255,0.07)',
              }}
            >
              {actionItems.map((item) => (
                <motion.button
                  key={item.id}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => handleActionSelect(item.id)}
                  className="flex flex-row items-center gap-3 px-2 py-2"
                >
                  {item.id === 'attach' && (
                    <Pencil
                      size={20}
                      style={{ color: '#A78BFA', opacity: 0.9 }}
                    />
                  )}

                  {item.id === 'image' && (
                    <Image
                      size={20}
                      style={{ color: '#A78BFA', opacity: 0.9 }}
                    />
                  )}

                  {item.id === 'audio' && (
                    <Mic
                      size={20}
                      style={{ color: '#A78BFA', opacity: 0.9 }}
                    />
                  )}

                  {item.id === 'voice_call' && (
                    <PhoneCall
                      size={20}
                      style={{ color: '#C4B5FD', opacity: 0.95 }}
                    />
                  )}

                  <span
                    className="text-[13px] font-medium"
                    style={{ color: '#E8EAF0' }}
                  >
                    {item.label}
                  </span>
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {imageSubOpen && (
          <ImageSubMenu
            onGallery={() => fileRef.current?.click()}
            onCamera={() => cameraRef.current?.click()}
            onClose={() => {
              setImageSubOpen(false);
              setActionsOpen(false);
            }}
          />
        )}
      </AnimatePresence>

      <div className="flex items-center gap-3">
        <div className="flex-none">
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      onClick={() => setActionsOpen((v) => !v)}
                      disabled={disabled}
                      animate={
                        actionsOpen
                          ? { backgroundColor: 'rgba(122,62,255,0.12)', rotate: 45 }
                          : { backgroundColor: 'rgba(255,255,255,0.07)', rotate: 0 }
                      }
                      transition={{ duration: 0.2 }}
                      className="flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center"
                    >
                      <Plus
                        className="w-[17px] h-[17px]"
                        style={{ color: actionsOpen ? '#A78BFA' : '#7A8192' }}
                      />
                    </motion.button>
                  </div>

        <div className="flex-1 overflow-x-auto hide-scrollbar">
          <div className="flex gap-2 pr-1">
            {IDEAS_SHORTCUTS.map((s, i) => {
              const isActive = activeShortcut === s.id;
              const isDisabled = disabled || (activeShortcut && !isActive);

              return (
                <motion.button
                  key={s.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{
                    opacity: isDisabled ? 0.4 : 1,
                    x: 0,
                    scale: isActive ? 1.04 : 1,
                  }}
                  transition={{ delay: i * 0.05, duration: 0.25 }}
                  whileTap={!isDisabled ? { scale: 0.88 } : {}}
                  disabled={isDisabled}
                  onClick={() => {
                    if (isDisabled) return;
                    setActiveShortcut(s.id);
                    onModeSelect?.({ id: 'ideas', category: s.id });
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-full whitespace-nowrap flex-shrink-0 text-[13px] font-medium"
                  style={{
                    backgroundColor: isActive
                      ? 'rgba(167,139,250,0.18)'
                      : 'rgba(122,62,255,0.07)',
                    border: `1.5px solid ${
                      isActive
                        ? 'rgba(167,139,250,0.32)'
                        : 'rgba(167,139,250,0.14)'
                    }`,
                    color: isActive ? '#EDE9FE' : '#C4B5FD',
                    boxShadow: isActive
                      ? '0 0 14px rgba(122,62,255,0.3)'
                      : 'none',
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: '#D4AF37',
                      boxShadow: '0 0 6px rgba(212,175,55,0.4)',
                    }}
                  />

                  <span>{isActive ? 'Pensando…' : s.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {/* Render attach options when actions open */}
      </AnimatePresence>

    </div>
  );
}


const TARGET_GENDER_OPTIONS = [
  {
    id: 'woman',
    label: 'Ela',
    helper: 'Use ela/dela',
    shortLabel: 'Ela',
    pronoun: 'ela',
    phrase: 'pra ela',
  },
  {
    id: 'man',
    label: 'Ele',
    helper: 'Use ele/dele',
    shortLabel: 'Ele',
    pronoun: 'ele',
    phrase: 'pra ele',
  },
  {
    id: 'neutral',
    label: 'Neutro',
    helper: 'Evita ele/ela',
    shortLabel: 'Neutro',
    pronoun: '',
    phrase: '',
  },
];

function normalizeTargetGender(targetGender) {
  const value = String(targetGender || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (['man', 'male', 'homem', 'menino', 'ele', 'masculino'].includes(value)) {
    return 'man';
  }

  if (['woman', 'female', 'mulher', 'menina', 'ela', 'feminino'].includes(value)) {
    return 'woman';
  }

  return 'neutral';
}

function getTargetOption(targetGender) {
  const normalized = normalizeTargetGender(targetGender);
  return TARGET_GENDER_OPTIONS.find((item) => item.id === normalized) || TARGET_GENDER_OPTIONS[2];
}

function getTargetPronoun(targetGender) {
  return getTargetOption(targetGender).pronoun;
}

function buildTargetPrompt(targetGender, templates) {
  const target = getTargetOption(targetGender);

  if (!target.pronoun) {
    return templates.neutral;
  }

  return typeof templates.withTarget === 'function'
    ? templates.withTarget(target)
    : templates.withTarget;
}


const RELATIONSHIP_TYPE_OPTIONS = [
  { id: 'unknown', label: 'Não definido', shortLabel: 'Relação', helper: 'Tom neutro' },
  { id: 'paquera', label: 'Paquera', shortLabel: 'Paquera', helper: 'Conhecendo' },
  { id: 'ficante', label: 'Ficante', shortLabel: 'Ficante', helper: 'Já tem clima' },
  { id: 'namoro', label: 'Namoro', shortLabel: 'Namoro', helper: 'Mais cuidado' },
  { id: 'ex', label: 'Ex', shortLabel: 'Ex', helper: 'Sem impulso' },
  { id: 'amizade', label: 'Amizade', shortLabel: 'Amizade', helper: 'Leve' },
  { id: 'outro', label: 'Outro', shortLabel: 'Outro', helper: 'Personalizado' },
];

function normalizeRelationshipType(value) {
  const text = String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (['paquera', 'crush', 'interesse'].includes(text)) return 'paquera';
  if (['ficante', 'ficando', 'ficar'].includes(text)) return 'ficante';
  if (['namoro', 'namorado', 'namorada', 'relacionamento'].includes(text)) return 'namoro';
  if (['ex', 'ex namorado', 'ex namorada', 'ex-namorado', 'ex-namorada'].includes(text)) return 'ex';
  if (['amizade', 'amigo', 'amiga'].includes(text)) return 'amizade';
  if (['outro', 'outra', 'other'].includes(text)) return 'outro';
  return 'unknown';
}

function getRelationshipOption(value) {
  const normalized = normalizeRelationshipType(value);
  return RELATIONSHIP_TYPE_OPTIONS.find((item) => item.id === normalized) || RELATIONSHIP_TYPE_OPTIONS[0];
}

function RelationshipTypeSelectorSheet({ open, value, onChange, onClose }) {
  if (!open || typeof document === 'undefined') return null;

  const normalized = normalizeRelationshipType(value);

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="relationship-backdrop"
        className="fixed inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        style={{
          zIndex: 88,
          background: 'rgba(0,0,0,0.46)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
      />

      <motion.div
        key="relationship-sheet"
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ duration: 0.23, ease: [0.22, 1, 0.36, 1] }}
        className="fixed left-0 right-0 px-4"
        onClick={(event) => event.stopPropagation()}
        style={{
          bottom: 0,
          zIndex: 89,
          paddingBottom: 'calc(14px + var(--emy-safe-bottom))',
        }}
      >
        <div
          className="mx-auto w-full max-w-[430px] rounded-[28px] overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(22,25,34,0.98), rgba(10,12,17,0.98))',
            border: '1px solid rgba(255,255,255,0.075)',
            boxShadow: '0 -18px 58px rgba(0,0,0,0.62), 0 0 24px rgba(122,62,255,0.050)',
            backdropFilter: 'blur(22px)',
            WebkitBackdropFilter: 'blur(22px)',
          }}
        >
          <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-black tracking-[-0.02em]" style={{ color: '#F5F7FB' }}>
                Que tipo de relação é?
              </p>
              <p className="mt-1 text-[11.5px] leading-snug" style={{ color: '#8E95A8' }}>
                Isso muda o tom da Emy só nesta conversa.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                background: 'rgba(255,255,255,0.040)',
                border: '1px solid rgba(255,255,255,0.060)',
                color: '#8E95A8',
              }}
              aria-label="Fechar escolha de relação"
            >
              <X size={15} strokeWidth={2.1} />
            </button>
          </div>

          <div className="px-3 pb-3 grid grid-cols-2 gap-2">
            {RELATIONSHIP_TYPE_OPTIONS.map((option) => {
              const isActive = normalized === option.id;

              return (
                <motion.button
                  key={option.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    onChange?.(option.id);
                    onClose?.();
                  }}
                  className="h-[58px] rounded-[19px] flex items-center gap-2.5 px-3 text-left"
                  style={{
                    background: isActive
                      ? 'rgba(212,175,55,0.085)'
                      : 'rgba(255,255,255,0.028)',
                    border: isActive
                      ? '1px solid rgba(212,175,55,0.18)'
                      : '1px solid rgba(255,255,255,0.052)',
                    color: isActive ? '#D4AF37' : '#DDE1EA',
                  }}
                >
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{
                      background: isActive ? 'rgba(212,175,55,0.12)' : 'rgba(255,255,255,0.030)',
                      border: isActive
                        ? '1px solid rgba(212,175,55,0.20)'
                        : '1px solid rgba(255,255,255,0.050)',
                    }}
                  >
                    {isActive ? (
                      <Check size={13} strokeWidth={2.2} />
                    ) : (
                      <Heart size={13} strokeWidth={2.1} />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-black leading-tight truncate">
                      {option.label}
                    </span>
                    <span className="block mt-0.5 text-[9.5px] font-semibold leading-tight truncate" style={{ color: '#737B8D' }}>
                      {option.helper}
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}


function TargetGenderSelectorSheet({ open, value, onChange, onClose }) {
  if (!open || typeof document === 'undefined') return null;

  const normalized = normalizeTargetGender(value);

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="target-backdrop"
        className="fixed inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        style={{
          zIndex: 86,
          background: 'rgba(0,0,0,0.46)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
      />

      <motion.div
        key="target-sheet"
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ duration: 0.23, ease: [0.22, 1, 0.36, 1] }}
        className="fixed left-0 right-0 px-4"
        onClick={(event) => event.stopPropagation()}
        style={{
          bottom: 0,
          zIndex: 87,
          paddingBottom: 'calc(14px + var(--emy-safe-bottom))',
        }}
      >
        <div
          className="mx-auto w-full max-w-[420px] rounded-[28px] overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(22,25,34,0.98), rgba(10,12,17,0.98))',
            border: '1px solid rgba(255,255,255,0.075)',
            boxShadow: '0 -18px 58px rgba(0,0,0,0.62), 0 0 24px rgba(122,62,255,0.050)',
            backdropFilter: 'blur(22px)',
            WebkitBackdropFilter: 'blur(22px)',
          }}
        >
          <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-black tracking-[-0.02em]" style={{ color: '#F5F7FB' }}>
                Pra quem é essa conversa?
              </p>
              <p className="mt-1 text-[11.5px] leading-snug" style={{ color: '#8E95A8' }}>
                Isso vale só para esta conversa e ajuda a Emy não errar ele/ela.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                background: 'rgba(255,255,255,0.040)',
                border: '1px solid rgba(255,255,255,0.060)',
                color: '#8E95A8',
              }}
              aria-label="Fechar escolha de pessoa"
            >
              <X size={15} strokeWidth={2.1} />
            </button>
          </div>

          <div className="px-3 pb-3 grid grid-cols-3 gap-2">
            {TARGET_GENDER_OPTIONS.map((option) => {
              const isActive = normalized === option.id;

              return (
                <motion.button
                  key={option.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    onChange?.(option.id);
                    onClose?.();
                  }}
                  className="h-[76px] rounded-[22px] flex flex-col items-center justify-center gap-1.5"
                  style={{
                    background: isActive
                      ? 'rgba(122,62,255,0.105)'
                      : 'rgba(255,255,255,0.028)',
                    border: isActive
                      ? '1px solid rgba(167,139,250,0.20)'
                      : '1px solid rgba(255,255,255,0.052)',
                    color: isActive ? '#C4B5FD' : '#DDE1EA',
                  }}
                >
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center"
                    style={{
                      background: isActive ? 'rgba(122,62,255,0.16)' : 'rgba(255,255,255,0.030)',
                      border: isActive
                        ? '1px solid rgba(167,139,250,0.22)'
                        : '1px solid rgba(255,255,255,0.050)',
                    }}
                  >
                    {isActive ? (
                      <Check size={13} strokeWidth={2.2} />
                    ) : (
                      <UserRound size={13} strokeWidth={2.1} />
                    )}
                  </span>

                  <span className="text-[12px] font-black leading-none">
                    {option.label}
                  </span>
                  <span className="text-[9.5px] font-semibold leading-none" style={{ color: '#737B8D' }}>
                    {option.helper}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

// Seletor de memória reutilizável — mesmo visual do AdaptiveSparksEmptyState
function normalizeSparksMemoryItem(memory) {
  if (!memory) return null;

  if (typeof memory === 'string') {
    const text = memory.trim();
    if (!text) return null;
    return {
      id: text,
      label: text.length > 38 ? `${text.slice(0, 35).trim()}…` : text,
      text,
    };
  }

  const rawText = String(
    memory.text ||
      memory.content ||
      memory.memoryText ||
      memory.memory_text ||
      memory.baseMemoryText ||
      memory.label ||
      memory.title ||
      memory.name ||
      ''
  ).trim();

  const rawLabel = String(
    memory.label ||
      memory.title ||
      memory.name ||
      memory.memoryLabel ||
      memory.memoryTitle ||
      memory.memoryName ||
      memory.memory_text ||
      memory.content ||
      memory.text ||
      rawText
  ).trim();

  const labelSource = rawLabel || rawText;
  if (!labelSource) return null;

  return {
    id: memory.id || rawText || labelSource,
    label: labelSource.length > 38 ? `${labelSource.slice(0, 35).trim()}…` : labelSource,
    text: rawText || labelSource,
  };
}

// Seletor de memória em bottom sheet: não fica mais empurrando o rodapé.
function SparksMemorySelector({
  memories = [],
  selectedMemory,
  onSelect,
  onClose,
  title = 'Memória da Sparks',
  description = 'Escolha ou adicione um detalhe para guiar as proximas mensagens.',
}) {
  const [query, setQuery] = useState('');
  const [newMemoryText, setNewMemoryText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [errorText, setErrorText] = useState('');
  const memoryStore = /** @type {Partial<ReturnType<typeof import('../../hooks/useEmyMemories').useEmyMemories>>} */ (memories || []);
  const createMemoryAction = memoryStore.createMemory || memoryStore.create;
  const updateMemoryAction = memoryStore.updateMemory || memoryStore.update;
  const deleteMemoryAction = memoryStore.deleteMemory || memoryStore.remove;

  const normalizedMemories = useMemo(() => {
    const seen = new Set();
    const rawMemories = Array.isArray(memories)
      ? memories
      : Array.isArray(memories?.memories)
        ? memories.memories
        : [];

    return rawMemories
      .map(normalizeSparksMemoryItem)
      .filter(Boolean)
      .filter((item) => {
        const key = String(item.text || item.label || '').toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [memories]);

  const selected = normalizeSparksMemoryItem(selectedMemory);
  const selectedKey = String(selected?.text || selected?.label || '').toLowerCase();
  const cleanQuery = query.trim().toLowerCase();
  const selectedSavedMemory = normalizedMemories.find((memory) => {
    const memoryKey = String(memory.text || memory.label || '').toLowerCase();
    return selectedKey && memoryKey === selectedKey;
  });
  const hasSelected = Boolean(selectedKey);
  const isActiveMemorySaved = Boolean(selectedSavedMemory);

  const filteredMemories = useMemo(() => {
    if (!cleanQuery) return normalizedMemories;

    return normalizedMemories.filter((memory) => {
      const searchable = `${memory.label || ''} ${memory.text || ''}`.toLowerCase();
      return searchable.includes(cleanQuery);
    });
  }, [normalizedMemories, cleanQuery]);

  const canUsePortal = typeof document !== 'undefined';

  const selectMemory = (memory) => {
    setErrorText('');
    onSelect?.(memory);
  };

  const runMemoryAction = async (actionKey, action) => {
    if (busyAction) return;

    setBusyAction(actionKey);
    setErrorText('');

    try {
      await action();
    } catch (err) {
      setErrorText(err?.message || 'Nao consegui atualizar a memoria agora.');
    } finally {
      setBusyAction('');
    }
  };

  const handleAddMemory = () => {
    const text = newMemoryText.trim();
    if (!text) return;

    runMemoryAction('add', async () => {
      if (!createMemoryAction) throw new Error('O armazenamento de memória não está disponível.');
      const created = await createMemoryAction(text, { kind: 'fact' });

      selectMemory(normalizeSparksMemoryItem(created) || { id: text, label: text, text });
      setNewMemoryText('');
      setQuery('');
    });
  };

  const handleSaveActiveMemory = () => {
    const text = String(selected?.text || selected?.label || '').trim();
    if (!text || isActiveMemorySaved) return;

    runMemoryAction('save-active', async () => {
      if (!createMemoryAction) throw new Error('O armazenamento de memória não está disponível.');
      const created = await createMemoryAction(text, { kind: 'fact' });

      selectMemory(normalizeSparksMemoryItem(created) || { id: text, label: text, text });
    });
  };

  const handleStartEdit = (memory) => {
    setEditingId(memory.id);
    setEditingText(memory.text || memory.label || '');
    setQuery('');
    setErrorText('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingText('');
    setErrorText('');
  };

  const handleUpdateMemory = (memory) => {
    const text = editingText.trim();
    if (!text) return;

    runMemoryAction(`edit-${memory.id}`, async () => {
      if (!updateMemoryAction) throw new Error('O armazenamento de memória não está disponível.');
      const updated = await updateMemoryAction(memory.id, text);
      const normalized = normalizeSparksMemoryItem(updated) || { ...memory, label: text, text };
      const oldKey = String(memory.text || memory.label || '').toLowerCase();

      if (selectedKey === oldKey || String(selected?.id || '') === String(memory.id)) {
        selectMemory(normalized);
      }

      handleCancelEdit();
    });
  };

  const handleDeleteMemory = (memory) => {
    if (typeof window !== 'undefined') {
      const ok = window.confirm('Excluir esta memoria salva?');
      if (!ok) return;
    }

    runMemoryAction(`delete-${memory.id}`, async () => {
      if (!deleteMemoryAction) throw new Error('O armazenamento de memória não está disponível.');
      await deleteMemoryAction(memory.id);

      const memoryKey = String(memory.text || memory.label || '').toLowerCase();
      if (selectedKey === memoryKey || String(selected?.id || '') === String(memory.id)) {
        selectMemory(null);
      }

      if (editingId === memory.id) {
        handleCancelEdit();
      }
    });
  };

  if (!canUsePortal) return null;

  return createPortal(
    <>
      <motion.div
        key="sparks-memory-backdrop"
        className="fixed inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        style={{
          zIndex: 80,
          background: 'rgba(0,0,0,0.48)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
      />

      <motion.div
        key="sparks-memory-sheet"
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="fixed left-0 right-0 px-4"
        onClick={(e) => e.stopPropagation()}
        style={{
          bottom: 0,
          zIndex: 81,
          paddingBottom: 'calc(14px + var(--emy-safe-bottom))',
        }}
      >
        <div
          className="mx-auto flex w-full max-w-[460px] flex-col overflow-hidden rounded-t-[28px] rounded-b-[22px]"
          style={{
            maxHeight: 'min(82vh, 680px)',
            background:
              'linear-gradient(180deg, rgba(19,22,30,0.985), rgba(10,12,17,0.99))',
            border: '1px solid rgba(255,255,255,0.075)',
            boxShadow: '0 -20px 60px rgba(0,0,0,0.64), 0 0 24px rgba(122,62,255,0.06)',
            backdropFilter: 'blur(22px)',
            WebkitBackdropFilter: 'blur(22px)',
          }}
        >
          <div className="flex justify-center pt-2.5">
            <div
              className="h-1 w-10 rounded-full"
              style={{ background: 'rgba(255,255,255,0.12)' }}
            />
          </div>

          <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
            <div className="min-w-0">
              <p
                className="text-[15px] font-bold leading-tight"
                style={{ color: '#F5F7FB', letterSpacing: '-0.01em' }}
              >
                {title}
              </p>
              <p
                className="mt-1 text-[11px] leading-snug"
                style={{ color: '#8E95A8' }}
              >
                {description}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
              style={{
                background: 'rgba(255,255,255,0.045)',
                border: '1px solid rgba(255,255,255,0.07)',
              }}
              aria-label="Fechar memórias"
            >
              <X size={15} style={{ color: '#8E95A8' }} />
            </button>
          </div>

          <div style={{ height: 1, background: 'rgba(255,255,255,0.055)' }} />

          <div className="px-4 pt-4 pb-2">
            <div className="mb-4"><MemoryPolicyControls userId={memoryStore.ownerUserId} /></div>
            {memoryStore.error && <p role="alert" className="mb-3 text-xs text-rose-300">{memoryStore.error.message}</p>}
            <div className="flex flex-col gap-4">
              <section className="flex flex-col gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: '#777F92' }}>
                  Adicionar memoria
                </p>
                <div className="flex items-center gap-2">
                  <input
                    value={newMemoryText}
                    onChange={(e) => setNewMemoryText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddMemory();
                      }
                    }}
                    placeholder="Ex: Ela gosta de filmes classicos"
                    className="h-11 min-w-0 flex-1 rounded-[16px] px-3.5 text-[12px] outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.045)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      color: '#E8EAF0',
                      caretColor: '#D4AF37',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddMemory}
                    disabled={!newMemoryText.trim() || busyAction === 'add'}
                    className="h-11 rounded-[16px] px-3 text-[11px] font-black"
                    style={{
                      color: newMemoryText.trim() ? '#171204' : '#5A6070',
                      background: newMemoryText.trim()
                        ? 'linear-gradient(135deg, rgba(238,203,61,0.96), rgba(202,157,24,0.92))'
                        : 'rgba(255,255,255,0.045)',
                      border: newMemoryText.trim()
                        ? '1px solid rgba(255,236,142,0.24)'
                        : '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    Adicionar
                  </button>
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: '#777F92' }}>
                  Memoria ativa
                </p>
                <div
                  className="rounded-[18px] p-3"
                  style={{
                    background: hasSelected
                      ? 'linear-gradient(135deg, rgba(122,62,255,0.15), rgba(212,175,55,0.06))'
                      : 'rgba(255,255,255,0.026)',
                    border: hasSelected
                      ? '1px solid rgba(167,139,250,0.28)'
                      : '1px solid rgba(255,255,255,0.07)',
                    boxShadow: hasSelected ? '0 0 22px rgba(122,62,255,0.10)' : 'none',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full"
                      style={{
                        color: hasSelected ? '#D4AF37' : '#8E95A8',
                        background: hasSelected ? 'rgba(212,175,55,0.11)' : 'rgba(255,255,255,0.04)',
                        border: hasSelected
                          ? '1px solid rgba(212,175,55,0.18)'
                          : '1px solid rgba(255,255,255,0.06)',
                      }}
                    >
                      <Brain size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-black leading-snug" style={{ color: hasSelected ? '#F5F7FB' : '#8E95A8' }}>
                        {hasSelected ? selected.text || selected.label : 'Sem memoria'}
                      </p>
                      <p className="mt-1 text-[10.5px] leading-snug" style={{ color: '#747D91' }}>
                        {hasSelected
                          ? 'Esse detalhe guia as proximas respostas desta conversa.'
                          : 'As proximas respostas nao usarao uma memoria especifica.'}
                      </p>
                    </div>
                  </div>

                  {hasSelected && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {isActiveMemorySaved && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(selectedSavedMemory)}
                          className="h-8 rounded-full px-3 text-[10.5px] font-bold"
                          style={{
                            color: '#C4B5FD',
                            background: 'rgba(122,62,255,0.08)',
                            border: '1px solid rgba(167,139,250,0.16)',
                          }}
                        >
                          Editar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => selectMemory(null)}
                        className="h-8 rounded-full px-3 text-[10.5px] font-bold"
                        style={{
                          color: '#D8DCE8',
                          background: 'rgba(255,255,255,0.045)',
                          border: '1px solid rgba(255,255,255,0.08)',
                        }}
                      >
                        Remover da conversa
                      </button>
                      {!isActiveMemorySaved && (
                        <button
                          type="button"
                          onClick={handleSaveActiveMemory}
                          disabled={busyAction === 'save-active'}
                          className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[10.5px] font-bold"
                          style={{
                            color: '#D4AF37',
                            background: 'rgba(212,175,55,0.09)',
                            border: '1px solid rgba(212,175,55,0.18)',
                          }}
                        >
                          <BookmarkPlus size={12} />
                          Salvar nas memorias
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>

          <div className="px-4 pt-3 pb-2" data-memory-manager-placeholder="legacy-search">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar memoria salva..."
              className="h-10 w-full rounded-full px-4 text-[12px] outline-none"
              style={{
                background: 'rgba(255,255,255,0.045)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#E8EAF0',
                caretColor: hasSelected ? '#D4AF37' : '#A78BFA',
              }}
            />
          </div>

          <div className="px-4 pb-2">
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: '#777F92' }}>
              Sem memoria
            </p>
            <button
              type="button"
              onClick={() => selectMemory(null)}
              className="flex w-full items-center gap-3 rounded-[16px] px-3 py-3 text-left"
              style={{
                background: !hasSelected
                  ? 'rgba(122,62,255,0.10)'
                  : 'rgba(255,255,255,0.026)',
                border: !hasSelected
                  ? '1px solid rgba(167,139,250,0.24)'
                  : '1px solid rgba(255,255,255,0.07)',
              }}
            >
              <span
                className="h-2 w-2 flex-shrink-0 rounded-full"
                style={{ background: !hasSelected ? '#A78BFA' : 'rgba(160,165,180,0.42)' }}
              />
              <span
                className="flex-1 text-[12px] font-bold"
                style={{ color: !hasSelected ? '#C4B5FD' : 'rgba(235,237,245,0.76)' }}
              >
                Usar sem memoria nesta conversa
              </span>
              {!hasSelected && <Check size={14} style={{ color: '#A78BFA' }} />}
            </button>
          </div>

          <div className="flex items-center justify-between px-4 pb-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: '#777F92' }}>
              Memórias salvas
            </p>
            <p className="text-[9.5px] font-semibold" style={{ color: 'rgba(212,175,55,0.62)' }}>
              {filteredMemories.length}/{normalizedMemories.length}
            </p>
          </div>

          <div
            className="flex-1 overflow-y-auto hide-scrollbar px-4 pb-4"
            style={{ minHeight: 0 }}
          >
            <div className="flex flex-col gap-2">
              {filteredMemories.length > 0 ? (
                filteredMemories.map((memory, i) => {
                  const memoryKey = String(memory.text || memory.label || '').toLowerCase();
                  const isSelected = hasSelected && selectedKey === memoryKey;
                  const isEditing = String(editingId || '') === String(memory.id);

                  return (
                    <div
                      key={`${memoryKey}-${i}`}
                      className="rounded-[16px] px-3 py-3"
                      style={{
                        background: isSelected
                          ? 'rgba(33,29,18,0.88)'
                          : 'rgba(255,255,255,0.026)',
                        border: isSelected
                          ? '1px solid rgba(212,175,55,0.28)'
                          : '1px solid rgba(255,255,255,0.07)',
                      }}
                    >
                      {isEditing ? (
                        <div className="flex flex-col gap-2">
                          <input
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleUpdateMemory(memory);
                              }
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                handleCancelEdit();
                              }
                            }}
                            className="h-10 w-full rounded-[14px] px-3 text-[12px] outline-none"
                            style={{
                              background: 'rgba(255,255,255,0.045)',
                              border: '1px solid rgba(167,139,250,0.18)',
                              color: '#E8EAF0',
                              caretColor: '#D4AF37',
                            }}
                            autoFocus
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateMemory(memory)}
                              disabled={!editingText.trim() || busyAction === `edit-${memory.id}`}
                              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full text-[10.5px] font-bold"
                              style={{
                                color: '#171204',
                                background: 'linear-gradient(135deg, rgba(238,203,61,0.96), rgba(202,157,24,0.92))',
                                border: '1px solid rgba(255,236,142,0.24)',
                              }}
                            >
                              <Save size={12} />
                              Salvar
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="h-8 flex-1 rounded-full text-[10.5px] font-bold"
                              style={{
                                color: '#D8DCE8',
                                background: 'rgba(255,255,255,0.045)',
                                border: '1px solid rgba(255,255,255,0.08)',
                              }}
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start gap-3">
                            <span
                              className="mt-1 h-2 w-2 flex-shrink-0 rounded-full"
                              style={{ background: isSelected ? '#D4AF37' : 'rgba(160,165,180,0.42)' }}
                            />
                            <div className="min-w-0 flex-1">
                              <p
                                className="truncate text-[12px] font-bold"
                                style={{ color: isSelected ? '#D4AF37' : 'rgba(235,237,245,0.86)' }}
                              >
                                {memory.label}
                              </p>
                              <p className="mt-1 truncate text-[10.5px]" style={{ color: '#687086' }}>
                                {memory.text}
                              </p>
                            </div>
                            {isSelected && <Check size={14} style={{ color: '#D4AF37' }} />}
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => selectMemory(memory)}
                              className="h-8 rounded-full px-3 text-[10.5px] font-bold"
                              style={{
                                color: '#D4AF37',
                                background: 'rgba(212,175,55,0.09)',
                                border: '1px solid rgba(212,175,55,0.18)',
                              }}
                            >
                              Usar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(memory)}
                              className="h-8 rounded-full px-3 text-[10.5px] font-bold"
                              style={{
                                color: '#C4B5FD',
                                background: 'rgba(122,62,255,0.08)',
                                border: '1px solid rgba(167,139,250,0.16)',
                              }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMemory(memory)}
                              disabled={busyAction === `delete-${memory.id}`}
                              className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[10.5px] font-bold"
                              style={{
                                color: '#FCA5A5',
                                background: 'rgba(239,68,68,0.07)',
                                border: '1px solid rgba(239,68,68,0.16)',
                              }}
                            >
                              <Trash2 size={12} />
                              Excluir
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              ) : (
                <div
                  className="rounded-[16px] px-4 py-5 text-center"
                  style={{
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid rgba(255,255,255,0.07)',
                  }}
                >
                  <p className="text-[12px] font-bold" style={{ color: '#D8DCE8' }}>
                    {cleanQuery ? 'Nenhuma memoria encontrada' : 'Nenhuma memoria salva ainda'}
                  </p>
                  <p className="text-[11px] mt-1" style={{ color: '#687086' }}>
                    {cleanQuery
                      ? 'Tente buscar por outro detalhe.'
                      : 'Adicione detalhes que a Emy deve lembrar nas proximas respostas.'}
                  </p>
                </div>
              )}
            </div>

            {errorText && (
              <p
                className="mt-3 rounded-[14px] px-3 py-2 text-[11px] font-semibold"
                style={{
                  color: '#FCA5A5',
                  background: 'rgba(239,68,68,0.07)',
                  border: '1px solid rgba(239,68,68,0.14)',
                }}
              >
                {errorText}
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </>,
    document.body
  );
}


const SPARKS_QUICK_STORAGE_KEY = 'emy_sparks_bottom_quick_ids_v2';
const DEFAULT_SPARKS_QUICK_IDS = ['puxar_assunto', 'continuar', 'flertar', 'convidar'];

function readSavedQuickIds(availableIds) {
  try {
    const raw = localStorage.getItem(SPARKS_QUICK_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;

    if (!Array.isArray(parsed)) return DEFAULT_SPARKS_QUICK_IDS;

    const cleaned = parsed
      .map(String)
      .filter((id, index, list) => availableIds.includes(id) && list.indexOf(id) === index)
      .slice(0, 4);

    return cleaned.length ? cleaned : DEFAULT_SPARKS_QUICK_IDS;
  } catch {
    return DEFAULT_SPARKS_QUICK_IDS;
  }
}

function saveQuickIds(ids) {
  try {
    localStorage.setItem(SPARKS_QUICK_STORAGE_KEY, JSON.stringify(ids));
  } catch {}
}

function QuickActionsEditorSheet({ open, actions = [], selectedIds = [], onChange, onClose }) {
  if (!open || typeof document === 'undefined') return null;

  const selectedSet = new Set(selectedIds);

  const handleToggle = (id) => {
    const safeId = String(id || '');
    if (!safeId) return;

    if (selectedSet.has(safeId)) {
      const next = selectedIds.filter((item) => item !== safeId);

      if (next.length === 0) return;
      onChange?.(next);
      return;
    }

    if (selectedIds.length >= 4) {
      onChange?.([...selectedIds.slice(1), safeId]);
      return;
    }

    onChange?.([...selectedIds, safeId]);
  };

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="quick-editor-backdrop"
        className="fixed inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          zIndex: 82,
          background: 'rgba(0,0,0,0.50)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
        }}
      />

      <motion.div
        key="quick-editor-sheet"
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="fixed left-0 right-0 px-4"
        onClick={(event) => event.stopPropagation()}
        style={{
          bottom: 0,
          zIndex: 83,
          paddingBottom: 'calc(14px + var(--emy-safe-bottom))',
        }}
      >
        <div
          className="mx-auto flex w-full max-w-[460px] flex-col overflow-hidden rounded-t-[28px] rounded-b-[22px]"
          style={{
            maxHeight: 'min(72vh, 560px)',
            background:
              'radial-gradient(circle at 50% -10%, rgba(122,62,255,0.12), transparent 38%), linear-gradient(180deg, rgba(19,22,30,0.985), rgba(10,12,17,0.99))',
            border: '1px solid rgba(255,255,255,0.075)',
            boxShadow: '0 -20px 60px rgba(0,0,0,0.64), 0 0 24px rgba(122,62,255,0.06)',
            backdropFilter: 'blur(22px)',
            WebkitBackdropFilter: 'blur(22px)',
          }}
        >
          <div className="flex justify-center pt-2.5">
            <div
              className="h-1 w-10 rounded-full"
              style={{ background: 'rgba(255,255,255,0.12)' }}
            />
          </div>

          <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
            <div className="min-w-0">
              <p
                className="text-[15px] font-bold leading-tight"
                style={{ color: '#F5F7FB', letterSpacing: '-0.01em' }}
              >
                Editar ações rápidas
              </p>
              <p
                className="mt-1 text-[11px] leading-snug"
                style={{ color: '#8E95A8' }}
              >
                Escolha até 4 botões para aparecerem no rodapé da Sparks.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
              style={{
                background: 'rgba(255,255,255,0.045)',
                border: '1px solid rgba(255,255,255,0.07)',
              }}
              aria-label="Fechar edição"
            >
              <X size={15} style={{ color: '#8E95A8' }} />
            </button>
          </div>

          <div style={{ height: 1, background: 'rgba(255,255,255,0.055)' }} />

          <div className="flex-1 overflow-y-auto hide-scrollbar px-4 py-4" style={{ minHeight: 0 }}>
            <div className="grid grid-cols-2 gap-2">
              {actions.map((action) => {
                const selected = selectedSet.has(action.id);

                return (
                  <motion.button
                    key={action.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleToggle(action.id)}
                    className="rounded-[18px] px-3 py-3 text-left"
                    style={{
                      background: selected
                        ? 'linear-gradient(135deg, rgba(122,62,255,0.13), rgba(21,24,33,0.76))'
                        : 'rgba(255,255,255,0.026)',
                      border: selected
                        ? '1px solid rgba(167,139,250,0.23)'
                        : '1px solid rgba(255,255,255,0.060)',
                      color: selected ? '#EDE9FE' : '#D8DCE8',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-5 w-5 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{
                          background: selected ? 'rgba(122,62,255,0.18)' : 'rgba(255,255,255,0.035)',
                          border: selected
                            ? '1px solid rgba(167,139,250,0.24)'
                            : '1px solid rgba(255,255,255,0.065)',
                        }}
                      >
                        {selected && <Check size={12} strokeWidth={2.2} style={{ color: '#C4B5FD' }} />}
                      </span>

                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-bold leading-tight truncate">
                          {action.label}
                        </span>
                        <span className="mt-1 block text-[10px] leading-tight truncate" style={{ color: '#737B8D' }}>
                          {action.subtitle}
                        </span>
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="px-4 pb-4">
            <button
              type="button"
              onClick={onClose}
              className="h-11 w-full rounded-full text-[13px] font-bold"
              style={{
                background: 'rgba(122,62,255,0.14)',
                border: '1px solid rgba(167,139,250,0.18)',
                color: '#C4B5FD',
              }}
            >
              Confirmar
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

function SparksBar({
  disabled,
  onActiveChange,
  onSend,
  onSparksQuickAction,
  hideQuickActions = false,
  fileRef,
  cameraRef,
  hasSparksMemory = false,
  memories = [],
  selectedMemory = null,
  onSelectMemory,
  targetGender = 'neutral',
  onTargetGenderChange,
  relationshipType = 'unknown',
  onRelationshipTypeChange,
  onEditActions,
  onOpenText,
  onStartVoiceCall = null,
}) {
  const [textOpen, setTextOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [quickEditorOpen, setQuickEditorOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [relationshipOpen, setRelationshipOpen] = useState(false);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef(null);
  const isMobile = useIsMobile() || getIsMobileViewport();

  const targetOption = getTargetOption(targetGender);
  const relationshipOption = getRelationshipOption(relationshipType);

  const allQuickActions = useMemo(
    () => [
      {
        id: 'puxar_assunto',
        label: 'Começar',
        subtitle: 'Puxar assunto',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá ideias para puxar assunto de um jeito natural.',
          withTarget: (target) => `Me dá ideias para puxar assunto com ${target.pronoun} de um jeito natural.`,
        }),
      },
      {
        id: 'continuar',
        label: 'Continuar',
        subtitle: 'Manter o papo',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me ajuda a continuar essa conversa de forma natural.',
          withTarget: (target) => `Me ajuda a continuar a conversa com ${target.pronoun} de forma natural.`,
        }),
      },
      {
        id: 'flertar',
        label: 'Flertar',
        subtitle: 'Leve e sutil',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá mensagens para flertar de forma leve e sem forçar.',
          withTarget: (target) => `Me dá mensagens para flertar com ${target.pronoun} de forma leve e sem forçar.`,
        }),
      },
      {
        id: 'convidar',
        label: 'Convidar',
        subtitle: 'Chamar pra sair',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá formas naturais de chamar pra sair, sem pressão.',
          withTarget: (target) => `Me dá formas naturais de chamar ${target.pronoun} pra sair, sem pressão.`,
        }),
      },
      {
        id: 'responder',
        label: 'Responder',
        subtitle: 'Mensagem pronta',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me ajuda a responder de um jeito natural e interessante.',
          withTarget: (target) => `Me ajuda a responder ${target.pronoun} de um jeito natural e interessante.`,
        }),
      },
      {
        id: 'reacender',
        label: 'Reacender',
        subtitle: 'Voltar ao papo',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá mensagens para reacender a conversa sem parecer forçado.',
          withTarget: (target) => `Me dá mensagens para reacender uma conversa com ${target.pronoun} sem parecer forçado.`,
        }),
      },
      {
        id: 'mudar_assunto',
        label: 'Mudar assunto',
        subtitle: 'Virar o tema',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá formas naturais de mudar de assunto.',
          withTarget: (target) => `Me dá formas naturais de mudar de assunto com ${target.pronoun}.`,
        }),
      },
      {
        id: 'bom_dia',
        label: 'Bom dia',
        subtitle: 'Leve e bonito',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá mensagens de bom dia bonitas e naturais, sem exagerar.',
          withTarget: (target) => `Me dá mensagens de bom dia pra ${target.pronoun}, bonitas e naturais, sem exagerar.`,
        }),
      },
      {
        id: 'elogiar',
        label: 'Elogiar',
        subtitle: 'Sem forçar',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá elogios naturais, sem parecer exagerado.',
          withTarget: (target) => `Me dá elogios naturais pra ${target.pronoun}, sem parecer exagerado.`,
        }),
      },
      {
        id: 'pos_encontro',
        label: 'Pós-encontro',
        subtitle: 'Depois de sair',
        prompt: buildTargetPrompt(targetGender, {
          neutral: 'Me dá mensagens naturais para mandar depois de um encontro.',
          withTarget: (target) => `Me dá mensagens naturais para mandar depois de um encontro com ${target.pronoun}.`,
        }),
      },
    ],
    [targetGender]
  );

  const availableIds = useMemo(
    () => allQuickActions.map((action) => action.id),
    [allQuickActions]
  );

  const [visibleQuickIds, setVisibleQuickIds] = useState(() =>
    readSavedQuickIds(availableIds)
  );

  useEffect(() => {
    setVisibleQuickIds((current) => {
      const clean = current
        .filter((id, index, list) => availableIds.includes(id) && list.indexOf(id) === index)
        .slice(0, 4);

      return clean.length ? clean : DEFAULT_SPARKS_QUICK_IDS;
    });
  }, [availableIds]);

  useEffect(() => {
    saveQuickIds(visibleQuickIds);
  }, [visibleQuickIds]);

  const visibleQuickActions = useMemo(() => {
    const byId = allQuickActions.reduce((acc, action) => {
      acc[action.id] = action;
      return acc;
    }, {});

    return visibleQuickIds
      .map((id) => byId[id])
      .filter(Boolean)
      .slice(0, 4);
  }, [allQuickActions, visibleQuickIds]);

  const isActive = textOpen || memoryOpen || quickEditorOpen || targetOpen;

  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleMobileNavigationState = (event) => {
      if (!event.detail?.expanded) return;

      setPanelOpen(false);
      setMemoryOpen(false);
      setTargetOpen(false);
      setRelationshipOpen(false);
    };

    window.addEventListener('emy:top-navigation-state', handleMobileNavigationState);
    return () => window.removeEventListener('emy:top-navigation-state', handleMobileNavigationState);
  }, []);

  useEffect(() => {
    if (!textOpen) {
      setText('');
      setFocused(false);
    }
  }, [textOpen]);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;

    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
    el.style.overflowY = el.scrollHeight > 96 ? 'auto' : 'hidden';
  };

  useEffect(() => {
    adjustHeight();
  }, [text]);

  const hasText = text.trim().length > 0;
  const sparksInputExpanded = focused || hasText;
  const sparksInputWidth = isMobile
    ? (sparksInputExpanded ? '100%' : 'min(175px, calc(100% - 48px))')
    : (sparksInputExpanded ? 342 : 175);

  const closeAll = () => {
    setPanelOpen(false);
    setTextOpen(false);
    setMemoryOpen(false);
    setTargetOpen(false);
    setFocused(false);
  };

  const openTextInput = () => {
    closeMobileNavigationMenu();
    setPanelOpen(false);
    setMemoryOpen(false);
    setTargetOpen(false);
    setTextOpen(true);
  };

  const handleAttach = (id) => {
    setPanelOpen(false);

    if (id === 'camera') {
      setTimeout(() => cameraRef.current?.click(), 80);
      return;
    }

    setTimeout(() => fileRef.current?.click(), 80);
  };

  const handleMic = () => {
    setPanelOpen(false);
    setTextOpen(false);
    onOpenText?.();

    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('emy:start-mic'));
    }, 280);
  };

  const handleEditActions = () => {
    setPanelOpen(false);
    setQuickEditorOpen(true);
    onEditActions?.();
  };

  const handleSend = () => {
    if (!hasText || disabled) return;

    onSend?.(text.trim());
    setText('');
    setTextOpen(false);
  };

  const handleKeyDown = (e) => {
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !e.isComposing
    ) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickAction = (action) => {
    if (disabled || !action?.prompt) return;
    if (typeof onSparksQuickAction === 'function') {
      onSparksQuickAction(action);
      return;
    }

    onSend?.(action.prompt);
  };

  const toggleSparksPanel = () => {
    closeMobileNavigationMenu();
    setPanelOpen((value) => !value);
    setMemoryOpen(false);
    setTargetOpen(false);
  };

  const showShortcutChips = () => {
    setPanelOpen(false);
    setTextOpen(false);
    setMemoryOpen(false);
    setTargetOpen(false);
    setFocused(false);
  };

  const showQuickControls = !hideQuickActions;
  const compactQuickActions = showQuickControls ? visibleQuickActions.slice(0, 3) : [];
  const sparksAttachActions = [
    { id: 'shortcuts', label: 'Atalhos', icon: Sparkles, onClick: showShortcutChips, tone: 'purple' },
    ...(typeof onStartVoiceCall === 'function'
      ? [
          {
            id: 'voice_call',
            label: 'Conversa por voz',
            icon: PhoneCall,
            onClick: () => {
              closeAll();
              onStartVoiceCall();
            },
            tone: 'purple',
          },
        ]
      : []),
    { id: 'attach', label: 'Anexar', icon: FolderOpen, onClick: () => handleAttach('files') },
    { id: 'memory', label: 'Memória', icon: Brain, onClick: () => setMemoryOpen(true), tone: hasSparksMemory ? 'gold' : undefined },
  ];

  return (
    <div className="w-full" style={{ paddingBottom: 0 }}>
      <AnimatePresence>
        {hasSparksMemory && (
          <ActiveMemoryBadge
            visible
            onClick={() => setMemoryOpen((value) => !value)}
          />
        )}
      </AnimatePresence>

      <div className="relative">
      <AnimatePresence initial={false}>
        {!textOpen && (
          <motion.div
            key="sparks-closed"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className="ml-[58px] mr-3 flex w-auto max-w-none items-center justify-end gap-2 px-0 pt-2 pr-[48px] sm:mx-auto sm:w-[calc(100%-170px)] sm:max-w-[390px] sm:translate-x-[18px]"
              style={{
                minHeight: 44,
              }}
            >
              {showQuickControls && (
                <motion.div
                  key="sparks-compact-shortcuts"
                  animate={{ opacity: disabled ? 0.7 : 1, x: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex min-w-0 flex-1 items-center gap-1.5"
                >
                  {compactQuickActions.map((action, index) => (
                      <motion.button
                        key={action.id}
                        animate={{ opacity: disabled ? 0.7 : 1, x: 0 }}
                        transition={{ delay: index * 0.035, duration: 0.2 }}
                        whileTap={!disabled ? { scale: 0.88 } : {}}
                        disabled={disabled}
                        onClick={() => handleQuickAction(action)}
                        className="flex min-w-0 flex-1 items-center justify-center rounded-full px-2 text-[11.5px] font-bold"
                        style={{
                          height: 44,
                          background: 'rgba(17,19,26,0.90)',
                          border: '1px solid rgba(160,165,180,0.095)',
                          color: '#F1F2F6',
                          boxShadow: '0 2px 16px rgba(0,0,0,0.26)',
                          backdropFilter: 'blur(20px)',
                          WebkitBackdropFilter: 'blur(20px)',
                        }}
                      >
                        <span className="min-w-0 truncate">{action.label}</span>
                      </motion.button>
                  ))}
                </motion.div>
              )}

              <motion.button
                whileTap={{ scale: 0.88 }}
                onClick={openTextInput}
                disabled={disabled}
                className="flex h-[40px] w-[40px] flex-shrink-0 items-center justify-center rounded-full"
                initial={{ width: 40, borderRadius: 999 }}
                animate={{ width: 40, borderRadius: 999, opacity: disabled ? 0.55 : 1 }}
                exit={{ width: 40, borderRadius: 999 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  background: 'rgba(17,19,26,0.90)',
                  border: '1px solid rgba(160,165,180,0.095)',
                  boxShadow: '0 2px 16px rgba(0,0,0,0.26)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                }}
                aria-label="Digitar mensagem"
                title="Digitar mensagem"
              >
                <Pencil size={17} strokeWidth={2.2} style={{ color: '#F5F7FB' }} />
              </motion.button>

              {false && (
                <motion.div
                  className="hidden min-h-[40px] flex-1 items-center gap-2 rounded-full px-3"
                  style={{
                    background: 'rgba(17,19,26,0.88)',
                    border: '1px solid rgba(160,165,180,0.095)',
                    boxShadow: '0 8px 22px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.035)',
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                    opacity: disabled ? 0.68 : 1,
                  }}
                >
                  <button
                    type="button"
                    onClick={openTextInput}
                    disabled={disabled}
                    className="min-w-0 flex-1 truncate bg-transparent text-left text-[13px] font-medium outline-none"
                    style={{ color: '#838B9C' }}
                    aria-label="Digitar mensagem"
                  >
                    Me conta...
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleMic();
                    }}
                    disabled={disabled}
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full"
                    style={{ background: 'transparent' }}
                    aria-label="Usar microfone"
                  >
                    <Mic size={18} strokeWidth={2.2} style={{ color: '#FFFFFF' }} />
                  </button>
                </motion.div>
              )}

              {false && !hideQuickActions && (
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  onClick={() => setMemoryOpen((value) => !value)}
                  disabled={disabled}
                  className="relative flex-shrink-0 w-[40px] h-[40px] rounded-full flex items-center justify-center overflow-hidden"
                  style={{
                    marginTop: 0,
                    background: hasSparksMemory
                      ? 'linear-gradient(180deg, rgba(44,38,24,0.82), rgba(18,20,28,0.72))'
                      : memoryOpen
                      ? 'linear-gradient(180deg, rgba(42,34,62,0.82), rgba(18,20,28,0.72))'
                      : 'linear-gradient(180deg, rgba(29,32,43,0.78), rgba(17,19,28,0.70))',
                    border: hasSparksMemory
                      ? '1px solid rgba(212,175,55,0.26)'
                      : memoryOpen
                      ? '1px solid rgba(167,139,250,0.22)'
                      : '1px solid rgba(255,255,255,0.095)',
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                    boxShadow: hasSparksMemory
                      ? '0 8px 22px rgba(0,0,0,0.24), 0 0 14px rgba(212,175,55,0.10)'
                      : memoryOpen
                      ? '0 8px 22px rgba(0,0,0,0.24), 0 0 14px rgba(122,62,255,0.09)'
                      : '0 8px 22px rgba(0,0,0,0.24), 0 0 14px rgba(122,62,255,0.045)',
                    opacity: disabled ? 0.68 : 1,
                  }}
                  aria-label={hasSparksMemory ? 'Memória ativa' : 'Memórias da Emy'}
                  title={hasSparksMemory ? 'Memória ativa' : 'Memórias da Emy'}
                >
                  <Brain
                    className="w-[16px] h-[16px]"
                    style={{
                      color: hasSparksMemory ? '#D4AF37' : memoryOpen ? '#A78BFA' : '#A0A6B0',
                    }}
                  />

                  {(hasSparksMemory || memoryOpen) && (
                    <span
                      className="absolute bottom-[5px] right-[5px] h-1.5 w-1.5 rounded-full"
                      style={{
                        background: hasSparksMemory ? '#D4AF37' : '#A78BFA',
                        boxShadow: hasSparksMemory
                          ? '0 0 7px rgba(212,175,55,0.55)'
                          : '0 0 7px rgba(167,139,250,0.50)',
                      }}
                    />
                  )}
                </motion.button>
              )}
            </div>
          </motion.div>
        )}

        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={toggleSparksPanel}
          disabled={disabled}
          className="absolute bottom-0 right-3 z-40 flex h-[40px] w-[40px] flex-shrink-0 items-center justify-center rounded-full sm:right-[-6px]"
          style={{
            background: panelOpen ? 'transparent' : CHAT_MENU_BUBBLE_BACKGROUND,
            border: panelOpen ? '1px solid transparent' : CHAT_MENU_BUBBLE_BORDER,
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            boxShadow: panelOpen ? 'none' : CHAT_MENU_BUBBLE_SHADOW,
            opacity: disabled ? 0.68 : 1,
            pointerEvents: panelOpen ? 'none' : 'auto',
            WebkitTapHighlightColor: 'transparent',
          }}
          aria-label={panelOpen ? 'Fechar ações' : 'Abrir ações'}
        >
          {!panelOpen && (
            <Plus
              className="w-[18px] h-[18px]"
              strokeWidth={2.45}
              style={{ color: disabled ? '#4B5563' : '#FFFFFF' }}
            />
          )}
        </motion.button>

        {panelOpen && (
          <motion.div
            key="sparks-actions-panel"
            initial={{ opacity: 0, y: 10, scaleY: 0.78 }}
            animate={{ opacity: 1, y: 0, scaleY: 1 }}
            exit={{ opacity: 0, y: 10, scaleY: 0.78 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-0 right-3 z-50 w-[40px] sm:right-[-6px]"
            style={{ transformOrigin: 'right bottom' }}
          >
            <div
              className="flex h-auto w-[40px] min-w-[40px] flex-col items-center gap-0.5 overflow-hidden rounded-full px-1 py-1.5"
              style={{
                background: CHAT_MENU_BUBBLE_BACKGROUND,
                border: CHAT_MENU_BUBBLE_BORDER,
                boxShadow: CHAT_MENU_BUBBLE_SHADOW,
                backdropFilter: 'blur(18px)',
                WebkitBackdropFilter: 'blur(18px)',
              }}
            >
                {sparksAttachActions.map((item, index) => {
                  const Icon = item.icon;

                  return (
                    <motion.button
                      key={item.id}
                      initial={{ opacity: 0, y: 10, scale: 0.88 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: 0.08 + index * 0.045,
                        duration: 0.2,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      onClick={() => {
                        setPanelOpen(false);
                        item.onClick();
                      }}
                      disabled={disabled}
                      className="flex h-[32px] w-[32px] items-center justify-center rounded-full focus:outline-none"
                      style={{
                        background: 'transparent',
                        color: '#F1F2F6',
                        opacity: disabled ? 0.45 : 1,
                        WebkitTapHighlightColor: 'transparent',
                      }}
                      aria-label={item.label}
                      title={item.label}
                    >
                      <Icon
                        size={18}
                        strokeWidth={2.1}
                        style={{
                          color: item.tone === 'gold'
                            ? '#D4AF37'
                            : item.tone === 'purple'
                            ? '#C4B5FD'
                          : '#A0A6B0',
                        }}
                      />
                    </motion.button>
                  );
                })}

                <motion.button
                  type="button"
                  key="close-sparks-actions-panel"
                  initial={{ opacity: 0, y: 10, scale: 0.88 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    delay: 0.08 + sparksAttachActions.length * 0.045,
                    duration: 0.2,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  onClick={() => setPanelOpen(false)}
              className="flex h-[32px] w-[32px] items-center justify-center rounded-full focus:outline-none"
                  style={{
                    background: 'transparent',
                    color: '#C4B5FD',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                  aria-label="Recolher ações"
                  title="Recolher ações"
                >
                  <Plus
                    className="h-[20px] w-[20px]"
                    strokeWidth={2.45}
                    style={{ color: '#C4B5FD', transform: 'rotate(45deg)' }}
                  />
                </motion.button>
            </div>
          </motion.div>
        )}

        {textOpen && (
          <motion.div
            key="sparks-text-open"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className="ml-[58px] mr-3 flex w-auto max-w-none items-center justify-end gap-2 px-0 pt-2 pr-[48px] sm:mx-auto sm:w-[calc(100%-170px)] sm:max-w-[390px] sm:translate-x-[18px]"
              style={{
                minHeight: 44,
              }}
            >
              <motion.div
                initial={{ width: 44, opacity: 0.94 }}
                animate={
                  focused
                    ? {
                        width: sparksInputWidth,
                        opacity: 1,
                        boxShadow:
                          '0 0 14px rgba(122,62,255,0.13), 0 6px 24px rgba(0,0,0,0.34)',
                      }
                    : {
                        width: sparksInputWidth,
                        opacity: 1,
                        boxShadow: '0 2px 16px rgba(0,0,0,0.26)',
                      }
                }
                exit={{ width: 44, opacity: 0.94 }}
                transition={{
                  width: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: 0.16 },
                  boxShadow: { duration: 0.22 },
                }}
                className="relative z-30 flex min-h-[44px] min-w-0 items-center gap-2 rounded-[24px] px-2.5"
                style={{
                  background: 'rgba(17,19,26,0.90)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  border: focused
                    ? '1px solid rgba(160,165,180,0.16)'
                    : '1px solid rgba(160,165,180,0.095)',
                  alignItems: 'center',
                  paddingTop: 6,
                  paddingBottom: 6,
                }}
              >
                <textarea
                  ref={textareaRef}
                  value={text}
                  onChange={(event) => {
                    setText(event.target.value);
                    requestAnimationFrame(adjustHeight);
                  }}
                  onKeyDown={handleKeyDown}
                  onFocus={() => {
                    closeMobileNavigationMenu();
                    setFocused(true);
                  }}
                  onBlur={() => setFocused(false)}
                  placeholder="Digite aqui..."
                  rows={1}
                  disabled={disabled}
                  className="flex-1 bg-transparent text-white text-[14px] placeholder:text-[#737B8D] resize-none outline-none self-center"
                  style={{
                    height: 22,
                    minHeight: 22,
                    maxHeight: 96,
                    overflowY: 'hidden',
                    lineHeight: '22px',
                    paddingTop: 0,
                    paddingBottom: 0,
                    display: 'block',
                    transform: 'translateY(-0.5px)',
                  }}
                />

                <div className="flex items-center justify-center flex-shrink-0">
                  <AnimatePresence mode="wait" initial={false}>
                    {hasText ? (
                      <motion.button
                        key="send"
                        initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        whileTap={{ scale: 0.82 }}
                        onClick={handleSend}
                        disabled={disabled}
                        className="w-[28px] h-[28px] rounded-full flex items-center justify-center flex-shrink-0"
                        style={{
                          background: 'linear-gradient(135deg, #7A3EFF, #4C1D95)',
                          boxShadow: '0 0 14px rgba(167,139,250,0.18)',
                        }}
                      >
                        <Send className="w-[12px] h-[12px] text-white" style={{ marginLeft: 1 }} />
                      </motion.button>
                    ) : (
                      <motion.button
                        key="mic"
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        whileTap={{ scale: 0.82 }}
                        onClick={handleMic}
                        disabled={disabled}
                        className="w-[28px] h-[28px] rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: 'transparent' }}
                        aria-label="Usar microfone"
                      >
                        <Mic className="w-[18px] h-[18px]" strokeWidth={2.45} style={{ color: '#FFFFFF' }} />
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>

      <AnimatePresence>
        {memoryOpen && (
          <SparksMemorySelector
            memories={memories}
            selectedMemory={selectedMemory}
            onSelect={(memory) => {
              onSelectMemory?.(memory);
              setMemoryOpen(false);
            }}
            onClose={() => setMemoryOpen(false)}
          />
        )}
      </AnimatePresence>

      <TargetGenderSelectorSheet
        key="sparks-target-selector"
        open={targetOpen}
        value={targetGender}
        onChange={onTargetGenderChange}
        onClose={() => setTargetOpen(false)}
      />

      <RelationshipTypeSelectorSheet
        key="sparks-relationship-selector"
        open={relationshipOpen}
        value={relationshipType}
        onChange={onRelationshipTypeChange}
        onClose={() => setRelationshipOpen(false)}
      />

      <QuickActionsEditorSheet
        open={quickEditorOpen}
        actions={allQuickActions}
        selectedIds={visibleQuickIds}
        onChange={setVisibleQuickIds}
        onClose={() => setQuickEditorOpen(false)}
      />

    </div>
  );
}


function SparksMemoryPanel({ hasSparksMemory, sparksMemory, onSparksMemoryChange, onClose }) {
  const [memoryText, setMemoryText] = useState(sparksMemory || '');

  useEffect(() => {
    setMemoryText(sparksMemory || '');
  }, [sparksMemory]);

  const handleSave = () => {
    onSparksMemoryChange?.(memoryText.trim());
    onClose?.();
  };

  const handleClear = () => {
    setMemoryText('');
    onSparksMemoryChange?.('');
    onClose?.();
  };

  return (
    <div className="px-4 pt-3 pb-2">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Brain size={14} style={{ color: hasSparksMemory ? '#D4AF37' : '#A78BFA' }} />
          <span className="text-[12px] font-semibold" style={{ color: hasSparksMemory ? '#D4AF37' : '#A78BFA' }}>
            Contexto da Sparks
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Fechar memória"
          className="w-6 h-6 rounded-full flex items-center justify-center"
          style={{ background: 'rgba(255,255,255,0.06)' }}
        >
          <X size={12} style={{ color: '#6B7280' }} />
        </button>
      </div>
      <textarea
        autoFocus
        value={memoryText}
        onChange={(e) => setMemoryText(e.target.value)}
        placeholder="Ex: ela é tímida, falamos há 3 dias, curtiu minha foto..."
        rows={3}
        className="w-full rounded-[12px] px-3 py-2.5 text-[13px] outline-none resize-none"
        style={{
          background: 'rgba(255,255,255,0.05)',
          border: hasSparksMemory ? '1px solid rgba(212,175,55,0.16)' : '1px solid rgba(122,62,255,0.09)',
          color: '#E8EAF0',
          caretColor: hasSparksMemory ? '#D4AF37' : '#A78BFA',
        }}
      />
      <div className="flex gap-2 mt-2.5">
        {memoryText.trim() && (
          <button
            onClick={handleClear}
            className="h-9 px-3.5 rounded-full text-[12px] font-medium flex-shrink-0"
            style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.18)', color: '#FCA5A5' }}
          >
            Apagar
          </button>
        )}
        <button
          onClick={handleSave}
          className="flex-1 h-9 rounded-full text-[13px] font-semibold"
          style={{
            background: memoryText.trim() ? (hasSparksMemory ? 'linear-gradient(135deg, rgba(212,175,55,0.22), rgba(212,175,55,0.10))' : 'rgba(122,62,255,0.12)') : 'rgba(255,255,255,0.05)',
            border: memoryText.trim() ? (hasSparksMemory ? '1px solid rgba(212,175,55,0.32)' : '1px solid rgba(167,139,250,0.18)') : '1px solid rgba(255,255,255,0.08)',
            color: memoryText.trim() ? (hasSparksMemory ? '#D4AF37' : '#C4B5FD') : '#7A8192',
          }}
        >
          {memoryText.trim() ? 'Salvar' : 'Fechar'}
        </button>
      </div>
    </div>
  );
}

function ActiveMemoryBadge({ visible, onClick }) {
  if (!visible) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 5, scale: 0.96 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto mb-1.5 flex w-full max-w-[520px] px-5 sm:px-6 lg:px-9"
    >
      <button
        type="button"
        onClick={onClick}
        className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold"
        style={{
          color: '#D4AF37',
          background: 'linear-gradient(180deg, rgba(44,38,24,0.72), rgba(18,20,28,0.66))',
          border: '1px solid rgba(212,175,55,0.22)',
          boxShadow: '0 8px 18px rgba(0,0,0,0.22), 0 0 12px rgba(212,175,55,0.08)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          cursor: 'pointer',
        }}
        aria-label="Abrir memórias"
      >
        <Brain size={12.5} strokeWidth={2.2} />
        <span className="truncate">Memória</span>
      </button>
    </motion.div>
  );
}

const ATTACH_OPTIONS = [
  { id: 'media', icon: FolderOpen, label: 'Anexar' },
];

function AttachPanel({
  onSelect,
  onClose,
  includeSparksHome = false,
  includeCamera = false,
  includeVoiceCall = false,
  hasSparksMemory = false,
}) {
  const isMobile = useIsMobile() || getIsMobileViewport();
  const useVerticalLayout = true;
  const options = [
    { id: 'memory', icon: Brain, label: 'Memória' },
    ...(includeSparksHome ? [{ id: 'sparks_home', icon: Sparkles, label: 'Atalhos' }] : []),
    ...(includeCamera ? [{ id: 'camera', icon: Camera, label: 'Câmera' }] : []),
    ...ATTACH_OPTIONS,
    ...(includeVoiceCall ? [{ id: 'voice_call', icon: PhoneCall, label: 'Conversa por voz' }] : []),
  ];

  return (
    <motion.div
      initial={useVerticalLayout ? { opacity: 0, y: 10, scaleY: 0.78 } : { opacity: 0, x: 8, scale: 0.94 }}
      animate={useVerticalLayout ? { opacity: 1, y: 0, scaleY: 1 } : { opacity: 1, x: 0, scale: 1 }}
      exit={useVerticalLayout ? { opacity: 0, y: 10, scaleY: 0.78 } : { opacity: 0, x: 6, scale: 0.96 }}
      transition={{ duration: useVerticalLayout ? 0.28 : 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={useVerticalLayout
        ? 'absolute bottom-0 right-0 z-40 w-auto flex-shrink-0'
        : 'absolute bottom-full left-0 z-50 mb-2 w-auto flex-shrink-0'
      }
      style={{
        background: 'transparent',
        border: 'none',
        boxShadow: 'none',
        transformOrigin: useVerticalLayout ? 'right bottom' : 'left bottom',
      }}
    >
      {useVerticalLayout ? (
        <div
          className="flex h-auto w-[40px] min-w-[40px] flex-col items-center gap-2"
          style={{
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
          }}
        >
          {options.map((opt, i) => {
            const isMemory = opt.id === 'memory';
            const isSparksHome = opt.id === 'sparks_home';
            const isVoiceCall = opt.id === 'voice_call';
            const isAccent = isMemory || isSparksHome || isVoiceCall;

            return (
              <motion.button
                key={opt.id}
                initial={{ opacity: 0, y: 10, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  delay: 0.08 + i * 0.045,
                  duration: 0.2,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onClick={() => onSelect(opt.id)}
                className="flex h-[40px] w-[40px] flex-shrink-0 items-center justify-center rounded-full focus:outline-none"
                style={{
                  background: CHAT_MENU_BUBBLE_BACKGROUND,
                  border: CHAT_MENU_BUBBLE_BORDER,
                  boxShadow: CHAT_MENU_BUBBLE_SHADOW,
                  color: '#F1F2F6',
                  backdropFilter: 'blur(18px)',
                  WebkitBackdropFilter: 'blur(18px)',
                  WebkitTapHighlightColor: 'transparent',
                }}
                aria-label={opt.label}
                title={opt.label}
              >
                <opt.icon
                  size={20}
                  strokeWidth={2.1}
                  className="flex-shrink-0"
                  style={{
                    color: isAccent && hasSparksMemory
                      ? '#D4AF37'
                      : isSparksHome || isVoiceCall
                      ? '#C4B5FD'
                      : '#A0A6B0',
                  }}
                />
              </motion.button>
            );
          })}
          <motion.button
            type="button"
            key="close-attach-panel"
            initial={{ opacity: 0, y: 10, scale: 0.88 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              delay: 0.08 + options.length * 0.045,
              duration: 0.2,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={onClose}
            className="flex h-[40px] w-[40px] flex-shrink-0 items-center justify-center rounded-full focus:outline-none"
            style={{
              background: CHAT_MENU_BUBBLE_BACKGROUND,
              border: CHAT_MENU_BUBBLE_BORDER,
              boxShadow: CHAT_MENU_BUBBLE_SHADOW,
              color: '#C4B5FD',
              backdropFilter: 'blur(18px)',
              WebkitBackdropFilter: 'blur(18px)',
              WebkitTapHighlightColor: 'transparent',
            }}
            aria-label="Recolher atalhos"
            title="Recolher atalhos"
          >
            <Plus
              className="h-[20px] w-[20px]"
              strokeWidth={2.45}
              style={{ color: '#C4B5FD', transform: 'rotate(45deg)' }}
            />
          </motion.button>
        </div>
      ) : (
        <div className="flex flex-row items-center gap-2">
          {options.map((opt, i) => {
            const isMemory = opt.id === 'memory';
            const isSparksHome = opt.id === 'sparks_home';
            const isVoiceCall = opt.id === 'voice_call';
            const isAccent = isMemory || isSparksHome || isVoiceCall;

            return (
              <motion.button
                key={opt.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: i * 0.035,
                  duration: 0.18,
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileTap={{ scale: 0.94 }}
                onClick={() => onSelect(opt.id)}
                className="h-11 w-11 flex flex-shrink-0 items-center justify-center rounded-full"
                style={{
                  background: isAccent
                    ? hasSparksMemory
                      ? 'linear-gradient(180deg, rgba(44,38,24,0.82), rgba(18,20,28,0.72))'
                      : isSparksHome
                      ? 'linear-gradient(180deg, rgba(42,34,62,0.82), rgba(18,20,28,0.72))'
                      : 'linear-gradient(180deg, rgba(29,32,43,0.82), rgba(17,19,28,0.72))'
                    : 'linear-gradient(180deg, rgba(29,32,43,0.78), rgba(17,19,28,0.70))',
                  border: isAccent
                    ? hasSparksMemory
                      ? '1px solid rgba(212,175,55,0.22)'
                      : isSparksHome
                      ? '1px solid rgba(167,139,250,0.16)'
                      : '1px solid rgba(255,255,255,0.095)'
                    : '1px solid rgba(255,255,255,0.095)',
                  boxShadow: isAccent && hasSparksMemory
                    ? '0 8px 22px rgba(0,0,0,0.24), 0 0 14px rgba(212,175,55,0.08)'
                    : '0 8px 22px rgba(0,0,0,0.24), 0 0 14px rgba(122,62,255,0.045), inset 0 1px 0 rgba(255,255,255,0.045)',
                  backdropFilter: 'blur(18px)',
                  WebkitBackdropFilter: 'blur(18px)',
                }}
                aria-label={opt.label}
                title={opt.label}
              >
                <opt.icon
                  size={18}
                  strokeWidth={2.1}
                  style={{
                    color: isAccent && hasSparksMemory
                      ? '#D4AF37'
                      : isSparksHome || isVoiceCall
                      ? '#C4B5FD'
                      : '#A0A6B0',
                  }}
                />
              </motion.button>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

function AttachedImagePreview({ file, onClear }) {
  const previewUrl = useMemo(() => {
    if (!file) return null;
    if (!file.type?.startsWith('image/')) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!file) return null;

  const isImage = file.type?.startsWith('image/');

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2 }}
      className="mb-2 flex items-center gap-2"
    >
      <div className="relative flex-shrink-0">
        {isImage && previewUrl ? (
          <img
            src={previewUrl}
            alt="anexo"
            className="w-16 h-16 rounded-xl object-cover"
            style={{ border: '1.5px solid rgba(167,139,250,0.24)' }}
          />
        ) : (
          <div
            className="w-16 h-16 rounded-xl flex items-center justify-center"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1.5px solid rgba(167,139,250,0.24)',
            }}
          >
            <FolderOpen size={22} style={{ color: '#C4B5FD' }} />
          </div>
        )}

        <button
          onClick={onClear}
          aria-label="Remover anexo"
          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center"
          style={{ backgroundColor: '#EF4444' }}
        >
          <X className="w-2.5 h-2.5 text-white" />
        </button>
      </div>

      <span className="text-[12px]" style={{ color: '#7A8192' }}>
        {isImage
          ? 'Imagem anexada — escreva uma mensagem ou envie direto'
          : 'Arquivo anexado — escreva uma mensagem ou envie direto'}
      </span>
    </motion.div>
  );
}

function NormalBar({
  onSend,
  disabled,
  disabledPlaceholder = 'Limite diario atingido',
  fileRef,
  cameraRef,
  autoFocus,
  initialAttachOpenKey,
  emyMode = 'sparks',
  isSparksSession,
  onBackToSparks,
  attachedImage,
  onClearImage,
  hasSparksMemory = false,
  memoryOpen = false,
  onToggleMemory,
  onFeatureAction,
  targetGender = 'neutral',
  onTargetGenderChange,
  relationshipType = 'unknown',
  onRelationshipTypeChange,
  pendingContextMode = false,
  pendingContextLabel = '',
  pendingContextPlaceholder = 'Digite o contexto para a Emy usar',
  onCancelPendingContext,
  restoreSparksOnCancelContext = true,
  isResponding = false,
  onCancelResponse,
  onStartVoiceCall = null,
  hideTextInput = false,
}) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [recording, setRecording] = useState(false);
  const [micNotice, setMicNotice] = useState('');
  const [micNoticeTone, setMicNoticeTone] = useState('error');
  const [attachOpen, setAttachOpen] = useState(false);
  const [attachInputExpandedLock, setAttachInputExpandedLock] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [relationshipOpen, setRelationshipOpen] = useState(false);
  const [textareaHeight, setTextareaHeight] = useState(22);

  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');
  const speechBaseTextRef = useRef('');
  const cancelSpeechRef = useRef(false);
  const pendingContextWasActiveRef = useRef(false);
  const voiceCallLongPressTimerRef = useRef(0);
  const voiceCallLongPressTriggeredRef = useRef(false);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 96;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
    setTextareaHeight(nextHeight);
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
      window.dispatchEvent(new CustomEvent('emy:input-resized'));
    });
  };

  const resetTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;

    el.style.height = '22px';
    el.style.overflowY = 'hidden';
    el.scrollTop = 0;
    setTextareaHeight(22);

    requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent('emy:input-resized'));
    });
  };

  useEffect(() => {
    if (!text) {
      resetTextareaHeight();
      return;
    }

    adjustTextareaHeight();
  }, [text]);

  const uploadingAudio = false;

  useEffect(() => {
    if (autoFocus) {
      setTimeout(() => textareaRef.current?.focus(), 80);
    }
  }, [autoFocus]);

  useEffect(() => {
    if (!pendingContextMode) {
      pendingContextWasActiveRef.current = false;
      return;
    }

    setAttachOpen(false);
    setAttachInputExpandedLock(false);
    setFocused(true);
    onClearImage?.();

    if (!pendingContextWasActiveRef.current) {
      setText('');
      resetTextareaHeight();
    }

    pendingContextWasActiveRef.current = true;
    setTimeout(() => textareaRef.current?.focus(), 80);
  }, [pendingContextMode, onClearImage]);

  useEffect(() => {
    if (!initialAttachOpenKey) return;

    setTimeout(() => {
      closeMobileNavigationMenu();
      setAttachInputExpandedLock(Boolean(text.trim() || attachedImage || pendingContextMode));
      setAttachOpen(true);
      textareaRef.current?.blur();
    }, 120);
  }, [initialAttachOpenKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleMobileNavigationState = (event) => {
      if (!event.detail?.expanded) return;

      setAttachOpen(false);
      setAttachInputExpandedLock(false);
      setTargetOpen(false);
      setRelationshipOpen(false);
      textareaRef.current?.blur();
    };

    window.addEventListener('emy:top-navigation-state', handleMobileNavigationState);
    return () => window.removeEventListener('emy:top-navigation-state', handleMobileNavigationState);
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}

      if (voiceCallLongPressTimerRef.current) {
        window.clearTimeout(voiceCallLongPressTimerRef.current);
        voiceCallLongPressTimerRef.current = 0;
      }
    };
  }, []);

  const handleTextareaFocus = () => {
    closeMobileNavigationMenu();
    setFocused(true);
    setAttachOpen(false);
    setAttachInputExpandedLock(false);
  };

  const showMicNotice = (message, tone = 'error') => {
    setMicNotice(message);
    setMicNoticeTone(tone);
  };

  const clearMicNoticeSoon = () => {
    window.setTimeout(() => {
      setMicNotice('');
      setMicNoticeTone('error');
    }, 4200);
  };

  const focusTextInput = () => {
    setFocused(true);
    setTimeout(() => textareaRef.current?.focus(), 80);
  };

  const blurTextInput = () => {
    setFocused(false);
    textareaRef.current?.blur();
  };

  const startRecording = async () => {
    setAttachOpen(false);
    setAttachInputExpandedLock(false);
    setMicNotice('');
    blurTextInput();
    const recognition = createRecordedMascotRecognition({
      transcribe: transcribeChatInputRecording,
      transcribeOnManualStop: true,
    });

    try {
      transcriptRef.current = '';
      speechBaseTextRef.current = text.trim();
      cancelSpeechRef.current = false;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        setMicNotice('');
        setRecording(true);
      };

      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const spoken = event.results[i][0]?.transcript || '';

          if (event.results[i].isFinal) finalText += spoken;
          else interimText += spoken;
        }

        const currentText = (finalText || interimText).trim();

        if (currentText) {
          transcriptRef.current = currentText;
          setText([speechBaseTextRef.current, currentText].filter(Boolean).join(' '));
        }
      };

      recognition.onerror = (event) => {
        setRecording(false);
        showMicNotice(getMicrophoneErrorMessage(event?.error));
        clearMicNoticeSoon();
      };

      recognition.onend = () => {
        setRecording(false);

        if (cancelSpeechRef.current) {
          setText(speechBaseTextRef.current);
        }

        transcriptRef.current = '';
        recognitionRef.current = null;
        focusTextInput();
      };

      await recognition.start();
    } catch (err) {
      setRecording(false);
      showMicNotice(getMicrophoneErrorMessage(err?.name || err?.message));
      focusTextInput();
      clearMicNoticeSoon();
    }
  };
  const stopRecording = () => {
    try {
      recognitionRef.current?.stop();
    } catch {}

    setRecording(false);
  };

  const cancelRecording = () => {
    cancelSpeechRef.current = true;
    transcriptRef.current = '';

    try {
      recognitionRef.current?.abort();
    } catch {}

    setText(speechBaseTextRef.current);
    setRecording(false);
  };

  const clearVoiceCallLongPress = () => {
    if (!voiceCallLongPressTimerRef.current) return;

    window.clearTimeout(voiceCallLongPressTimerRef.current);
    voiceCallLongPressTimerRef.current = 0;
  };

  const handleMicPointerDown = (event) => {
    if (
      !isMobile ||
      !onStartVoiceCall ||
      disabled ||
      uploadingAudio ||
      recording ||
      event.pointerType === 'mouse'
    ) {
      return;
    }

    voiceCallLongPressTriggeredRef.current = false;
    clearVoiceCallLongPress();
    voiceCallLongPressTimerRef.current = window.setTimeout(() => {
      voiceCallLongPressTimerRef.current = 0;
      voiceCallLongPressTriggeredRef.current = true;
      setAttachOpen(false);
      setAttachInputExpandedLock(false);
      blurTextInput();
      onStartVoiceCall();
    }, 540);
  };

  const handleMicClick = () => {
    if (disabled || uploadingAudio) return;

    if (voiceCallLongPressTriggeredRef.current) {
      voiceCallLongPressTriggeredRef.current = false;
      return;
    }

    setAttachOpen(false);
    setAttachInputExpandedLock(false);

    if (recording) stopRecording();
    else startRecording();
  };

  useEffect(() => {
    const handleStartMic = () => {
      if (disabled || uploadingAudio || recording) return;

      setAttachOpen(false);
      setAttachInputExpandedLock(false);

      setTimeout(() => {
        startRecording();
      }, 250);
    };

    window.addEventListener('emy:start-mic', handleStartMic);

    return () => {
      window.removeEventListener('emy:start-mic', handleStartMic);
    };
  }, [disabled, recording]);

  const handleAttachSelect = (id) => {
    setAttachOpen(false);
    setAttachInputExpandedLock(false);

    if (id === 'media') {
      setTimeout(() => fileRef.current?.click(), 80);
      return;
    }

    if (id === 'camera') {
      setTimeout(() => cameraRef.current?.click(), 80);
      return;
    }

    if (id === 'gallery') {
      setTimeout(() => fileRef.current?.click(), 80);
      return;
    }

    if (id === 'files') {
      setTimeout(() => fileRef.current?.click(), 80);
      return;
    }

    if (id === 'memory') {
      onToggleMemory?.();
      return;
    }

    if (id === 'voice_call') {
      setFocused(false);
      textareaRef.current?.blur();
      onStartVoiceCall?.();
      return;
    }

    if (id === 'sparks_home') {
      handleBackToSparks();
    }
  };

  const hasTypedText = text.trim().length > 0;
  const hasText = hasTypedText || !!attachedImage;
  const sendBlocked = disabled || isResponding;
  const isMobile = useIsMobile() || getIsMobileViewport();
  const inputExpanded = !hideTextInput && (autoFocus || focused || hasText || attachedImage || pendingContextMode || attachInputExpandedLock);
  const inputFocusVisual = focused || attachInputExpandedLock;
  const multilineInputActive = !hideTextInput && hasTypedText && textareaHeight > 30;
  const compactInputWidth = inputExpanded
    ? 'calc(100% - 48px)'
    : 'min(175px, calc(100% - 48px))';
  const sendButtonClassName = `flex-shrink-0 w-[28px] h-[28px] rounded-full flex items-center justify-center ${multilineInputActive ? 'self-end' : 'self-center'}`;
  const sendButtonStyle = {
    background: 'linear-gradient(135deg, #7A3EFF, #4C1D95)',
    boxShadow: '0 0 14px rgba(167,139,250,0.18)',
    alignSelf: multilineInputActive ? 'flex-end' : 'center',
    marginBottom: multilineInputActive ? 1 : 0,
    opacity: sendBlocked ? 0.55 : 1,
  };

  const toggleAttachOpen = () => {
    closeMobileNavigationMenu();
    setAttachOpen((current) => {
      const next = !current;
      setAttachInputExpandedLock(next ? inputExpanded : false);
      return next;
    });
    textareaRef.current?.blur();
  };

  const handleSend = () => {
    if (!hasText || sendBlocked) return;

    onSend(text.trim(), attachedImage);
    setText('');
    resetTextareaHeight();
    onClearImage?.();

    if (isMobile) {
      setFocused(false);
      setAttachInputExpandedLock(false);
      textareaRef.current?.blur();
    }
  };

  const handleKeyDown = (e) => {
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !e.isComposing
    ) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleBackToSparks = () => {
    setText('');
    resetTextareaHeight();
    setAttachOpen(false);
    setAttachInputExpandedLock(false);
    setFocused(false);
    onClearImage?.();
    onBackToSparks?.();
  };

  const handleCancelPendingContext = () => {
    setText('');
    resetTextareaHeight();
    setAttachOpen(false);
    setAttachInputExpandedLock(false);
    setFocused(false);
    onClearImage?.();
    onCancelPendingContext?.();
    if (restoreSparksOnCancelContext) {
      onBackToSparks?.();
    }
  };

  return (
    <div className="relative w-full">
      <div
        className="ml-[58px] mr-[18px] w-auto max-w-none px-0 pt-2 sm:ml-auto sm:mr-[24px] sm:w-[430px] sm:max-w-[calc(100%-120px)] sm:translate-x-0"
        style={{
          paddingBottom: attachOpen ? '0px' : '0px',
          background: 'transparent',
          border: 'none',
          boxShadow: 'none',
        }}
      >
        <AnimatePresence>
          {recording && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="mb-1.5 flex items-center justify-center gap-2 px-2"
            >
              <span className="text-[11px] font-bold" style={{ color: '#F87171' }}>
                Ouvindo...
              </span>
              <button
                type="button"
                onClick={stopRecording}
                className="text-[10.5px] font-semibold"
                style={{ color: '#D4AF37' }}
              >
                Parar
              </button>
              <button
                type="button"
                onClick={cancelRecording}
                className="text-[10.5px] font-semibold"
                style={{ color: '#8E95A8' }}
              >
                Cancelar
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {micNotice && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="mb-1.5 px-3 py-2 rounded-[16px] text-center text-[11px] font-semibold leading-snug"
              style={{
                color: micNoticeTone === 'error' ? '#FCA5A5' : '#D4AF37',
                background:
                  micNoticeTone === 'error'
                    ? 'rgba(239,68,68,0.075)'
                    : 'rgba(212,175,55,0.070)',
                border:
                  micNoticeTone === 'error'
                    ? '1px solid rgba(239,68,68,0.16)'
                    : '1px solid rgba(212,175,55,0.14)',
              }}
            >
              {micNotice}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {attachedImage && (
            <AttachedImagePreview file={attachedImage} onClear={onClearImage} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {pendingContextMode && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
              className="mx-auto mb-1.5 flex w-full max-w-[520px] items-center justify-start gap-2 px-5 sm:px-6 lg:px-9"
            >
              <div
                className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 py-1"
                style={{
                  background: 'rgba(122,62,255,0.10)',
                  border: '1px solid rgba(167,139,250,0.18)',
                  color: '#C4B5FD',
                }}
              >
                <span className="truncate text-[10.5px] font-bold" style={{ maxWidth: 220 }}>
                  {pendingContextLabel || 'Emy Sparks'}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={`relative flex justify-end gap-2 ${multilineInputActive ? 'items-stretch' : 'items-center'}`}>
          <AnimatePresence initial={false}>
            {attachOpen && (
              <AttachPanel
                onSelect={handleAttachSelect}
                onClose={() => {
                  setAttachOpen(false);
                  setAttachInputExpandedLock(false);
                }}
                includeSparksHome={isSparksSession}
                includeCamera={!isSparksSession}
                includeVoiceCall={!hideTextInput && typeof onStartVoiceCall === 'function'}
                hasSparksMemory={hasSparksMemory}
              />
            )}
          </AnimatePresence>

          {!hideTextInput && (
          <motion.div
            animate={{
              width: compactInputWidth,
              scale: inputFocusVisual ? 1.018 : inputExpanded ? 1.006 : 1,
              y: inputFocusVisual ? -1 : 0,
              boxShadow: inputFocusVisual
                ? '0 0 14px rgba(122,62,255,0.13), 0 6px 24px rgba(0,0,0,0.34)'
                : '0 2px 16px rgba(0,0,0,0.26)',
            }}
            transition={{
              width: { duration: 0.34, ease: [0.16, 1, 0.3, 1] },
              height: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
              scale: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
              y: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
              boxShadow: { duration: 0.22 },
            }}
            className="flex min-h-[40px] min-w-0 items-center gap-2 rounded-[24px] px-2.5 relative z-30 flex-shrink-0"
            style={{
              minHeight: multilineInputActive ? 76 : 40,
              background: 'rgba(17,19,26,0.90)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              transformOrigin: 'right center',
              border: inputFocusVisual
                ? '1px solid rgba(160,165,180,0.16)'
                : attachOpen
                ? '1px solid rgba(160,165,180,0.15)'
                : '1px solid rgba(160,165,180,0.095)',
              alignItems: 'center',
              paddingTop: 6,
              paddingBottom: 6,
              transition: 'min-height 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => {
              if (pendingContextMode) {
                handleCancelPendingContext();
                return;
              }

              toggleAttachOpen();
            }}
            disabled={false}
            animate={attachOpen || pendingContextMode ? { rotate: pendingContextMode ? 0 : 45, backgroundColor: 'rgba(122,62,255,0.12)' } : { rotate: 0, backgroundColor: 'transparent' }}
            transition={{ duration: 0.22 }}
            className="hidden flex-shrink-0 w-[28px] h-[28px] rounded-full items-center justify-center self-center"
            aria-label={pendingContextMode ? 'Cancelar contexto' : 'Anexar'}
          >
            {pendingContextMode ? (
              <X
                className="w-[14px] h-[14px]"
                strokeWidth={2.45}
                style={{ color: '#F5F7FB' }}
              />
            ) : (
              <Plus
                className="w-[19px] h-[19px]"
                strokeWidth={2.45}
                style={{ color: '#FFFFFF' }}
              />
            )}
          </motion.button>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              requestAnimationFrame(adjustTextareaHeight);
            }}
            onKeyDown={handleKeyDown}
            onFocus={handleTextareaFocus}
            onBlur={() => setFocused(false)}
            placeholder={disabled ? disabledPlaceholder : pendingContextMode ? pendingContextPlaceholder : 'Digite aqui...'}
            rows={1}
            className="flex-1 min-w-0 bg-transparent text-white text-[14px] placeholder:text-[#737B8D] resize-none outline-none self-center"
            style={{
              width: '100%',
              height: 22,
              minHeight: 22,
              maxHeight: 96,
              overflowY: 'hidden',
              overflowX: 'hidden',
              textOverflow: 'ellipsis',
              lineHeight: '22px',
              paddingTop: 0,
              paddingBottom: 0,
              display: 'block',
              transform: 'translateY(-0.5px)',
              transition: 'height 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            disabled={disabled}
          />

          <AnimatePresence mode="wait" initial={false}>
            {hasText ? (
              <motion.button
                key="send"
                layoutId={isMobile ? 'emy-chat-send-button' : undefined}
                initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.6, rotate: 20 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                whileTap={{ scale: 0.82 }}
                onClick={handleSend}
                disabled={sendBlocked}
                className={sendButtonClassName}
                style={sendButtonStyle}
              >
                <Send
                  className="w-[12px] h-[12px] text-white"
                  style={{ marginLeft: 1 }}
                />
              </motion.button>
            ) : !hasText && false ? (
              <motion.button
                type="button"
                key="memory-btn"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                whileTap={{ scale: 0.82 }}
                onClick={onToggleMemory}
                disabled={disabled}
                className="flex-shrink-0 w-[28px] h-[28px] rounded-full flex items-center justify-center self-center"
                style={{
                  backgroundColor: 'transparent',
                }}
                aria-label="Memórias da Emy Sparks"
              >
                <Brain
                  className="w-[12px] h-[12px]"
                  style={{ color: hasSparksMemory ? '#D4AF37' : memoryOpen ? '#A78BFA' : '#7A62FF' }}
                />
              </motion.button>
            ) : !hasText ? (
              <motion.button
                key="mic"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                whileTap={{ scale: 0.82 }}
                onPointerDown={handleMicPointerDown}
                onPointerUp={clearVoiceCallLongPress}
                onPointerCancel={clearVoiceCallLongPress}
                onPointerLeave={clearVoiceCallLongPress}
                onClick={handleMicClick}
                disabled={disabled || uploadingAudio}
                className="flex-shrink-0 w-[28px] h-[28px] rounded-full flex items-center justify-center relative self-center"
                style={{
                  backgroundColor: recording
                    ? 'rgba(239,68,68,0.12)'
                    : 'transparent',
                  boxShadow: recording
                    ? '0 0 10px rgba(239,68,68,0.3)'
                    : 'none',
                  opacity: uploadingAudio ? 0.5 : 1,
                }}
                aria-label={isMobile && onStartVoiceCall ? 'Usar microfone. Segure para chamada de voz' : 'Usar microfone'}
                title={isMobile && onStartVoiceCall ? 'Segure para chamada de voz' : 'Usar microfone'}
              >
                {recording && (
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    animate={{
                      opacity: [0.4, 0, 0.4],
                      scale: [1, 1.35, 1],
                    }}
                    transition={{
                      duration: 1.4,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{ border: '1px solid rgba(239,68,68,0.4)' }}
                  />
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {recording ? (
                    <motion.div
                      key="stop"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <Square
                        className="w-[9px] h-[9px]"
                        style={{ color: '#EF4444', fill: '#EF4444' }}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="mic-icon"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <Mic
                        className="w-[18px] h-[18px]"
                        strokeWidth={2.45}
                        style={{
                          color: '#FFFFFF',
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>
            ) : null}
          </AnimatePresence>
          </motion.div>
          )}

          <AnimatePresence initial={false}>
            {isResponding ? (
              <motion.button
                type="button"
                key="cancel-response"
                initial={{ opacity: 0, x: 14, scale: 0.82 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 14, scale: 0.82 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                whileTap={{ scale: 0.9 }}
                onClick={onCancelResponse}
                className="relative z-30 flex-shrink-0 w-[40px] h-[40px] rounded-[20px] flex items-center justify-center"
                style={{
                  background: 'linear-gradient(180deg, rgba(32,24,27,0.92), rgba(18,20,28,0.88))',
                  border: '1px solid rgba(239,68,68,0.22)',
                  boxShadow: '0 8px 22px rgba(0,0,0,0.30), 0 0 14px rgba(239,68,68,0.08)',
                  color: '#FCA5A5',
                  backdropFilter: 'blur(18px)',
                  WebkitBackdropFilter: 'blur(18px)',
                }}
                aria-label="Parar raciocínio da Emy"
              >
                <Square
                  className="w-[13px] h-[13px]"
                  style={{ color: '#FCA5A5', fill: '#FCA5A5' }}
                />
              </motion.button>
            ) : multilineInputActive ? (
              <motion.div
                key="mobile-multiline-actions"
                initial={{ opacity: 0, x: 14, scale: 0.92 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 14, scale: 0.92 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-30 flex w-[40px] flex-shrink-0 flex-col items-center justify-between gap-2 self-stretch"
              >
                <div className="relative h-[40px] w-[40px] flex-shrink-0">
                  <AnimatePresence initial={false}>
                    {(!attachOpen || pendingContextMode) && (
                      <motion.button
                        type="button"
                        key="mobile-multiline-attach-toggle"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        onClick={() => {
                          if (pendingContextMode) {
                            handleCancelPendingContext();
                            return;
                          }

                          toggleAttachOpen();
                        }}
                        className="absolute inset-0 flex items-center justify-center rounded-full focus:outline-none"
                        style={{
                          background: pendingContextMode
                            ? 'transparent'
                            : CHAT_MENU_BUBBLE_BACKGROUND,
                          border: pendingContextMode
                            ? '1px solid transparent'
                            : CHAT_MENU_BUBBLE_BORDER,
                          boxShadow: pendingContextMode
                            ? 'none'
                            : CHAT_MENU_BUBBLE_SHADOW,
                          color: '#F5F7FB',
                          backdropFilter: 'blur(18px)',
                          WebkitBackdropFilter: 'blur(18px)',
                          WebkitTapHighlightColor: 'transparent',
                          outline: 'none',
                        }}
                        aria-label={pendingContextMode ? 'Cancelar contexto' : 'Abrir atalhos'}
                      >
                        <motion.span
                          animate={{ rotate: pendingContextMode || attachOpen ? 45 : 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="flex items-center justify-center"
                        >
                          <Plus
                            className="h-[18px] w-[18px]"
                            strokeWidth={2.45}
                            style={{ color: pendingContextMode ? '#C4B5FD' : '#FFFFFF' }}
                          />
                        </motion.span>
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>

                <motion.button
                  type="button"
                  key="mobile-send-outside"
                  layoutId="emy-chat-send-button"
                  initial={{ opacity: 0, y: 8, scale: 0.82 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.82 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  whileTap={{ scale: 0.9 }}
                  onClick={handleSend}
                  disabled={sendBlocked}
                  className={`${sendButtonClassName} focus:outline-none`}
                  style={sendButtonStyle}
                  aria-label="Enviar mensagem"
                >
                  <Send
                    className="h-[12px] w-[12px] text-white"
                    style={{ marginLeft: 1 }}
                  />
                </motion.button>
              </motion.div>
            ) : (
              <div
                key="mobile-attach-slot"
                className="relative z-30 h-[40px] w-[40px] flex-shrink-0"
              >
                <AnimatePresence initial={false}>
                  {(!attachOpen || pendingContextMode) && (
                    <motion.button
                      type="button"
                      key="mobile-attach-toggle"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      onClick={() => {
                        if (pendingContextMode) {
                          handleCancelPendingContext();
                          return;
                        }

                        toggleAttachOpen();
                      }}
                      disabled={false}
                      className="absolute inset-0 flex items-center justify-center rounded-full focus:outline-none"
                      style={{
                        background: pendingContextMode
                          ? 'transparent'
                          : CHAT_MENU_BUBBLE_BACKGROUND,
                        border: pendingContextMode
                          ? '1px solid transparent'
                          : CHAT_MENU_BUBBLE_BORDER,
                        boxShadow: pendingContextMode
                          ? 'none'
                          : CHAT_MENU_BUBBLE_SHADOW,
                        color: '#F5F7FB',
                        backdropFilter: 'blur(18px)',
                        WebkitBackdropFilter: 'blur(18px)',
                        WebkitTapHighlightColor: 'transparent',
                        outline: 'none',
                        opacity: 1,
                      }}
                      aria-label={pendingContextMode ? 'Cancelar contexto' : 'Abrir atalhos'}
                    >
                      <motion.span
                        animate={{ rotate: pendingContextMode || attachOpen ? 45 : 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="flex items-center justify-center"
                      >
                        <Plus
                          className="h-[18px] w-[18px]"
                          strokeWidth={2.45}
                          style={{ color: pendingContextMode ? '#C4B5FD' : '#FFFFFF' }}
                        />
                      </motion.span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            )}
          </AnimatePresence>
        </div>

      </div>


      <TargetGenderSelectorSheet
        key="normal-target-selector"
        open={targetOpen}
        value={targetGender}
        onChange={onTargetGenderChange}
        onClose={() => setTargetOpen(false)}
      />

      <RelationshipTypeSelectorSheet
        key="normal-relationship-selector"
        open={relationshipOpen}
        value={relationshipType}
        onChange={onRelationshipTypeChange}
        onClose={() => setRelationshipOpen(false)}
      />

    </div>
  );
}


export default function ChatInput({
  onSend,
  onModeSelect,
  disabled,
  disabledPlaceholder,
  activeMode,
  emyMode,
  sparksSessionActive,
  hideSparksQuickActions = false,
  onExitSparks,
  onSparksInputChange,
  onSparksQuickAction,
  forceOpenTextKey = 0,
  isResponding = false,
  onCancelResponse,
  sparksUseMemories = true,
  onToggleSparksMemories,
  hasSparksMemory = false,
  onOpenSparksMemory = null,
  sparksMemory = '',
  selectedMemoryId = null,
  memoryOwnerId = null,
  onSparksMemoryChange,
  onFeatureAction,
  memories = [],
  targetGender = 'neutral',
  onTargetGenderChange,
  relationshipType = 'unknown',
  onRelationshipTypeChange,
  pendingContextMode = false,
  pendingContextLabel = '',
  pendingContextPlaceholder = 'Digite o contexto para a Emy usar',
  onCancelPendingContext,
  restoreSparksOnCancelContext = true,
  onStartVoiceCall = null,
  voiceCallActive = false,
}) {
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const isMobile = useIsMobile() || getIsMobileViewport();
  const voiceCallCompactBar = isMobile && voiceCallActive;

  const [forceText, setForceText] = useState(false);
  const [shouldAutoFocusText, setShouldAutoFocusText] = useState(false);
  const [attachedImage, setAttachedImage] = useState(null);
  const [attachOpenKey, setAttachOpenKey] = useState(0);
  const [sparksMemoryOpen, setSparksMemoryOpen] = useState(false);
  const [selectedSparksMemory, setSelectedSparksMemory] = useState(null);
  useEffect(() => {
    const selected = (Array.isArray(memories) ? memories : []).find((item) => item.id === selectedMemoryId);
    setSelectedSparksMemory(selected || null);
  }, [selectedMemoryId, memoryOwnerId, memories]);
  const [showSparksActions, setShowSparksActions] = useState(false);

  useEffect(() => {
    const cleanMemory = String(sparksMemory || '').trim();

    if (!cleanMemory) {
      setSelectedSparksMemory(null);
      return;
    }

    setSelectedSparksMemory((current) => {
      const currentText = String(current?.text || current?.label || '').trim();
      if (currentText === cleanMemory) return current;

      return {
        id: cleanMemory,
        label: cleanMemory.length > 38 ? `${cleanMemory.slice(0, 35).trim()}…` : cleanMemory,
        text: cleanMemory,
      };
    });
  }, [sparksMemory]);

  useEffect(() => {
  if (!forceOpenTextKey) return;

  setForceText(true);
  setShouldAutoFocusText(true);
  setAttachedImage(null);
  setAttachOpenKey(0);
  onSparksInputChange?.(true);
}, [forceOpenTextKey, onSparksInputChange]);

  useEffect(() => {
    if (!pendingContextMode) return;

    closeMobileNavigationMenu();
    setShowSparksActions(false);
    setForceText(true);
    setShouldAutoFocusText(true);
    setAttachedImage(null);
    setAttachOpenKey(0);
    onSparksInputChange?.(true);
  }, [pendingContextMode, onSparksInputChange]);

  useEffect(() => {
  if (!activeMode) return;

  if (!isIdeasMode(activeMode)) {
    setForceText(false);
    setShouldAutoFocusText(false);
  }
}, [activeMode]);

  useEffect(() => {
    if (emyMode !== 'sparks') {
      setForceText(false);
      setShouldAutoFocusText(false);
      setAttachedImage(null);
      setShowSparksActions(false);
    }
  }, [emyMode]);

  useEffect(() => {
    if (isIdeasMode(activeMode)) setShowSparksActions(false);
  }, [activeMode]);

  useEffect(() => {
    if (emyMode === 'sparks') {
      onSparksInputChange?.(forceText);
    }
  }, [forceText, emyMode, onSparksInputChange]);

  const ideas = !pendingContextMode && isIdeasMode(activeMode) && !forceText;
  const isSparksCollapsed =
    !pendingContextMode && emyMode === 'sparks' && showSparksActions && !forceText && !ideas;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    setAttachedImage(file);
    setForceText(true);
    setShouldAutoFocusText(true);
    e.target.value = '';
  };

  const handleDropImage = (event) => {
    event.preventDefault();
    const file = Array.from(event.dataTransfer?.files || []).find((item) =>
      String(item?.type || '').startsWith('image/')
    );
    if (!file) return;
    setAttachedImage(file);
    setForceText(true);
    setShouldAutoFocusText(true);
  };

  const handleSendWithImage = (text, imageFile) => {
    if (imageFile) {
      const reader = new FileReader();

      reader.onload = (event) => {
        onSend(text || '', { imageBase64: event.target.result });
      };

      reader.readAsDataURL(imageFile);
      return;
    }

    onSend(text);
  };

  const handleBackToSparks = () => {
    setForceText(false);
    setShouldAutoFocusText(false);
    setAttachedImage(null);
    setShowSparksActions(true);
    onSparksInputChange?.(false);
  };

  return (
    <div
      className="relative z-30 w-full"
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDropImage}
      style={{
        background: 'transparent',
      }}
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />

      <AnimatePresence mode="wait" initial={false}>
        {voiceCallCompactBar ? (
          <motion.div
            key="voice-call-compact-bar"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <NormalBar
              onSend={handleSendWithImage}
              disabled={disabled}
              disabledPlaceholder={disabledPlaceholder}
              fileRef={fileRef}
              cameraRef={cameraRef}
              emyMode={emyMode}
              isSparksSession={emyMode === 'sparks'}
              onBackToSparks={handleBackToSparks}
              attachedImage={attachedImage}
              onClearImage={() => setAttachedImage(null)}
              hasSparksMemory={hasSparksMemory}
              memoryOpen={sparksMemoryOpen}
              onToggleMemory={() => setSparksMemoryOpen((v) => !v)}
              onFeatureAction={onFeatureAction}
              targetGender={targetGender}
              onTargetGenderChange={onTargetGenderChange}
              relationshipType={relationshipType}
              onRelationshipTypeChange={onRelationshipTypeChange}
              onStartVoiceCall={onStartVoiceCall}
              hideTextInput
            />
          </motion.div>
        ) : !isResponding && ideas ? (
          <motion.div
            key="ideas-bar"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <IdeasBar
              onModeSelect={onModeSelect}
              onOpenText={() => {
                closeMobileNavigationMenu();
                setShowSparksActions(false);
                setForceText(true);
                setShouldAutoFocusText(false);
              }}
              disabled={disabled}
              fileRef={fileRef}
              cameraRef={cameraRef}
              onStartVoiceCall={onStartVoiceCall}
            />
          </motion.div>
        ) : !voiceCallCompactBar && !isResponding && isSparksCollapsed ? (
          <motion.div
            key="sparks-bar"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <SparksBar
  disabled={disabled}
  onActiveChange={(active) => onSparksInputChange?.(active)}
  onSend={onSend}
  onSparksQuickAction={onSparksQuickAction}
  hideQuickActions={hideSparksQuickActions}
  fileRef={fileRef}
  cameraRef={cameraRef}
  hasSparksMemory={hasSparksMemory}
  memories={memories}
  selectedMemory={selectedSparksMemory}
  targetGender={targetGender}
  onTargetGenderChange={onTargetGenderChange}
  relationshipType={relationshipType}
  onRelationshipTypeChange={onRelationshipTypeChange}
  onSelectMemory={(mem) => {
    setSelectedSparksMemory(mem);
    // Propaga o texto da memória selecionada para cima
    onSparksMemoryChange?.(mem?.text || mem?.label || '', mem);
  }}
  onEditActions={() => onFeatureAction?.('edit_sparks_actions')}
  onStartVoiceCall={onStartVoiceCall}
              onOpenText={() => {
                closeMobileNavigationMenu();
                setShowSparksActions(false);
                setForceText(true);
                setShouldAutoFocusText(false);
                onSparksInputChange?.(true);
              }}
/>
          </motion.div>
        ) : (
          <motion.div
            key="normal-bar"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <NormalBar
              onSend={handleSendWithImage}
              disabled={disabled}
              disabledPlaceholder={disabledPlaceholder}
              fileRef={fileRef}
              cameraRef={cameraRef}
              autoFocus={shouldAutoFocusText}
              initialAttachOpenKey={attachOpenKey}
              emyMode={emyMode}
              isSparksSession={emyMode === 'sparks'}
              onBackToSparks={handleBackToSparks}
              attachedImage={attachedImage}
              onClearImage={() => setAttachedImage(null)}
              hasSparksMemory={hasSparksMemory}
              memoryOpen={sparksMemoryOpen}
              onToggleMemory={() => setSparksMemoryOpen((v) => !v)}
              onFeatureAction={onFeatureAction}
              targetGender={targetGender}
              onTargetGenderChange={onTargetGenderChange}
              relationshipType={relationshipType}
              onRelationshipTypeChange={onRelationshipTypeChange}
              pendingContextMode={pendingContextMode}
              pendingContextLabel={pendingContextLabel}
              pendingContextPlaceholder={pendingContextPlaceholder}
              onCancelPendingContext={onCancelPendingContext}
              restoreSparksOnCancelContext={restoreSparksOnCancelContext}
              isResponding={isResponding}
              onCancelResponse={onCancelResponse}
              onStartVoiceCall={onStartVoiceCall}
              hideTextInput={voiceCallCompactBar}
            />

            <AnimatePresence>
              {sparksMemoryOpen && (
                <SparksMemorySelector
                  memories={memories}
                  selectedMemory={selectedSparksMemory}
                  title={emyMode === 'sparks' ? 'Memória da Sparks' : 'Memória da Emy'}
                  description={
                    emyMode === 'sparks'
                      ? 'Escolha ou adicione um detalhe para guiar as proximas mensagens.'
                      : 'Escolha ou adicione um detalhe para a Emy considerar nesta conversa.'
                  }
                  onSelect={(mem) => {
                    setSelectedSparksMemory(mem);
                    onSparksMemoryChange?.(mem?.text || mem?.label || '', mem);
                  }}
                  onClose={() => setSparksMemoryOpen(false)}
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

