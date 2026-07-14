import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, LogOut, Zap } from 'lucide-react';
import { emyApi } from '@/api/emyBackendClient';
import { createPageUrl } from '@/utils';
import { useNavigate } from 'react-router-dom';

export default function SettingsModal({ isOpen, onClose, user }) {
  const [vibration, setVibration] = useState(() => localStorage.getItem('emy_vibration') !== 'false');
  const [animations, setAnimations] = useState(() => localStorage.getItem('emy_animations') !== 'false');
  const [notifications, setNotifications] = useState(() => localStorage.getItem('emy_notifications') !== 'false');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const navigate = useNavigate();

  const handleVibrationChange = () => {
    const newVal = !vibration;
    setVibration(newVal);
    localStorage.setItem('emy_vibration', newVal);
  };

  const handleAnimationsChange = () => {
    const newVal = !animations;
    setAnimations(newVal);
    localStorage.setItem('emy_animations', newVal);
  };

  const handleNotificationsChange = () => {
    const newVal = !notifications;
    setNotifications(newVal);
    localStorage.setItem('emy_notifications', newVal);
  };

  const handleLogout = async () => {
    try {
      await emyApi.auth.logout();
      window.location.href = '/login';
    } catch {
      window.location.href = '/login';
    }
  };

  const handleViewPlans = () => {
    navigate(createPageUrl('Subscription'));
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 z-[100]"
            style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            className="fixed left-1/2 z-[101] rounded-[24px]"
            style={{
              width: 'min(90vw, 380px)',
              maxHeight: 'min(80vh, calc(100vh - 40px))',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              backgroundColor: '#13151E',
              border: '1px solid rgba(122,62,255,0.22)',
              boxShadow: '0 12px 48px rgba(0,0,0,0.6), 0 0 24px rgba(122,62,255,0.1)',
              display: 'flex',
              flexDirection: 'column',
            }}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
              <h2 className="text-[17px] font-bold text-white">Configurações</h2>
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
aria-label="Fechar configurações"
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
              >
                <X className="w-4 h-4" style={{ color: '#5A6070' }} />
              </motion.button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto hide-scrollbar flex-1">
              {/* Conta */}
              <div className="px-5 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: '#2E3340' }}>
                  Conta
                </p>
                <div className="space-y-2 mb-3">
                  <p className="text-[13px]" style={{ color: '#A0A6B0' }}>
                    {user?.full_name || 'Usuário'}
                  </p>
                  <p className="text-[12px]" style={{ color: '#5A6070' }}>
                    {user?.email}
                  </p>
                </div>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setShowLogoutConfirm(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium"
                  style={{
                    backgroundColor: 'rgba(239,68,68,0.1)',
                    border: '1px solid rgba(239,68,68,0.2)',
                    color: '#EF4444',
                  }}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair da conta
                </motion.button>
              </div>

              {/* Plano */}
              <div className="px-5 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: '#2E3340' }}>
                  Plano
                </p>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[13px]" style={{ color: '#A0A6B0' }}>
                    Plano atual
                  </span>
                  <span className="text-[12px] font-semibold px-2 py-1 rounded-full" style={{ backgroundColor: 'rgba(122,62,255,0.15)', color: '#A78BFA' }}>
                    Gratuito
                  </span>
                </div>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={handleViewPlans}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium"
                  style={{
                    background: 'linear-gradient(135deg, rgba(122,62,255,0.15), rgba(90,40,200,0.1))',
                    border: '1px solid rgba(122,62,255,0.28)',
                    color: '#A78BFA',
                  }}
                >
                  <Zap className="w-3.5 h-3.5" />
                  Ver planos
                </motion.button>
              </div>

              {/* Preferências */}
              <div className="px-5 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: '#2E3340' }}>
                  Preferências
                </p>
                <div className="space-y-3">
                  <ToggleItem
                    label="Vibração ao copiar"
                    enabled={vibration}
                    onChange={handleVibrationChange}
                  />
                  <ToggleItem
                    label="Animação de digitação"
                    enabled={animations}
                    onChange={handleAnimationsChange}
                  />
                </div>
              </div>

              {/* Notificações */}
              <div className="px-5 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: '#2E3340' }}>
                  Notificações
                </p>
                <ToggleItem
                  label="Ativar notificações"
                  enabled={notifications}
                  onChange={handleNotificationsChange}
                />
              </div>

              {/* Sobre */}
              <div className="px-5 py-5">
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: '#2E3340' }}>
                  Sobre
                </p>
                <div className="space-y-2">
                  <p className="text-[13px]" style={{ color: '#A0A6B0' }}>
                    Versão 1.0.0
                  </p>
                  <p className="text-[12px] leading-relaxed" style={{ color: '#5A6070' }}>
                    Emy é sua assistente de IA especializada em dinâmicas amorosas. Aqui para te ajudar com dicas, análises e conselhos.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Logout Confirmation */}
          <AnimatePresence>
            {showLogoutConfirm && (
              <motion.div
                className="fixed inset-0 z-[102] flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowLogoutConfirm(false)}
              >
                <motion.div
                  className="bg-[#13151E] border rounded-2xl px-6 py-5 max-w-xs"
                  style={{ border: '1px solid rgba(239,68,68,0.25)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <p className="text-[14px] font-medium text-white mb-4">Tem certeza que quer sair?</p>
                  <div className="flex gap-2">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setShowLogoutConfirm(false)}
                      className="flex-1 px-3 py-2 rounded-lg text-[13px] font-medium"
                      style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: '#A0A6B0' }}
                    >
                      Cancelar
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={handleLogout}
                      className="flex-1 px-3 py-2 rounded-lg text-[13px] font-medium"
                      style={{ backgroundColor: 'rgba(239,68,68,0.15)', color: '#EF4444' }}
                    >
                      Sair
                    </motion.button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>
  );
}

function ToggleItem({ label, enabled, onChange }) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={onChange}
      className="flex items-center justify-between w-full px-3 py-2.5 rounded-lg"
      style={{
        backgroundColor: 'rgba(255,255,255,0.03)',
        border: `1px solid ${enabled ? 'rgba(122,62,255,0.25)' : 'rgba(255,255,255,0.06)'}`,
      }}
    >
      <span className="text-[13px]" style={{ color: enabled ? '#C4B5FD' : '#A0A6B0' }}>
        {label}
      </span>
      <div
        className="w-10 h-6 rounded-full flex items-center px-0.5 transition-all"
        style={{
          backgroundColor: enabled ? 'rgba(122,62,255,0.4)' : 'rgba(255,255,255,0.08)',
        }}
      >
        <motion.div
          className="w-5 h-5 rounded-full flex-shrink-0"
          style={{
            backgroundColor: enabled ? '#A78BFA' : '#2A2F3C',
          }}
          animate={{ x: enabled ? 18 : 0 }}
          transition={{ duration: 0.2 }}
        />
      </div>
    </motion.button>
  );
}
