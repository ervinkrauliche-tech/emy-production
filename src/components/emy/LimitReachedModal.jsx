import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock3, Coins, Crown, X } from 'lucide-react';

export default function LimitReachedModal({
  isOpen,
  onClose,
  credits = 0,
  plan = 'free',
  resetCountdown = '',
  onUseCredits,
  onOpenSubscription,
  onBuyCredits,
}) {
  const safeCredits = Number(credits || 0);
  const normalizedPlan = String(plan || 'free').toLowerCase();
  const hasCredits = safeCredits > 0;

  const message = normalizedPlan === 'free'
    ? 'Chegamos no limite de hoje. Eu volto a responder normalmente quando suas mensagens renovarem.'
    : 'Chegamos no limite disponível agora. Quando renovar, a gente continua daqui.';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[90] pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto absolute left-4 right-4 mx-auto max-w-[560px]"
            style={{ top: 'calc(var(--emy-safe-top) + 250px)' }}
          >
            <div
              className="relative rounded-[26px] px-5 py-4"
              style={{
                background: 'linear-gradient(155deg, rgba(28,24,25,0.92), rgba(15,16,22,0.94))',
                border: '1px solid rgba(255,255,255,0.10)',
                boxShadow: '0 16px 42px rgba(0,0,0,0.42)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full"
                style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.62)' }}
              >
                <X size={15} />
              </button>

              <div className="pr-9">
                <div className="mb-1 text-[12px] font-semibold tracking-wide" style={{ color: '#D8B75A' }}>
                  Emy
                </div>
                <p className="text-[15px] font-medium leading-relaxed text-white">{message}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[12px]" style={{ color: 'rgba(255,255,255,0.60)' }}>
                  <Clock3 size={13} />
                  {resetCountdown ? `Renova em ${resetCountdown}` : 'Renova no próximo reset diário'}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {hasCredits && (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={onUseCredits}
                    className="flex h-10 items-center gap-2 rounded-full px-4 text-[12px] font-bold text-white"
                    style={{ background: 'rgba(122,62,255,0.88)', border: '1px solid rgba(167,139,250,0.32)' }}
                  >
                    <Coins size={15} />
                    Usar créditos ({safeCredits})
                  </motion.button>
                )}

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={onOpenSubscription}
                  className="flex h-10 items-center gap-2 rounded-full px-4 text-[12px] font-bold"
                  style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.28)', color: '#E4C764' }}
                >
                  <Crown size={15} />
                  Ver planos
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={onBuyCredits || onOpenSubscription}
                  className="h-10 rounded-full px-4 text-[12px] font-semibold"
                  style={{ background: 'rgba(255,255,255,0.055)', border: '1px solid rgba(255,255,255,0.10)', color: '#ECEEF5' }}
                >
                  Comprar créditos
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
