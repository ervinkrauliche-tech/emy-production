import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Crown,
  Zap,
  Star,
  Edit2,
  LogOut,
  ChevronRight,
  Shield,
  X,
  Camera,
  Trash2,
  LockKeyhole,
  UserRound,
  Mail,
  CalendarDays,
  BadgeCheck,
  Fingerprint,
} from 'lucide-react';
import { emyApi } from '@/api/emyBackendClient';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const COLORS = {
  bg: '#0B0D12',
  panel: 'rgba(19,22,30,0.92)',
  panel2: 'rgba(16,18,25,0.94)',
  border: 'rgba(255,255,255,0.070)',
  borderSoft: 'rgba(255,255,255,0.050)',
  text: '#F5F7FB',
  muted: '#8E95A8',
  muted2: '#596173',
  gold: '#D4AF37',
  gold2: '#B8961F',
  purple: '#A78BFA',
  danger: '#F87171',
};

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

function getProfileStorageKey(user) {
  if (!user?.id && !user?.email) return null;
  return `emy_profile_${user?.id || user?.email}`;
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

function saveStoredProfile(user, data) {
  try {
    const key = getProfileStorageKey(user);
    if (!key) return;
    const previous = getStoredProfile(user);
    localStorage.setItem(key, JSON.stringify({ ...previous, ...data }));
  } catch {}
}

function getDisplayName(user) {
  const storedProfile = getStoredProfile(user);

  return (
    storedProfile.full_name ||
    storedProfile.name ||
    user?.full_name ||
    user?.name ||
    user?.display_name ||
    user?.username ||
    user?.email?.split('@')?.[0] ||
    'Usuário'
  );
}

function getAvatarUrl(user) {
  const storedProfile = getStoredProfile(user);
  return storedProfile.avatar_url || user?.avatar_url || '';
}

function getFirstName(name = '') {
  const clean = String(name || '').trim();
  return clean.split(' ')?.[0] || clean || 'Usuário';
}

function formatMemberSince(user) {
  const raw = user?.created_date || user?.created_at || user?.createdAt || user?.date_created;
  if (!raw) return '—';

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '—';

  try {
    return date.toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function getAccountId(user) {
  if (!user?.id) return '—';
  return `#${String(user.id).slice(-6).toUpperCase()}`;
}

function getMessagesToday(user) {
  return Number(user?.messages_today ?? user?.messagesToday ?? user?.daily_messages_used ?? 0);
}

function getPlanConfig(plan = 'free') {
  const normalized = String(plan || 'free').toLowerCase();

  if (normalized === 'deluxe') {
    return {
      key: 'deluxe',
      label: 'Deluxe',
      badge: 'EXCLUSIVO',
      color: COLORS.gold,
      icon: Crown,
      benefits: ['Mensagens ilimitadas', 'Análise preditiva', 'Modo emocional 24h'],
      cardBackground:
        'linear-gradient(135deg, rgba(35,31,18,0.92), rgba(14,16,22,0.96))',
      border: '1px solid rgba(212,175,55,0.24)',
      glow: '0 0 34px rgba(212,175,55,0.12), 0 18px 46px rgba(0,0,0,0.35)',
    };
  }

  if (normalized === 'premium') {
    return {
      key: 'premium',
      label: 'Premium',
      badge: 'POPULAR',
      color: COLORS.purple,
      icon: Zap,
      benefits: ['200 mensagens por dia', 'Respostas mais naturais', 'Mais opções no Sparks'],
      cardBackground:
        'linear-gradient(135deg, rgba(41,31,72,0.78), rgba(14,16,22,0.96))',
      border: '1px solid rgba(167,139,250,0.20)',
      glow: '0 0 28px rgba(122,62,255,0.10), 0 18px 46px rgba(0,0,0,0.32)',
    };
  }

  return {
    key: 'free',
    label: 'Free',
    badge: 'BÁSICO',
    color: '#A0A6B0',
    icon: Star,
    benefits: ['Mensagens diárias grátis', 'Respostas essenciais', 'Memória básica'],
    cardBackground:
      'linear-gradient(135deg, rgba(255,255,255,0.045), rgba(14,16,22,0.96))',
    border: '1px solid rgba(255,255,255,0.075)',
    glow: '0 18px 46px rgba(0,0,0,0.30)',
  };
}

function SectionTitle({ children }) {
  return (
    <div className="mb-2.5 flex items-center gap-3 px-1">
      <p
        className="text-[9.5px] font-black uppercase tracking-[0.20em]"
        style={{ color: COLORS.muted2 }}
      >
        {children}
      </p>
      <div
        className="h-px flex-1"
        style={{
          background: 'linear-gradient(90deg, rgba(255,255,255,0.10), transparent)',
        }}
      />
    </div>
  );
}

function CircleIcon({ icon: Icon, color = COLORS.gold, danger = false, flat = false }) {
  return (
    <span
      className="w-8 h-8 flex items-center justify-center flex-shrink-0"
      style={{ background: 'transparent', border: 'none', boxShadow: 'none' }}
    >
      <Icon size={14} strokeWidth={2} style={{ color: danger ? COLORS.danger : color }} />
    </span>
  );
}

function UserAvatar({ user, size = 88, glow = true }) {
  const displayName = getDisplayName(user);
  const initial = displayName.charAt(0)?.toUpperCase() || '?';
  const avatarUrl = getAvatarUrl(user);

  const commonStyle = {
    width: size,
    height: size,
    borderRadius: '50%',
    border: '1.5px solid rgba(212,175,55,0.26)',
    boxShadow: glow
      ? '0 0 28px rgba(212,175,55,0.14), 0 12px 34px rgba(0,0,0,0.42)'
      : 'none',
    flexShrink: 0,
    overflow: 'hidden',
    boxSizing: 'border-box',
  };

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={displayName}
        style={{
          ...commonStyle,
          display: 'block',
          objectFit: 'cover',
          objectPosition: 'center',
        }}
      />
    );
  }

  return (
    <div
      style={{
        ...commonStyle,
        background: 'linear-gradient(135deg, rgba(122,62,255,0.30), rgba(212,175,55,0.16))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: COLORS.gold,
        fontSize: Math.max(22, size * 0.34),
        fontWeight: 800,
      }}
    >
      {initial}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, last = false }) {
  return (
    <div
      className="flex items-center gap-2.5 px-3 py-2.5"
      style={{ borderBottom: last ? 'none' : '1px solid rgba(255,255,255,0.040)' }}
    >
      <Icon size={14} strokeWidth={2} style={{ color: COLORS.muted2, flexShrink: 0 }} />

      <span className="text-[12.5px] flex-1" style={{ color: COLORS.muted }}>
        {label}
      </span>

      <span
        className="text-[12.5px] font-semibold text-right truncate"
        style={{ color: '#D7DAE3', maxWidth: '58%' }}
      >
        {value || '—'}
      </span>
    </div>
  );
}

function SettingsRow({ icon: Icon, label, danger = false, onPress, last = false, color, flat = false }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      onClick={onPress}
      className={`w-full flex items-center gap-3 ${flat ? 'px-0' : 'px-4'} py-3.5 text-left`}
      style={{
        minHeight: 48,
        background: 'transparent',
        border: 'none',
        borderBottom: last ? 'none' : '1px solid rgba(255,255,255,0.040)',
        color: danger ? COLORS.danger : COLORS.text,
      }}
    >
      <CircleIcon icon={Icon} color={color || COLORS.gold} danger={danger} flat={flat} />

      <span
        className="flex-1 min-w-0 text-[13px] font-semibold truncate"
        style={{ color: danger ? COLORS.danger : '#E8EAF0' }}
      >
        {label}
      </span>

      {!danger && <ChevronRight size={15} strokeWidth={2} style={{ color: '#454C5B' }} />}
    </motion.button>
  );
}

