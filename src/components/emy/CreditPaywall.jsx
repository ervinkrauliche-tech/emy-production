import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Coins, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const packages = [
  { credits: 50, price: 'R$6,90' },
  { credits: 120, price: 'R$12,90', popular: true },
  { credits: 350, price: 'R$29,90' },
];

export default function CreditPaywall({ isOpen, onClose, featureName }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-50"
            style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl p-6"
            style={{ backgroundColor: '#1A1D24', border: '1px solid rgba(212,175,55,0.2)' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          >
            <button
              onClick={onClose}
aria-label="Fechar aviso de créditos"
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center"
              style={{ backgroundColor: '#252830' }}
            >
              <X className="w-4 h-4" style={{ color: '#A0A6B0' }} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #D4AF37, #B8961F)' }}
              >
                <Coins className="w-5 h-5 text-[#0F1115]" />
              </div>
              <div>
                <h3 className="text-[16px] font-semibold text-white">Créditos necessários</h3>
                <p className="text-[13px]" style={{ color: '#A0A6B0' }}>
                  {featureName || 'Este recurso'} usa créditos
                </p>
              </div>
            </div>

            <div className="space-y-2.5 mb-5">
              {packages.map((pkg, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between px-4 py-3 rounded-xl"
                  style={{
                    backgroundColor: pkg.popular ? 'rgba(212,175,55,0.07)' : '#252830',
                    border: pkg.popular ? '1.5px solid rgba(212,175,55,0.4)' : '1.5px solid transparent',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-white">{pkg.credits}</span>
                    <span className="text-sm" style={{ color: '#A0A6B0' }}>créditos</span>
                    {pkg.popular && (
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'rgba(212,175,55,0.15)', color: '#D4AF37' }}
                      >
                        Melhor valor
                      </span>
                    )}
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 rounded-xl text-sm font-semibold"
                    style={{
                      background: 'linear-gradient(135deg, #D4AF37, #B8961F)',
                      color: '#0F1115',
                    }}
                  >
                    {pkg.price}
                  </motion.button>
                </div>
              ))}
            </div>

            <Link to={createPageUrl('Subscription') + '?tab=credits'} onClick={onClose}>
              <p className="text-center text-sm" style={{ color: '#D4AF37' }}>
                Ver todos os pacotes →
              </p>
            </Link>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}