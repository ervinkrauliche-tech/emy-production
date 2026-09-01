import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Crown, Menu, Search, Settings, Sparkles, UserRound } from 'lucide-react';

const MENU_ITEMS = [
  { label: 'Planos', path: '/Subscription', icon: Crown },
  { label: 'Chats', path: '/ChatHistory', icon: Search },
  { label: 'Emy', path: '/Home', aliases: ['/', '/Home'], icon: Sparkles },
  { label: 'Config', path: '/Settings', icon: Settings },
  { label: 'Perfil', path: '/Profile', icon: UserRound },
];

const INTERACTIVE_SELECTOR = [
  'button',
  'a',
  'input',
  'textarea',
  'select',
  '[role="button"]',
  '[role="menu"]',
  '[role="dialog"]',
  '[contenteditable="true"]',
  '[data-emy-no-feed-swipe="true"]',
].join(',');

const SURFACE_BLOCK_SELECTOR = [
  'a',
  'input',
  'textarea',
  'select',
  '[contenteditable="true"]',
  '[data-emy-no-feed-swipe="true"]',
].join(',');

const SWIPE_PROGRESS_EVENT = 'emy-menu-swipe-progress';
const SWIPE_SETTLE_EVENT = 'emy-menu-swipe-settle';
const EMY_PHYSICAL_REACT_EVENT = 'emy:physical-react';

export function getMenuPageIndex(pathname = '/') {
  const path = pathname === '/' ? '/' : `/${String(pathname).replace(/^\/+/, '').split('/')[0]}`;
  const normalizedPath = path.toLowerCase();
  return MENU_ITEMS.findIndex((item) => {
    const aliases = item.aliases || [item.path];
    return aliases.map((alias) => String(alias).toLowerCase()).includes(normalizedPath);
  });
}

export function getMenuPageDirection(fromPath = '/', toPath = '/') {
  const fromIndex = getMenuPageIndex(fromPath);
  const toIndex = getMenuPageIndex(toPath);

  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return 0;
  return toIndex > fromIndex ? 1 : -1;
}

export function getMenuPagePath(index) {
  return MENU_ITEMS[index]?.path || null;
}

export function getMenuPageCount() {
  return MENU_ITEMS.length;
}

function isInteractiveTarget(target) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(INTERACTIVE_SELECTOR));
}

function shouldBlockGestureStart(event) {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  const elements = path.filter((item) => item instanceof Element);
  const swipeSurfaceIndex = elements.findIndex((element) =>
    element.matches?.('[data-emy-feed-swipe-surface="true"]')
  );

  if (swipeSurfaceIndex >= 0) {
    return elements
      .slice(0, swipeSurfaceIndex)
      .some((element) => element.matches?.(SURFACE_BLOCK_SELECTOR));
  }

  if (elements.some((element) => element.matches?.(INTERACTIVE_SELECTOR))) {
    return true;
  }

  return isInteractiveTarget(event.target);
}

function getGestureTarget() {
  if (typeof document === 'undefined') return null;
  return document.querySelector('[data-emy-menu-page-root="true"]') || document;
}

function emitSwipeEvent(name, detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function emitEmyPhysicalReaction(direction = 1) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EMY_PHYSICAL_REACT_EVENT, {
    detail: { direction },
  }));
}