function EditProfileModal({ user, onClose, onSave }) {
  const initialName = useMemo(() => getDisplayName(user), [user]);
  const initialAvatar = useMemo(() => getAvatarUrl(user), [user]);

  const [name, setName] = useState(initialName);
  const [avatarPreview, setAvatarPreview] = useState(initialAvatar);
  const [selectedFile, setSelectedFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);

  useEffect(() => {
    setName(initialName);
    setAvatarPreview(initialAvatar);
    setSelectedFile(null);
    setNameFocused(false);
  }, [initialName, initialAvatar]);

  const trimmedName = name.trim();
  const nameChanged = trimmedName !== initialName.trim();
  const avatarChanged = Boolean(selectedFile) || avatarPreview !== initialAvatar;
  const hasChanges = nameChanged || avatarChanged;

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleRemovePhoto = () => {
    setSelectedFile(null);
    setAvatarPreview('');
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed || !user?.id) return;

    setSaving(true);

    try {
      let finalAvatarUrl = avatarPreview || '';

      if (selectedFile && emyApi?.integrations?.Core?.UploadFile) {
        const uploadRes = await emyApi.integrations.Core.UploadFile({ file: selectedFile });
        finalAvatarUrl = uploadRes?.file_url || uploadRes?.url || finalAvatarUrl;
      }

      try {
        await emyApi.auth.updateMe({
          full_name: trimmed,
          name: trimmed,
        });
      } catch (authErr) {
        logDevError('[AccountScreen] updateMe falhou, seguindo com User.update', authErr, 'warn');
      }

      try {
        await emyApi.entities.User.update(user.id, {
          full_name: trimmed,
          name: trimmed,
          avatar_url: finalAvatarUrl,
        });
      } catch (entityErr) {
        logDevError('[AccountScreen] User.update falhou', entityErr, 'warn');
      }

      saveStoredProfile(user, {
        full_name: trimmed,
        name: trimmed,
        avatar_url: finalAvatarUrl,
      });

      let freshAuthUser = {};
      try {
        const session = await emyApi.auth.getSession();
        if (session?.user) {
          freshAuthUser = await emyApi.auth.me();
        }
      } catch {}

      const storedProfile = getStoredProfile(user);
      const mergedUser = {
        ...user,
        ...freshAuthUser,
        ...storedProfile,
        full_name: trimmed,
        name: trimmed,
        avatar_url: finalAvatarUrl,
      };

      onSave?.(mergedUser);

      window.dispatchEvent(
        new CustomEvent('emy:user-updated', {
          detail: mergedUser,
        })
      );

      onClose?.();
    } catch (err) {
      logDevError('[AccountScreen] erro ao salvar perfil', err);
      alert('Erro ao salvar perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[140] flex items-center justify-center px-4 py-6"
      style={{
        backgroundColor: 'rgba(0,0,0,0.68)',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 48, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 48, opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg max-h-[78dvh] overflow-y-auto hide-scrollbar rounded-[24px] px-5 pt-4 pb-6"
        style={{
          background: 'linear-gradient(180deg, rgba(24,27,36,0.985), rgba(13,15,21,0.995))',
          border: '1px solid rgba(255,255,255,0.080)',
          boxShadow: '0 -18px 55px rgba(0,0,0,0.50)',
          paddingBottom: 'calc(22px + env(safe-area-inset-bottom))',
        }}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold tracking-[-0.02em]" style={{ color: COLORS.text }}>
              Editar Perfil
            </h2>
            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: COLORS.muted }}>
              Personalize como você aparece na Emy.
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onClose}
            aria-label="Fechar edição do perfil"
            className="w-9 h-9 flex items-center justify-center flex-shrink-0"
            style={{
              background: 'transparent',
              border: 'none',
              color: COLORS.muted,
            }}
          >
            <X size={17} strokeWidth={2} />
          </motion.button>
        </div>

        <div className="flex flex-col items-center mb-5">
          <div
            className="relative w-[92px] h-[92px] rounded-full flex items-center justify-center overflow-hidden text-[30px] font-bold mb-3"
            style={{
              background: 'linear-gradient(135deg, rgba(122,62,255,0.30), rgba(212,175,55,0.16))',
              color: COLORS.gold,
              border: '1px solid rgba(212,175,55,0.28)',
              boxShadow: '0 18px 44px rgba(0,0,0,0.34), 0 0 32px rgba(212,175,55,0.13)',
              boxSizing: 'border-box',
            }}
          >
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt="Prévia da foto do perfil"
                className="block w-full h-full rounded-full object-cover"
                style={{ objectPosition: 'center' }}
              />
            ) : (
              name?.charAt(0)?.toUpperCase() || 'E'
            )}
          </div>

          <div className="flex flex-col items-center">
            <label
              className="-mt-12 ml-[64px] mb-4 w-9 h-9 rounded-full cursor-pointer flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, rgba(212,175,55,0.98), rgba(180,140,28,0.96))',
                border: '2px solid rgba(13,15,21,0.98)',
                color: '#111318',
                boxShadow: '0 8px 18px rgba(0,0,0,0.34)',
              }}
            >
              <Camera size={15} strokeWidth={2.4} />
              <input type="file" accept="image/*" hidden onChange={handlePhotoChange} />
            </label>

            <button
              type="button"
              onClick={handleRemovePhoto}
              className="text-[11.5px] font-semibold flex items-center gap-1.5"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'rgba(252,165,165,0.82)',
              }}
            >
              <Trash2 size={12.5} strokeWidth={2} />
              Remover foto
            </button>
          </div>
        </div>

        <label
          className="block px-1 mb-2 text-[10px] font-bold uppercase tracking-[0.20em]"
          style={{ color: COLORS.muted2 }}
        >
          Nome de exibição
        </label>

        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onFocus={() => setNameFocused(true)}
          onBlur={() => setNameFocused(false)}
          className="w-full h-[46px] rounded-[16px] bg-transparent px-4 text-[14px] font-semibold outline-none mb-4"
          style={{
            color: COLORS.text,
            background: 'rgba(255,255,255,0.035)',
            border: nameFocused || nameChanged
              ? '1px solid rgba(212,175,55,0.30)'
              : '1px solid rgba(255,255,255,0.075)',
            boxShadow: nameFocused ? '0 0 0 3px rgba(212,175,55,0.070)' : 'none',
          }}
          placeholder="Seu nome"
        />

        <motion.button
          type="button"
          whileTap={{ scale: 0.975 }}
          onClick={handleSave}
          disabled={saving || !trimmedName || !hasChanges}
          className="w-full h-[46px] rounded-[16px] text-[13.5px] font-extrabold"
          style={{
            background: 'linear-gradient(135deg, #D4AF37, #BCA246)',
            color: '#111318',
            opacity: saving || !trimmedName || !hasChanges ? 0.48 : 1,
          }}
        >
          {saving ? 'Salvando...' : hasChanges ? 'Salvar alterações' : 'Nada para salvar'}
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

