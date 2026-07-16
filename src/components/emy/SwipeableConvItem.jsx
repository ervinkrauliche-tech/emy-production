import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  animate,
} from 'framer-motion';
import { Trash2, Pencil, MoreVertical, X, Pin, PinOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { emyApi } from '@/api/emyBackendClient';
import { useQueryClient } from '@tanstack/react-query';
import { getConversationDisplayTitle } from '@/utils/conversationUtils';


const PROFILE_SUFFIX_NORMAL_PATTERN =
  /(?:\s*[·•-]?\s*(?:ela|ele|neutro)(?:\s*[·•-]\s*(?:paquera|ficante|namoro|ex|amizade|outro))?)+$/i;

const PROFILE_META_TARGETS = new Map([
  ['ela', 'Ela'],
  ['ele', 'Ele'],
  ['neutro', 'Neutro'],
]);

const PROFILE_META_RELATIONSHIPS = new Map([
  ['paquera', 'Paquera'],
  ['ficante', 'Ficante'],
  ['namoro', 'Namoro'],
  ['ex', 'Ex'],
  ['amizade', 'Amizade'],
  ['outro', 'Outro'],
]);

const MOJIBAKE_PROFILE_MARKER_CODES = new Set([
  0x00b0,
  0x00b1,
  0x00b4,
  0x00b5,
  0x00ba,
  0x00bc,
  0x00be,
  0x00bf,
  0x00c2,
  0x00c3,
  0x00e2,
  0x0153,
  0x017e,
  0x02c6,
  0x2021,
  0x2030,
  0x203a,
  0xfffd,
]);
const SUPERSCRIPT_PROFILE_CHAR_PATTERN = /[\u1d00-\u1dbf\u2070-\u209f\u02b0-\u02ff\u2c7d]/u;

function hasMojibakeProfileMarker(value = '') {
  return Array.from(String(value || '')).some((char) =>
    MOJIBAKE_PROFILE_MARKER_CODES.has(char.charCodeAt(0))
  );
}

function normalizeProfileMetaToken(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function sanitizeConversationProfileMeta(value = '') {
  const text = String(value || '').replace(/\s+/g, ' ').trim();

  if (!text || hasMojibakeProfileMarker(text)) return '';

  const parts = text
    .split(/[·•-]/)
    .map((part) => part.trim())
    .filter(Boolean);

  let target = '';
  let relationship = '';

  parts.forEach((part) => {
    const token = normalizeProfileMetaToken(part);

    if (!target && PROFILE_META_TARGETS.has(token)) {
      target = PROFILE_META_TARGETS.get(token);
      return;
    }

    if (!relationship && PROFILE_META_RELATIONSHIPS.has(token)) {
      relationship = PROFILE_META_RELATIONSHIPS.get(token);
    }
  });

  return [target, relationship].filter(Boolean).join(' · ');
}

function looksLikeCorruptedProfileToken(value = '') {
  const token = String(value || '').trim();
  if (!token) return false;
  if (/^[·•-]+$/.test(token)) return true;

  return (
    hasMojibakeProfileMarker(token) ||
    SUPERSCRIPT_PROFILE_CHAR_PATTERN.test(token)
  );
}

function stripCorruptedProfileSuffix(value = '') {
  const parts = String(value || '').trim().split(/\s+/);

  while (parts.length > 1 && looksLikeCorruptedProfileToken(parts[parts.length - 1])) {
    parts.pop();
  }

  return parts.join(' ').trim();
}

function stripConversationProfileFromTitle(value = '') {
  let title = String(value || '').trim();

  for (let i = 0; i < 4; i += 1) {
    const next = stripCorruptedProfileSuffix(
      title.replace(PROFILE_SUFFIX_NORMAL_PATTERN, '').trim()
    );

    if (next === title) break;
    title = next;
  }

  return title || String(value || '').trim() || 'Conversa sem título';
}


const THRESHOLD = 80;
const RIGHT_THRESHOLD = 72;

function DeleteConfirm({ onConfirm, onCancel }) {
  return createPortal(
    <motion.div
      className="fixed inset-0 z-[120] flex items-center justify-center px-8"
      style={{
        backgroundColor: 'rgba(0,0,0,0.70)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 12, filter: 'blur(4px)' }}
        animate={{ scale: 1, opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ scale: 0.94, opacity: 0, y: 8, filter: 'blur(4px)' }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className="w-full max-w-[300px] rounded-[26px] px-5 py-6 flex flex-col items-center gap-4"
        style={{
          background:
            'linear-gradient(180deg, rgba(18,20,28,0.98), rgba(10,12,17,0.98))',
          border: '1px solid rgba(255,255,255,0.075)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.70)',
        }}
      >
        <div
          className="w-11 h-11 rounded-[17px] flex items-center justify-center"
          style={{
            backgroundColor: 'rgba(239,68,68,0.10)',
            border: '1px solid rgba(239,68,68,0.18)',
          }}
        >
          <Trash2 className="w-5 h-5" style={{ color: '#F87171' }} />
        </div>

        <div className="text-center">
          <p className="text-[16px] font-bold text-white mb-1">
            Apagar este chat?
          </p>
          <p className="text-[12px]" style={{ color: '#7A8192' }}>
            Esta ação não pode ser desfeita.
          </p>
        </div>

        <div className="flex gap-2.5 w-full">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 h-10 rounded-[16px] text-[13px] font-semibold"
            style={{
              backgroundColor: 'rgba(255,255,255,0.045)',
              color: '#9AA0B2',
              border: '1px solid rgba(255,255,255,0.055)',
            }}
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 h-10 rounded-[16px] text-[13px] font-bold"
            style={{
              backgroundColor: 'rgba(239,68,68,0.13)',
              border: '1px solid rgba(239,68,68,0.25)',
              color: '#F87171',
            }}
          >
            Apagar
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

function EditNameModal({ initialTitle, onSave, onClose, saving }) {
  const [title, setTitle] = useState(initialTitle || '');
  const trimmed = title.trim();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!trimmed || saving) return;
    onSave(trimmed);
  };

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[130] flex items-center justify-center px-7"
      style={{
        backgroundColor: 'rgba(0,0,0,0.72)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.92, opacity: 0, y: 12, filter: 'blur(4px)' }}
        animate={{ scale: 1, opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ scale: 0.95, opacity: 0, y: 8, filter: 'blur(4px)' }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className="w-full max-w-[330px] rounded-[26px] p-5"
        style={{
          background:
            'linear-gradient(180deg, rgba(20,22,30,0.98), rgba(13,15,21,0.98))',
          border: '1px solid rgba(167,139,250,0.16)',
          boxShadow:
            '0 24px 70px rgba(0,0,0,0.75), 0 0 28px rgba(122,62,255,0.08)',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[16px] font-bold text-white">Editar nome</p>
            <p className="text-[11px] mt-0.5" style={{ color: '#737B8D' }}>
              Renomeie esta conversa
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar edição da conversa"
            className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: 'rgba(255,255,255,0.045)',
              border: '1px solid rgba(255,255,255,0.060)',
              color: '#858B99',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={45}
          placeholder="Nome da conversa"
          className="w-full rounded-[18px] px-4 h-11 text-[14px] outline-none"
          style={{
            backgroundColor: 'rgba(255,255,255,0.045)',
            border: '1px solid rgba(255,255,255,0.080)',
            color: '#F5F7FB',
          }}
        />

        <div className="flex justify-end gap-2.5 mt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-10 rounded-[16px] text-[13px] font-semibold"
            style={{
              backgroundColor: 'rgba(255,255,255,0.045)',
              color: '#858B99',
              border: '1px solid rgba(255,255,255,0.055)',
            }}
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={!trimmed || saving}
            className="px-5 h-10 rounded-[16px] text-[13px] font-bold"
            style={{
              background: trimmed
                ? 'linear-gradient(135deg, #7A3EFF, #5B21B6)'
                : 'rgba(255,255,255,0.06)',
              color: trimmed ? '#FFFFFF' : '#555B68',
              opacity: saving ? 0.7 : 1,
              border: 'none',
            }}
          >
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </motion.form>
    </motion.div>,
    document.body
  );
}

function ActionMenu({ position, onEdit, onArchive, onDelete, onClose, isPinned }) {
  const screenWidth = typeof window !== 'undefined' ? window.innerWidth : 390;
  const menuWidth = 218;

  const top = Math.max(12, position.y - 6);
  const left = Math.max(
    12,
    Math.min(screenWidth - menuWidth - 12, position.x - menuWidth + 8)
  );

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[100]"
        onClick={onClose}
        style={{ backgroundColor: 'transparent' }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: -3, filter: 'blur(3px)' }}
        animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, scale: 0.98, y: -3, filter: 'blur(3px)' }}
        transition={{ duration: 0.14 }}
        className="fixed z-[110] rounded-[22px] overflow-hidden"
        style={{
          top,
          left,
          width: menuWidth,
          background:
            'linear-gradient(180deg, rgba(20,22,30,0.985), rgba(10,12,17,0.985))',
          border: '1px solid rgba(255,255,255,0.070)',
          boxShadow:
            '0 18px 48px rgba(0,0,0,0.70), 0 0 18px rgba(122,62,255,0.06)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onEdit}
          className="w-full flex items-center gap-3 px-4 py-3 text-left"
          style={{
            color: '#E7E9F2',
            border: 'none',
            borderBottom: '1px solid rgba(255,255,255,0.050)',
            background: 'transparent',
          }}
        >
          <Pencil size={15} style={{ color: '#A78BFA' }} />
          <span className="text-[13px] font-semibold">Editar nome</span>
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onArchive?.(event);
          }}
          className="w-full flex items-center gap-3 px-4 py-3 text-left"
          style={{
            color: '#C4B5FD',
            border: 'none',
            borderBottom: '1px solid rgba(255,255,255,0.050)',
            background: 'transparent',
          }}
        >
          {isPinned ? (
            <PinOff size={15} style={{ color: '#A78BFA' }} />
          ) : (
            <Pin size={15} style={{ color: '#A78BFA' }} />
          )}
          <span className="text-[13px] font-semibold">
            {isPinned ? 'Desafixar' : 'Fixar conversa'}
          </span>
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="w-full flex items-center gap-3 px-4 py-3 text-left"
          style={{
            color: '#F87171',
            border: 'none',
            background: 'transparent',
          }}
        >
          <Trash2 size={15} />
          <span className="text-[13px] font-semibold">Apagar</span>
        </button>
      </motion.div>
    </>,
    document.body
  );
}

export default function SwipeableConvItem({
  conv,
  onClick,
  onDelete,
  onTitleChange,
  isInActiveProject,
  projectColor,
  hideActionButton = false,
  openActionsOnLongPress = false,
  profileMeta = '',
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const x = useMotionValue(0);

  const [confirming, setConfirming] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 260, y: 120 });
  const [editingName, setEditingName] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const pressTimerRef = useRef(null);
  const pressStartRef = useRef({ x: 0, y: 0 });
  const longPressTriggeredRef = useRef(false);

  const bgOpacity = useTransform(x, [-THRESHOLD, 0], [1, 0]);
  const trashScale = useTransform(x, [-THRESHOLD, -20, 0], [1, 0.8, 0.5]);
  const trashOpacity = useTransform(x, [-THRESHOLD, -20, 0], [1, 0.6, 0]);

  const quickMenuOpacity = useTransform(x, [0, 24, RIGHT_THRESHOLD], [0, 0.62, 1]);
  const quickMenuScale = useTransform(x, [0, 24, RIGHT_THRESHOLD], [0.72, 0.88, 1]);

  const safeConv = conv || {};
  const convId = safeConv.id || null;
  const rawTitle =
    safeConv.title ||
    safeConv.conversationTitle ||
    safeConv.conversation_title ||
    safeConv.name ||
    safeConv.chatTitle ||
    safeConv.chat_title ||
    'Conversa sem título';
  const title = stripConversationProfileFromTitle(
    getConversationDisplayTitle(
      { ...safeConv, title: rawTitle },
      'Conversa sem título'
    )
  );
  const inlineProfileMeta = sanitizeConversationProfileMeta(
    profileMeta || safeConv.profileMeta || safeConv.__profileMeta || ''
  );
  const preview = safeConv.last_message_preview || safeConv.preview || '';
  const isPinned = Boolean(safeConv.pinned || safeConv.is_pinned);

  if (!convId) return null;

  const clearPressTimer = () => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const openActionMenuAt = (xPos, yPos) => {
    setMenuPosition({ x: xPos, y: yPos });
    setConfirming(false);
    setEditingName(false);

    animate(x, 0, {
      type: 'spring',
      damping: 28,
      stiffness: 300,
    });

    setMenuOpen(true);
  };

  const openChat = () => {
    if (!convId) return;
    if (Math.abs(x.get()) > 1) return;

    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    onClick?.();
    navigate(createPageUrl('Home') + `?chat=${convId}`);
  };

  const handlePressStart = (event) => {
    if (!openActionsOnLongPress) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    clearPressTimer();
    longPressTriggeredRef.current = false;
    pressStartRef.current = { x: event.clientX, y: event.clientY };

    pressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      openActionMenuAt(event.clientX, event.clientY);
    }, 520);
  };

  const handlePressMove = (event) => {
    if (!openActionsOnLongPress || !pressTimerRef.current) return;

    const dx = Math.abs(event.clientX - pressStartRef.current.x);
    const dy = Math.abs(event.clientY - pressStartRef.current.y);

    if (dx > 8 || dy > 8) clearPressTimer();
  };

  const handlePressEnd = () => clearPressTimer();

  const handleDragEnd = (_, info) => {
    if (!convId) return;

    if (info.offset.x < -THRESHOLD) {
      animate(x, -THRESHOLD, {
        type: 'spring',
        damping: 25,
        stiffness: 260,
      });
      setConfirming(true);
      return;
    }

    if (info.offset.x > RIGHT_THRESHOLD) {
      clearPressTimer();
      longPressTriggeredRef.current = true;

      const pointX = Number(info?.point?.x || 92);
      const pointY = Number(info?.point?.y || 120);

      openActionMenuAt(pointX + 132, pointY - 10);
      return;
    }

    animate(x, 0, {
      type: 'spring',
      damping: 28,
      stiffness: 300,
    });
  };

  const handleConfirm = () => {
    if (!convId) return;

    setConfirming(false);

    animate(x, -300, {
      duration: 0.22,
      ease: 'easeIn',
      onComplete: () => onDelete?.(convId),
    });
  };

  const handleCancel = () => {
    setConfirming(false);
    animate(x, 0, {
      type: 'spring',
      damping: 28,
      stiffness: 300,
    });
  };

  const handleArchive = async () => {
    if (!convId) return;

    const newPinned = !isPinned;

    const updateData = {
      pinned: newPinned,
      is_pinned: newPinned,
      pinned_at: newPinned ? new Date().toISOString() : null,
    };

    setMenuOpen(false);
    setConfirming(false);
    setEditingName(false);

    animate(x, 0, { type: 'spring', damping: 28, stiffness: 300 });

    queryClient.setQueriesData(
      { queryKey: ['conversations'] },
      (old = []) => {
        if (!Array.isArray(old)) return old;
        return old.map((item) =>
          String(item.id) === String(convId) ? { ...item, ...updateData } : item
        );
      }
    );

    window.dispatchEvent(
      new CustomEvent('emy:conversation-updated', {
        detail: { id: convId, ...updateData },
      })
    );

    try {
      await emyApi.entities.Conversation.update(convId, updateData);
    } catch (err) {
      console.error('[SwipeableConvItem] erro ao fixar conversa:', err);
    }
  };

  const handleSaveName = async (newTitle) => {
    if (!convId) return;

    try {
      setSavingName(true);

      await emyApi.entities.Conversation.update(convId, {
        title: newTitle,
        titleManuallyEdited: true,
        title_manually_edited: true,
      });

      queryClient.setQueriesData({ queryKey: ['conversations'] }, (old = []) => {
        if (!Array.isArray(old)) return old;
        return old.map((item) =>
          String(item.id) === String(convId)
            ? {
                ...item,
                title: newTitle,
                titleManuallyEdited: true,
                title_manually_edited: true,
              }
            : item
        );
      });

      onTitleChange?.(convId, newTitle);

      await queryClient.invalidateQueries({ queryKey: ['conversations'] });

      setEditingName(false);
      setMenuOpen(false);
    } catch (err) {
      console.error('[SwipeableConvItem] erro ao editar nome:', err);
      alert('Não consegui editar o nome da conversa agora.');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <>
      <div className="relative rounded-[15px] mx-0 overflow-hidden">
        <motion.div
          className="absolute inset-0 flex items-center justify-start pl-5 rounded-[15px]"
          style={{
            background:
              'linear-gradient(90deg, rgba(167,139,250,0.15), rgba(122,62,255,0.035), rgba(122,62,255,0))',
            opacity: quickMenuOpacity,
          }}
        >
          <motion.div
            style={{
              scale: quickMenuScale,
              opacity: quickMenuOpacity,
            }}
            className="flex items-center gap-2"
          >
            <MoreVertical className="w-4 h-4" style={{ color: '#C4B5FD' }} />
            <span
              className="text-[10.5px] font-bold"
              style={{ color: 'rgba(196,181,253,0.82)' }}
            >
              Menu
            </span>
          </motion.div>
        </motion.div>

        <motion.div
          className="absolute inset-0 flex items-center justify-end pr-5 rounded-[15px]"
          style={{
            background:
              'linear-gradient(90deg, rgba(239,68,68,0.02), rgba(239,68,68,0.16))',
            opacity: bgOpacity,
          }}
        >
          <motion.div style={{ scale: trashScale, opacity: trashOpacity }}>
            <Trash2 className="w-4 h-4" style={{ color: '#F87171' }} />
          </motion.div>
        </motion.div>

        <motion.div
          drag="x"
          dragConstraints={{ left: -140, right: 140 }}
          dragElastic={0.08}
          onDragEnd={handleDragEnd}
          style={{ x }}
          className="relative"
        >
          <motion.div
            role="button"
            tabIndex={0}
            whileTap={{ scale: 0.985 }}
            whileHover={{ x: 1.5 }}
            onClick={openChat}
            onPointerDown={handlePressStart}
            onPointerMove={handlePressMove}
            onPointerUp={handlePressEnd}
            onPointerCancel={handlePressEnd}
            onPointerLeave={handlePressEnd}
            onContextMenu={(event) => {
              if (!openActionsOnLongPress) return;
              event.preventDefault();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') openChat();
            }}
            className="flex items-center px-2.5 py-2 rounded-[15px] relative cursor-pointer"
            style={{
              backgroundColor: isInActiveProject
                ? `${projectColor}08`
                : isPinned
                ? 'rgba(122,62,255,0.045)'
                : 'transparent',
              paddingLeft: isInActiveProject ? 10 : 8,
              border: isPinned
                ? '1px solid rgba(167,139,250,0.055)'
                : '1px solid transparent',
            }}
          >
            {isInActiveProject && (
              <div
                className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full"
                style={{ backgroundColor: `${projectColor}88` }}
              />
            )}

            <div className={`flex min-w-0 flex-1 flex-col gap-0.5 ${hideActionButton ? 'pr-1' : 'pr-8'}`}>
              <div className="flex items-center gap-1.5 min-w-0">
                {isPinned && (
                  <Pin
                    size={9}
                    style={{
                      color: 'rgba(212,175,55,0.62)',
                      flexShrink: 0,
                      transform: 'rotate(45deg)',
                    }}
                  />
                )}

                <p
                  className="text-[13px] font-medium truncate"
                  style={{
                    color: isInActiveProject
                      ? `${projectColor}dd`
                      : isPinned
                      ? '#9B8DF0'
                      : '#596173',
                  }}
                >
                  {title}
                </p>

                {inlineProfileMeta && (
                  <span
                    className="text-[10px] font-semibold leading-none flex-shrink-0"
                    style={{
                      color: isPinned ? 'rgba(212,175,55,0.50)' : 'rgba(142,149,168,0.48)',
                    }}
                  >
                    {inlineProfileMeta}
                  </span>
                )}
              </div>

              {preview && !hideActionButton && (
                <p className="text-[10.5px] truncate" style={{ color: '#3F4656' }}>
                  {preview}
                </p>
              )}
            </div>

            {!hideActionButton && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();

                  const rect = e.currentTarget.getBoundingClientRect();
                  openActionMenuAt(rect.right, rect.top);
                }}
                className="absolute right-0 top-0 bottom-0 flex items-center justify-center"
                style={{
                  width: 28,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  boxShadow: 'none',
                  WebkitTapHighlightColor: 'transparent',
                  color: '#4A5265',
                }}
              >
                <MoreVertical size={15} strokeWidth={2.2} />
              </button>
            )}
          </motion.div>
        </motion.div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <ActionMenu
            position={menuPosition}
            isPinned={isPinned}
            onClose={() => setMenuOpen(false)}
            onEdit={() => {
              setMenuOpen(false);
              setEditingName(true);
            }}
            onArchive={(event) => {
              event?.preventDefault?.();
              event?.stopPropagation?.();
              handleArchive();
            }}
            onDelete={() => {
              setMenuOpen(false);
              setConfirming(true);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingName && (
          <EditNameModal
            initialTitle={title}
            saving={savingName}
            onClose={() => {
              if (!savingName) setEditingName(false);
            }}
            onSave={handleSaveName}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirming && (
          <DeleteConfirm onConfirm={handleConfirm} onCancel={handleCancel} />
        )}
      </AnimatePresence>
    </>
  );
}

