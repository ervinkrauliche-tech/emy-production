import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export const EMY_MODES = [
  {
    id: 'conexao',
    emoji: '💜',
    name: 'Empática',
    desc: 'Mais emocional e compreensiva',
    color: '#A78BFA',
    border: 'rgba(167,139,250,0.35)',
    bg: 'rgba(122,62,255,0.1)',
    glow: 'rgba(122,62,255,0.2)',
  },
  {
    id: 'flertar',
    emoji: '🔥',
    name: 'Sedutora',
    desc: 'Mais ousada e envolvente',
    color: '#F87171',
    border: 'rgba(239,68,68,0.35)',
    bg: 'rgba(239,68,68,0.08)',
    glow: 'rgba(239,68,68,0.18)',
  },
  {
    id: 'estrategia',
    emoji: '🧠',
    name: 'Estratégica',
    desc: 'Mais analítica e planejada',
    color: '#34D399',
    border: 'rgba(52,211,153,0.35)',
    bg: 'rgba(52,211,153,0.08)',
    glow: 'rgba(52,211,153,0.18)',
  },
  {
    id: 'direta',
    emoji: '🎯',
    name: 'Direta',
    desc: 'Curta e objetiva',
    color: '#D4AF37',
    border: 'rgba(212,175,55,0.35)',
    bg: 'rgba(212,175,55,0.08)',
    glow: 'rgba(212,175,55,0.18)',
  },
];

export function getEmyMode(id) {
  return EMY_MODES.find(m => m.id === id) || EMY_MODES[0];
}

export function getStoredMode() {
  try { return localStorage.getItem('emy_mode') || 'conexao'; } catch { return 'conexao'; }
}

// ── Mode Card in sidebar ────────────────────────────────────────────────────
export function EmyModeCard({ onOpenModal }) {
  const [modeId, setModeId] = useState(getStoredMode);
  const mode = getEmyMode(modeId);

  React.useEffect(() => {
    const handler = () => setModeId(getStoredMode());
    window.addEventListener('emy_mode_changed', handler);
    return () => window.removeEventListener('emy_mode_changed', handler);
  }, []);

  return (
    <div className="px-4 mb-1">
      <motion.button
        whileTap={{ scale: 0.98 }}
        onClick={onOpenModal}
        className="w-full rounded-2xl px-4 py-3 flex items-center gap-3 text-left"
        style={{
          background: mode.bg || 'rgba(255,255,255,0.04)',
          border: `1.5px solid ${mode.border || 'rgba(122,62,255,0.25)'}`,
          boxShadow: `0 8px 24px rgba(0,0,0,0.25), 0 0 14px ${mode.glow || 'rgba(122,62,255,0.25)'}`,
          backdropFilter: 'blur(10px)',
        }}
      >
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: 10,
            background: mode.bg || 'linear-gradient(135deg, #7A3EFF, #A78BFA)',
            border: `1px solid ${mode.border || 'rgba(122,62,255,0.35)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0 4px 12px ${mode.glow || 'rgba(122,62,255,0.4)'}`,
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 14 }}>{mode.emoji}</span>
        </div>

        <div className="flex flex-col flex-1 min-w-0">
          <span
            className="text-[10px] font-semibold uppercase tracking-widest mb-0.5"
            style={{ color: 'rgba(160,166,176,0.38)' }}
          >
            Modo atual
          </span>

          <span
            className="text-[14px] font-semibold leading-tight"
            style={{ color: mode.color || '#FFFFFF' }}
          >
            {mode.name}
          </span>
        </div>

        <span
          className="flex-shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold"
          style={{
            background: mode.bg || 'rgba(122,62,255,0.18)',
            border: `1px solid ${mode.border || 'rgba(122,62,255,0.35)'}`,
            boxShadow: `0 2px 8px ${mode.glow || 'rgba(122,62,255,0.25)'}`,
            color: mode.color || '#A78BFA',
          }}
        >
          Trocar
        </span>
      </motion.button>
    </div>
  );
}

// ── Mode Modal ──────────────────────────────────────────────────────────────
export default function EmyModeModal({ isOpen, onClose }) {
  const [selected, setSelected] = useState(getStoredMode);
  const [confirmed, setConfirmed] = useState(false);

  const handleSelect = (id) => {
    setSelected(id);
    try { localStorage.setItem('emy_mode', id); } catch {}
    window.dispatchEvent(new Event('emy_mode_changed'));
    setConfirmed(true);
    setTimeout(() => {
      setConfirmed(false);
      onClose();
    }, 1400);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 z-[60]"
            style={{ backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-[61] rounded-t-[28px] px-5 pb-8 pt-5"
            style={{
              background: '#0E1018',
              border: '1.5px solid rgba(122,62,255,0.2)',
              boxShadow: '0 -8px 48px rgba(0,0,0,0.7), 0 0 32px rgba(122,62,255,0.08)',
            }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          >
            {/* Handle */}
            <div className="w-10 h-1 rounded-full mx-auto mb-5" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }} />

            <AnimatePresence mode="wait">
              {confirmed ? (
                <motion.div
                  key="confirmed"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-8 gap-3"
                >
                  <span className="text-[40px]">{getEmyMode(selected).emoji}</span>
                  <p className="text-[17px] font-bold text-white">{getEmyMode(selected).name} ativada!</p>
                  <p className="text-[14px]" style={{ color: 'rgba(160,166,176,0.65)' }}>
                    Agora vou adaptar minhas respostas 😉
                  </p>
                </motion.div>
              ) : (
                <motion.div key="options" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="text-[16px] font-bold text-white mb-1">Como você quer que eu te responda?</p>
                  <p className="text-[13px] mb-5" style={{ color: 'rgba(160,166,176,0.5)' }}>
                    Escolha um estilo de resposta
                  </p>

                  <div className="flex flex-col gap-3">
                    {EMY_MODES.map((mode, i) => {
                      const isActive = selected === mode.id;
                      return (
                        <motion.button
                          key={mode.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.05 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => handleSelect(mode.id)}
                          className="flex items-center gap-4 px-4 py-3.5 rounded-2xl text-left relative overflow-hidden"
                          style={{
                            background: isActive ? mode.bg : 'rgba(255,255,255,0.03)',
                            border: `1.5px solid ${isActive ? mode.border : 'rgba(255,255,255,0.07)'}`,
                            boxShadow: isActive ? `0 0 16px ${mode.glow}` : 'none',
                            transition: 'border 0.2s, box-shadow 0.2s, background 0.2s',
                          }}
                        >
                          <span className="text-[26px] flex-shrink-0">{mode.emoji}</span>
                          <div className="flex flex-col flex-1">
                            <span className="text-[15px] font-semibold" style={{ color: isActive ? mode.color : '#E0E0E0' }}>
                              {mode.name}
                            </span>
                            <span className="text-[13px]" style={{ color: 'rgba(160,166,176,0.55)' }}>
                              {mode.desc}
                            </span>
                          </div>
                          {isActive && (
                            <motion.div
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                              style={{ background: mode.bg, border: `1px solid ${mode.border}` }}
                            >
                              <span className="text-[11px]">✓</span>
                            </motion.div>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}