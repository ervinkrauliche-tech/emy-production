import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  TrendingUp,
  Star,
  ClipboardCheck,
  CalendarCheck,
  Clock3,
  Sparkles,
  Crown,
  ChevronRight,
  Heart,
  Zap,
  ShieldCheck,
  Timer,
} from 'lucide-react';

import { emyApi } from '@/api/emyBackendClient';
import { createPageUrl } from '@/utils';

const EMY_FEATURE_VERSION = 'mvp_v1';

function getFeatureUserKey(user, name) {
  const id = user?.id || 'guest';
  return `emy_${name}_${id}`;
}

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function readFeatureList(user, name) {
  const value = safeReadJson(getFeatureUserKey(user, name), []);
  return Array.isArray(value) ? value : [];
}

function normalizePlan(plan = 'free') {
  return String(plan || 'free').toLowerCase();
}

function getPlanCopy(plan = 'free') {
  const normalized = normalizePlan(plan);

  if (normalized === 'deluxe') {
    return {
      label: 'Deluxe',
      title: 'Evolução estratégica',
      subtitle: 'A Emy acompanha padrões, respostas salvas e próximos movimentos.',
      color: '#D4AF37',
      bg: 'rgba(212,175,55,0.075)',
      border: 'rgba(212,175,55,0.18)',
    };
  }

  if (normalized === 'premium') {
    return {
      label: 'Premium',
      title: 'Evolução do seu estilo',
      subtitle: 'A Emy aprende com suas escolhas e melhora o tom das sugestões.',
      color: '#D4AF37',
      bg: 'rgba(212,175,55,0.065)',
      border: 'rgba(212,175,55,0.16)',
    };
  }

  return {
    label: 'Free',
    title: 'Evolução inicial',
    subtitle: 'A Emy registra sinais básicos para te responder melhor com o tempo.',
    color: '#A78BFA',
    bg: 'rgba(122,62,255,0.075)',
    border: 'rgba(167,139,250,0.18)',
  };
}

function formatDate(value) {
  if (!value) return '';

  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return '';
  }
}

function getItemDate(item = {}) {
  return (
    item.createdAt ||
    item.created_at ||
    item.updatedAt ||
    item.updated_at ||
    item.date ||
    item.timestamp ||
    null
  );
}

function getItemTitle(item = {}, fallback = 'Registro da Emy') {
  return String(
    item.title ||
      item.label ||
      item.resultLabel ||
      item.result?.label ||
      item.shortTitle ||
      item.type ||
      fallback
  ).trim();
}

function getItemText(item = {}, fallback = '') {
  return String(
    item.text ||
      item.message ||
      item.content ||
      item.response ||
      item.resultText ||
      item.subtitle ||
      fallback
  ).trim();
}

function getStyleFromText(value = '') {
  const text = String(value || '').toLowerCase();

  if (text.includes('kkk') || text.includes('engraç') || text.includes('zoeira')) return 'engraçado';
  if (text.includes('diret') || text.includes('sem enrolar')) return 'direto';
  if (text.includes('fof') || text.includes('carinh')) return 'carinhoso';
  if (text.includes('ousad') || text.includes('provoc')) return 'ousado';
  if (text.includes('leve') || text.includes('natural')) return 'natural';

  return 'natural';
}

