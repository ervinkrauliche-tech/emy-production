import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Sparkles,
  Star,
  Zap,
  Crown,
  CreditCard,
} from 'lucide-react';
import { emyApi } from '@/api/emyBackendClient';
import {
  buyCredits,
  buySubscription,
  CREDIT_PRODUCT_IDS,
  getProductPrice,
  loadPlayStoreProducts,
  SUBSCRIPTION_PRODUCT_IDS,
} from '@/services/emyPurchases';

const PLAN_THEME = {
  free: {
    icon: Star,
    tone: 'Neutro',
    accent: '#A0A6B0',
    soft: 'rgba(255,255,255,0.035)',
    soft2: 'rgba(255,255,255,0.018)',
    border: 'rgba(255,255,255,0.075)',
    glow: 'rgba(255,255,255,0.035)',
    button: 'rgba(255,255,255,0.055)',
    buttonText: '#8E95A8',
  },
  plus: {
    icon: Zap,
    tone: 'Essencial',
    accent: '#7DD3FC',
    soft: 'rgba(56,189,248,0.09)',
    soft2: 'rgba(56,189,248,0.03)',
    border: 'rgba(125,211,252,0.22)',
    glow: 'rgba(56,189,248,0.11)',
    button: 'linear-gradient(135deg, rgba(14,165,233,0.82), rgba(2,132,199,0.94))',
    buttonText: '#FFFFFF',
  },
  premium: {
    icon: Zap,
    tone: 'Mais popular',
    accent: '#A78BFA',
    soft: 'rgba(122,62,255,0.105)',
    soft2: 'rgba(122,62,255,0.035)',
    border: 'rgba(167,139,250,0.24)',
    glow: 'rgba(122,62,255,0.13)',
    button: 'linear-gradient(135deg, rgba(122,62,255,0.82), rgba(91,33,182,0.94))',
    buttonText: '#FFFFFF',
  },
  deluxe: {
    icon: Crown,
    tone: 'Avançado',
    accent: '#D4AF37',
    soft: 'rgba(212,175,55,0.095)',
    soft2: 'rgba(212,175,55,0.030)',
    border: 'rgba(212,175,55,0.24)',
    glow: 'rgba(212,175,55,0.12)',
    button: 'linear-gradient(135deg, rgba(212,175,55,0.94), rgba(184,150,31,0.92))',
    buttonText: '#101216',
  },
};

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 'Grátis',
    period: '',
    highlight: '10 mensagens por dia',
    badge: null,
    productId: null,
    features: [
      'Análise básica de mensagens',
      'Conselhos de relacionamento',
      'Histórico de 7 dias',
      'Suporte por email',
    ],
  },
  {
    id: 'plus',
    name: 'Emy Plus',
    price: 'Carregando preço...',
    period: '/semana',
    highlight: '50 mensagens por dia + voz da Emy',
    badge: 'Essencial',
    productId: SUBSCRIPTION_PRODUCT_IDS.plus,
    features: [
      '50 mensagens por dia',
      'Voz da Emy nas respostas',
      'Até 30 min de conversa por voz por mês',
      'Respostas mais completas',
      'Histórico completo',
      'Projetos ilimitados',
    ],
  },
  {
    id: 'premium',
    name: 'Emy Premium mensal',
    price: 'Carregando preço...',
    period: '/semana',
    highlight: '50 mensagens por dia + voz da Emy',
    badge: 'Mais popular',
    productId: SUBSCRIPTION_PRODUCT_IDS.premium,
    features: [
      'Análise avançada de mensagens',
      'Projetos ilimitados',
      'Histórico completo',
      'Voz da Emy nas respostas',
      'Até 90 min de conversa por voz por mês',
      'Respostas mais completas',
      'Memória e histórico ampliados',
      'Suporte prioritário',
    ],
  },
  {
    id: 'deluxe',
    name: 'Emy Deluxe',
    price: 'Carregando preço...',
    period: '/semana',
    highlight: 'Ilimitado + funções avançadas',
    badge: 'Avançado',
    productId: SUBSCRIPTION_PRODUCT_IDS.deluxe,
    features: [
      '250 mensagens por dia',
      'Voz da Emy nas respostas',
      'Até 4 horas de conversa por voz por mês',
      'Respostas detalhadas',
      'Memória e histórico ampliados',
      'Recursos avançados da Emy',
      'Integração com diário emocional',
      'Coach de comunicação avançado',
      'Acesso antecipado a novidades',
    ],
  },
];

