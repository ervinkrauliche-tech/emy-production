import { useLayoutEffect, useRef } from 'react';
import { getSceneReplyPlacement, getSceneReplyStackPlacement } from '@/components/emy/emyReplyAlignment.js';

const ANCHOR_LAYER = /(?:pose|rosto|cabelo|franja)/i;
function isPainted(element, character) {
  for (let node = element; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    if (node === character) break;
  }
  return true;
}

// Only the reply wrapper/list is repositioned. No character, scene or IME state.
export function useSceneReplyAlignment({ enabled, characterAreaRef, stableHeight, bottomBarHeight, layoutKey }) {
  const panelRef = useRef(null);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!enabled || !panel) return undefined;
    const frame = panel.closest('[data-emy-home-view]');
    const area = characterAreaRef.current;
    const character = area?.querySelector('[data-emy-live2d-character="true"]');
    if (!frame || !character) return undefined;
    let raf = 0, disposed = false, shift = 0;
    const sizes = new Map();
    const setSize = (name, value) => {
      const next = value == null ? null : `${Math.max(1, value).toFixed(2)}px`;
      if (sizes.get(name) === next) return;
      sizes.set(name, next);
      if (next == null) panel.style.removeProperty(name);
      else panel.style.setProperty(name, next);
    };
    const measure = () => {
      if (disposed || !panel.isConnected) return;
      const scene = frame.getBoundingClientRect();
      const safeTop = Number.parseFloat(getComputedStyle(document.documentElement)
        .getPropertyValue('--emy-native-safe-top')) || 0;
      const clip = { left: scene.left, right: scene.right,
        top: scene.top + safeTop, bottom: scene.top + stableHeight };
      const rects = [...character.querySelectorAll('[data-emy-layer]')]
        .filter(node => ANCHOR_LAYER.test(node.dataset.emyLayer) && isPainted(node, character))
        .map(node => node.getBoundingClientRect());
      const limits = { rects, frame: clip, minTop: clip.top + 12,
        maxBottom: clip.bottom - bottomBarHeight - 24 - 8 };
      const list = panel.querySelector('[data-emy-reply-list="true"]');
      const toolbar = panel.querySelector('[data-emy-reply-actions="true"]');
      const replyCount = list?.querySelectorAll('[data-emy-reply-card]').length || 0;
      const useAnswerListScroll = Boolean(list && replyCount > 4);
      const getNaturalPanelHeight = () => Math.max(
        panel.getBoundingClientRect().height,
        panel.scrollHeight,
      );
      const listMetrics = (natural = false) => {
        const p = panel.getBoundingClientRect(), r = list.getBoundingClientRect();
        const end = toolbar ? toolbar.getBoundingClientRect().bottom : p.bottom;
        return { beforeHeight: Math.max(0, r.top - p.top + panel.scrollTop),
          afterHeight: Math.max(0, end - r.bottom),
          anchorHeight: natural ? Math.max(r.height, list.scrollHeight) : r.height };
      };
      let placement = useAnswerListScroll
        ? getSceneReplyStackPlacement({ ...limits, ...listMetrics(true) })
        : getSceneReplyPlacement({
            ...limits,
            panelHeight: getNaturalPanelHeight(),
            preferAllVisible: true,
          });
      if (!placement) return;
      setSize(
        '--emy-reply-list-max-height',
        placement.anchorMode === 'answers' ? placement.anchorMaxHeight : null,
      );
      setSize('--emy-reply-max-height', placement.maxHeight);
      // Read the constrained list, not the toolbar or a stale pre-reveal height.
      const rect = panel.getBoundingClientRect();
      const final = useAnswerListScroll && placement.anchorMode?.startsWith('answers')
        ? getSceneReplyStackPlacement({ ...limits, ...listMetrics() })
        : getSceneReplyPlacement({
            ...limits,
            panelHeight: Math.max(rect.height, panel.scrollHeight),
            preferAllVisible: true,
          });
      if (!final) return;
      const nextShift = Math.round((final.top - (rect.top - shift)) * 100) / 100;
      if (Math.abs(nextShift - shift) > 0.05) {
        shift = nextShift;
        panel.style.setProperty('--emy-reply-offset-y', `${shift}px`);
      }
      panel.dataset.emyVisibleCharacterTop = final.visible.top.toFixed(2);
      panel.dataset.emyVisibleCharacterBottom = final.visible.bottom.toFixed(2);
      panel.dataset.emyReplyTargetCenter = final.center.toFixed(2);
      panel.dataset.emyReplyAnchor = final.anchorMode || 'panel';
      panel.dataset.emyReplyCount = String(replyCount);
      panel.dataset.emyReplyFit =
        final.fitMode ||
        (String(final.anchorMode || '').includes('all-visible') ? 'all-visible' : 'scrollable');
      if (Number.isFinite(final.panelCenter)) {
        panel.dataset.emyReplyPanelCenter = final.panelCenter.toFixed(2);
      } else {
        delete panel.dataset.emyReplyPanelCenter;
      }
    };
    const schedule = () => {
      if (disposed || raf) return;
      raf = requestAnimationFrame(() => { raf = 0; measure(); });
    };
    const resize = new ResizeObserver(schedule);
    for (const element of [panel, panel.parentElement, frame, area, character]) {
      if (element) resize.observe(element);
    }
    let observedList = null;
    const observeList = () => {
      const next = panel.querySelector('[data-emy-reply-list="true"]');
      if (next === observedList) return;
      if (observedList) resize.unobserve(observedList);
      observedList = next;
      if (next) resize.observe(next);
    };
    const mutations = new MutationObserver(records => {
      if (records.some(record => {
        if (record.type === 'childList' || record.target === character) return true;
        const node = record.target;
        const layer = node.dataset?.emyLayer || node.querySelector?.('[data-emy-layer]')?.dataset.emyLayer;
        return layer && ANCHOR_LAYER.test(layer);
      })) schedule();
    });
    mutations.observe(character, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['style', 'class', 'data-emy-pose'] });
    // Count changes, async text and selection/refine switches may not resize
    // the capped outer panel. Observe list changes explicitly as well.
    const content = new MutationObserver(() => { observeList(); schedule(); });
    content.observe(panel, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['data-emy-reply-list'] });
    area.addEventListener('transitionend', schedule, true);
    observeList();
    measure();
    const settled = window.setTimeout(schedule, 480);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(settled);
      resize.disconnect();
      mutations.disconnect();
      content.disconnect();
      area.removeEventListener('transitionend', schedule, true);
      for (const name of ['--emy-reply-offset-y', '--emy-reply-max-height', '--emy-reply-list-max-height']) {
        panel.style.removeProperty(name);
      }
      for (const name of ['emyVisibleCharacterTop', 'emyVisibleCharacterBottom',
        'emyReplyTargetCenter', 'emyReplyAnchor', 'emyReplyCount', 'emyReplyFit',
        'emyReplyPanelCenter']) delete panel.dataset[name];
    };
  }, [enabled, characterAreaRef, stableHeight, bottomBarHeight, layoutKey]);
  return panelRef;
}
