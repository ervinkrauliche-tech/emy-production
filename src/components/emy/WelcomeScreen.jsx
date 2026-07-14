import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const EMY_IMAGE_URL = 'https://i.imgur.com/wZSyBkS.png';

export default function WelcomeScreen({ onFinish }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 60);
    return () => clearTimeout(t);
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: '#0B0B0F', cursor: 'pointer' }}
      onClick={onFinish}
      exit={{ opacity: 0, transition: { duration: 0.55, ease: 'easeInOut' } }}
    >
      {/* ── Radial purple glow (center-bottom) ── */}
      {ready && (
        <motion.div
          className="absolute pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 2.4, ease: 'easeOut' }}
          style={{
            width: 520,
            height: 520,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(90,40,200,0.22) 0%, rgba(60,20,140,0.1) 45%, transparent 72%)',
            filter: 'blur(48px)',
            bottom: '-80px',
            right: '-60px',
            position: 'absolute',
          }}
        />
      )}

      {/* ── Secondary soft warm accent ── */}
      {ready && (
        <motion.div
          className="absolute pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 2.8, ease: 'easeOut', delay: 0.3 }}
          style={{
            width: 320,
            height: 320,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(120,60,220,0.12) 0%, transparent 70%)',
            filter: 'blur(36px)',
            top: '20%',
            left: '-60px',
            position: 'absolute',
          }}
        />
      )}

      {/* ── Emy character — blurred, low opacity, centered-bottom ── */}
      {ready && (
        <motion.div
          className="absolute pointer-events-none"
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 0.22, scale: 1 }}
          transition={{ duration: 2.6, ease: 'easeOut', delay: 0.15 }}
          style={{
            width: 360,
            height: 360,
            bottom: '-20px',
            left: '50%',
            transform: 'translateX(-50%)',
            position: 'absolute',
          }}
        >
          {/* Glow ring behind Emy */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(120,60,220,0.35) 0%, transparent 68%)',
              filter: 'blur(28px)',
            }}
          />
          <img
            src={EMY_IMAGE_URL}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              filter: 'blur(5px)',
              position: 'relative',
              zIndex: 1,
            }}
            onError={(e) => { e.target.style.display = 'none'; }}
          />
        </motion.div>
      )}

      {/* ── Main text ── */}
      {ready && (
        <motion.div
          className="relative z-10 flex flex-col items-center text-center px-8"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.4 }}
        >
          {/* First line — slightly more prominent */}
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.0, ease: 'easeOut', delay: 0.5 }}
            style={{
              color: '#F5F5F7',
              fontSize: 'clamp(26px, 7vw, 34px)',
              fontWeight: 500,
              lineHeight: 1.2,
              letterSpacing: '-0.01em',
              fontFamily: "'Inter', sans-serif",
              textShadow: '0 2px 32px rgba(0,0,0,0.95)',
              marginBottom: '0.3em',
            }}
          >
            Me conta…
          </motion.p>

          {/* Second line — lighter weight */}
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.0, ease: 'easeOut', delay: 0.72 }}
            style={{
              color: 'rgba(245,245,247,0.72)',
              fontSize: 'clamp(20px, 5.5vw, 26px)',
              fontWeight: 300,
              lineHeight: 1.3,
              letterSpacing: '0.005em',
              fontFamily: "'Inter', sans-serif",
              textShadow: '0 2px 28px rgba(0,0,0,0.9)',
            }}
          >
            eu te ajudo a fazer dar certo
          </motion.p>
        </motion.div>
      )}
    </motion.div>
  );
}