const NavigationItem = React.memo(function NavigationItem({
  item,
  index,
  active,
  reduceMotion,
  onSelectIndex,
}) {
  const Icon = item.icon;
  const isChat = item.label === 'Emy';
  const color = active ? '#D4AF37' : '#FFFFFF';
  const className = `relative z-10 w-full min-w-0 rounded-[14px] px-1 pt-1 flex flex-col items-center justify-center gap-0.5 active:scale-[0.98] ${isChat ? 'h-[54px]' : 'h-[48px]'}`;
  const style = {
    color,
    background: active ? 'rgba(212,175,55,0.10)' : 'transparent',
    border: '1px solid transparent',
    textShadow: active ? '0 0 12px rgba(212,175,55,0.22)' : 'none',
    boxShadow: active ? '0 0 22px rgba(212,175,55,0.16)' : 'none',
    transition: reduceMotion ? 'none' : 'color 160ms ease, background 160ms ease, box-shadow 160ms ease, text-shadow 160ms ease',
  };
  const content = (
    <>
      <span className="relative flex items-center justify-center">
        <Icon size={isChat ? 26 : 20} strokeWidth={isChat ? 2.35 : 2.15} />
      </span>
      <span className={`max-w-full truncate px-0.5 font-semibold leading-none ${isChat ? 'text-[12px]' : 'text-[10.5px]'}`}>
        {item.label}
      </span>
    </>
  );

  if (onSelectIndex) {
    return (
      <button
        type="button"
        className={className}
        style={style}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        data-emy-character-look-disabled="true"
        onClick={() => {
          emitEmyPhysicalReaction(index >= 2 ? 1 : -1);
          onSelectIndex(index);
        }}
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      to={item.path}
      className={className}
      style={style}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      data-emy-character-look-disabled="true"
      onClick={(event) => {
        emitEmyPhysicalReaction(index >= 2 ? 1 : -1);
        if (active) {
          event.preventDefault();
        }
      }}
    >
      {content}
    </Link>
  );
});

function MobileMenuNavigation({ activeIndex: controlledActiveIndex, onSelectIndex }) {
  const location = useLocation();
  const startRef = useRef(null);
  const navGridRef = useRef(null);
  const handledEventsRef = useRef(new WeakSet());
  const initialMenuSyncRef = useRef(false);
  const previousMenuExpandedRef = useRef(null);
  const [dragDirection, setDragDirection] = useState(0);
  const activeIndex = controlledActiveIndex ?? getMenuPageIndex(location.pathname);
  const [menuExpanded, setMenuExpanded] = useState(false);
  const visible = activeIndex >= 0;
  const homeIndex = getMenuPageIndex('/Home');
  const isHomePage = activeIndex === homeIndex;
  const effectiveMenuExpanded = isHomePage ? menuExpanded : true;

  const reduceMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    if (!visible) return undefined;

    const openTopMenu = () => {
      setMenuExpanded(true);
    };
    const closeTopMenu = () => {
      setMenuExpanded(false);
    };
    const toggleTopMenu = () => {
      setMenuExpanded((expanded) => !expanded);
    };

    window.addEventListener('emy:open-top-navigation', openTopMenu);
    window.addEventListener('emy:close-top-navigation', closeTopMenu);
    window.addEventListener('emy:toggle-top-navigation', toggleTopMenu);

    return () => {
      window.removeEventListener('emy:open-top-navigation', openTopMenu);
      window.removeEventListener('emy:close-top-navigation', closeTopMenu);
      window.removeEventListener('emy:toggle-top-navigation', toggleTopMenu);
    };
  }, [visible]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('emy:top-navigation-state', {
      detail: { expanded: effectiveMenuExpanded },
    }));

    if (previousMenuExpandedRef.current !== null && previousMenuExpandedRef.current !== effectiveMenuExpanded) {
      if (effectiveMenuExpanded) {
        emitEmyPhysicalReaction(1);
      } else {
        window.dispatchEvent(new CustomEvent(EMY_PHYSICAL_REACT_EVENT, {
          detail: { reset: true },
        }));
      }
    }

    previousMenuExpandedRef.current = effectiveMenuExpanded;
  }, [effectiveMenuExpanded]);

  useEffect(() => {
    if (!visible) return;

    if (!initialMenuSyncRef.current) {
      initialMenuSyncRef.current = true;
    }

    setMenuExpanded(false);
  }, [activeIndex, isHomePage, visible]);

  useEffect(() => {
    if (!visible || !isHomePage) return undefined;

    const getScrollTop = (target) => {
      if (target === document || target === window || target === document.body || target === document.documentElement) {
        return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
      }

      if (target instanceof Element) {
        return target.scrollTop || 0;
      }

      return 0;
    };

    const handleScroll = (event) => {
      const scrollTop = getScrollTop(event.target);
      if (scrollTop > 16) {
        setMenuExpanded(false);
      }
    };

    window.addEventListener('scroll', handleScroll, true);
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [isHomePage, visible]);

  useEffect(() => {
    if (!visible) return undefined;

    const handleSwipeProgress = (event) => {
      const detail = event.detail || {};
      const width = detail.width || window.innerWidth || 1;
      const offsetX = detail.offsetX || 0;
      const progress = Math.max(-1, Math.min(1, -offsetX / width));
      const nextMarkerIndex = Math.max(0, Math.min(MENU_ITEMS.length - 1, activeIndex + progress));
      setMarkerIndex(nextMarkerIndex);
    };

    const handleSwipeSettle = (event) => {
      const detail = event.detail || {};
      if (detail.commit && Number.isInteger(detail.targetIndex)) {
        setMarkerIndex(detail.targetIndex);
        return;
      }

      setMarkerIndex(activeIndex);
    };

    window.addEventListener(SWIPE_PROGRESS_EVENT, handleSwipeProgress);
    window.addEventListener(SWIPE_SETTLE_EVENT, handleSwipeSettle);

    return () => {
      window.removeEventListener(SWIPE_PROGRESS_EVENT, handleSwipeProgress);
      window.removeEventListener(SWIPE_SETTLE_EVENT, handleSwipeSettle);
    };
  }, [activeIndex, visible]);

  useEffect(() => {
    if (!visible) return undefined;

    const markHandled = (event) => {
      if (!event || typeof event !== 'object') return false;
      if (handledEventsRef.current.has(event)) return true;
      handledEventsRef.current.add(event);
      return false;
    };

    const beginGesture = (event, point, source) => {
      if (markHandled(event)) return;

      if (!point || shouldBlockGestureStart(event)) {
        startRef.current = null;
        return;
      }

      startRef.current = {
        x: point.clientX,
        y: point.clientY,
        lastX: point.clientX,
        lastTime: performance.now(),
        maxVelocityX: 0,
        pointerId: event.pointerId ?? null,
        source,
        cancelled: false,
        lockedHorizontal: false,
      };
      setDragDirection(0);
    };

    const updateGesture = (event, point, source) => {
      if (markHandled(event)) return;

      const start = startRef.current;
      if (!start || start.source !== source || start.cancelled || !point) return;

      const deltaX = point.clientX - start.x;
      const deltaY = point.clientY - start.y;
      const horizontal = Math.abs(deltaX);
      const vertical = Math.abs(deltaY);
      const width = window.innerWidth || 1;
      const now = performance.now();
      const elapsed = Math.max(1, now - start.lastTime);
      const velocityX = (point.clientX - start.lastX) / elapsed;

      if (!start.lockedHorizontal && vertical > 36 && vertical > horizontal * 1.15) {
        startRef.current = { ...start, cancelled: true };
        setDragDirection(0);
        emitSwipeEvent(SWIPE_SETTLE_EVENT, { commit: false });
        return;
      }

      if (horizontal >= 24 && horizontal > vertical * 1.08) {
        const targetIndex = Math.max(
          0,
          Math.min(MENU_ITEMS.length - 1, activeIndex + (deltaX < 0 ? 1 : -1))
        );
        const atEdge = targetIndex === activeIndex;
        const dampedOffset = atEdge ? deltaX * 0.22 : deltaX;

        startRef.current = {
          ...start,
          lastX: point.clientX,
          lastTime: now,
          maxVelocityX: Math.max(start.maxVelocityX || 0, Math.abs(velocityX)),
          lockedHorizontal: true,
        };
        setDragDirection(deltaX > 0 ? 1 : -1);
        emitSwipeEvent(SWIPE_PROGRESS_EVENT, {
          activeIndex,
          targetIndex,
          targetPath: getMenuPagePath(targetIndex),
          offsetX: dampedOffset,
          width,
          atEdge,
        });

        if (event.cancelable) {
          event.preventDefault();
        }
      }
    };

    const finishGesture = (event, point, source) => {
      if (markHandled(event)) return;

      const start = startRef.current;
      if (start && start.source !== source) return;
      startRef.current = null;

      if (!start || start.cancelled || !point) {
        setDragDirection(0);
        return;
      }

      const deltaX = point.clientX - start.x;
      const deltaY = point.clientY - start.y;
      const horizontal = Math.abs(deltaX);
      const vertical = Math.abs(deltaY);
      const mostlyHorizontal = horizontal > vertical * 1.08;
      const width = window.innerWidth || 1;
      const elapsed = Math.max(1, performance.now() - start.lastTime);
      const velocityX = (point.clientX - start.lastX) / elapsed;
      const clearHorizontalFlick = Math.max(Math.abs(velocityX), start.maxVelocityX || 0) >= 0.58;

      setDragDirection(0);

      if (horizontal < 30 || vertical > 84 || !mostlyHorizontal) {
        emitSwipeEvent(SWIPE_SETTLE_EVENT, { commit: false });
        return;
      }

      const nextIndex = Math.max(
        0,
        Math.min(MENU_ITEMS.length - 1, activeIndex + (deltaX < 0 ? 1 : -1))
      );
      const shouldCommit = nextIndex !== activeIndex && (
        horizontal >= width * 0.5 ||
        (horizontal >= 18 && mostlyHorizontal && clearHorizontalFlick)
      );

      emitSwipeEvent(SWIPE_SETTLE_EVENT, {
        commit: shouldCommit,
        activeIndex,
        targetIndex: nextIndex,
        targetPath: getMenuPagePath(nextIndex),
        offsetX: deltaX,
        width,
      });

      if (!shouldCommit) return;
    };

    const rootTarget = getGestureTarget();
    const targets = [rootTarget, document].filter(Boolean);
    const uniqueTargets = [...new Set(targets)];

    const handleTouchStart = (event) => {
      const touch = event.touches?.[0];
      beginGesture(event, touch, 'touch');
    };

    const handleTouchMove = (event) => {
      const touch = event.touches?.[0];
      updateGesture(event, touch, 'touch');
    };

    const handleTouchEnd = (event) => {
      const touch = event.changedTouches?.[0];
      finishGesture(event, touch, 'touch');
    };

    const handleTouchCancel = (event) => {
      if (markHandled(event)) return;
      if (startRef.current?.source === 'touch') {
        startRef.current = null;
        setDragDirection(0);
      }
    };

    const handlePointerDown = (event) => {
      if (event.pointerType && event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      if (event.isPrimary === false) return;
      beginGesture(event, event, 'pointer');
    };

    const handlePointerMove = (event) => {
      const start = startRef.current;
      if (!start || (start.pointerId !== null && event.pointerId !== start.pointerId)) return;
      updateGesture(event, event, 'pointer');
    };

    const handlePointerUp = (event) => {
      const start = startRef.current;
      if (!start || (start.pointerId !== null && event.pointerId !== start.pointerId)) return;
      finishGesture(event, event, 'pointer');
    };

    const handlePointerCancel = (event) => {
      if (markHandled(event)) return;
      if (startRef.current?.source === 'pointer') {
        startRef.current = null;
        setDragDirection(0);
      }
    };

    uniqueTargets.forEach((target) => {
      target.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
      target.addEventListener('touchmove', handleTouchMove, { passive: false, capture: true });
      target.addEventListener('touchend', handleTouchEnd, { passive: true, capture: true });
      target.addEventListener('touchcancel', handleTouchCancel, { passive: true, capture: true });

      target.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
      target.addEventListener('pointermove', handlePointerMove, { passive: false, capture: true });
      target.addEventListener('pointerup', handlePointerUp, { passive: true, capture: true });
      target.addEventListener('pointercancel', handlePointerCancel, { passive: true, capture: true });
    });

    return () => {
      uniqueTargets.forEach((target) => {
        target.removeEventListener('touchstart', handleTouchStart, { capture: true });
        target.removeEventListener('touchmove', handleTouchMove, { capture: true });
        target.removeEventListener('touchend', handleTouchEnd, { capture: true });
        target.removeEventListener('touchcancel', handleTouchCancel, { capture: true });

        target.removeEventListener('pointerdown', handlePointerDown, { capture: true });
        target.removeEventListener('pointermove', handlePointerMove, { capture: true });
        target.removeEventListener('pointerup', handlePointerUp, { capture: true });
        target.removeEventListener('pointercancel', handlePointerCancel, { capture: true });
      });
    };
  }, [activeIndex, visible]);

  if (!visible) return null;

  return (
    <>
      {isHomePage && (
        <button
          type="button"
          className="md:hidden fixed z-[52] flex h-10 w-10 items-center justify-center active:scale-95"
          style={{
            right: 'calc(50vw - min(180px, calc(50vw - 56px)) - 46px)',
            bottom: effectiveMenuExpanded
              ? 'calc(var(--emy-safe-bottom) + 68px)'
              : 'calc(var(--emy-safe-bottom) + 18px)',
            color: '#FFFFFF',
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
            transition: reduceMotion ? 'none' : 'bottom 220ms cubic-bezier(0.22, 1, 0.36, 1), color 160ms ease',
          }}
          data-emy-no-feed-swipe="true"
          data-emy-character-look-disabled="true"
          aria-label={effectiveMenuExpanded ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
          onClick={() => {
            setMenuExpanded((expanded) => {
              const nextExpanded = !expanded;
              window.dispatchEvent(new CustomEvent(EMY_PHYSICAL_REACT_EVENT, {
                detail: nextExpanded ? { direction: 1 } : { reset: true },
              }));
              return nextExpanded;
            });
          }}
        >
          <Menu size={19} strokeWidth={2.35} />
        </button>
      )}

      {dragDirection !== 0 && !reduceMotion && (
        <div
          className="md:hidden fixed top-0 bottom-0 z-[39] pointer-events-none"
          style={{
            [dragDirection > 0 ? 'right' : 'left']: 0,
            width: 1,
            background: 'linear-gradient(180deg, transparent, rgba(255,255,255,0.16), transparent)',
            boxShadow: '0 0 18px rgba(167,139,250,0.16)',
          }}
        />
      )}

      <nav
        className="md:hidden fixed left-0 right-0 z-40"
        style={{
          bottom: 0,
          pointerEvents: effectiveMenuExpanded ? 'auto' : 'none',
          padding: isHomePage ? '3px 10px calc(var(--emy-safe-bottom) + 10px)' : '3px 10px 10px',
          background:
            isHomePage
              ? 'linear-gradient(0deg, rgba(5,6,10,0.86) 0%, rgba(8,10,15,0.62) 48%, rgba(12,14,20,0.30) 74%, rgba(12,14,20,0.08) 92%, rgba(12,14,20,0.00) 100%)'
              : 'linear-gradient(0deg, rgba(5,6,10,0.96) 0%, rgba(8,10,15,0.92) 58%, rgba(10,12,18,0.62) 82%, rgba(10,12,18,0.00) 100%)',
          borderTop: 'none',
          borderBottom: 'none',
          boxShadow: isHomePage ? 'none' : '0 -14px 34px rgba(0,0,0,0.34)',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
          overflow: 'visible',
          opacity: effectiveMenuExpanded ? 1 : 0,
          transform: effectiveMenuExpanded ? 'translate3d(0, 0, 0)' : 'translate3d(0, calc(100% + 14px), 0)',
          transition: reduceMotion
            ? 'none'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease',
        }}
        aria-label="Navegação principal"
        data-emy-no-feed-swipe="true"
        data-emy-character-look-disabled="true"
      >
                <div
          aria-hidden="true"
          className="absolute bottom-full left-0 right-0 pointer-events-none"
          style={{
            height: 0,
            background: 'transparent',
          }}
        /><div
          ref={navGridRef}
          className="relative grid items-center gap-1"
          style={{
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            maxWidth: 680,
            margin: '0 auto',
            alignItems: 'center',
            paddingTop: 0,
          }}
        >
          {MENU_ITEMS.map((item, index) => (
            <div
              key={item.path}
              style={{
                minWidth: 0,
                opacity: effectiveMenuExpanded ? 1 : 0,
                transform: effectiveMenuExpanded ? 'translateY(0)' : 'translateY(8px)',
                pointerEvents: effectiveMenuExpanded ? 'auto' : 'none',
                transition: reduceMotion
                  ? 'none'
                  : 'opacity 150ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <NavigationItem
                item={item}
                index={index}
                active={index === activeIndex}
                reduceMotion={reduceMotion}
                onSelectIndex={onSelectIndex}
              />
            </div>
          ))}
        </div>
      </nav>
    </>
  );
}

export default React.memo(MobileMenuNavigation);