function buildEvolutionInsights(data) {
  const favorites = data.favoriteResponses || [];
  const results = data.strategyResults || [];
  const checkins = data.checkins || [];
  const timeline = data.timeline || [];
  const anxietyGuards = data.anxietyGuards || [];
  const nextMovements = data.nextMovements || [];

  const positiveResults = results.filter((item) =>
    ['worked', 'pulled_topic'].includes(String(item?.resultId || item?.result?.id || ''))
  ).length;

  const noReplyResults = results.filter((item) =>
    ['no_reply', 'dry_reply'].includes(String(item?.resultId || item?.result?.id || ''))
  ).length;

  const nextMoves = timeline.filter((item) =>
    String(item?.type || '').includes('next_movement') ||
    String(item?.title || '').toLowerCase().includes('próximo movimento')
  ).length;

  const styleCounts = favorites.reduce((acc, item) => {
    const style = getStyleFromText(getItemText(item));
    acc[style] = (acc[style] || 0) + 1;
    return acc;
  }, {});

  const favoriteStyle = Object.entries(styleCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([style]) => style)[0];

  const insights = [];

  if (favoriteStyle && favorites.length >= 2) {
    insights.push({
      icon: Star,
      title: `Seu estilo mais salvo é ${favoriteStyle}`,
      text: 'A Emy pode priorizar esse tom nas próximas mensagens.',
      color: '#D4AF37',
    });
  }

  if (anxietyGuards.length > 0) {
    insights.push({
      icon: ShieldCheck,
      title: 'Você já evitou agir no impulso',
      text: 'Esse é um sinal forte de evolução: pensar antes de mandar.',
      color: '#6EE7B7',
    });
  }

  if (nextMovements.length > 0) {
    insights.push({
      icon: Zap,
      title: 'Você está pedindo direção com mais clareza',
      text: 'A Emy consegue te ajudar melhor quando o foco é o próximo passo.',
      color: '#A78BFA',
    });
  }

  if (positiveResults > 0) {
    insights.push({
      icon: ClipboardCheck,
      title: `${positiveResults} resultado${positiveResults > 1 ? 's' : ''} positivo${positiveResults > 1 ? 's' : ''}`,
      text: 'Isso ajuda a Emy entender quais movimentos funcionam melhor para você.',
      color: '#A78BFA',
    });
  }

  if (noReplyResults > 0) {
    insights.push({
      icon: Timer,
      title: 'A Emy percebeu sinais de pausa',
      text: 'Quando a resposta vem seca ou não vem, o melhor costuma ser reduzir pressão.',
      color: '#8E95A8',
    });
  }

  if (nextMoves > 0) {
    insights.push({
      icon: TrendingUp,
      title: 'Você está pedindo mais direção',
      text: 'Isso é bom: decidir o próximo passo evita agir no impulso.',
      color: '#C4B5FD',
    });
  }

  if (checkins.length > 0) {
    insights.push({
      icon: ShieldCheck,
      title: 'Você já usou check-in emocional',
      text: 'Esse hábito ajuda a Emy ajustar o tom antes de sugerir uma mensagem.',
      color: '#6EE7B7',
    });
  }

  if (insights.length === 0 && (favorites.length || results.length || timeline.length)) {
    insights.push({
      icon: Sparkles,
      title: 'A Emy já tem sinais do seu estilo',
      text: 'Continue salvando respostas e marcando resultados para ela ficar mais precisa.',
      color: '#A78BFA',
    });
  }

  return insights.slice(0, 4);
}

function SectionTitle({ icon: Icon, title, subtitle, count }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className="h-9 w-9 rounded-[15px] flex items-center justify-center flex-shrink-0"
          style={{
            background: 'rgba(255,255,255,0.032)',
            border: '1px solid rgba(255,255,255,0.055)',
            color: '#A78BFA',
          }}
        >
          <Icon size={16} strokeWidth={2} />
        </span>

        <span className="min-w-0">
          <span
            className="block text-[12px] font-bold uppercase tracking-[0.18em]"
            style={{ color: '#F5F7FB' }}
          >
            {title}
          </span>
          {subtitle && (
            <span
              className="block text-[11px] mt-0.5 truncate"
              style={{ color: '#737B8D' }}
            >
              {subtitle}
            </span>
          )}
        </span>
      </div>

      {typeof count === 'number' && (
        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-bold"
          style={{
            color: '#C4B5FD',
            background: 'rgba(122,62,255,0.075)',
            border: '1px solid rgba(167,139,250,0.13)',
          }}
        >
          {count}
        </span>
      )}
    </div>
  );
}

function EmptyCard({ title, subtitle }) {
  return (
    <div
      className="rounded-[24px] px-4 py-5 text-center"
      style={{
        background: 'rgba(255,255,255,0.022)',
        border: '1px solid rgba(255,255,255,0.050)',
      }}
    >
      <Sparkles size={18} strokeWidth={2} className="mx-auto mb-2" style={{ color: '#A78BFA' }} />
      <p className="text-[13px] font-bold" style={{ color: '#E8EAF0' }}>
        {title}
      </p>
      <p className="text-[11px] mt-1 leading-snug" style={{ color: '#737B8D' }}>
        {subtitle}
      </p>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color = '#A78BFA' }) {
  return (
    <motion.div
      whileTap={{ scale: 0.985 }}
      className="rounded-[24px] px-3.5 py-3.5"
      style={{
        background: 'linear-gradient(180deg, rgba(21,24,33,0.78), rgba(13,15,21,0.74))',
        border: '1px solid rgba(255,255,255,0.060)',
        boxShadow: '0 10px 24px rgba(0,0,0,0.18)',
      }}
    >
      <div className="flex items-center gap-2.5">
        <span
          className="h-9 w-9 rounded-[15px] flex items-center justify-center flex-shrink-0"
          style={{
            background: 'rgba(255,255,255,0.030)',
            border: `1px solid ${color}26`,
            color,
          }}
        >
          <Icon size={16} strokeWidth={2} />
        </span>

        <span className="min-w-0">
          <span className="block text-[19px] font-black leading-none" style={{ color: '#FFFFFF' }}>
            {value}
          </span>
          <span className="block text-[10.5px] mt-1 truncate" style={{ color: '#8E95A8' }}>
            {label}
          </span>
        </span>
      </div>
    </motion.div>
  );
}

