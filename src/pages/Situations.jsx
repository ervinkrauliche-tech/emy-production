import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Clock3,
  MessageCircle,
  Heart,
  ShieldAlert,
  Sparkles,
  Send,
  ClipboardCheck,
  CalendarCheck,
  Zap,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const GROUPS = [
  {
    title: 'Começar e manter',
    items: [
      {
        id: 'start_topic',
        title: 'Quero puxar assunto',
        subtitle: 'Iniciar com leveza e naturalidade',
        icon: Sparkles,
        mode: 'sparks',
        prompt: 'Quero puxar assunto de um jeito leve, natural e interessante.',
      },
      {
        id: 'dry_reply',
        title: 'Ela respondeu seco',
        subtitle: 'Entender se continuo ou espero',
        icon: MessageCircle,
        mode: 'insight',
        prompt: 'Ela respondeu seco. Quero entender o que pode significar e qual o melhor próximo passo.',
      },
      {
        id: 'delay_reply',
        title: 'Ela demorou pra responder',
        subtitle: 'Não agir por ansiedade',
        icon: Clock3,
        mode: 'mind',
        prompt: 'Estou ansioso porque a pessoa demorou para responder. Me ajuda a entender sem agir por ansiedade.',
      },
    ],
  },
  {
    title: 'Agir melhor',
    items: [
      {
        id: 'ask_out',
        title: 'Quero chamar pra sair',
        subtitle: 'Convite natural e sem pressão',
        icon: CalendarCheck,
        mode: 'sparks',
        prompt: 'Quero chamar a pessoa para sair de um jeito natural e confiante.',
      },
      {
        id: 'apology',
        title: 'Quero pedir desculpa',
        subtitle: 'Reconhecer sem se humilhar',
        icon: Heart,
        mode: 'mind',
        prompt: 'Quero pedir desculpa sem parecer desesperado e sem piorar o clima.',
      },
      {
        id: 'less_needy',
        title: 'Parar de parecer carente',
        subtitle: 'Falar com mais equilíbrio',
        icon: ShieldAlert,
        mode: 'insight',
        prompt: 'Quero parar de parecer carente ou ansioso nas mensagens. Me ajuda a ajustar meu jeito.',
      },
    ],
  },
  {
    title: 'Ferramentas',
    items: [
      {
        id: 'before_send',
        title: 'Antes de enviar',
        subtitle: 'Analisar sua mensagem antes',
        icon: ClipboardCheck,
        mode: 'insight',
        prompt: 'Antes de enviar, quero que você analise a mensagem que vou colar e diga se parece carente, fria, exagerada, natural ou confiante.',
      },
      {
        id: 'what_happened_next',
        title: 'O que aconteceu depois?',
        subtitle: 'Continuar a estratégia',
        icon: Search,
        mode: 'mind',
        prompt: 'Vou te contar o que aconteceu depois da última estratégia. Me ajuda a interpretar e escolher o próximo passo.',
      },
      {
        id: 'strategy_result',
        title: 'Resultado da estratégia',
        subtitle: 'Marcar e receber o próximo passo',
        icon: Send,
        mode: 'mind',
        prompt: 'Quero marcar o resultado da estratégia e receber o próximo melhor movimento.',
      },
      {
        id: 'anxious_now',
        title: 'Estou ansioso',
        subtitle: 'Pensar antes de agir',
        icon: Zap,
        mode: 'mind',
        prompt: 'Estou ansioso e com vontade de mandar mensagem. Me ajuda a pensar antes de agir.',
      },
    ],
  },
];

const MODE_STYLE = {
  mind: { label: 'Mind', color: '#C4B5FD', bg: 'rgba(122,62,255,0.065)', border: 'rgba(167,139,250,0.14)' },
  insight: { label: 'Insight', color: '#D4AF37', bg: 'rgba(212,175,55,0.060)', border: 'rgba(212,175,55,0.14)' },
  sparks: { label: 'Sparks', color: '#8FE3C1', bg: 'rgba(16,185,129,0.060)', border: 'rgba(16,185,129,0.13)' },
};

