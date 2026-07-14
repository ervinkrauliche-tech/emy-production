import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import EmyImage from './EmyImage';

const FULL_TEXT = 'Oi… 😊\nbem-vindo.\n\nRelexa, eu vou te ajudar a mandar a mensagem certa.\n\nVamos juntos?';

function TypingBubble({ onDone }) {
  const [displayed, setDisplayed] = useState('');
  const [charIndex, setCharIndex] = useState(0);
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    if (charIndex < FULL_TEXT.length) {
      const delay = FULL_TEXT[charIndex] === '\n' ? 80 : 28;
      const t = setTimeout(() => {
        setDisplayed(FULL_TEXT.slice(0, charIndex + 1));
        setCharIndex(i => i + 1);
      }, delay);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => {
        setShowCursor(false);
        if (onDone) onDone();
      }, 700);
      return () => clearTimeout(t);
    }
  }, [charIndex, onDone]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{
        backgroundColor: '#1C1830',
        border: '1.5px solid rgba(212,175,55,0.45)',
        borderRadius: 22,
        borderBottomLeftRadius: 6,
        padding: '16px 20px',
        maxWidth: 280,
        boxShadow: '0 0 28px rgba(212,175,55,0.12), 0 4px 20px rgba(0,0,0,0.4)',
      }}
    >
      <p
        className="text-white text-[15px] leading-relaxed whitespace-pre-wrap font-[400]"
        style={{ minHeight: 24 }}
      >
        {displayed}
        {showCursor && (
          <motion.span
            animate={{ opacity: [1, 0, 1] }}
            transition={{ duration: 0.75, repeat: Infinity }}
            style={{ color: '#D4AF37', fontWeight: 300 }}
          >|</motion.span>
        )}
      </p>
    </motion.div>
  );
}

export default function OnboardingScreen({ onFinish }) {
  const [phase, setPhase] = useState('avatar'); // avatar → bubble → done
  const [showBubble, setShowBubble] = useState(false);
  const [showBtn, setShowBtn] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setShowBubble(true), 1100);
    return () => clearTimeout(t1);
  }, []);

  const handleTypingDone = () => {
    setTimeout(() => setShowBtn(true), 300);
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden"
      style={{ backgroundColor: '#0F0F10' }}
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
    >
      {/* Background glows */}
      <div
        className="absolute pointer-events-none"
        style={{
          top: '15%', left: '50%', transform: 'translateX(-50%)',
          width: 340, height: 340, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(120,80,200,0.18) 0%, transparent 65%)',
          filter: 'blur(30px)',
        }}
      />
      <div
        className="absolute pointer-events-none"
        style={{
          top: '30%', left: '50%', transform: 'translateX(-50%)',
          width: 240, height: 240, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(212,175,55,0.12) 0%, transparent 65%)',
          filter: 'blur(24px)',
        }}
      />

      {/* Avatar + bubble layout */}
      <div className="flex flex-col items-center px-8" style={{ marginTop: -40 }}>

        {/* Waving avatar */}
        <motion.div
          initial={{ opacity: 0, scale: 0.7, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }}
          className="relative"
        >
          <motion.div
            animate={{ rotate: [0, -3, 0, 2.5, 0] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
          >
            <EmyImage size={140} glow="both" pulse={true} />
          </motion.div>
        </motion.div>

        {/* Chat bubble with typing */}
        <div className="mt-5">
          <AnimatePresence>
            {showBubble && (
              <TypingBubble onDone={handleTypingDone} />
            )}
          </AnimatePresence>
        </div>

        {/* CTA Button */}
        <AnimatePresence>
          {showBtn && (
            <motion.button
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              whileTap={{ scale: 0.96 }}
              onClick={onFinish}
              className="mt-8 px-10 py-4 rounded-2xl text-[15px] font-semibold"
              style={{
                background: 'linear-gradient(135deg, #D4AF37 0%, #B8961F 100%)',
                color: '#0F0F10',
                boxShadow: '0 4px 24px rgba(212,175,55,0.35)',
                letterSpacing: '0.02em',
              }}
            >
              Vamos juntos! 💛
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Skip */}
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        onClick={onFinish}
        className="absolute bottom-10 text-[13px]"
        style={{ color: 'rgba(160,166,176,0.45)' }}
      >
        pular
      </motion.button>
    </motion.div>
  );
}