function PlanCard({ planCfg, credits, onManage, flat = false }) {
  const PlanIcon = planCfg.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={flat ? 'py-3' : 'rounded-[24px] p-4'}
      style={{
        background: flat ? 'transparent' : planCfg.cardBackground,
        border: flat ? 'none' : planCfg.border,
        boxShadow: flat ? 'none' : planCfg.glow,
      }}
    >
      <div className="flex items-start gap-3">
        <CircleIcon icon={PlanIcon} color={planCfg.color} flat={flat} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-[17px] font-extrabold leading-tight" style={{ color: COLORS.text }}>
              {planCfg.label}
            </h3>

            <span
              className="px-2 py-[3px] rounded-full text-[8.5px] font-extrabold uppercase tracking-[0.10em] flex-shrink-0"
              style={{
                color: planCfg.color,
                background: `${planCfg.color}16`,
                border: `1px solid ${planCfg.color}40`,
              }}
            >
              {planCfg.badge}
            </span>
          </div>

          <div className="mt-2.5 flex flex-col gap-1.5">
            {planCfg.benefits.map((benefit) => (
              <div key={benefit} className="flex items-center gap-2">
                <span
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: planCfg.color, opacity: 0.72 }}
                />
                <span className="text-[12.5px]" style={{ color: '#B7BDCC' }}>
                  {benefit}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        onClick={onManage}
        className={`w-full h-[42px] mt-4 text-[13px] font-extrabold ${
          flat ? '' : 'rounded-[16px]'
        }`}
        style={{
          background: flat ? 'transparent' : 'rgba(255,255,255,0.055)',
          border: flat
            ? '1px solid rgba(255,255,255,0.060)'
            : '1px solid rgba(255,255,255,0.080)',
          borderLeft: flat ? 'none' : undefined,
          borderRight: flat ? 'none' : undefined,
          borderBottom: flat ? 'none' : undefined,
          color: '#D9DCE6',
        }}
      >
        Gerenciar Assinatura
      </motion.button>
    </motion.div>
  );
}

