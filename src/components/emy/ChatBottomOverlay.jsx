import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';

export default function ChatBottomOverlay({
  showCreditWarning,
  creditWarning,
  emyMode,
  sparksInputActive,
  sparksSessionActive,
}) {
  const shouldHideOverlay =
    emyMode === 'sparks' && !sparksInputActive && !sparksSessionActive;

  return (
    <>
      <div
        className="absolute bottom-0 left-0 right-0 pointer-events-none z-10"
        style={{
          height: 'calc(96px + var(--emy-safe-bottom))',
          background:
            'linear-gradient(to top, rgba(10,10,15,0.96) 0%, rgba(10,10,15,0.60) 54%, transparent 100%)',
          opacity: shouldHideOverlay ? 0 : 1,
          transition: 'opacity 0.3s ease',
        }}
      />

      <div
        className="absolute left-0 right-0 z-50 px-4 pointer-events-none"
        style={{
          bottom: 'calc(96px + var(--emy-safe-bottom))',
          paddingBottom: 12,
        }}
      >
        <AnimatePresence>
          {showCreditWarning && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              className="mx-auto mb-2 flex w-full max-w-[360px] justify-center"
            >
              <div
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-center text-[13px] font-semibold leading-snug sm:w-auto sm:min-w-[280px]"
                style={{
                  background: 'rgba(20, 22, 30, 0.96)',
                  border: '1px solid rgba(212,175,55,0.25)',
                  color: '#D4AF37',
                  boxShadow: '0 12px 32px rgba(0,0,0,0.34)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                }}
              >
                <AlertTriangle size={16} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">{creditWarning}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
