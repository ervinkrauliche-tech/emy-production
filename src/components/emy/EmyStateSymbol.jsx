import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const IDEA_EFFECT_SRC = '/emy/pngremix/emyreal/emy-v2/ideia-lampada.svg';

const STATE_CONFIG = {
  thinking: {
    type: 'dots',
    color: 'rgba(255,255,255,0.98)',
    shadow: '0 2px 14px rgba(0,0,0,0.62), 0 0 18px rgba(255,255,255,0.34)',
  },
  confused: {
    type: 'confused',
    color: '#D4AF37',
    shadow: '0 2px 10px rgba(0,0,0,0.46), 0 0 14px rgba(212,175,55,0.18)',
  },
  surprised: {
    type: 'mark',
    mark: '!',
    color: '#A78BFA',
    shadow: '0 2px 10px rgba(0,0,0,0.46), 0 0 14px rgba(167,139,250,0.2)',
  },
  idea: {
    type: 'image',
    src: IDEA_EFFECT_SRC,
    width: 28,
    height: 28,
    shadow: 'drop-shadow(0 3px 10px rgba(0,0,0,0.42)) drop-shadow(0 0 12px rgba(212,175,55,0.24))',
  },
};

const MAX_EMY_STATE_EFFECTS = 2;

function toNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function EmyThinkingDots({ color, shadow, reducedMotion }) {
  return (
    <span className="flex items-center justify-center gap-[7px]">
      {[0, 1, 2].map((dot) => (
        <motion.span
          key={dot}
          className="block rounded-full"
          style={{
            width: 12,
            height: 12,
            backgroundColor: color,
            boxShadow: shadow,
          }}
          animate={reducedMotion ? { opacity: 0.86, scale: 0.86, y: 0 } : {
            y: [0, -4, 0],
            scale: [0.72, 1, 0.72],
            opacity: [0.4, 1, 0.4],
          }}
          transition={reducedMotion ? { duration: 0.01 } : {
            duration: 0.95,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: dot * 0.16,
          }}
        />
      ))}
    </span>
  );
}

function EmyStateMark({ mark, color, shadow, reducedMotion }) {
  return (
    <motion.span
      className="block font-black leading-none"
      style={{
        color,
        fontSize: 31,
        textShadow: shadow,
        fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
      }}
      animate={reducedMotion ? { y: 0, rotate: 0, scale: 1 } : {
        y: [0, -2, 0],
        rotate: mark === '?' ? [0, -4, 3, 0] : [0, 2, -2, 0],
        scale: [1, 1.06, 1],
      }}
      transition={reducedMotion ? { duration: 0.01 } : {
        duration: mark === '?' ? 1.2 : 0.8,
        repeat: mark === '?' ? Infinity : 0,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {mark}
    </motion.span>
  );
}

function EmyConfusedMarks({ color, shadow, reducedMotion }) {
  const marks = [
    { size: 19, x: -18, y: 4, rotate: -24, delay: 0.08 },
    { size: 33, x: 0, y: -7, rotate: 10, delay: 0 },
    { size: 18, x: 19, y: 8, rotate: 25, delay: 0.16 },
  ].slice(0, MAX_EMY_STATE_EFFECTS);

  return (
    <span
      className="relative block"
      style={{
        width: 58,
        height: 44,
      }}
    >
      {marks.map((item, index) => (
        <motion.span
          key={index}
          className="absolute block font-black leading-none"
          style={{
            left: '50%',
            top: '50%',
            color,
            fontSize: item.size,
            textShadow: shadow,
            fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
            transformOrigin: 'center',
          }}
          initial={{
            opacity: 0,
            x: item.x,
            y: item.y + 4,
            rotate: item.rotate,
            scale: 0.72,
          }}
          animate={reducedMotion ? {
            opacity: 0.82,
            x: item.x,
            y: item.y,
            rotate: item.rotate,
            scale: 0.96,
          } : {
            opacity: [0.62, 1, 0.7],
            x: item.x,
            y: [item.y, item.y - 2, item.y],
            rotate: [item.rotate, item.rotate + 4, item.rotate],
            scale: [0.92, 1.04, 0.92],
          }}
          transition={reducedMotion ? { duration: 0.01 } : {
            duration: 1.15,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: item.delay,
          }}
        >
          ?
        </motion.span>
      ))}
    </span>
  );
}

function EmyStateImage({ src, width, height, shadow, reducedMotion }) {
  return (
    <motion.img
      alt=""
      aria-hidden="true"
      src={src}
      draggable="false"
      style={{
        width,
        height,
        objectFit: 'contain',
        filter: shadow,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
      animate={reducedMotion ? { opacity: 1, y: 0, scale: 1 } : {
        opacity: [0.94, 1, 0.94],
        y: [0, -2, 0],
        scale: [0.98, 1.04, 0.98],
      }}
      transition={reducedMotion ? { duration: 0.01 } : {
        duration: 1.05,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    />
  );
}

export default function EmyStateSymbol({
  state = 'idle',
  anchor = {},
  counterScale = 1,
}) {
  const config = STATE_CONFIG[state];
  const reducedMotion = useReducedMotion();
  const characterScale = Math.max(toNumber(counterScale, 1), 0.01);
  const symbolScale = toNumber(anchor.scale, 1) / characterScale;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: anchor.left || '60%',
        top: anchor.top || '18%',
        zIndex: 10000,
        width: 58,
        height: 42,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        userSelect: 'none',
        transform: `translate3d(-50%, -50%, 0) scale(${symbolScale})`,
        transformOrigin: 'center',
      }}
    >
      <AnimatePresence mode="wait">
        {config && (
          <motion.div
            key={state}
            initial={reducedMotion ? false : { opacity: 0, y: 6, scale: 0.86 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.9 }}
            transition={{
              duration: reducedMotion ? 0.01 : 0.2,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            {config.type === 'dots' ? (
              <EmyThinkingDots
                color={config.color}
                shadow={config.shadow}
                reducedMotion={reducedMotion}
              />
            ) : config.type === 'confused' ? (
              <EmyConfusedMarks
                color={config.color}
                shadow={config.shadow}
                reducedMotion={reducedMotion}
              />
            ) : config.type === 'image' ? (
              <EmyStateImage
                src={config.src}
                width={config.width}
                height={config.height}
                shadow={config.shadow}
                reducedMotion={reducedMotion}
              />
            ) : (
              <EmyStateMark
                mark={config.mark}
                color={config.color}
                shadow={config.shadow}
                reducedMotion={reducedMotion}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