const CREDIT_PACKS = [
  {
    id: CREDIT_PRODUCT_IDS.credits50,
    credits: 50,
    name: '50 créditos Emy',
    price: 'Carregando preço...',
    description: '50 mensagens extras após o limite diário, com voz da Emy incluída.',
    badge: null,
  },
  {
    id: CREDIT_PRODUCT_IDS.credits150,
    credits: 150,
    name: '150 créditos Emy',
    price: 'Carregando preço...',
    description: '150 mensagens extras após o limite diário, com voz da Emy incluída.',
    badge: null,
  },
  {
    id: CREDIT_PRODUCT_IDS.credits500,
    credits: 500,
    name: '500 créditos Emy',
    price: 'Carregando preço...',
    description: '500 mensagens extras após o limite diário, com voz da Emy incluída.',
    badge: 'Popular',
  },
];

function normalizePlan(plan = 'free') {
  const value = String(plan || 'free').toLowerCase();

  if (value === 'plus') return 'plus';
  if (value === 'premium') return 'premium';
  if (value === 'deluxe') return 'deluxe';

  return 'free';
}

function isLocalPurchaseTestEnabled() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;

  const hostname = window.location.hostname;

  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname.startsWith('192.168.') ||
    hostname.endsWith('.local')
  );
}

function SubscriptionHeader({ tab, user }) {
  const activePlan = normalizePlan(user?.plan || 'free');
  const credits = Number(user?.credits ?? 0);
  const isCredits = tab === 'credits';

  return (
    <div className="fixed left-0 right-0 top-0 z-30 px-5 pt-[calc(var(--emy-safe-top)+16px)] pb-12 pointer-events-none md:absolute" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.90) 0%, rgba(0,0,0,0.68) 42%, rgba(0,0,0,0.30) 72%, rgba(0,0,0,0.08) 90%, transparent 100%)', backdropFilter: 'none', WebkitBackdropFilter: 'none' }}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="relative p-0"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.075), rgba(255,255,255,0.025)), radial-gradient(circle at 16% 0%, rgba(167,139,250,0.14), transparent 42%), radial-gradient(circle at 100% 20%, rgba(212,175,55,0.10), transparent 38%)',
          border: 'none',
          boxShadow: 'none',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
          background: 'transparent',
          backgroundImage: 'none',
        }}
      >
        <div
          className="absolute inset-x-8 top-0 h-px pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(212,175,55,0.42), rgba(167,139,250,0.26), transparent)',
          }}
        />

        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p
              className="text-[10px] uppercase tracking-[0.22em] font-bold mb-2"
              style={{ color: isCredits ? '#D4AF37' : '#A78BFA' }}
            >
              {isCredits ? 'Créditos extras' : 'Planos da Emy'}
            </p>

            <h1 className="text-[24px] font-black tracking-[-0.04em] leading-[1.05] text-white">
              {isCredits ? 'Créditos para continuar' : 'Escolha o nível da Emy'}
            </h1>

            <p className="text-[13px] mt-2 leading-relaxed max-w-[300px]" style={{ color: '#A0A6B0' }}>
              {isCredits
                ? 'Pacotes rápidos para usar quando precisar de mais respostas.'
                : 'Mais mensagens, histórico e recursos premium sem perder o visual leve.'}
            </p>
          </div>

          <div
            className="flex-shrink-0 rounded-full px-3 py-2 text-[11px] font-bold uppercase"
            style={{
              color: activePlan === 'deluxe' ? '#D4AF37' : activePlan === 'premium' ? '#A78BFA' : '#A0A6B0',
              background: 'rgba(10,12,18,0.54)',
              border: '1px solid rgba(255,255,255,0.075)',
            }}
          >
            {isCredits ? `${credits} cr` : activePlan}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function SegmentedTabs({ tab, onTabChange }) {
  const items = [
    { id: 'plans', label: 'Planos' },
    { id: 'credits', label: 'Créditos' },
  ];

  return (
    <div
      className="relative z-10 mx-5 mb-5 flex p-1 rounded-[18px]"
      style={{
        background: 'transparent',
        border: '1px solid rgba(255,255,255,0.075)',
        boxShadow: 'none',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      {items.map((item) => {
        const active = tab === item.id;

        return (
          <motion.button
            key={item.id}
            type="button"
            onClick={() => onTabChange(item.id)}
            className="flex-1 py-2.5 rounded-[14px] text-[12.5px] font-bold relative z-10"
            style={{ color: active ? '#F5F7FB' : '#8E95A8' }}
          >
            {active && (
              <motion.div
                layoutId="subscriptionTabBg"
                className="absolute inset-0 rounded-[14px]"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.12), rgba(255,255,255,0.045))',
                  border: '1px solid rgba(255,255,255,0.09)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.045), 0 8px 20px rgba(0,0,0,0.16)',
                }}
                transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              />
            )}

            <span className="relative z-10">{item.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

function ComingSoonBox({ type = 'plans' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-[26px] p-5 text-center mb-5 relative overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #151821, #0D0F15)',
        border: '1px solid rgba(255,255,255,0.065)',
        boxShadow: '0 16px 36px rgba(0,0,0,0.20)',
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            type === 'credits'
              ? 'radial-gradient(circle at 50% 0%, rgba(212,175,55,0.070), transparent 45%)'
              : 'radial-gradient(circle at 50% 0%, rgba(122,62,255,0.070), transparent 45%)',
        }}
      />

      <div
        className="relative z-10 w-12 h-12 rounded-[18px] flex items-center justify-center mx-auto mb-3"
        style={{
          background: 'rgba(255,255,255,0.035)',
          border: type === 'credits'
            ? '1px solid rgba(212,175,55,0.18)'
            : '1px solid rgba(167,139,250,0.16)',
        }}
      >
        {type === 'credits' ? (
          <CreditCard className="w-5 h-5" style={{ color: '#D4AF37' }} />
        ) : (
          <Sparkles className="w-5 h-5" style={{ color: '#A78BFA' }} />
        )}
      </div>

      <h3 className="relative z-10 text-[16px] font-bold text-white mb-1">
        Compras pela Google Play
      </h3>

      <p className="relative z-10 text-[12.5px] leading-relaxed max-w-[280px] mx-auto" style={{ color: '#8E95A8' }}>
        {type === 'credits'
          ? 'Os pacotes de créditos ainda não estão disponíveis nesta versão. Em breve você poderá comprar com segurança pelo Google Play.'
          : 'As assinaturas Premium e Deluxe ainda não estão disponíveis nesta versão. Em breve você poderá assinar com segurança pelo Google Play.'}
      </p>
    </motion.div>
  );
}

function PlanCard({
  plan,
  index,
  selected,
  activePlan,
  activeProductId = '',
  product = null,
  productsLoading = false,
  platformAvailable = false,
  purchaseLoading = '',
  testPurchasesEnabled = false,
  onSelect,
  onBuy,
}) {
  const theme = PLAN_THEME[plan.id] || PLAN_THEME.free;
  const Icon = theme.icon;
  const isSelected = selected === plan.id;
  const isFree = plan.id === 'free';
  const isActive =
    activePlan === plan.id ||
    (plan.productId && activeProductId && activeProductId === plan.productId);
  const isTestPurchasing = purchaseLoading === `test:${plan.id}`;
  const isPurchasing = purchaseLoading === plan.productId || isTestPurchasing;
  const canUseTestPurchase = testPurchasesEnabled && !isFree && !product;
  const productUnavailable = !isFree && !productsLoading && !product && !canUseTestPurchase;
  const unavailableMessage = platformAvailable
    ? 'Não foi possível carregar este produto agora.'
    : 'Compras disponíveis no app Android.';
  const disabled = isFree || isActive || isPurchasing || productsLoading || productUnavailable;
  const featured = plan.id !== 'free';
  const isDeluxe = plan.id === 'deluxe';
  const selectedOrActive = isSelected || isActive;
  const displayPrice = isFree
    ? plan.price
    : getProductPrice(product) ||
      (canUseTestPurchase ? 'Teste local' : productsLoading ? 'Carregando preço...' : '');
  const buttonLabel = isActive
    ? 'Plano atual'
    : isFree
      ? 'Plano gratuito'
      : isPurchasing
        ? (isTestPurchasing ? 'Ativando teste...' : 'Processando...')
        : productsLoading
          ? 'Carregando...'
          : canUseTestPurchase
            ? 'Ativar teste'
            : 'Assinar agora';

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: 0.05 + index * 0.075,
        ease: [0.22, 1, 0.36, 1],
        duration: 0.38,
      }}
      whileTap={{ scale: 0.992 }}
      onClick={() => onSelect(plan.id)}
      className="relative overflow-hidden rounded-[24px] cursor-pointer"
      style={{
        background: selectedOrActive
          ? `linear-gradient(180deg, ${isDeluxe ? 'rgba(212,175,55,0.080)' : plan.id === 'premium' ? 'rgba(122,62,255,0.090)' : 'rgba(255,255,255,0.050)'}, rgba(12,14,20,0.96))`
          : 'linear-gradient(180deg, rgba(255,255,255,0.050), rgba(12,14,20,0.96))',
        border: `1px solid ${selectedOrActive ? theme.border : 'rgba(255,255,255,0.060)'}`,
        boxShadow: selectedOrActive
          ? `0 0 24px ${theme.glow}, 0 16px 34px rgba(0,0,0,0.24)`
          : '0 10px 24px rgba(0,0,0,0.15)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      }}
    >
      {featured && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 14% 10%, ${theme.glow}, transparent 38%)`,
          }}
        />
      )}

      <div
        className="absolute inset-x-4 top-0 h-px pointer-events-none"
        style={{
          background: `linear-gradient(90deg, transparent, ${selectedOrActive ? theme.accent : 'rgba(255,255,255,0.16)'}, transparent)`,
          opacity: selectedOrActive ? 0.55 : 0.22,
        }}
      />

      <div className="relative z-10 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="w-8 h-8 rounded-[13px] flex items-center justify-center flex-shrink-0"
                style={{
                  background: theme.soft,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <Icon size={16} strokeWidth={2} style={{ color: theme.accent }} />
              </div>

              <h3 className="text-[18px] font-bold text-white leading-tight">
                {plan.name}
              </h3>

              {isActive && (
                <span
                  className="text-[9.5px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                  style={{
                    backgroundColor: 'rgba(52,211,153,0.10)',
                    color: '#6EE7B7',
                    border: '1px solid rgba(52,211,153,0.22)',
                  }}
                >
                  Ativo
                </span>
              )}

              {plan.badge && !isActive && (
                <span
                  className="text-[9.5px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                  style={{
                    color: theme.accent,
                    background: theme.soft,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  {plan.badge}
                </span>
              )}
            </div>

            <p
              className="text-[12.5px] mt-2 font-medium leading-snug"
              style={{ color: theme.accent }}
            >
              {plan.highlight}
            </p>
          </div>

          <div className="text-right flex-shrink-0">
            <span className="text-[21px] font-black text-white leading-none tracking-[-0.03em]">
              {displayPrice}
            </span>
            {plan.period && (
              <span className="block text-[10px] mt-1" style={{ color: '#737B8D' }}>
                {plan.period}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 mb-3 flex items-center gap-2">
          <div className="h-px flex-1" style={{ backgroundColor: 'rgba(255,255,255,0.055)' }} />
          <span className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: '#5F687A' }}>
            Benefícios
          </span>
        </div>

        <div className="flex flex-col gap-2 mb-4">
          {plan.features.map((feature) => (
            <div key={feature} className="flex items-start gap-2.5">
              <Check
                className="w-3.5 h-3.5 flex-shrink-0 mt-[2px]"
                style={{ color: theme.accent, opacity: selectedOrActive ? 0.9 : 0.68 }}
              />
              <span className="text-[12.5px] leading-snug" style={{ color: '#A0A6B0' }}>
                {feature}
              </span>
            </div>
          ))}
        </div>

        {productUnavailable && !isFree ? (
          <p className="text-[12px] leading-snug" style={{ color: '#737B8D' }}>
            {unavailableMessage}
          </p>
        ) : (
          <motion.button
            whileTap={!disabled ? { scale: 0.97 } : {}}
            onClick={(event) => {
              event.stopPropagation();

              if (disabled) return;

              onBuy(plan);
            }}
            disabled={disabled}
            className="w-full py-3 rounded-[15px] text-[13px] font-bold flex items-center justify-center gap-2"
            style={{
              background: isActive
                ? 'rgba(52,211,153,0.070)'
                : isFree || productsLoading
                  ? 'rgba(255,255,255,0.045)'
                  : theme.button,
              color: isActive ? '#6EE7B7' : isFree || productsLoading ? '#737B8D' : theme.buttonText,
              border: `1px solid ${
                isActive
                  ? 'rgba(52,211,153,0.18)'
                  : isFree || productsLoading
                  ? 'rgba(255,255,255,0.07)'
                  : 'transparent'
              }`,
              boxShadow: isActive || isFree || productsLoading ? 'none' : `0 10px 22px ${theme.glow}`,
            }}
          >
            {buttonLabel}
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}

function CreditsComingSoon({
  products = {},
  productsLoading = false,
  platformAvailable = false,
  purchaseLoading = '',
  testPurchasesEnabled = false,
  onBuy,
}) {
  return (
    <motion.div
      key="credits"
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -18 }}
      transition={{ duration: 0.28 }}
    >
      <div className="flex flex-col gap-3">
        {CREDIT_PACKS.map((pack, index) => {
          const popular = pack.badge === 'Popular';
          const product = products[pack.id] || null;
          const canUseTestPurchase = testPurchasesEnabled && !product;
          const productUnavailable = !productsLoading && !product && !canUseTestPurchase;
          const isTestPurchasing = purchaseLoading === `test:${pack.id}`;
          const isPurchasing = purchaseLoading === pack.id || isTestPurchasing;
          const displayPrice = getProductPrice(product) ||
            (canUseTestPurchase ? 'Teste local' : productsLoading ? 'Carregando preço...' : '');
          const unavailableMessage = platformAvailable
            ? 'Não foi possível carregar este produto agora.'
            : 'Compras disponíveis no app Android.';
          const buttonLabel = isPurchasing
            ? (isTestPurchasing ? 'Adicionando teste...' : 'Processando...')
            : productsLoading
              ? 'Carregando...'
              : canUseTestPurchase
                ? 'Adicionar teste'
                : 'Comprar créditos';

          return (
            <motion.div
              key={pack.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: index * 0.055,
                duration: 0.34,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="rounded-[24px] p-4 relative overflow-hidden"
              style={{
                background: popular
                  ? 'linear-gradient(180deg, rgba(212,175,55,0.080), rgba(12,14,20,0.96))'
                  : 'linear-gradient(180deg, rgba(255,255,255,0.050), rgba(12,14,20,0.96))',
                border: popular
                  ? '1px solid rgba(212,175,55,0.20)'
                  : '1px solid rgba(255,255,255,0.060)',
                boxShadow: popular
                  ? '0 0 20px rgba(212,175,55,0.075), 0 12px 26px rgba(0,0,0,0.18)'
                  : '0 10px 24px rgba(0,0,0,0.16)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
              }}
            >
              {popular && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle at 12% 0%, rgba(212,175,55,0.12), transparent 40%)',
                  }}
                />
              )}

              <div
                className="absolute inset-x-4 top-0 h-px pointer-events-none"
                style={{
                  background:
                    'linear-gradient(90deg, transparent, rgba(212,175,55,0.34), transparent)',
                  opacity: popular ? 0.52 : 0.20,
                }}
              />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div
                      className="w-8 h-8 rounded-[13px] flex items-center justify-center flex-shrink-0"
                      style={{
                        background: popular ? 'rgba(212,175,55,0.095)' : 'rgba(255,255,255,0.040)',
                        border: popular ? '1px solid rgba(212,175,55,0.20)' : '1px solid rgba(255,255,255,0.070)',
                      }}
                    >
                      <CreditCard size={16} strokeWidth={2} style={{ color: popular ? '#D4AF37' : '#A0A6B0' }} />
                    </div>

                    <h3 className="text-[16px] font-bold text-white">
                      {pack.name}
                    </h3>

                    {pack.badge && (
                      <span
                        className="text-[9.5px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                        style={{
                          color: '#D4AF37',
                          background: 'rgba(212,175,55,0.075)',
                          border: '1px solid rgba(212,175,55,0.17)',
                        }}
                      >
                        {pack.badge}
                      </span>
                    )}
                  </div>

                  <p className="text-[12.5px] mt-2 leading-snug" style={{ color: '#A0A6B0' }}>
                    {pack.description}
                  </p>
                </div>

                <div className="text-right flex-shrink-0">
                  <span className="text-[20px] font-bold text-white leading-none">
                    {displayPrice}
                  </span>
                </div>
              </div>

              {productUnavailable ? (
                <p className="relative z-10 mt-4 text-[12px] leading-snug" style={{ color: '#737B8D' }}>
                  {unavailableMessage}
                </p>
              ) : (
                <button
                  type="button"
                  disabled={isPurchasing || productsLoading}
                  onClick={() => onBuy?.(pack)}
                  className="relative z-10 w-full mt-4 py-3 rounded-[15px] text-[13px] font-bold"
                  style={{
                    background: productsLoading
                      ? 'rgba(255,255,255,0.045)'
                      : 'linear-gradient(135deg, rgba(212,175,55,0.90), rgba(167,139,250,0.72))',
                    border: productsLoading
                      ? '1px solid rgba(255,255,255,0.070)'
                      : '1px solid rgba(212,175,55,0.18)',
                    color: productsLoading ? '#737B8D' : '#101216',
                  }}
                >
                  {buttonLabel}
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      <div
        className="rounded-[20px] px-4 py-3 mt-5"
        style={{
          background: 'rgba(255,255,255,0.035)',
          border: '1px solid rgba(255,255,255,0.055)',
        }}
      >
        <p className="text-[12.5px] leading-relaxed" style={{ color: '#7D8495' }}>
          Compras processadas pela Google Play. Créditos só são liberados depois da validação no servidor.
        </p>
      </div>
    </motion.div>
  );
}

function LoadingScreen() {
  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ backgroundColor: '#0B0D12', color: '#fff' }}
    >
      <div
        className="animate-spin"
        style={{
          width: 30,
          height: 30,
          borderRadius: '999px',
          background:
            'conic-gradient(from 0deg, rgba(212,175,55,0.98) 0deg, rgba(167,139,250,0.92) 130deg, rgba(122,62,255,0.30) 230deg, rgba(255,255,255,0.05) 300deg, rgba(212,175,55,0.98) 360deg)',
          WebkitMask:
            'radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px))',
          mask:
            'radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px))',
        }}
      />
    </div>
  );
}

export default function Subscription() {
  const [tab, setTab] = useState('plans');
  const [selected, setSelected] = useState('premium');
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [planSuccess, setPlanSuccess] = useState(null);
  const [billingProducts, setBillingProducts] = useState({
    available: false,
    platformAvailable: false,
    subscriptions: {},
    credits: {},
    error: '',
  });
  const [productsLoading, setProductsLoading] = useState(true);
  const [purchaseLoading, setPurchaseLoading] = useState('');
  const testPurchasesEnabled = isLocalPurchaseTestEnabled();

  const loadUser = async () => {
    try {
      const currentUser = await emyApi.auth.me();

      setUser((previous) => ({
        ...previous,
        ...currentUser,
        credits:
          typeof currentUser?.credits !== 'undefined'
            ? Number(currentUser.credits ?? 0)
            : Number(previous?.credits ?? 0),
        plan:
          typeof currentUser?.plan !== 'undefined'
            ? currentUser.plan || 'free'
            : previous?.plan || 'free',
        messages_today:
          typeof currentUser?.messages_today !== 'undefined'
            ? Number(currentUser.messages_today ?? 0)
            : Number(previous?.messages_today ?? 0),
        last_reset_at:
          typeof currentUser?.last_reset_at !== 'undefined'
            ? currentUser.last_reset_at || null
            : previous?.last_reset_at || null,
      }));
    } catch {
      if (import.meta.env.DEV) {
        console.error('[Subscription] erro ao carregar usuário');
      }
    } finally {
      setLoadingUser(false);
    }
  };

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      setProductsLoading(true);

      const result = await loadPlayStoreProducts();

      if (!active) return;

      setBillingProducts(result);
      setProductsLoading(false);
    }

    loadProducts();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUserUpdated = (event) => {
      if (event?.detail) {
        setUser((previousUser) => ({
          ...previousUser,
          ...event.detail,
          credits: Number(event?.detail?.credits ?? previousUser?.credits ?? 0),
          plan: event?.detail?.plan || previousUser?.plan || 'free',
          messages_today: Number(
            event?.detail?.messages_today ?? previousUser?.messages_today ?? 0
          ),
          last_reset_at: event?.detail?.last_reset_at ?? previousUser?.last_reset_at ?? null,
        }));
        return;
      }

      loadUser();
    };

    const handleFocus = () => {
      loadUser();
    };

    window.addEventListener('emy:user-updated', handleUserUpdated);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('emy:user-updated', handleUserUpdated);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const applyPurchaseUser = (nextUser) => {
    if (!nextUser) return;

    setUser((previous) => ({
      ...previous,
      ...nextUser,
      credits: Number(nextUser?.credits ?? previous?.credits ?? 0),
      plan: nextUser?.plan || previous?.plan || 'free',
      messages_today: Number(nextUser?.messages_today ?? previous?.messages_today ?? 0),
    }));

    window.dispatchEvent(
      new CustomEvent('emy:user-updated', {
        detail: nextUser,
      })
    );
  };

  const showPurchaseMessage = (message) => {
    setPlanSuccess(message);

    setTimeout(() => {
      setPlanSuccess(null);
    }, 3600);
  };

  const handleTestSubscriptionBuy = async (plan) => {
    if (!testPurchasesEnabled || !user?.id || !plan?.id || plan.id === 'free' || purchaseLoading) {
      return;
    }

    showPurchaseMessage('Modo teste local desativado por segurança. Use o fluxo validado no servidor.');
  };

  const handleTestCreditsBuy = async (pack) => {
    if (!testPurchasesEnabled || !user?.id || !pack?.id || purchaseLoading) {
      return;
    }

    showPurchaseMessage('Modo teste local desativado por segurança. Use o fluxo validado no servidor.');
  };

  const handleSubscriptionBuy = async (plan) => {
    if (!user?.id || purchaseLoading) return;

    const product = plan?.productId ? billingProducts.subscriptions[plan.productId] : null;

    if (testPurchasesEnabled && plan?.id !== 'free' && (!billingProducts.platformAvailable || !product)) {
      await handleTestSubscriptionBuy(plan);
      return;
    }

    if (!plan?.productId) return;

    setPurchaseLoading(plan.productId);
    setPlanSuccess(null);

    try {
      const data = await buySubscription({ user, productId: plan.productId });
      applyPurchaseUser(data?.user || data?.profile);
      showPurchaseMessage('Plano ativado com sucesso.');
      loadUser();
    } catch (error) {
      showPurchaseMessage(error?.message || 'Não foi possível concluir a compra agora. Tente novamente.');
    } finally {
      setPurchaseLoading('');
    }
  };

  const handleCreditsBuy = async (pack) => {
    if (!user?.id || !pack?.id || purchaseLoading) return;

    const product = billingProducts.credits[pack.id] || null;

    if (testPurchasesEnabled && (!billingProducts.platformAvailable || !product)) {
      await handleTestCreditsBuy(pack);
      return;
    }

    setPurchaseLoading(pack.id);
    setPlanSuccess(null);

    try {
      const data = await buyCredits({ user, productId: pack.id });
      applyPurchaseUser(data?.user || data?.profile);
      showPurchaseMessage('Créditos adicionados com sucesso.');
      loadUser();
    } catch (error) {
      showPurchaseMessage(error?.message || 'Não foi possível concluir a compra agora. Tente novamente.');
    } finally {
      setPurchaseLoading('');
    }
  };

  const activePlan = normalizePlan(user?.plan || 'free');

  if (loadingUser) {
    return <LoadingScreen />;
  }

  return (
    <div
      data-emy-feed-swipe-surface="true"
      className="min-h-screen flex items-stretch justify-center md:items-center p-0 md:p-6 lg:p-8"
      style={{
        background:
          'radial-gradient(circle at 50% -10%, rgba(122,62,255,0.070), transparent 34%), radial-gradient(circle at 100% 100%, rgba(212,175,55,0.040), transparent 34%), #0B0D12',
        color: '#F5F7FB',
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,10,15,0.72), rgba(5,6,10,0.78)), radial-gradient(ellipse at 26% 0%, rgba(122,62,255,0.055) 0%, transparent 42%), radial-gradient(ellipse at 80% 100%, rgba(212,175,55,0.035) 0%, transparent 42%)',
          zIndex: 0,
        }}
      />

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(255,255,255,0.035), transparent 30%), radial-gradient(circle at 50% 70%, rgba(0,0,0,0.38), transparent 48%)',
          opacity: 0.42,
          zIndex: 0,
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full h-screen md:h-[min(820px,calc(100vh-56px))] md:max-h-[820px] md:max-w-[470px] lg:max-w-[490px] md:rounded-[34px] overflow-hidden flex flex-col"
        style={{
          background:
            'transparent',
          border: 'none',
          boxShadow:
            'none',
        }}
      >
        <div
          data-emy-feed-swipe-surface="true"
          className="flex-1 overflow-y-auto hide-scrollbar relative z-10 pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-6"
          style={{ touchAction: 'pan-y' }}
        >
          <SubscriptionHeader tab={tab} user={user} />
          <div className="h-[150px] md:h-[130px]" aria-hidden="true" />
          <SegmentedTabs tab={tab} onTabChange={setTab} />

          <div className="px-4">
        <AnimatePresence mode="wait">
          {tab === 'plans' ? (
            <motion.div
              key="plans"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 18 }}
              transition={{ duration: 0.28 }}
            >
              {planSuccess && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mb-4 rounded-[16px] px-3.5 py-2.5 text-[12px] font-semibold"
                  style={{
                    background: 'rgba(212,175,55,0.075)',
                    border: '1px solid rgba(212,175,55,0.15)',
                    color: '#D4AF37',
                  }}
                >
                  {planSuccess}
                </motion.div>
              )}

              {testPurchasesEnabled && (
                <div
                  className="mb-4 rounded-[16px] px-3.5 py-2.5 text-[11.5px] font-semibold"
                  style={{
                    background: 'rgba(167,139,250,0.055)',
                    border: '1px solid rgba(167,139,250,0.13)',
                    color: '#A78BFA',
                  }}
                >
                  Modo teste local ativo para prévia. Compras reais continuam pelo fluxo validado.
                </div>
              )}

              <div className="flex flex-col gap-3.5">
                {PLANS.map((plan, index) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    index={index}
                    selected={selected}
                    activePlan={activePlan}
                    activeProductId={user?.subscription_product_id || user?.subscriptionProductId || ''}
                    product={plan.productId ? billingProducts.subscriptions[plan.productId] : null}
                    productsLoading={productsLoading}
                    platformAvailable={billingProducts.platformAvailable}
                    purchaseLoading={purchaseLoading}
                    testPurchasesEnabled={testPurchasesEnabled}
                    onSelect={setSelected}
                    onBuy={handleSubscriptionBuy}
                  />
                ))}
              </div>

              <p className="text-center text-[11px] mt-6 pb-2 leading-relaxed" style={{ color: '#52596A' }}>
                Compras processadas pela Google Play. O plano é ativado depois da validação no servidor.
              </p>
            </motion.div>
          ) : (
            <CreditsComingSoon
              products={billingProducts.credits}
              productsLoading={productsLoading}
              platformAvailable={billingProducts.platformAvailable}
              purchaseLoading={purchaseLoading}
              testPurchasesEnabled={testPurchasesEnabled}
              onBuy={handleCreditsBuy}
            />
          )}
        </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
