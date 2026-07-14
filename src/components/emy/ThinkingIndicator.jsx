import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import EmySymbol from './EmySymbol';

const MESSAGES = [
  'Emy está pensando…',
  'Analisando a situação…',
  'Preparando a resposta certa…',
  'Escolhendo as palavras certas…',
  'Quase lá…',
];

export default function ThinkingIndicator() {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMsgIndex((index) => (index + 1) % MESSAGES.length);
    }, 2600);

    return () => clearInterval(timer);
  }, []);

  return (
    <motion.div
      className="flex justify-start items-end gap-2 mb-4 px-1"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4, transition: { duration: 0.18 } }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div
        className="flex-shrink-0 flex items-center justify-center rounded-2xl"
        style={{
          width: 40,
          height: 40,
          marginBottom: 3,
          background: 'rgba(17,19,26,0.78)',
          border: '1px solid rgba(255,255,255,0.075)',
          boxShadow: '0 10px 24px rgba(0,0,0,0.26), 0 0 14px rgba(122,62,255,0.08)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
        }}
        animate={{ opacity: [0.82, 1, 0.82] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <EmySymbol variant="avatar" />
      </motion.div>

      <div className="flex flex-col gap-1" style={{ paddingBottom: 2 }}>
        <div
          className="flex items-center gap-2"
          style={{
            height: 12,
            paddingLeft: 2,
          }}
        >
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              className="rounded-full inline-block"
              style={{
                width: 6,
                height: 6,
                backgroundColor: dot === 1 ? 'rgba(212,175,55,0.72)' : 'rgba(167,139,250,0.55)',
              }}
              animate={{
                y: [0, -3, 0],
                opacity: [0.35, 0.82, 0.35],
              }}
              transition={{
                duration: 0.9,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: dot * 0.22,
              }}
            />
          ))}
        </div>

        <motion.p
          key={msgIndex}
          initial={{ opacity: 0, x: -3 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28 }}
          className="text-[10px] ml-0.5"
          style={{
            color: 'rgba(142,149,168,0.62)',
            letterSpacing: '0.01em',
          }}
        >
          {MESSAGES[msgIndex]}
        </motion.p>
      </div>
    </motion.div>
  );
}