function InsightCard({ insight, index }) {
  const Icon = insight.icon || Sparkles;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ delay: index * 0.045, duration: 0.22 }}
      className="rounded-[22px] px-3.5 py-3"
      style={{
        background:
          'linear-gradient(180deg, rgba(255,255,255,0.032), rgba(255,255,255,0.016))',
        border: '1px solid rgba(255,255,255,0.055)',
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="h-9 w-9 rounded-[15px] flex items-center justify-center flex-shrink-0"
          style={{
            background: `${insight.color || '#A78BFA'}14`,
            border: `1px solid ${insight.color || '#A78BFA'}24`,
            color: insight.color || '#A78BFA',
          }}
        >
          <Icon size={16} strokeWidth={2} />
        </span>

        <span className="min-w-0">
          <span className="block text-[12.5px] font-bold leading-snug" style={{ color: '#F5F7FB' }}>
            {insight.title}
          </span>
          <span className="block text-[11px] mt-1 leading-snug" style={{ color: '#8E95A8' }}>
            {insight.text}
          </span>
        </span>
      </div>
    </motion.div>
  );
}

function TimelineItem({ item, index, color = '#A78BFA' }) {
  const title = getItemTitle(item, 'Registro');
  const text = getItemText(item, 'A Emy registrou uma evolução sua.');
  const date = formatDate(getItemDate(item));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.035, duration: 0.2 }}
      className="relative rounded-[20px] px-3.5 py-3"
      style={{
        background: 'rgba(255,255,255,0.024)',
        border: '1px solid rgba(255,255,255,0.052)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-bold leading-snug truncate" style={{ color: '#F5F7FB' }}>
            {title}
          </p>
          <p className="text-[11px] mt-1 leading-snug line-clamp-2" style={{ color: '#8E95A8' }}>
            {text}
          </p>
        </div>

        {date && (
          <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color }}>
            {date}
          </span>
        )}
      </div>
    </motion.div>
  );
}

