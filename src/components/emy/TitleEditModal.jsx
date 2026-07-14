import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function TitleEditModal({
  isOpen,
  currentValue,
  onValueChange,
  onSave,
  onClose,
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="absolute inset-0 z-[80] flex items-center justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{ background: 'rgba(0,0,0,0.42)', backdropFilter: 'blur(10px)' }}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className="w-full max-w-[340px] rounded-3xl p-4"
            style={{
              background: 'rgba(15,17,21,0.96)',
              border: '1px solid rgba(122,62,255,0.28)',
              boxShadow: '0 18px 50px rgba(0,0,0,0.45)',
            }}
          >
            <p className="text-[13px] font-semibold text-white">Editar título</p>
            <p className="mt-1 text-[12px]" style={{ color: 'rgba(245,247,251,0.58)' }}>
              Renomeie esta conversa sem alterar as mensagens.
            </p>
            <input
              value={currentValue}
              onChange={(e) => onValueChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSave();
                if (e.key === 'Escape') {
                  onClose();
                }
              }}
              maxLength={45}
              autoFocus
              className="mt-4 w-full rounded-2xl px-4 py-3 text-[14px] outline-none"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.10)',
                color: '#F5F7FB',
              }}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-4 py-2 text-[12px] font-semibold"
                style={{
                  color: 'rgba(245,247,251,0.72)',
                  background: 'rgba(255,255,255,0.06)',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onSave}
                className="rounded-full px-4 py-2 text-[12px] font-semibold"
                style={{
                  color: '#0F1115',
                  background: 'linear-gradient(135deg, #D4AF37, #B8961F)',
                }}
              >
                Salvar
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}