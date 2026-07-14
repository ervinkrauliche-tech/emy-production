import { motion } from 'framer-motion';

/**
 * EmySymbol
 * Icone da Emy: simbolo dourado oficial.
 * Fundo sempre transparente. Sem quadrado de fundo.
 *
 * Uso:
 * <EmySymbol variant="hero" pulse />
 * <EmySymbol variant="avatar" />
 * <EmySymbol size={40} />
 */
export default function EmySymbol({
  size,
  variant = 'default',
  pulse = false,
  className = '',
  style = {},
}) {
  const finalSize =
    typeof size === 'number'
      ? size
      : variant === 'hero'
      ? 86
      : variant === 'avatar'
      ? 34
      : 48;

  return (
    <motion.div
      className={className}
      animate={pulse ? { scale: [1, 1.038, 1], opacity: [0.96, 1, 0.96] } : {}}
      transition={
        pulse
          ? { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
          : undefined
      }
      style={{
        width: finalSize,
        height: finalSize,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        overflow: 'visible',
        lineHeight: 0,
        flexShrink: 0,
        ...style,
      }}
    >
      <img
        src="/emy-symbol.png?v=20260709"
        alt=""
        aria-hidden="true"
        width={finalSize}
        height={finalSize}
        draggable="false"
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          userSelect: 'none',
        }}
      />
    </motion.div>
  );
}
