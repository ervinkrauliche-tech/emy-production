import React from 'react';
import { motion } from 'framer-motion';
import EmySymbol from './EmySymbol';

export default function SplashScreen({ onFinish }) {
  React.useEffect(() => {
    const timer = setTimeout(onFinish, 3000);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center"
      style={{
        minHeight: '100dvh',
        paddingTop: 'var(--emy-safe-top)',
        paddingBottom: 'var(--emy-safe-bottom)',
        backgroundColor: '#0F1115',
      }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: 'easeInOut' }}
    >
      {/* Soft ambient glow behind logo */}
      <div
        className="absolute"
        style={{
          width: 220,
          height: 220,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(212,175,55,0.10) 0%, transparent 70%)',
          filter: 'blur(20px)',
        }}
      />

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center">

        {/* Logo icon */}
        <motion.div
          initial={{ opacity: 0, scale: 0.75 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }}
          className="flex items-center justify-center"
          style={{
            width: 92,
            height: 92,
          }}
        >
          <EmySymbol size={92} variant="hero" pulse />
        </motion.div>

        {/* App name */}
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.6, ease: 'easeOut' }}
          className="mt-5 text-white font-semibold"
          style={{ fontSize: 32, letterSpacing: '-0.5px' }}
        >
          Emy
        </motion.h1>

        {/* Tagline */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.6 }}
          className="mt-1.5 text-xs tracking-[0.18em] uppercase"
          style={{ color: '#A0A6B0' }}
        >
          Relationship Assistant
        </motion.p>

        {/* Spinner */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.85, duration: 0.5 }}
          className="mt-12"
        >
          <div className="relative w-9 h-9">
            {/* Track ring */}
            <div
              className="absolute inset-0 rounded-full"
              style={{
                border: '1.5px solid rgba(212,175,55,0.15)',
              }}
            />
            {/* Spinning arc */}
            <motion.div
              className="absolute inset-0 rounded-full"
              style={{
                border: '1.5px solid transparent',
                borderTopColor: '#D4AF37',
                borderRightColor: 'rgba(212,175,55,0.35)',
                filter: 'drop-shadow(0 0 5px rgba(212,175,55,0.55))',
              }}
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1.1, ease: 'linear' }}
            />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
