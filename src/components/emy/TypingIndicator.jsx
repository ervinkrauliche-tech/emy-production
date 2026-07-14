import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import EmySymbol from './EmySymbol';

const MESSAGES = [
  'Emy está pensando em uma boa resposta…',
  'Emy analisando a conversa…',
  'Emy preparando algumas ideias…',
  'Emy escolhendo as palavras certas…',
  'Emy está digitando…',
];

export default function TypingIndicator() {
  const [msgIndex, setMsgIndex] = useState(() => Math.floor(Math.random() * MESSAGES.length));

  useEffect(() => {
    const interval = setInterval(() => {
      setMsgIndex(i => (i + 1) % MESSAGES.length);
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      className="flex justify-start items-end gap-2 mb-4 px-1"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4, transition: { duration: 0.15 } }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      <div
        className="w-8 h-8 flex-shrink-0 flex items-center justify-center mb-0.5"
        style={{
          filter: 'drop-shadow(0 2px 8px rgba(122,62,255,0.22))',
        }}
      >
        <EmySymbol size={32} variant="avatar" />
      </div>

      <div>
        <div
          className="px-4 py-3 rounded-[20px] rounded-bl-[5px] flex items-center gap-1.5"
          style={{
            backgroundColor: '#1C1F28',
            border: '1px solid rgba(255,255,255,0.07)',
            boxShadow: '0 2px 10px rgba(0,0,0,0.25)',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full typing-dot inline-block" style={{ backgroundColor: '#D4AF37' }} />
          <span className="w-1.5 h-1.5 rounded-full typing-dot inline-block" style={{ backgroundColor: '#D4AF37' }} />
          <span className="w-1.5 h-1.5 rounded-full typing-dot inline-block" style={{ backgroundColor: '#D4AF37' }} />
        </div>
        <motion.p
          key={msgIndex}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="text-[10px] mt-1 ml-1"
          style={{ color: '#4A5060' }}
        >
          {MESSAGES[msgIndex]}
        </motion.p>
      </div>
    </motion.div>
  );
}
