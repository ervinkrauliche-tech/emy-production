import React from 'react';
import { motion } from 'framer-motion';
import EmySymbol from './EmySymbol';

export default function EmyImage({ size = 48, glow = 'both', pulse = false }) {
  const buildShadow = (intensity = 1) => {
    if (glow === 'both') {
      return `0 0 ${size * 0.5 * intensity}px rgba(122,62,255,${0.35 * intensity}), 0 0 ${size * 0.25 * intensity}px rgba(212,175,55,${0.25 * intensity}), 0 4px 16px rgba(0,0,0,0.5)`;
    }
    if (glow === 'gold') return `0 0 ${size * 0.45 * intensity}px rgba(212,175,55,${0.5 * intensity}), 0 4px 14px rgba(0,0,0,0.45)`;
    if (glow === 'purple') return `0 0 ${size * 0.45 * intensity}px rgba(122,62,255,${0.5 * intensity}), 0 4px 14px rgba(0,0,0,0.45)`;
    return '0 4px 12px rgba(0,0,0,0.4)';
  };

  const borderColor =
    glow === 'both' ? 'rgba(122,62,255,0.45)' :
    glow === 'gold' ? 'rgba(212,175,55,0.45)' :
    glow === 'purple' ? 'rgba(122,62,255,0.45)' :
    'rgba(255,255,255,0.08)';

  return (
    <motion.div
      aria-label="Emy"
      animate={pulse ? {
        boxShadow: [buildShadow(1), buildShadow(1.6), buildShadow(1)],
      } : { boxShadow: buildShadow(1) }}
      transition={pulse ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : {}}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        border: `1.5px solid ${borderColor}`,
        boxShadow: buildShadow(1),
        background: 'rgba(13,15,21,0.54)',
        overflow: 'hidden',
      }}
    >
      <EmySymbol size={Math.max(18, size * 0.72)} variant="avatar" pulse={pulse} />
    </motion.div>
  );
}