function CreditsCard({ credits, planCfg, onBuy, flat = false }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
      className={`${flat ? 'py-3' : 'rounded-[24px] p-4'} flex items-center gap-3`}
      style={{
        background: flat
          ? 'transparent'
          : 'linear-gradient(135deg, rgba(25,27,34,0.94), rgba(13,15,21,0.96))',
        border: flat
          ? 'none'
          : planCfg.key === 'deluxe'
          ? '1px solid rgba(212,175,55,0.20)'
          : COLORS.border,
        boxShadow:
          flat
            ? 'none'
            : planCfg.key === 'deluxe'
            ? '0 0 28px rgba(212,175,55,0.075), 0 14px 34px rgba(0,0,0,0.28)'
            : '0 14px 34px rgba(0,0,0,0.28)',
      }}
    >
      <CircleIcon icon={Crown} color={planCfg.color} flat={flat} />

      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-extrabold leading-tight truncate" style={{ color: COLORS.text }}>
          {Number(credits || 0)} créditos pagos
        </p>
        <p className="text-[11px] mt-0.5 leading-snug" style={{ color: COLORS.muted }}>
          para usar além do limite diário grátis
        </p>
      </div>

      <motion.button
        type="button"
        whileTap={{ scale: 0.96 }}
        onClick={onBuy}
        className={`h-[38px] px-4 text-[12px] font-extrabold flex-shrink-0 ${
          flat ? '' : 'rounded-[15px]'
        }`}
        style={{
          background: flat ? 'transparent' : 'rgba(212,175,55,0.105)',
          border: flat ? 'none' : '1px solid rgba(212,175,55,0.22)',
          color: '#D6C06E',
        }}
      >
        Comprar
      </motion.button>
    </motion.div>
  );
}

