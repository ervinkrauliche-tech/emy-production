import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Crown, Search, Settings, Sparkles, UserRound } from 'lucide-react';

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
const MENU_VERTICAL_SWIPE_OPEN_PX = 38;
const MENU_VERTICAL_SWIPE_CLOSE_PX = 34;
const MENU_VERTICAL_SWIPE_MAX_X_PX = 72;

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
  const bottomMenuGestureRef = useRef(null);
  const [dragDirection, setDragDirection] = useState(0);
  const [bottomMenuGestureProgress, setBottomMenuGestureProgress] = useState(0);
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

  const beginBottomMenuGesture = (event, mode = 'open') => {
    if (!isHomePage) return;
    if (event.pointerType && !['touch', 'pen', 'mouse'].includes(event.pointerType)) return;

    bottomMenuGestureRef.current = {
      pointerId: event.pointerId ?? null,
      startX: event.clientX,
      startY: event.clientY,
      mode,
    };
    setBottomMenuGestureProgress(0);
    event.currentTarget?.setPointerCapture?.(event.pointerId);
  };

  const updateBottomMenuGesture = (event) => {
    const gesture = bottomMenuGestureRef.current;
    if (!gesture) return;
    if (gesture.pointerId !== null && event.pointerId !== gesture.pointerId) return;

    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    if (Math.abs(deltaX) > MENU_VERTICAL_SWIPE_MAX_X_PX) {
      bottomMenuGestureRef.current = null;
      setBottomMenuGestureProgress(0);
      return;
    }

    const distance = gesture.mode === 'close'
      ? Math.max(0, deltaY)
      : Math.max(0, -deltaY);
    const threshold = gesture.mode === 'close'
      ? MENU_VERTICAL_SWIPE_CLOSE_PX
      : MENU_VERTICAL_SWIPE_OPEN_PX;
    const progress = Math.max(0, Math.min(1, distance / threshold));
    setBottomMenuGestureProgress(progress);

    if (distance > 3 && event.cancelable) {
      event.preventDefault();
    }
  };

  const finishBottomMenuGesture = (event) => {
    const gesture = bottomMenuGestureRef.current;
    if (!gesture) return;
    if (gesture.pointerId !== null && event.pointerId !== gesture.pointerId) return;

    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    const verticalDistance = gesture.mode === 'close' ? deltaY : -deltaY;
    const threshold = gesture.mode === 'close'
      ? MENU_VERTICAL_SWIPE_CLOSE_PX
      : MENU_VERTICAL_SWIPE_OPEN_PX;
    const commit =
      verticalDistance >= threshold &&
      Math.abs(deltaX) <= MENU_VERTICAL_SWIPE_MAX_X_PX &&
      Math.abs(verticalDistance) > Math.abs(deltaX) * 1.05;

    bottomMenuGestureRef.current = null;
    setBottomMenuGestureProgress(0);

    if (!commit) return;

    if (gesture.mode === 'close') {
      setMenuExpanded(false);
    } else {
      setMenuExpanded(true);
    }
  };

  const cancelBottomMenuGesture = () => {
    bottomMenuGestureRef.current = null;
    setBottomMenuGestureProgress(0);
  };

  const handleMenuItemSelect = (index) => {
    if (isHomePage && index === activeIndex) {
      setMenuExpanded(false);
    }
    onSelectIndex?.(index);
  };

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
    bottomMenuGestureRef.current = null;
    setBottomMenuGestureProgress(0);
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

  // The bottom navigation is intentionally decoupled from horizontal swipe progress.
  // It stays visually fixed; only the page content moves during the gesture.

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
      {isHomePage && !effectiveMenuExpanded && (
        <div
          role="button"
          tabIndex={0}
          className="md:hidden fixed z-[205]"
          style={{
            // Keep swipe-to-open navigation below the composer, but remove
            // the old visible lower-left menu control from the new chat footer.
            left: 14,
            bottom: 'calc(var(--emy-safe-bottom) + 2px)',
            width: 96,
            height: 20,
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            background: 'transparent',
            transform: bottomMenuGestureProgress > 0
              ? `translate3d(0, ${-Math.round(bottomMenuGestureProgress * 6)}px, 0)`
              : 'translate3d(0, 0, 0)',
            transition: bottomMenuGestureProgress > 0 || reduceMotion
              ? 'none'
              : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          data-emy-bottom-menu-gesture="open"
          data-emy-no-feed-swipe="true"
          data-emy-character-look-disabled="true"
          aria-label="Deslize para cima para abrir o menu"
          onPointerDown={(event) => beginBottomMenuGesture(event, 'open')}
          onPointerMove={updateBottomMenuGesture}
          onPointerUp={finishBottomMenuGesture}
          onPointerCancel={cancelBottomMenuGesture}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setMenuExpanded(true);
            }
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 rounded-full"
            style={{
              width: 42,
              height: 4,
              left: '50%',
              bottom: 8,
              transform: 'translateX(-50%)',
              background: 'rgba(255,255,255,0.52)',
              boxShadow: '0 0 12px rgba(255,255,255,0.12)',
              opacity: 0,
            }}
          />
        </div>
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
        className="md:hidden fixed left-0 right-0 z-[200]"
        style={{
          bottom: 0,
          pointerEvents: effectiveMenuExpanded ? 'auto' : 'none',
          padding: '3px 10px 10px',
          background:
            isHomePage
              ? 'linear-gradient(0deg, rgba(5,6,10,0.86) 0%, rgba(8,10,15,0.62) 48%, rgba(12,14,20,0.30) 74%, rgba(12,14,20,0.08) 92%, rgba(12,14,20,0.00) 100%)'
              : 'linear-gradient(0deg, rgba(5,6,10,0.86) 0%, rgba(8,10,15,0.76) 58%, rgba(10,12,18,0.50) 82%, rgba(10,12,18,0.00) 100%)',
          borderTop: 'none',
          borderBottom: 'none',
          boxShadow: isHomePage ? 'none' : '0 -14px 34px rgba(0,0,0,0.34)',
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
        {isHomePage && effectiveMenuExpanded && (
          <div
            role="button"
            tabIndex={0}
            className="absolute z-[2]"
            style={{
              left: '50%',
              top: -28,
              width: 104,
              height: 28,
              transform: 'translateX(-50%)',
              touchAction: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
              background: 'transparent',
            }}
            data-emy-bottom-menu-gesture="close"
            data-emy-no-feed-swipe="true"
            data-emy-character-look-disabled="true"
            aria-label="Deslize para baixo para fechar o menu"
            onPointerDown={(event) => beginBottomMenuGesture(event, 'close')}
            onPointerMove={updateBottomMenuGesture}
            onPointerUp={finishBottomMenuGesture}
            onPointerCancel={cancelBottomMenuGesture}
            onKeyDown={(event) => {
              if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setMenuExpanded(false);
              }
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full"
              style={{
                width: 42,
                height: 4,
                left: '50%',
                bottom: 5,
                transform: `translate3d(-50%, ${Math.round(bottomMenuGestureProgress * 4)}px, 0)`,
                background: 'rgba(255,255,255,0.58)',
                boxShadow: '0 0 12px rgba(255,255,255,0.12)',
              }}
            />
          </div>
        )}

        <div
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
                onSelectIndex={onSelectIndex ? handleMenuItemSelect : undefined}
              />
            </div>
          ))}
        </div>
      </nav>
    </>
  );
}

export default React.memo(MobileMenuNavigation);
