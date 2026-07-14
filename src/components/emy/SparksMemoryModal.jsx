import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

export default function SparksMemoryModal({ isOpen, value, onChange, onClose }) {
  const [text, setText] = useState(value || '');

  useEffect(() => {
    if (isOpen) setText(value || '');
  }, [isOpen, value]);

  const handleSave = () => {
    onChange(text.trim());
    onClose();
  };

  const handleClear = () => {
    onChange('');
    setText('');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }}
            onClick={onClose}
          />

          <motion.div
            className="fixed left-4 right-4 bottom-0 z-50 rounded-t-[24px] pb-8 pt-5 px-5"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            style={{
              background: 'linear-gradient(180deg, #181820 0%, #13141a 100%)',
              border: '1px solid rgba(212,175,55,0.18)',
              boxShadow: '0 -8px 40px rgba(0,0,0,0.5)',
            }}
          >
            {/* Handle */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.12)' }} />

            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[15px] font-semibold" style={{ color: '#F5F7FB' }}>
                  Contexto da conversa
                </h3>
                <p className="text-[12px] mt-0.5" style={{ color: '#6B7280' }}>
                  A Emy vai usar isso nas próximas respostas
                </p>
              </div>
              <button onClick={onClose} aria-label="Fechar memória" className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.06)' }}>
                <X size={14} style={{ color: '#6B7280' }} />
              </button>
            </div>

            <textarea
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ex: ela é tímida, nos falamos há 3 dias, ela curtiu minha foto..."
              rows={4}
              className="w-full rounded-[14px] px-3.5 py-3 text-[13.5px] outline-none resize-none"
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(212,175,55,0.16)',
                color: '#E8EAF0',
                caretColor: '#D4AF37',
              }}
            />

            <div className="flex gap-2.5 mt-3">
              {text.trim() && (
                <button
                  onClick={handleClear}
                  className="h-11 px-4 rounded-full text-[13px] font-medium flex-shrink-0"
                  style={{
                    background: 'rgba(239,68,68,0.08)',
                    border: '1px solid rgba(239,68,68,0.18)',
                    color: '#FCA5A5',
                  }}
                >
                  Apagar
                </button>
              )}
              <button
                onClick={handleSave}
                className="flex-1 h-11 rounded-full text-[13.5px] font-semibold"
                style={{
                  background: text.trim()
                    ? 'linear-gradient(135deg, rgba(212,175,55,0.22), rgba(212,175,55,0.10))'
                    : 'rgba(255,255,255,0.05)',
                  border: text.trim()
                    ? '1px solid rgba(212,175,55,0.32)'
                    : '1px solid rgba(255,255,255,0.08)',
                  color: text.trim() ? '#D4AF37' : '#5A6070',
                }}
              >
                {text.trim() ? 'Salvar contexto' : 'Fechar'}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}