function SummaryTile({ icon: Icon, label, value, color = COLORS.purple }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="min-w-0 rounded-[18px] p-3"
      style={{
        background: 'radial-gradient(ellipse at -8% -18%, rgba(212,175,55,0.18) 0%, rgba(212,175,55,0.065) 28%, transparent 72%)',
        border: '1px solid rgba(255,255,255,0.065)',
        border: 'none',
        borderTop: '1px solid rgba(212,175,55,0.14)',
        borderLeft: '1px solid rgba(212,175,55,0.07)',
        borderRight: '1px solid transparent',
        borderBottom: '1px solid transparent',
        boxShadow: 'none',
      }}
    >
      <div className="flex items-center gap-2">
        <span
          className="w-7 h-7 flex items-center justify-center flex-shrink-0"
          style={{
            background: 'transparent',
            border: 'none',
          }}
        >
          <Icon size={13} strokeWidth={2.1} style={{ color }} />
        </span>

        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: COLORS.muted2 }}>
            {label}
          </p>
          <p className="text-[13px] font-extrabold truncate" style={{ color: COLORS.text }}>
            {value}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export default function AccountScreen({ isOpen, onClose, onChangePassword, onOpenSubscription, asPage = false }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [isFloatingLayout, setIsFloatingLayout] = useState(() => {
    if (asPage) return false;
    if (typeof window === 'undefined') return false;
    const width = Number(window.visualViewport?.width || window.innerWidth || 0);
    return width >= 768;
  });
  const effectiveOpen = asPage || isOpen;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const updateLayout = () => {
      if (asPage) {
        setIsFloatingLayout(false);
        return;
      }

      const width = Number(window.visualViewport?.width || window.innerWidth || 0);
      setIsFloatingLayout(width >= 768);
    };

    updateLayout();
    window.addEventListener('resize', updateLayout);
    window.visualViewport?.addEventListener?.('resize', updateLayout);

    return () => {
      window.removeEventListener('resize', updateLayout);
      window.visualViewport?.removeEventListener?.('resize', updateLayout);
    };
  }, [asPage]);

  useEffect(() => {
    if (!effectiveOpen) return;

    let active = true;

    const loadUser = async () => {
      try {
        const session = await emyApi.auth.getSession();

        if (!session?.user) {
          if (active) setUser(null);
          return;
        }

        const freshUser = await emyApi.auth.me();
        if (!active) return;
        const storedProfile = getStoredProfile(freshUser);
        setUser({ ...freshUser, ...storedProfile });
      } catch {}
    };

    loadUser();

    const handleUserUpdated = (event) => {
      if (event?.detail) {
        setUser((prev) => ({ ...prev, ...event.detail }));
        return;
      }

      loadUser();
    };

    window.addEventListener('emy:user-updated', handleUserUpdated);

    return () => {
      active = false;
      window.removeEventListener('emy:user-updated', handleUserUpdated);
    };
  }, [effectiveOpen]);

  const displayName = getDisplayName(user);
  const firstName = getFirstName(displayName);
  const profileNameRef = useRef(null);
  const [compactHeaderVisible, setCompactHeaderVisible] = useState(false);
  const planCfg = useMemo(() => getPlanConfig(user?.plan || 'free'), [user?.plan]);
  const credits = Number(user?.credits || 0);
  const messagesToday = getMessagesToday(user);
  const memberSince = formatMemberSince(user);
  const accountId = getAccountId(user);

  useEffect(() => {
    if (!asPage || !effectiveOpen) return undefined;
    const updateCompactHeader = () => {
      const rect = profileNameRef.current?.getBoundingClientRect();
      setCompactHeaderVisible(Boolean(rect && rect.bottom <= 118));
    };
    updateCompactHeader();
    window.addEventListener('scroll', updateCompactHeader, true);
    window.addEventListener('resize', updateCompactHeader);
    return () => {
      window.removeEventListener('scroll', updateCompactHeader, true);
      window.removeEventListener('resize', updateCompactHeader);
    };
  }, [asPage, effectiveOpen]);

  const openPage = (pageName) => {
    navigate(createPageUrl(pageName));
    onClose?.();
  };

  const openSubscription = () => {
    onClose?.();

    if (onOpenSubscription) {
      window.setTimeout(() => {
        onOpenSubscription();
      }, 80);
      return;
    }

    navigate(createPageUrl('Subscription'));
  };

  const handleProfileSaved = (updatedUser) => {
    setUser(updatedUser);
    setEditProfileOpen(false);
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem('emy_display_name');
      localStorage.removeItem('emy_avatar_preview');
      await emyApi.auth.logout();
      window.dispatchEvent(new CustomEvent('emy:user-updated', { detail: null }));
      window.location.href = '/login';
    } catch (err) {
      logDevError('[AccountScreen] erro ao sair', err);
      window.location.href = '/login';
    }
  };

  const handleChangePassword = () => {
    if (onChangePassword) {
      onChangePassword();
      return;
    }

    alert('Para alterar sua senha, saia da conta e use "Esqueci minha senha" na tela de login.');
  };

  return (
    <>
      <AnimatePresence>
        {effectiveOpen && (
          <motion.div
            className={`hide-scrollbar ${
              asPage
                ? 'relative z-10 min-h-screen overflow-y-auto'
                : `fixed inset-0 z-[80] ${
                    isFloatingLayout
                ? 'flex items-center justify-center overflow-hidden px-4 py-5'
                : 'overflow-y-auto'
                  }`
            }`}
            style={{
              background: isFloatingLayout
                ? 'rgba(3,5,9,0.30)'
                : 'radial-gradient(circle at 50% 0%, rgba(212,175,55,0.045), transparent 26%), #0B0D12',
              paddingBottom: asPage ? 'calc(86px + env(safe-area-inset-bottom))' : undefined,
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={!asPage && isFloatingLayout ? onClose : undefined}
          >
            {asPage && (
              <AnimatePresence>
                {compactHeaderVisible && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed left-0 right-0 top-0 z-[60] px-5 pt-4 pb-9 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(11,13,18,1) 0%, rgba(11,13,18,0.96) 50%, rgba(11,13,18,0.55) 76%, rgba(11,13,18,0) 100%)' }}>
                    <div className="mx-auto flex max-w-[430px] items-center justify-between gap-3 pointer-events-auto">
                      <strong className="truncate text-[18px] font-extrabold text-white">{firstName}</strong>
                      <button type="button" onClick={() => setEditProfileOpen(true)} className="flex items-center gap-1.5 text-[12px] font-bold" style={{ color: '#D4AF37', background: 'transparent', border: 'none' }}><Edit2 size={14} />Editar</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
            <div
  className={`${
    isFloatingLayout
      ? 'w-full max-w-[430px]'
      : 'min-h-full px-5 pt-5 pb-9'
  }`}
  style={{
    paddingBottom: isFloatingLayout
      ? undefined
      : 'calc(24px + env(safe-area-inset-bottom))',
  }}
>
              <div
  className={`relative ${
    isFloatingLayout
      ? 'max-h-[calc(100dvh-42px)] w-full overflow-y-auto hide-scrollbar rounded-[30px] px-5 pt-5 pb-6'
      : 'max-w-[430px] mx-auto'
  }`}
  style={
    isFloatingLayout
      ? {
          background:
            'linear-gradient(180deg, #13161E, #0A0C11)',
          border: '1px solid rgba(255,255,255,0.075)',
          boxShadow:
            '0 24px 64px rgba(0,0,0,0.66), 0 0 28px rgba(122,62,255,0.055)',
        }
      : undefined
  }
  onClick={(event) => event.stopPropagation()}
>
                {!asPage && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={onClose}
                  className="sticky flex items-center justify-center"
                  style={{
                    top: isFloatingLayout ? 14 : 12,
                    left: isFloatingLayout ? 0 : 0,
                    width: 44,
                    height: 44,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid rgba(255,255,255,0.065)',
                    boxShadow: '0 10px 24px rgba(0,0,0,0.22)',
                    color: '#E8EAF0',
                    zIndex: 35,
                    marginBottom: -44,
                  }}
                  aria-label="Voltar"
                >
                  <ArrowLeft size={18} strokeWidth={2.05} />
                </motion.button>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  className={`${isFloatingLayout ? 'mt-2' : 'mt-1'} relative overflow-hidden rounded-[24px] px-5 py-5 text-center`}
                  style={{
                    background:
                      planCfg.key === 'deluxe'
                        ? 'radial-gradient(circle at 50% 0%, rgba(212,175,55,0.16), transparent 42%), linear-gradient(180deg, rgba(24,25,31,0.88), rgba(12,14,20,0.92))'
                        : 'radial-gradient(circle at 50% 0%, rgba(122,62,255,0.13), transparent 44%), linear-gradient(180deg, rgba(25,27,36,0.88), rgba(12,14,20,0.92))',
                    border:
                      planCfg.key === 'deluxe'
                        ? '1px solid rgba(212,175,55,0.18)'
                        : '1px solid rgba(255,255,255,0.075)',
                    boxShadow:
                      planCfg.key === 'deluxe'
                        ? '0 18px 48px rgba(0,0,0,0.32), 0 0 34px rgba(212,175,55,0.09)'
                        : '0 18px 48px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.035)',
                    background: 'radial-gradient(ellipse at 18% 0%, rgba(212,175,55,0.13) 0%, rgba(212,175,55,0.045) 30%, transparent 68%)',
                    border: 'none',
                    boxShadow: 'none',
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                  }}
                >
                  <span
                    className="absolute right-4 top-4 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.12em]"
                    style={{
                      color: planCfg.color,
                      background: `${planCfg.color}14`,
                      border: `1px solid ${planCfg.color}38`,
                    }}
                  >
                    {planCfg.label}
                  </span>

                  <div className="relative inline-flex mb-3">
                    <UserAvatar user={user} size={76} />

                    {planCfg.key === 'deluxe' && (
                      <span
                        className="absolute -right-1 bottom-0 w-8 h-8 rounded-[13px] flex items-center justify-center"
                        style={{
                          background: 'rgba(20,22,27,0.96)',
                          border: '1px solid rgba(212,175,55,0.30)',
                          boxShadow: '0 0 18px rgba(212,175,55,0.16)',
                        }}
                      >
                        <Crown size={14} strokeWidth={2} style={{ color: COLORS.gold }} />
                      </span>
                    )}
                  </div>

                  <h1 ref={profileNameRef} className="text-[22px] font-extrabold leading-tight tracking-[-0.04em]" style={{ color: COLORS.text }}>
                    {firstName}
                  </h1>

                  <p className="mt-0.5 text-[12.5px] truncate" style={{ color: COLORS.muted, maxWidth: 260, marginLeft: 'auto', marginRight: 'auto' }}>
                    {user?.email || '—'}
                  </p>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.975 }}
                    onClick={() => setEditProfileOpen(true)}
                    className="h-[38px] px-1 inline-flex items-center justify-center gap-2 mt-4"
                    style={{ background: 'transparent', border: 'none', color: '#D4AF37' }}
                  >
                    <Edit2 size={15} strokeWidth={2} />
                    <span className="text-[12.5px] font-bold">Editar perfil</span>
                  </motion.button>
                </motion.div>

                <div className="mt-4">
                  <SectionTitle>Uso da Emy</SectionTitle>
                  <div className="grid grid-cols-2 gap-2.5">
                    <SummaryTile
                      icon={planCfg.icon}
                      label="Plano"
                      value={planCfg.label}
                      color={planCfg.color}
                    />
                    <SummaryTile
                      icon={Crown}
                      label="Créditos"
                      value={Number(credits || 0)}
                      color={COLORS.gold}
                    />
                    <SummaryTile
                      icon={Zap}
                      label="Hoje"
                      value={`${messagesToday} msgs`}
                      color={COLORS.purple}
                    />
                    <SummaryTile
                      icon={BadgeCheck}
                      label="Status"
                      value="Ativo"
                      color="#6EE7B7"
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <SectionTitle>Minha conta</SectionTitle>
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                    className={`${isFloatingLayout ? '' : 'rounded-[24px]'} overflow-hidden`}
                    style={{
                      background: isFloatingLayout
                        ? '#101218'
                        : 'radial-gradient(ellipse at -8% -18%, rgba(212,175,55,0.18) 0%, rgba(212,175,55,0.065) 28%, transparent 74%)',
                      borderTop: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.14)',
                      borderLeft: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.07)',
                      borderRight: '1px solid transparent',
                      borderBottom: '1px solid transparent',
                      border: isFloatingLayout
                        ? '1px solid rgba(255,255,255,0.050)'
                        : 'none',
                      borderLeft: isFloatingLayout ? 'none' : undefined,
                      borderRight: isFloatingLayout ? 'none' : undefined,
                      borderTop: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.14)',
                      borderLeft: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.07)',
                      borderRight: '1px solid transparent',
                      borderBottom: '1px solid transparent',
                      boxShadow: 'none',
                    }}
                  >
                    <SettingsRow
                      icon={Edit2}
                      label="Editar perfil"
                      color={planCfg.color}
                      onPress={() => setEditProfileOpen(true)}
                      flat={isFloatingLayout}
                    />
                    <InfoRow icon={UserRound} label="Nome" value={displayName} />
                    <InfoRow icon={Mail} label="E-mail" value={user?.email || '—'} />
                    <InfoRow icon={CalendarDays} label="Membro desde" value={memberSince} />
                    <InfoRow icon={Fingerprint} label="ID da conta" value={accountId} last />
                  </motion.div>
                </div>

                <div className="mt-5">
                  <SectionTitle>Assinatura</SectionTitle>
                  <PlanCard
                    planCfg={planCfg}
                    credits={credits}
                    onManage={() => openSubscription()}
                    flat={isFloatingLayout}
                  />

                  <div className="mt-3">
                    <CreditsCard
                      credits={credits}
                      planCfg={planCfg}
                      onBuy={() => openSubscription()}
                      flat={isFloatingLayout}
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <SectionTitle>Segurança e dados</SectionTitle>
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                    className={`${isFloatingLayout ? '' : 'rounded-[24px]'} overflow-hidden`}
                    style={{
                      background: isFloatingLayout
                        ? '#101218'
                        : 'radial-gradient(ellipse at -8% -18%, rgba(212,175,55,0.18) 0%, rgba(212,175,55,0.065) 28%, transparent 74%)',
                      borderTop: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.14)',
                      borderLeft: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.07)',
                      borderRight: '1px solid transparent',
                      borderBottom: '1px solid transparent',
                      border: isFloatingLayout
                        ? '1px solid rgba(255,255,255,0.050)'
                        : 'none',
                      borderLeft: isFloatingLayout ? 'none' : undefined,
                      borderRight: isFloatingLayout ? 'none' : undefined,
                      borderTop: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.14)',
                      borderLeft: isFloatingLayout ? 'none' : '1px solid rgba(212,175,55,0.07)',
                      borderRight: '1px solid transparent',
                      borderBottom: '1px solid transparent',
                      boxShadow: 'none',
                    }}
                  >
                    <SettingsRow
                      icon={LockKeyhole}
                      label="Alterar senha"
                      color={planCfg.color}
                      onPress={handleChangePassword}
                      flat={isFloatingLayout}
                    />
                    <SettingsRow
                      icon={Shield}
                      label="Política de privacidade"
                      color={planCfg.color}
                      flat={isFloatingLayout}
                      onPress={() => {
                        navigate('/privacy');
                        onClose?.();
                      }}
                    />
                    <SettingsRow
                      icon={Shield}
                      label="Termos de uso"
                      color={planCfg.color}
                      flat={isFloatingLayout}
                      last
                      onPress={() => {
                        navigate('/terms');
                        onClose?.();
                      }}
                    />
                  </motion.div>
                </div>

                <div className="mt-5">
                  <SectionTitle>Sessão</SectionTitle>
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className={`${isFloatingLayout ? '' : 'rounded-[24px]'} overflow-hidden`}
                    style={{
                      background: isFloatingLayout
                        ? '#101218'
                        : 'linear-gradient(180deg, rgba(35,18,21,0.44), rgba(12,14,20,0.94))',
                      border: isFloatingLayout
                        ? '1px solid rgba(255,255,255,0.050)'
                        : '1px solid rgba(248,113,113,0.12)',
                      borderLeft: isFloatingLayout ? 'none' : undefined,
                      borderRight: isFloatingLayout ? 'none' : undefined,
                      boxShadow: isFloatingLayout
                        ? 'none'
                        : '0 14px 36px rgba(0,0,0,0.24)',
                    }}
                  >
                    <SettingsRow
                      icon={LogOut}
                      label="Sair da conta"
                      danger
                      last
                      onPress={handleLogout}
                      flat={isFloatingLayout}
                    />
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editProfileOpen && (
          <EditProfileModal
            user={user}
            onClose={() => setEditProfileOpen(false)}
            onSave={handleProfileSaved}
          />
        )}
      </AnimatePresence>
    </>
  );
}
