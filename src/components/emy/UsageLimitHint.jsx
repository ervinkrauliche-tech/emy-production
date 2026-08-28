import React from 'react';
import { motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function UsageLimitHint({
  messagesRemaining = 0,
  credits = 0,
  plan = 'free',
  dailyLimit = 10,
  onBuyCredits,
}) {
  const navigate = useNavigate();

  const safeCredits = Number(credits || 0);
  const safeRemaining = Number(messagesRemaining || 0);
  const normalizedPlan = String(plan || 'free').toLowerCase();
  const limitReached = safeRemaining <= 0;
  const title = limitReached
    ? 'Limite diario atingido'
    : safeRemaining === 1
      ? 'Ultima mensagem disponivel hoje'
      : `${safeRemaining} mensagens restantes hoje`;
  const description = limitReached
    ? normalizedPlan === 'free'
      ? 'Voce usou todas as mensagens gratis de hoje.'
      : 'Voce atingiu o limite disponivel agora.'
    : safeRemaining === 1
      ? 'Depois dela, voce pode esperar o reset ou usar creditos.'
      : 'Voce esta perto do limite diario.';

  const handleBuyCredits = () => {
    if (typeof onBuyCredits === 'function') {
      onBuyCredits();
      return;
    }

    navigate(createPageUrl('Subscription'));
  };

  return (
    <motion.div
      layout
      className="mx-auto w-full max-w-[430px] rounded-[22px] px-4 py-3"
      style={{
        background:
          'linear-gradient(180deg, rgba(28,25,18,0.98), rgba(18,17,14,0.98))',
        border: '1px solid rgba(212,175,55,0.34)',
        boxShadow:
          '0 14px 36px rgba(0,0,0,0.55), 0 0 26px rgba(212,175,55,0.10)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
          style={{
            background: 'rgba(212,175,55,0.12)',
            border: '1px solid rgba(212,175,55,0.22)',
          }}
        >
          <Zap size={16} style={{ color: '#D4AF37' }} />
        </div>

        <div className="flex-1 min-w-0">
          <h3
            className="text-[14px] font-bold leading-tight"
            style={{ color: '#F5D76E' }}
          >
            {title}
          </h3>

          <p
            className="mt-1 text-[13px] leading-snug"
            style={{ color: '#D7C58A' }}
          >
            {description}
          </p>

          <p
            className="mt-0.5 text-[12px] leading-snug"
            style={{ color: 'rgba(245,247,251,0.62)' }}
          >
            {limitReached && safeCredits > 0
              ? `Voce ainda tem ${safeCredits} credito${safeCredits === 1 ? '' : 's'} para continuar.`
              : limitReached
                ? 'Compre creditos para continuar conversando agora.'
                : `Limite diario: ${dailyLimit} mensagens.`}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={handleBuyCredits}
              className="h-8 px-3.5 rounded-full text-[12px] font-bold"
              style={{
                background: 'rgba(212,175,55,0.14)',
                border: '1px solid rgba(212,175,55,0.28)',
                color: '#D4AF37',
              }}
            >
              Ver planos
            </motion.button>

            <span
              className="text-[11px]"
              style={{ color: 'rgba(245,247,251,0.38)' }}
            >
              Renova amanha
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
