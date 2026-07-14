import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

const ICON_OPTIONS = [
  { emoji: '💜', color: '#A78BFA' },
  { emoji: '❤️', color: '#F87171' },
  { emoji: '🔥', color: '#EA580C' },
  { emoji: '🧠', color: '#34D399' },
  { emoji: '⭐', color: '#FBBF24' },
  { emoji: '💎', color: '#06B6D4' },
  { emoji: '🎯', color: '#F59E0B' },
  { emoji: '✨', color: '#EC4899' },
  { emoji: '🚀', color: '#8B5CF6' },
  { emoji: '💡', color: '#FBBF24' },
  { emoji: '🌟', color: '#D4AF37' },
  { emoji: '🎨', color: '#EC4899' },
];

const COLOR_PALETTE = [
  { name: 'Purple', color: '#A78BFA', label: 'Padrão' },
  { name: 'Wine', color: '#F87171', label: 'Vinho' },
  { name: 'Blue', color: '#60A5FA', label: 'Azul' },
  { name: 'Gold', color: '#D4AF37', label: 'Ouro' },
];

export default function ProjectIconPicker({ selected, onSelect, onClose }) {
  const [selectedIcon, setSelectedIcon] = useState(selected?.emoji || '📁');
  const [selectedColor, setSelectedColor] = useState(selected?.color || '#A78BFA');
  const fileRef = useRef(null);

  const handleConfirm = () => {
    onSelect?.({ emoji: selectedIcon, color: selectedColor });
    onClose?.();
  };

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col"
      style={{ backgroundColor: '#0A0C11' }}
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 300 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-12 pb-5 flex-shrink-0">
        <button onClick={onClose} aria-label="Fechar seletor de ícone" className="w-10 h-10 flex items-center justify-center">
          <X className="w-5 h-5" style={{ color: '#5A6070' }} />
        </button>
        <h2 className="text-[17px] font-bold text-white">Escolher ícone</h2>
        <div className="w-5" />
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar px-5">
        {/* Icon grid */}
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: '#2E3340' }}>
          Ícones
        </p>
        <div className="grid grid-cols-6 gap-2 mb-6">
          {ICON_OPTIONS.map((opt) => {
            const isSelected = selectedIcon === opt.emoji;
            return (
              <motion.button
                key={opt.emoji}
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setSelectedIcon(opt.emoji);
                  setSelectedColor(opt.color);
                }}
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-[28px]"
                style={{
                  backgroundColor: isSelected ? `${opt.color}22` : 'rgba(255,255,255,0.03)',
                  border: isSelected ? `2px solid ${opt.color}` : '1px solid rgba(255,255,255,0.06)',
                  boxShadow: isSelected ? `0 0 16px ${opt.color}44` : 'none',
                  transition: 'all 0.2s',
                }}
              >
                {opt.emoji}
              </motion.button>
            );
          })}
        </div>

        {/* Color palette */}
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: '#2E3340' }}>
          Cor do projeto
        </p>
        <div className="grid grid-cols-2 gap-3 mb-6">
          {COLOR_PALETTE.map((opt) => {
            const isSelected = selectedColor === opt.color;
            return (
              <motion.button
                key={opt.color}
                whileTap={{ scale: 0.94 }}
                onClick={() => setSelectedColor(opt.color)}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl"
                style={{
                  backgroundColor: isSelected ? `${opt.color}22` : 'rgba(255,255,255,0.03)',
                  border: isSelected ? `1.5px solid ${opt.color}` : '1px solid rgba(255,255,255,0.06)',
                  boxShadow: isSelected ? `0 0 12px ${opt.color}33` : 'none',
                  transition: 'all 0.2s',
                }}
              >
                <div
                  className="w-6 h-6 rounded-lg flex-shrink-0"
                  style={{ backgroundColor: opt.color, boxShadow: `0 0 12px ${opt.color}66` }}
                />
                <div className="flex flex-col items-start flex-1">
                  <span className="text-[12px] font-semibold" style={{ color: isSelected ? opt.color : '#E0E0E0' }}>
                    {opt.name}
                  </span>
                  <span className="text-[10px]" style={{ color: '#5A6070' }}>
                    {opt.label}
                  </span>
                </div>
                {isSelected && (
                  <span className="text-[12px]" style={{ color: opt.color }}>✓</span>
                )}
              </motion.button>
            );
          })}
        </div>

        <div className="h-32" />
      </div>

      {/* Confirm button */}
      <div className="flex-shrink-0 px-5 pb-8 pt-3 flex gap-2">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onClose}
          className="flex-1 py-3.5 rounded-xl text-[14px] font-semibold"
          style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: '#A0A6B0' }}
        >
          Cancelar
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleConfirm}
          className="flex-1 py-3.5 rounded-xl text-[14px] font-semibold text-white"
          style={{
            background: `linear-gradient(135deg, ${selectedColor}88, ${selectedColor}66)`,
            boxShadow: `0 4px 14px ${selectedColor}44`,
          }}
        >
          Confirmar
        </motion.button>
      </div>
    </motion.div>
  );
}