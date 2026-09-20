import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Zap, Check, CreditCard } from 'lucide-react';
import { emyApi } from '@/api/emyBackendClient';
import {
  buyCredits,
  CREDIT_PRODUCT_IDS,
  getProductPrice,
  loadPlayStoreProducts,
} from '@/services/emyPurchases';

const PACKS = [
  {
    credits: 50,
    productId: CREDIT_PRODUCT_IDS.credits50,
    price: 'Carregando preço...',
    per: 'R$0,30/crédito',
    badge: null,
    description: '50 mensagens extras após o limite diário, com voz da Emy incluída.',
    tier: 'basic',
  },
  {
    credits: 150,
    productId: CREDIT_PRODUCT_IDS.credits150,
    price: 'Carregando preço...',
    per: 'R$0,23/crédito',
    badge: null,
    description: '150 mensagens extras após o limite diário, com voz da Emy incluída.',
    tier: 'standard',
  },
  {
    credits: 500,
    productId: CREDIT_PRODUCT_IDS.credits500,
    price: 'Carregando preço...',
    per: 'R$0,16/crédito',
    badge: 'Popular',
    description: '500 mensagens extras após o limite diário, com voz da Emy incluída.',
    tier: 'popular',
  },
];

const WHY = [
  'Nunca fique sem resposta no momento crítico',
  'Créditos não expiram e funcionam em qualquer plano',
  'Use apenas quando ultrapassar o limite incluído',
];

function PackCard({ pack, index, product, productsLoading, platformAvailable, loading, onBuy }) {
  const isPopular = pack.tier === 'popular';
  const isPremium = pack.tier === 'premium';
  const accent = isPopular || isPremium ? '#D4AF37' : '#A0A6B0';
  const productUnavailable = !productsLoading && !product;
  const isLoading = loading === pack.productId;
  const displayPrice = getProductPrice(product) || (productsLoading ? 'Carregando preço...' : '');
  const unavailableMessage = platformAvailable
    ? 'Não foi possível carregar este produto agora.'
    : 'Compras disponíveis no app Android.';

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: 0.05 + index * 0.055,
        ease: [0.22, 1, 0.36, 1],
        duration: 0.34,
      }}
      className="relative rounded-[24px] p-4 flex flex-col gap-3 overflow-hidden"
      style={{
        background: isPopular
          ? 'linear-gradient(180deg, rgba(212,175,55,0.070), rgba(17,19,26,0.78))'
          : 'linear-gradient(180deg, rgba(22,25,34,0.76), rgba(16,18,24,0.70))',
        border: isPopular
          ? '1px solid rgba(212,175,55,0.20)'
          : '1px solid rgba(255,255,255,0.060)',
        boxShadow: isPopular
          ? '0 0 20px rgba(212,175,55,0.075), 0 12px 26px rgba(0,0,0,0.18)'
          : '0 10px 24px rgba(0,0,0,0.16)',
      }}
    >
      {isPopular && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 15% 0%, rgba(212,175,55,0.13), transparent 42%)',
          }}
        />
      )}

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-baseline gap-1">
              <span className="text-[25px] font-bold leading-none" style={{ color: '#F5F7FB' }}>
                {pack.credits}
              </span>
              <span className="text-[11px]" style={{ color: '#737B8D' }}>
                créditos
              </span>
            </div>

            {pack.badge && (
              <span
                className="text-[9px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full"
                style={{
                  background: 'rgba(212,175,55,0.075)',
                  border: '1px solid rgba(212,175,55,0.17)',
                  color: '#D4AF37',
                }}
              >
                {pack.badge}
              </span>
            )}
          </div>

          <p className="text-[11px] mt-1" style={{ color: '#737B8D' }}>
            {pack.per}
          </p>
        </div>

        <p className="text-[17px] font-bold text-white leading-tight flex-shrink-0">
          {displayPrice}
        </p>
      </div>

      <p className="relative z-10 text-[12px] leading-snug min-h-[34px]" style={{ color: '#8E95A8' }}>
        {pack.description}
      </p>

      {productsLoading || product ? (
        <button
          type="button"
          disabled={isLoading || productsLoading || productUnavailable}
          onClick={() => onBuy?.(pack)}
          className="relative z-10 w-full py-2.5 rounded-[15px] text-[12.5px] font-semibold flex items-center justify-center gap-1.5"
          style={{
            background: productsLoading
              ? 'rgba(255,255,255,0.045)'
              : 'linear-gradient(135deg, rgba(212,175,55,0.90), rgba(167,139,250,0.72))',
            color: productsLoading ? '#737B8D' : '#101216',
            border: productsLoading
              ? '1px solid rgba(255,255,255,0.070)'
              : '1px solid rgba(212,175,55,0.18)',
          }}
        >
          <CreditCard size={13} />
          {isLoading ? 'Processando...' : productsLoading ? 'Carregando...' : 'Comprar créditos'}
        </button>
      ) : (
        <p className="relative z-10 text-[11.5px] leading-snug" style={{ color: '#737B8D' }}>
          {unavailableMessage}
        </p>
      )}
    </motion.div>
  );
}

