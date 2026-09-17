import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import EmyLive2DCharacter from '@/components/emy/EmyLive2DCharacter';
import {
  hideDesktopMascot,
  isDesktopMascotNativeRuntime,
  readDesktopMascotPreferences,
  subscribeDesktopMascotPreferences,
} from '@/desktop/desktopMascotBridge';

function isNativeShell() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function isDesktopViewport() {
  if (typeof window === 'undefined') return false;
  const width = Number(window.visualViewport?.width || window.innerWidth || 0);
  return width >= 768;
}

export default function DesktopMascotPreview() {
  const [preferences, setPreferences] = useState(readDesktopMascotPreferences);
  const [desktopViewport, setDesktopViewport] = useState(isDesktopViewport);
  const [lookTarget, setLookTarget] = useState(null);
  const rootRef = useRef(null);
  const frameRef = useRef(0);

  const visible =
    desktopViewport &&
    !isNativeShell() &&
    !isDesktopMascotNativeRuntime() &&
    Boolean(preferences.mascotEnabled);

  useEffect(() => subscribeDesktopMascotPreferences(setPreferences), []);

  useEffect(() => {
    const updateViewport = () => setDesktopViewport(isDesktopViewport());

    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener?.('resize', updateViewport);

    return () => {
      window.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener?.('resize', updateViewport);
    };
  }, []);

  useEffect(() => {
    if (!visible) return undefined;

    const handlePointerMove = (event) => {
      if (frameRef.current) return;

      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = 0;
        const rect = rootRef.current?.getBoundingClientRect();
        if (!rect) return;

        setLookTarget({
          active: true,
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
          intensity: 0.48,
        });
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          ref={rootRef}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.97 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-5 right-5 z-[92] hidden h-[360px] w-[260px] overflow-visible md:block"
          style={{
            pointerEvents: 'auto',
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
          }}
          aria-label="Previa do mascote da Emy"
        >
          <button
            type="button"
            onClick={hideDesktopMascot}
            className="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100"
            style={{
              background: 'rgba(11,13,18,0.68)',
              border: '1px solid rgba(255,255,255,0.10)',
              color: '#E8EAF0',
              boxShadow: '0 10px 28px rgba(0,0,0,0.28)',
            }}
            aria-label="Ocultar mascote"
            title="Ocultar mascote"
          >
            <X size={14} strokeWidth={2.1} />
          </button>

          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{ pointerEvents: 'none' }}
          >
            <EmyLive2DCharacter
              emyMode="mind"
              poseState="default"
              visualState="idle"
              externalLookTarget={lookTarget}
              layoutModeOverride="mascotPreview"
              className="pointer-events-none"
              style={{
                width: 300,
                height: 420,
                left: -20,
                bottom: -78,
              }}
            />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
