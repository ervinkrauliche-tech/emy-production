import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// ── Blink animation ──────────────────────────────────────────────────────────
function Eye({ cx, cy, r = 5 }) {
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    const schedule = () => {
      const delay = 2800 + Math.random() * 2400;
      return setTimeout(() => {
        setBlink(true);
        setTimeout(() => {
          setBlink(false);
          schedule();
        }, 120);
      }, delay);
    };
    const t = schedule();
    return () => clearTimeout(t);
  }, []);

  return (
    <g>
      {/* White of eye */}
      <ellipse cx={cx} cy={cy} rx={r + 1.5} ry={r + 1} fill="white" />
      {/* Iris */}
      <ellipse
        cx={cx}
        cy={cy}
        rx={r}
        ry={blink ? 0.5 : r}
        fill="#7C3AED"
        style={{ transition: 'ry 0.08s ease' }}
      />
      {/* Pupil */}
      {!blink && (
        <ellipse cx={cx - 1} cy={cy - 1} rx={r * 0.45} ry={r * 0.45} fill="#1a0a3a" />
      )}
      {/* Highlight */}
      {!blink && (
        <ellipse cx={cx + 1.5} cy={cy - 1.5} rx={1.5} ry={1.5} fill="rgba(255,255,255,0.85)" />
      )}
      {/* Eyelid on blink */}
      {blink && (
        <ellipse cx={cx} cy={cy} rx={r + 1.5} ry={1.5} fill="#1a1025" />
      )}
    </g>
  );
}

// ── Thought bubble ───────────────────────────────────────────────────────────
function ThoughtBubble() {
  return (
    <motion.g
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: [0.3, 0.7, 0.3], y: [4, 0, 4] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
    >
      {/* Tiny dot trail */}
      <circle cx={148} cy={92} r={2} fill="rgba(167,139,250,0.5)" />
      <circle cx={155} cy={83} r={3} fill="rgba(167,139,250,0.45)" />
      <circle cx={165} cy={72} r={4.5} fill="rgba(167,139,250,0.4)" />
      {/* Main bubble */}
      <ellipse cx={178} cy={60} rx={16} ry={11} fill="rgba(124,58,237,0.15)" stroke="rgba(167,139,250,0.35)" strokeWidth={1} />
      {/* Three dots inside bubble */}
      <circle cx={170} cy={60} r={1.6} fill="rgba(167,139,250,0.7)" />
      <circle cx={178} cy={60} r={1.6} fill="rgba(167,139,250,0.7)" />
      <circle cx={186} cy={60} r={1.6} fill="rgba(167,139,250,0.7)" />
    </motion.g>
  );
}