function SituationCard({ item, onClick }) {
  const Icon = item.icon;
  const mode = MODE_STYLE[item.mode] || MODE_STYLE.mind;

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.986 }}
      onClick={() => onClick(item)}
      className="group w-full rounded-[24px] p-4 text-left overflow-hidden relative"
      style={{
        background:
          'radial-gradient(circle at 18% 20%, rgba(122,62,255,0.045), transparent 36%), rgba(21,24,33,0.58)',
        border: '1px solid rgba(255,255,255,0.060)',
        boxShadow: '0 12px 28px rgba(0,0,0,0.18)',
      }}
    >
      <div className="flex items-center gap-3">
        <span
          className="w-10 h-10 rounded-[16px] flex items-center justify-center flex-shrink-0"
          style={{
            background: mode.bg,
            border: `1px solid ${mode.border}`,
            color: mode.color,
          }}
        >
          <Icon size={18} strokeWidth={1.95} />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 min-w-0">
            <span className="block truncate text-[14px] font-bold tracking-[-0.01em]" style={{ color: '#FFFFFF' }}>
              {item.title}
            </span>

            <span
              className="px-2 py-[2px] rounded-full text-[8.5px] font-bold uppercase tracking-[0.08em] flex-shrink-0"
              style={{
                color: mode.color,
                background: mode.bg,
                border: `1px solid ${mode.border}`,
              }}
            >
              {mode.label}
            </span>
          </span>

          <span className="mt-1 block truncate text-[11.5px]" style={{ color: '#8E95A8' }}>
            {item.subtitle}
          </span>
        </span>
      </div>
    </motion.button>
  );
}

export default function Situations() {
  const navigate = useNavigate();

  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate(createPageUrl('Home'));
  };

  const handleOpen = (item) => {
    const payload = {
      id: item.id,
      title: item.title,
      prompt: item.prompt,
      mode: item.mode,
      createdAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem('emy_pending_situation', JSON.stringify(payload));
      window.dispatchEvent(new CustomEvent('emy:pending-situation-created', { detail: payload }));
    } catch {}

    navigate(createPageUrl('Home'));
  };

  return (
    <div className="min-h-screen overflow-y-auto hide-scrollbar" style={{ background: '#0B0D12' }}>
      <div
        className="mx-auto w-full max-w-5xl px-5 pt-5 pb-10"
        style={{
          background:
            'radial-gradient(circle at 50% -10%, rgba(122,62,255,0.10), transparent 28%), radial-gradient(circle at 85% 12%, rgba(212,175,55,0.045), transparent 24%)',
        }}
      >
        <div className="flex items-center gap-3 mb-8">
          <motion.button
            type="button"
            onClick={goBack}
aria-label="Voltar"
            whileTap={{ scale: 0.92 }}
            className="w-11 h-11 rounded-[18px] flex items-center justify-center"
            style={{
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid rgba(255,255,255,0.060)',
              color: '#E8EAF0',
            }}
          >
            <ArrowLeft size={19} strokeWidth={2} />
          </motion.button>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.20em]" style={{ color: 'rgba(196,181,253,0.66)' }}>
              Emy guia
            </p>
            <h1 className="text-[25px] font-bold tracking-[-0.04em] leading-tight" style={{ color: '#FFFFFF' }}>
              Biblioteca de situações
            </h1>
            <p className="mt-1 text-[13px] leading-snug" style={{ color: '#8E95A8' }}>
              Escolha uma situação e a Emy já começa pelo caminho certo.
            </p>
          </div>
        </div>

        <div className="space-y-7">
          {GROUPS.map((group) => (
            <section key={group.title}>
              <p
                className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em]"
                style={{ color: '#4A5265' }}
              >
                {group.title}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {group.items.map((item) => (
                  <SituationCard key={item.id} item={item} onClick={handleOpen} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
