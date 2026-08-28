import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, ArrowRight, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function LimitReachedModal({
  isOpen,
  onClose,
  credits = 0,
  plan = 'free',
  resetCountdown = '',
  onUseCredits,
  onOpenSubscription,
}) {
  if (!isOpen) return null;

  const safeCredits = Number(credits || 0);
  const normalizedPlan = String(plan || 'free').toLowerCase();
  const hasCredits = safeCredits > 0;
  const detailText =
    normalizedPlan === 'free'
      ? 'Voce usou suas mensagens gratis de hoje.'
      : hasCredits
        ? `Voce ainda tem ${safeCredits} credito${safeCredits === 1 ? '' : 's'} disponivel${safeCredits === 1 ? '' : 's'}.`
        : 'Seus creditos acabaram.';

  const plansButton = (
    <motion.span
      whileTap={{ scale: 0.97 }}
      className="w-full py-3.5 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2"
      style={{
        background: 'linear-gradient(135deg, rgba(212,175,55,0.18), rgba(184,150,31,0.14))',
        border: '1px solid rgba(212,175,55,0.28)',
        color: '#D4AF37',
      }}
    >
      Ver planos
      <ArrowRight className="w-4 h-4" />
    </motion.span>
  );

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          className="absolute inset-0"
          style={{ backgroundColor: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
          onClick={onClose}
        />

        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          className="relative z-10 w-full max-w-md rounded-t-[28px] p-6 pb-10"
          style={{
            background: 'linear-gradient(160deg, #13151E 0%, #0F1115 100%)',
            border: '1px solid rgba(212,175,55,0.2)',
            borderBottom: 'none',
            boxShadow: '0 -8px 40px rgba(0,0,0,0.6)',
          }}
        >
          <button
            onClick={onClose}
            aria-label="Fechar aviso de limite"
            className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
          >
            <X className="w-4 h-4" style={{ color: '#5A6070' }} />
          </button>

          <div className="flex justify-center mb-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, rgba(212,175,55,0.2), rgba(212,175,55,0.08))',
                border: '1.5px solid rgba(212,175,55,0.35)',
                boxShadow: '0 0 28px rgba(212,175,55,0.15)',
              }}
            >
              <Zap className="w-7 h-7" style={{ color: '#D4AF37' }} />
            </div>
          </div>

          <h2 className="text-[18px] font-bold text-white text-center mb-2">
            Limite diario atingido
          </h2>
          <p className="text-[13px] text-center mb-6 leading-relaxed" style={{ color: '#8E95A8' }}>
            {detailText} As mensagens renovam no proximo reset diario.
            {resetCountdown ? ` Reset em ${resetCountdown}.` : ''}
          </p>

          <div className="flex flex-col gap-3">
            {hasCredits && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  onUseCredits?.();
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2"
                style={{
                  background: 'linear-gradient(135deg, #7A3EFF, #5B21B6)',
                  color: '#fff',
                  boxShadow: '0 4px 18px rgba(122,62,255,0.35)',
                }}
              >
                <Zap className="w-4 h-4" />
                Usar creditos ({safeCredits})
              </motion.button>
            )}

            {typeof onOpenSubscription === 'function' ? (
              <button
                type="button"
                className="w-full text-left"
                onClick={() => {
                  onClose();
                  onOpenSubscription();
                }}
              >
                {plansButton}
              </button>
            ) : (
              <Link to={createPageUrl('Subscription')} className="no-underline" onClick={onClose}>
                {plansButton}
              </Link>
            )}

            <Link to={createPageUrl('Subscription') + '?tab=credits'} className="no-underline" onClick={onClose}>
              <motion.span
                whileTap={{ scale: 0.97 }}
                className="w-full py-3.5 rounded-2xl text-[14px] font-semibold flex items-center justify-center"
                style={{
                  background: 'rgba(255,255,255,0.045)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: '#E8EAF0',
                }}
              >
                Comprar creditos
              </motion.span>
            </Link>

            <button
              onClick={onClose}
              className="w-full py-3 text-[13px]"
              style={{ color: '#5A6070' }}
            >
              Entendi
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