function ListSection({ icon, title, subtitle, items, emptyTitle, emptySubtitle, color }) {
  const visible = Array.isArray(items) ? items.slice(0, 5) : [];

  return (
    <section className="mt-5">
      <SectionTitle icon={icon} title={title} subtitle={subtitle} count={visible.length} />

      {visible.length === 0 ? (
        <EmptyCard title={emptyTitle} subtitle={emptySubtitle} />
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map((item, index) => (
            <TimelineItem
              key={item?.id || `${title}-${index}`}
              item={item}
              index={index}
              color={color}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function MyEvolution() {
  const navigate = useNavigate();

  const { data: user = null, isLoading } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => emyApi.auth.me(),
  });

  const planCopy = getPlanCopy(user?.plan || 'free');

  const data = useMemo(() => {
    if (!user) {
      return {
        favoriteResponses: [],
        strategyResults: [],
        checkins: [],
        timeline: [],
        anxietyGuards: [],
        nextMovements: [],
      };
    }

    return {
      favoriteResponses: readFeatureList(user, 'favorite_responses'),
      strategyResults: readFeatureList(user, 'strategy_results'),
      checkins: readFeatureList(user, 'daily_checkins'),
      timeline: readFeatureList(user, 'timeline_events'),
      anxietyGuards: readFeatureList(user, 'anxiety_guards'),
      nextMovements: readFeatureList(user, 'next_movements'),
    };
  }, [user]);

  const total =
    data.favoriteResponses.length +
    data.strategyResults.length +
    data.checkins.length +
    data.timeline.length +
    data.anxietyGuards.length +
    data.nextMovements.length;

  const insights = useMemo(() => buildEvolutionInsights(data), [data]);

  const recentItems = useMemo(() => {
    return [
      ...data.strategyResults.map((item) => ({ ...item, _kind: 'Resultado' })),
      ...data.favoriteResponses.map((item) => ({ ...item, _kind: 'Resposta salva' })),
      ...data.checkins.map((item) => ({ ...item, _kind: 'Check-in' })),
      ...data.anxietyGuards.map((item) => ({ ...item, _kind: 'Impulso evitado' })),
      ...data.nextMovements.map((item) => ({ ...item, _kind: 'Próximo passo' })),
      ...data.timeline.map((item) => ({ ...item, _kind: 'Linha do tempo' })),
    ]
      .sort((a, b) => {
        const ad = new Date(getItemDate(a) || 0).getTime();
        const bd = new Date(getItemDate(b) || 0).getTime();
        return bd - ad;
      })
      .slice(0, 6);
  }, [data]);

  const handleBack = () => {
    try {
      navigate(createPageUrl('Home'));
    } catch {
      navigate('/');
    }
  };

  return (
    <div
      className="min-h-screen"
      style={{
        background:
          'radial-gradient(circle at 50% -10%, rgba(122,62,255,0.075), transparent 34%), #0F1115',
        color: '#F5F7FB',
      }}
    >
      <div className="mx-auto w-full max-w-[760px] px-4 pt-5 pb-10">
        <header className="flex items-center gap-3 mb-5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={handleBack}
            className="h-11 w-11 rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              background: 'rgba(255,255,255,0.032)',
              border: '1px solid rgba(255,255,255,0.060)',
              color: '#E8EAF0',
            }}
            aria-label="Voltar"
          >
            <ArrowLeft size={18} strokeWidth={2} />
          </motion.button>

          <div className="min-w-0">
            <p
              className="text-[22px] font-black leading-none tracking-[-0.04em]"
              style={{ color: '#FFFFFF' }}
            >
              Minha evolução
            </p>
            <p className="text-[12px] mt-1" style={{ color: '#8E95A8' }}>
              Seu progresso com a Emy
            </p>
          </div>
        </header>

        <motion.section
          initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[30px] p-4 overflow-hidden relative"
          style={{
            background:
              'linear-gradient(180deg, rgba(21,24,33,0.86), rgba(13,15,21,0.82))',
            border: `1px solid ${planCopy.border}`,
            boxShadow:
              '0 22px 58px rgba(0,0,0,0.34), 0 0 30px rgba(122,62,255,0.055)',
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at 16% 12%, ${planCopy.bg}, transparent 38%)`,
            }}
          />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em]"
                style={{
                  color: planCopy.color,
                  background: planCopy.bg,
                  border: `1px solid ${planCopy.border}`,
                }}
              >
                <Crown size={11} strokeWidth={2} />
                {planCopy.label}
              </span>

              <h1
                className="mt-3 text-[21px] font-black leading-tight tracking-[-0.035em]"
                style={{ color: '#FFFFFF' }}
              >
                {planCopy.title}
              </h1>

              <p className="mt-1.5 text-[12.5px] leading-snug" style={{ color: '#8E95A8' }}>
                {planCopy.subtitle}
              </p>
            </div>

            <span
              className="h-12 w-12 rounded-[20px] flex items-center justify-center flex-shrink-0"
              style={{
                background: 'rgba(255,255,255,0.032)',
                border: `1px solid ${planCopy.border}`,
                color: planCopy.color,
              }}
            >
              <TrendingUp size={22} strokeWidth={2} />
            </span>
          </div>
        </motion.section>

        <div className="grid grid-cols-2 gap-2 mt-3">
          <StatCard icon={Star} label="Respostas salvas" value={data.favoriteResponses.length} color="#D4AF37" />
          <StatCard icon={ClipboardCheck} label="Resultados" value={data.strategyResults.length} color="#A78BFA" />
          <StatCard icon={CalendarCheck} label="Check-ins" value={data.checkins.length} color="#C4B5FD" />
          <StatCard icon={ShieldCheck} label="Impulsos evitados" value={data.anxietyGuards.length} color="#6EE7B7" />
          <StatCard icon={Zap} label="Próximos passos" value={data.nextMovements.length} color="#A78BFA" />
          <StatCard icon={Clock3} label="Eventos" value={data.timeline.length} color="#8E95A8" />
        </div>

        {isLoading ? (
          <div className="mt-5 flex flex-col gap-2">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-20 rounded-[24px] animate-pulse"
                style={{
                  background: 'rgba(255,255,255,0.032)',
                  border: '1px solid rgba(255,255,255,0.050)',
                }}
              />
            ))}
          </div>
        ) : total === 0 ? (
          <section className="mt-5">
            <EmptyCard
              title="Sua evolução ainda está começando"
              subtitle="Salve respostas, registre resultados e use check-ins para a Emy montar seu progresso."
            />

            <motion.button
              whileTap={{ scale: 0.975 }}
              type="button"
              onClick={handleBack}
              className="mt-3 w-full h-12 rounded-[20px] flex items-center justify-center gap-2 text-[13px] font-bold"
              style={{
                background: 'rgba(122,62,255,0.085)',
                border: '1px solid rgba(167,139,250,0.16)',
                color: '#C4B5FD',
              }}
            >
              Voltar para conversar
              <ChevronRight size={15} strokeWidth={2} />
            </motion.button>
          </section>
        ) : (
          <>
            <section className="mt-5">
              <SectionTitle
                icon={Zap}
                title="Leitura da Emy"
                subtitle="O que ela já percebeu do seu jeito"
                count={insights.length}
              />

              {insights.length === 0 ? (
                <EmptyCard
                  title="Ainda falta sinal"
                  subtitle="Use a Emy mais algumas vezes para ela detectar padrões."
                />
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {insights.map((insight, index) => (
                    <InsightCard key={insight.title} insight={insight} index={index} />
                  ))}
                </div>
              )}
            </section>

            <section className="mt-5">
              <SectionTitle
                icon={TrendingUp}
                title="Resumo recente"
                subtitle="Os últimos sinais do seu progresso"
                count={recentItems.length}
              />

              <div className="flex flex-col gap-2">
                {recentItems.map((item, index) => (
                  <TimelineItem
                    key={item?.id || `recent-${index}`}
                    item={{
                      ...item,
                      title: item._kind || getItemTitle(item),
                      text: getItemText(item, 'Registro salvo pela Emy.'),
                    }}
                    index={index}
                    color={planCopy.color}
                  />
                ))}
              </div>
            </section>

            <ListSection
              icon={Star}
              title="Respostas salvas"
              subtitle="Mensagens que combinam com seu estilo"
              items={data.favoriteResponses}
              emptyTitle="Nenhuma resposta salva"
              emptySubtitle="Quando salvar uma resposta da Emy, ela aparece aqui."
              color="#D4AF37"
            />

            <ListSection
              icon={ClipboardCheck}
              title="Resultados"
              subtitle="O que aconteceu depois das mensagens"
              items={data.strategyResults}
              emptyTitle="Nenhum resultado registrado"
              emptySubtitle="Depois de usar uma mensagem, marque se deu certo ou não."
              color="#A78BFA"
            />

            <ListSection
              icon={CalendarCheck}
              title="Check-ins"
              subtitle="Como você estava antes de agir"
              items={data.checkins}
              emptyTitle="Nenhum check-in ainda"
              emptySubtitle="Use o check-in para a Emy ajustar o tom antes de te orientar."
              color="#C4B5FD"
            />

            <ListSection
              icon={ShieldCheck}
              title="Impulsos evitados"
              subtitle="Momentos em que você parou antes de agir"
              items={data.anxietyGuards}
              emptyTitle="Nenhum impulso registrado"
              emptySubtitle="Quando a Emy te ajudar a esperar ou agir com calma, aparece aqui."
              color="#6EE7B7"
            />

            <ListSection
              icon={Zap}
              title="Próximos passos"
              subtitle="Pedidos de direção rápida"
              items={data.nextMovements}
              emptyTitle="Nenhum próximo passo ainda"
              emptySubtitle="Use o botão Próximo passo no Emy+ para criar esse histórico."
              color="#A78BFA"
            />

            <ListSection
              icon={Clock3}
              title="Linha do tempo"
              subtitle="Resumo do caminho das conversas"
              items={data.timeline}
              emptyTitle="Nenhum evento na linha do tempo"
              emptySubtitle="Com mais uso, a Emy organiza os passos importantes."
              color="#8E95A8"
            />
          </>
        )}

        <div
          className="mt-6 rounded-[24px] px-4 py-4"
          style={{
            background: 'rgba(255,255,255,0.020)',
            border: '1px solid rgba(255,255,255,0.045)',
          }}
        >
          <div className="flex items-start gap-3">
            <Heart size={16} strokeWidth={2} style={{ color: '#A78BFA', marginTop: 2 }} />
            <p className="text-[11.5px] leading-relaxed" style={{ color: '#737B8D' }}>
              A evolução da Emy usa respostas salvas, resultados, check-ins e próximos movimentos.
              Quanto mais você marca o que aconteceu, mais a Emy entende seu estilo sem precisar
              transformar tudo em relatório.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