// ── Main chibi SVG character ─────────────────────────────────────────────────
function ChibiEmy() {
  return (
    <svg
      viewBox="0 0 220 280"
      width="220"
      height="280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id="skinGrad" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FDDEC4" />
          <stop offset="100%" stopColor="#F5C5A0" />
        </radialGradient>
        <radialGradient id="hairGrad" cx="50%" cy="0%" r="80%">
          <stop offset="0%" stopColor="#2a1a3e" />
          <stop offset="60%" stopColor="#1a0e2a" />
          <stop offset="100%" stopColor="#0e0818" />
        </radialGradient>
        <radialGradient id="cheekGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,160,140,0.5)" />
          <stop offset="100%" stopColor="rgba(255,160,140,0)" />
        </radialGradient>
        <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="rgba(80,30,160,0.25)" />
        </filter>
      </defs>

      {/* ── BODY ── */}
      {/* Torso / outfit */}
      <ellipse cx="110" cy="220" rx="48" ry="38" fill="#1a0e2a" />
      {/* Outfit detail — collar area */}
      <path d="M88 200 Q110 195 132 200 L128 215 Q110 210 92 215 Z" fill="#2d1a4a" />
      {/* Outfit highlight */}
      <path d="M95 200 Q110 197 125 200" stroke="rgba(167,139,250,0.3)" strokeWidth="1.5" fill="none" />

      {/* ── ARMS ── */}
      {/* Left arm (raised toward chin) */}
      <path d="M74 195 Q60 185 58 168 Q56 152 68 148" stroke="#F5C5A0" strokeWidth="13" strokeLinecap="round" fill="none" />
      {/* Right arm (down) */}
      <path d="M146 195 Q160 188 162 175" stroke="#F5C5A0" strokeWidth="12" strokeLinecap="round" fill="none" />

      {/* ── HAND ON CHIN ── */}
      {/* Fist / hand */}
      <ellipse cx="70" cy="145" rx="12" ry="10" fill="url(#skinGrad)" />
      {/* Finger lines */}
      <path d="M62 142 Q70 138 78 142" stroke="rgba(200,140,100,0.4)" strokeWidth="1" fill="none" />
      <path d="M62 146 Q70 142 78 146" stroke="rgba(200,140,100,0.4)" strokeWidth="1" fill="none" />

      {/* ── HEAD ── */}
      <ellipse cx="110" cy="130" rx="52" ry="50" fill="url(#skinGrad)" filter="url(#softShadow)" />

      {/* ── HAIR ── back layer ── */}
      {/* Long hair behind */}
      <path d="M60 118 Q52 150 58 195 Q62 210 68 215 Q62 200 64 180 Q66 155 72 130 Z" fill="url(#hairGrad)" />
      <path d="M160 118 Q168 150 162 195 Q158 210 152 215 Q158 200 156 180 Q154 155 148 130 Z" fill="url(#hairGrad)" />

      {/* ── HAIR ── top / front ── */}
      {/* Main top hair */}
      <path d="M62 112 Q68 72 110 70 Q152 72 158 112 Q148 95 110 93 Q72 95 62 112 Z" fill="url(#hairGrad)" />
      {/* Side hair flaps */}
      <path d="M62 112 Q54 118 56 138 Q60 128 68 125 Z" fill="url(#hairGrad)" />
      <path d="M158 112 Q166 118 164 138 Q160 128 152 125 Z" fill="url(#hairGrad)" />
      {/* Bangs */}
      <path d="M78 100 Q82 82 98 84 Q90 88 88 102 Z" fill="#1a0e2a" />
      <path d="M100 82 Q110 78 120 82 Q114 80 110 86 Q106 80 100 82 Z" fill="#1a0e2a" />
      <path d="M122 84 Q138 82 142 100 Q132 88 122 88 Z" fill="#1a0e2a" />

      {/* Hair purple highlight streaks */}
      <path d="M80 96 Q86 84 94 86" stroke="rgba(167,139,250,0.35)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M126 86 Q134 84 140 96" stroke="rgba(167,139,250,0.3)" strokeWidth="1.5" fill="none" strokeLinecap="round" />

      {/* ── FACE FEATURES ── */}
      {/* Eyebrows — slightly furrowed (thinking) */}
      <path d="M87 112 Q93 108 100 110" stroke="#2a1a3e" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M120 110 Q127 108 133 112" stroke="#2a1a3e" strokeWidth="2.2" strokeLinecap="round" fill="none" />

      {/* Eyes */}
      <Eye cx={93} cy={122} r={5.5} />
      <Eye cx={127} cy={122} r={5.5} />

      {/* Nose — minimal */}
      <path d="M108 133 Q110 136 112 133" stroke="rgba(200,140,100,0.5)" strokeWidth="1.2" fill="none" strokeLinecap="round" />

      {/* Mouth — subtle soft smile */}
      <path d="M103 143 Q110 148 117 143" stroke="#d48070" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* Lower lip */}
      <path d="M106 146 Q110 148.5 114 146" stroke="rgba(212,128,112,0.4)" strokeWidth="1" fill="none" strokeLinecap="round" />

      {/* Cheek blush */}
      <ellipse cx="84" cy="132" rx="9" ry="6" fill="url(#cheekGrad)" />
      <ellipse cx="136" cy="132" rx="9" ry="6" fill="url(#cheekGrad)" />

      {/* ── THOUGHT BUBBLE ── */}
      <ThoughtBubble />
    </svg>
  );
}

// ── Main export ──────────────────────────────────────────────────────────────
export default function LoadingScreen() {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: '#0B0B0F' }}
    >
      {/* Ambient purple glow */}
      <div
        className="absolute pointer-events-none"
        style={{
          width: 340,
          height: 340,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(100,50,220,0.22) 0%, rgba(70,20,160,0.08) 50%, transparent 75%)',
          filter: 'blur(40px)',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      />

      {/* Secondary warm glow */}
      <div
        className="absolute pointer-events-none"
        style={{
          width: 200,
          height: 200,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(212,175,55,0.06) 0%, transparent 70%)',
          filter: 'blur(30px)',
          top: '55%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      />

      {/* Character */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        style={{ position: 'relative', zIndex: 1 }}
      >
        {/* Gentle float + head tilt loop */}
        <motion.div
          animate={{ y: [0, -8, 0], rotate: [0, -2.5, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ChibiEmy />
        </motion.div>

        {/* Soft ground shadow */}
        <motion.div
          animate={{ scaleX: [1, 0.88, 1], opacity: [0.25, 0.15, 0.25] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            width: 100,
            height: 12,
            borderRadius: '50%',
            background: 'rgba(100,50,220,0.25)',
            filter: 'blur(8px)',
            margin: '-8px auto 0',
          }}
        />
      </motion.div>
    </div>
  );
}