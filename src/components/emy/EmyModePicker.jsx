import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const MODES = [
  { id: 'insight', emoji: '🔍', label: 'Insight' },
  { id: 'sparks',  emoji: '⚡', label: 'Sparks'  },
  { id: 'mind',    emoji: '💬', label: 'Mind'    },
];

export default function EmyModePicker({ value, onChange }) {
  const [collapsed, setCollapsed] = useState(false);

  // Auto-collapse after 3s
  useEffect(() => {
    const t = setTimeout(() => setCollapsed(true), 3000);
    return () => clearTimeout(t);
  }, []);

  const current = MODES.find(m => m.id === value) || MODES[1];

  return (
    <div className="flex items-center justify-center relative" style={{ minHeight: 36 }}>
      <AnimatePresence mode="wait" initial={false}>
        {!collapsed ? (
          /* ── Expanded: 3 mode tabs ── */
          <motion.div
            key="expanded"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.82, y: -4 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center rounded-full p-0.5"
            style={{
              backgroundColor: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.09)',
              boxShadow: '0 2px 12px rgba(0,0,0,0.3)',
            }}
          >
            {MODES.map((m) => {
              const isActive = value === m.id;
              return (
                <motion.button
                  key={m.id}
                  whileTap={{ scale: 0.88 }}
                  onClick={() => { onChange(m.id); setCollapsed(false); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all"
                  animate={{
                    backgroundColor: isActive ? 'rgba(122,62,255,0.4)' : 'transparent',
                    color: isActive ? '#EDE9FE' : '#4A5265',
                    borderColor: isActive ? 'rgba(122,62,255,0.55)' : 'transparent',
                  }}
                  transition={{ duration: 0.18 }}
                  style={{ border: '1.5px solid transparent' }}
                >
                  <span className="text-[14px]">{m.emoji}</span>
                  <span>{m.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="active-dot"
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: '#A78BFA' }}
                    />
                  )}
                </motion.button>
              );
            })}
          </motion.div>
        ) : (
          /* ── Collapsed: single emoji pill ── */
          <motion.button
            key="collapsed"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            whileTap={{ scale: 0.85 }}
            onClick={() => setCollapsed(false)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[12px] font-semibold"
            style={{
              backgroundColor: 'rgba(122,62,255,0.22)',
              border: '1.5px solid rgba(122,62,255,0.4)',
              color: '#C4B5FD',
              boxShadow: '0 0 10px rgba(122,62,255,0.2)',
            }}
          >
            <span className="text-[14px]">{current.emoji}</span>
            <span>{current.label}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}