export default function CreditsTab({ user, onPurchaseComplete }) {
  const [loading, setLoading] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [credits, setCredits] = useState(0);
  const [products, setProducts] = useState({});
  const [productsLoading, setProductsLoading] = useState(true);
  const [billingMeta, setBillingMeta] = useState({ platformAvailable: false, error: '' });

  const loadCredits = async () => {
    try {
      const me = await emyApi.auth.me();

      if (!me) {
        setCredits(0);
        return 0;
      }

      const value = Number(me?.credits ?? 0);

      setCredits(value);
      return value;
    } catch {
      if (import.meta.env.DEV) {
        console.error('[CreditsTab] erro ao carregar créditos');
      }
      return 0;
    }
  };

  useEffect(() => {
    if (user?.id) {
      loadCredits();
    }
  }, [user?.id]);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      setProductsLoading(true);

      const result = await loadPlayStoreProducts();

      if (!active) return;

      setProducts(result.credits || {});
      setBillingMeta({
        platformAvailable: Boolean(result.platformAvailable),
        error: result.error || '',
      });
      setProductsLoading(false);
    }

    loadProducts();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUserUpdated = async (event) => {
      if (event?.detail && typeof event.detail.credits !== 'undefined') {
        setCredits(Number(event.detail.credits ?? 0));
        return;
      }

      await loadCredits();
    };

    const handleFocus = async () => {
      await loadCredits();
    };

    window.addEventListener('emy:user-updated', handleUserUpdated);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('emy:user-updated', handleUserUpdated);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const currentCredits = Number(credits ?? 0);

  const handleBuy = async (pack) => {
    if (!user || !user.id) {
      alert('Usuário não encontrado.');
      return;
    }

    setLoading(pack.productId);
    setSuccessMsg(null);

    try {
      const data = await buyCredits({ user, productId: pack.productId });

      const refreshedCredits = Number(data?.user?.credits ?? 0);

      setCredits(refreshedCredits);

      setSuccessMsg(`+${pack.credits} créditos adicionados!`);
      setTimeout(() => {
        setSuccessMsg(null);
      }, 3000);

      const updatedUser = {
        ...user,
        ...(data?.user || {}),
        credits: refreshedCredits,
      };

      if (onPurchaseComplete) {
        onPurchaseComplete(updatedUser);
      }

      window.dispatchEvent(
        new CustomEvent('emy:user-updated', {
          detail: updatedUser,
        })
      );
    } catch (err) {
      let msg = 'Erro na compra';

      try {
        if (err && err.response && typeof err.response.text === 'function') {
          const text = await err.response.text();

          try {
            const parsed = JSON.parse(text);
            msg = parsed.error || parsed.message || text || msg;
          } catch {
            msg = text || msg;
          }
        } else {
          msg = (err && err.message) || msg;
        }
      } catch {
        msg = (err && err.message) || msg;
      }

      alert(msg);
    } finally {
      setLoading(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -18 }}
      transition={{ duration: 0.28 }}
      className="flex flex-col gap-5"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="relative rounded-[26px] p-5 overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, rgba(22,25,34,0.80), rgba(17,19,26,0.72))',
          border: '1px solid rgba(255,255,255,0.065)',
          boxShadow: '0 14px 32px rgba(0,0,0,0.18)',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 82% 22%, rgba(122,62,255,0.070), transparent 38%), radial-gradient(circle at 12% 0%, rgba(212,175,55,0.050), transparent 36%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11.5px] font-semibold mb-1" style={{ color: '#8E95A8' }}>
              Créditos disponíveis
            </p>

            <div className="flex items-baseline gap-1.5">
              <motion.span
                key={currentCredits}
                initial={{ scale: 1.18, color: '#D4AF37' }}
                animate={{ scale: 1, color: '#FFFFFF' }}
                transition={{ duration: 0.32 }}
                className="text-[38px] font-bold leading-none"
              >
                {currentCredits}
              </motion.span>

              <span className="text-[14px]" style={{ color: '#737B8D' }}>
                créditos
              </span>
            </div>
          </div>

          <div
            className="w-14 h-14 rounded-[20px] flex items-center justify-center flex-shrink-0"
            style={{
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid rgba(167,139,250,0.15)',
            }}
          >
            <Zap className="w-7 h-7" style={{ color: '#A78BFA' }} />
          </div>
        </div>

        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative z-10 mt-3 text-[13px] font-semibold"
            style={{ color: '#34D399' }}
          >
            ✓ {successMsg}
          </motion.div>
        )}
      </motion.div>

      <div
        className="rounded-[20px] px-4 py-3.5"
        style={{
          background: 'rgba(255,255,255,0.025)',
          border: '1px solid rgba(255,255,255,0.055)',
        }}
      >
        <p className="text-[12.5px] leading-relaxed" style={{ color: '#7D8495' }}>
          Créditos entram em ação quando você ultrapassa o limite incluído no plano.
          <span style={{ color: '#A0A6B0' }}> 1 crédito = 1 mensagem extra.</span>
        </p>
      </div>

      <div
        className="rounded-[22px] px-4 py-3.5"
        style={{
          background: 'rgba(212,175,55,0.050)',
          border: '1px solid rgba(212,175,55,0.13)',
        }}
      >
        <p className="text-[12.5px] leading-relaxed" style={{ color: '#C9B56B' }}>
          Compras indisponíveis no momento. Em breve os pacotes poderão ser comprados pelo Google Play.
        </p>
      </div>

      <div>
        <p className="text-[13px] font-semibold mb-3 text-white">
          Pacotes de créditos
        </p>

        <div className="grid grid-cols-2 gap-3">
          {PACKS.map((pack, index) => (
            <PackCard
              key={pack.productId}
              pack={pack}
              index={index}
              product={products[pack.productId] || null}
              productsLoading={productsLoading}
              platformAvailable={billingMeta.platformAvailable}
              onBuy={handleBuy}
              loading={loading}
            />
          ))}
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22 }}
        className="rounded-[22px] p-4"
        style={{
          background: 'rgba(255,255,255,0.025)',
          border: '1px solid rgba(255,255,255,0.055)',
        }}
      >
        <p
          className="text-[11px] font-bold uppercase tracking-[0.16em] mb-3"
          style={{ color: '#737B8D' }}
        >
          Por que comprar créditos?
        </p>

        <div className="flex flex-col gap-2.5">
          {WHY.map((item) => (
            <div key={item} className="flex items-start gap-2.5">
              <Check className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" style={{ color: '#A78BFA' }} />
              <p className="text-[13px] leading-snug" style={{ color: '#8E95A8' }}>
                {item}
              </p>
            </div>
          ))}
        </div>
      </motion.div>

      <p className="text-center text-[11px] pb-2 leading-relaxed" style={{ color: '#52596A' }}>
        Créditos não expiram e funcionam em qualquer plano.
      </p>
    </motion.div>
  );
}
