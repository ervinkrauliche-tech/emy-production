import React from 'react';
import { motion } from 'framer-motion';

// Fully CSS/SVG anime-style Emy avatar — no images needed
export default function EmyAvatar({ size = 120, thinking = false, waving = false }) {
  const s = size;
  const unit = s / 100;

  return (
    <motion.div
      style={{ width: s, height: s * 1.15, position: 'relative', flexShrink: 0 }}
      // Breathing
      animate={{ scaleY: [1, 1.018, 1], scaleX: [1, 0.993, 1] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <svg
        width={s}
        height={s * 1.15}
        viewBox="0 0 100 115"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Neck */}
        <rect x="42" y="72" width="16" height="14" rx="6" fill="#F5CBA7" />

        {/* Shoulders / top */}
        <ellipse cx="50" cy="95" rx="28" ry="20" fill="#1A1230" />
        <ellipse cx="50" cy="95" rx="22" ry="15" fill="#231840" />
        {/* Gold collar detail */}
        <path d="M36 85 Q50 93 64 85" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.8" />

        {/* Hair back layer */}
        <ellipse cx="50" cy="38" rx="27" ry="29" fill="#1A0A2E" />

        {/* Face */}
        <ellipse cx="50" cy="42" rx="22" ry="24" fill="#F5CBA7" />

        {/* Hair top / bangs */}
        <path
          d="M28 38 Q27 20 50 17 Q73 20 72 38 Q65 28 50 30 Q35 28 28 38Z"
          fill="#120820"
        />
        {/* Hair side strands */}
        <path d="M28 38 Q22 52 26 64 Q30 56 32 50Z" fill="#120820" />
        <path d="M72 38 Q78 52 74 64 Q70 56 68 50Z" fill="#120820" />
        {/* Hair highlight */}
        <path d="M38 20 Q46 17 54 19" stroke="rgba(212,175,55,0.35)" strokeWidth="2" strokeLinecap="round" />

        {/* Ears */}
        <ellipse cx="28" cy="44" rx="4" ry="5" fill="#F5CBA7" />
        <ellipse cx="72" cy="44" rx="4" ry="5" fill="#F5CBA7" />
        <ellipse cx="28" cy="44" rx="2.5" ry="3.5" fill="#E8B090" />
        <ellipse cx="72" cy="44" rx="2.5" ry="3.5" fill="#E8B090" />

        {/* Eyebrows */}
        <path d="M38 33 Q42 31 46 33" stroke="#2C1810" strokeWidth="1.8" strokeLinecap="round" />
        {thinking ? (
          <path d="M54 33 Q58 30 62 32" stroke="#2C1810" strokeWidth="1.8" strokeLinecap="round" />
        ) : (
          <path d="M54 33 Q58 31 62 33" stroke="#2C1810" strokeWidth="1.8" strokeLinecap="round" />
        )}

        {/* Eyes — left */}
        <EyeLeft thinking={thinking} />

        {/* Eyes — right */}
        <EyeRight thinking={thinking} />

        {/* Nose */}
        <path d="M49 50 Q50 52 51 50" stroke="#E8A080" strokeWidth="1.2" strokeLinecap="round" />

        {/* Mouth — smile */}
        {thinking ? (
          <path d="M43 58 Q50 61 57 58" stroke="#C97860" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        ) : (
          <path d="M43 57 Q50 63 57 57" stroke="#C97860" strokeWidth="2" strokeLinecap="round" fill="none" />
        )}

        {/* Cheek blush */}
        <ellipse cx="36" cy="54" rx="5" ry="3" fill="rgba(255,160,120,0.3)" />
        <ellipse cx="64" cy="54" rx="5" ry="3" fill="rgba(255,160,120,0.3)" />

        {/* Thinking hand */}
        {thinking && (
          <g opacity="0.95">
            <path d="M36 72 Q30 68 28 62 Q27 58 30 57 Q34 56 35 62 Q36 66 38 68Z" fill="#F5CBA7" />
            <ellipse cx="30" cy="57" rx="3" ry="3.5" fill="#F5CBA7" />
          </g>
        )}

        {/* Waving hand */}
        {waving && (
          <g>
            <path d="M64 72 Q72 65 76 58 Q79 52 76 50 Q73 48 71 54 Q74 46 71 44 Q68 42 66 48 Q68 40 65 39 Q62 38 61 45 Q60 37 57 37 Q54 38 55 46 L54 68Z" fill="#F5CBA7" />
          </g>
        )}

        {/* Gold ear ring */}
        <circle cx="26" cy="47" r="2" fill="none" stroke="#D4AF37" strokeWidth="1" />
        <circle cx="74" cy="47" r="2" fill="none" stroke="#D4AF37" strokeWidth="1" />
      </svg>
    </motion.div>
  );
}

function EyeLeft({ thinking }) {
  return (
    <g>
      <ellipse cx="40" cy="43" rx="6" ry="6.5" fill="white" />
      <motion.g
        animate={thinking
          ? { x: [0, 2, 2, 0], y: [0, 1, 1, 0] }
          : { x: 0, y: 0 }
        }
        transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <ellipse cx="40" cy="44" rx="4" ry="4.5" fill="#3B1F6B" />
        <ellipse cx="40" cy="44" rx="2.8" ry="3.2" fill="#1A0A40" />
        <ellipse cx="38.5" cy="42.5" rx="1.1" ry="1.1" fill="white" opacity="0.9" />
        <ellipse cx="41.5" cy="45" rx="0.6" ry="0.6" fill="white" opacity="0.5" />
      </motion.g>
      {/* Lashes */}
      <path d="M34.5 40 L33 38.5M36 38.5 L35.5 36.8M38 38 L38 36.2" stroke="#1A0A2E" strokeWidth="0.9" strokeLinecap="round" />
      {/* Blink overlay — animated */}
      <BlinkLid cx={40} rx={6} ry={6.5} />
    </g>
  );
}

function EyeRight({ thinking }) {
  return (
    <g>
      <ellipse cx="60" cy="43" rx="6" ry="6.5" fill="white" />
      <motion.g
        animate={thinking
          ? { x: [0, 2, 2, 0], y: [0, 1, 1, 0] }
          : { x: 0, y: 0 }
        }
        transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut', delay: 0.15 }}
      >
        <ellipse cx="60" cy="44" rx="4" ry="4.5" fill="#3B1F6B" />
        <ellipse cx="60" cy="44" rx="2.8" ry="3.2" fill="#1A0A40" />
        <ellipse cx="58.5" cy="42.5" rx="1.1" ry="1.1" fill="white" opacity="0.9" />
        <ellipse cx="61.5" cy="45" rx="0.6" ry="0.6" fill="white" opacity="0.5" />
      </motion.g>
      <path d="M65.5 40 L67 38.5M64 38.5 L64.5 36.8M62 38 L62 36.2" stroke="#1A0A2E" strokeWidth="0.9" strokeLinecap="round" />
      <BlinkLid cx={60} rx={6} ry={6.5} />
    </g>
  );
}

function BlinkLid({ cx, rx, ry }) {
  return (
    <motion.ellipse
      cx={cx}
      cy={43}
      rx={rx}
      ry={ry}
      fill="#F5CBA7"
      initial={{ scaleY: 0 }}
      animate={{ scaleY: [0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0] }}
      transition={{
        duration: 6,
        repeat: Infinity,
        times: [0, 0.45, 0.48, 0.51, 0.6, 0.7, 0.78, 0.85, 0.9, 0.93, 0.96],
        ease: 'easeInOut',
      }}
      style={{ transformOrigin: `${cx}px 43px` }}
    />
  );
}