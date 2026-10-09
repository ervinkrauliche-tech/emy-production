// Rectangles are in CSS screen coordinates. Use cropped opaque layer bounds,
// not the transparent 1024x2000 canvas or the head alone.
export function getVisibleEmyBounds(rects, frame) {
  if (!frame || !(frame.right > frame.left && frame.bottom > frame.top)) return null;
  const visible = rects.filter((r) => r &&
    [r.left, r.right, r.top, r.bottom].every(Number.isFinite) &&
    r.right > r.left && r.bottom > r.top &&
    r.right > frame.left && r.left < frame.right &&
    r.bottom > frame.top && r.top < frame.bottom);
  if (!visible.length) return null;
  return {
    top: Math.max(frame.top, Math.min(...visible.map((r) => r.top))),
    bottom: Math.min(frame.bottom, Math.max(...visible.map((r) => r.bottom))),
  };
}

export function getSceneReplyPlacement({
  rects,
  frame,
  panelHeight,
  minTop,
  maxBottom,
  preferAllVisible = false,
}) {
  const visible = getVisibleEmyBounds(rects, frame);
  if (!visible || !Number.isFinite(panelHeight) || panelHeight <= 0 ||
      !Number.isFinite(minTop) || !Number.isFinite(maxBottom) || maxBottom <= minTop) return null;

  const visibleCenter = (visible.top + visible.bottom) / 2;
  const availableHeight = maxBottom - minTop;

  // Mobile response/action/refine panels should stay whole whenever they fit.
  // Start exactly centered on the visible portion of Emy, then shift only the
  // minimum amount needed to remain between the safe top and the composer.
  if (preferAllVisible && panelHeight <= availableHeight) {
    const idealTop = visibleCenter - panelHeight / 2;
    const top = Math.max(minTop, Math.min(maxBottom - panelHeight, idealTop));
    return {
      visible,
      visibleCenter,
      center: visibleCenter,
      panelCenter: top + panelHeight / 2,
      fitMode: 'all-visible',
      maxHeight: panelHeight,
      height: panelHeight,
      top,
    };
  }

  if (preferAllVisible) {
    return {
      visible,
      visibleCenter,
      center: visibleCenter,
      panelCenter: minTop + availableHeight / 2,
      fitMode: 'scrollable',
      maxHeight: availableHeight,
      height: availableHeight,
      top: minTop,
    };
  }

  const edge = Math.min(24, availableHeight / 2);
  const center = Math.max(minTop + edge, Math.min(maxBottom - edge, visibleCenter));
  // Legacy behavior for callers that intentionally request a symmetric crop.
  const maxHeight = Math.max(1, 2 * Math.min(center - minTop, maxBottom - center));
  const height = Math.min(panelHeight, maxHeight);
  return {
    visible,
    visibleCenter,
    center,
    panelCenter: center,
    fitMode: panelHeight <= maxHeight ? 'all-visible' : 'scrollable',
    maxHeight,
    height,
    top: center - height / 2,
  };
}

// Center the answer list itself; its toolbar is reserved below, not counted
// as an answer. The selected/refine panel still uses getSceneReplyPlacement.
export function getSceneReplyStackPlacement({ anchorHeight, beforeHeight = 0,
  afterHeight = 0, preferAllVisible = false, ...bounds }) {
  if (![anchorHeight, beforeHeight, afterHeight].every(Number.isFinite) ||
      anchorHeight <= 0 || beforeHeight < 0 || afterHeight < 0) return null;

  const naturalPanelHeight = beforeHeight + anchorHeight + afterHeight;
  const outer = getSceneReplyPlacement({ ...bounds, panelHeight: naturalPanelHeight });
  if (!outer) return null;

  // For the normal 1-4 answer state, showing every answer is more important
  // than keeping a mathematically perfect center. Start centered on the visible
  // part of Emy, then shift the complete stack only as much as needed to keep
  // both the first and last answer plus the toolbar above the composer.
  const availableHeight = bounds.maxBottom - bounds.minTop;
  if (preferAllVisible && naturalPanelHeight <= availableHeight) {
    const desiredTop = outer.visibleCenter - beforeHeight - anchorHeight / 2;
    const top = Math.max(
      bounds.minTop,
      Math.min(bounds.maxBottom - naturalPanelHeight, desiredTop),
    );
    const anchorCenter = top + beforeHeight + anchorHeight / 2;
    return {
      ...outer,
      anchorMode: 'answers-all-visible',
      center: outer.visibleCenter,
      anchorCenter,
      anchorHeight,
      anchorMaxHeight: anchorHeight,
      height: naturalPanelHeight,
      maxHeight: naturalPanelHeight,
      top,
    };
  }

  const anchorMaxHeight = 2 * Math.min(
    outer.center - bounds.minTop - beforeHeight,
    bounds.maxBottom - outer.center - afterHeight,
  );
  // An unusually large secondary panel must remain reachable by scrolling.
  if (anchorMaxHeight < 48) return { ...outer, anchorMode: 'panel' };
  const height = Math.min(anchorHeight, anchorMaxHeight);
  return { ...outer, anchorMode: 'answers', anchorHeight: height, anchorMaxHeight,
    height: beforeHeight + height + afterHeight,
    maxHeight: beforeHeight + anchorMaxHeight + afterHeight,
    top: outer.center - beforeHeight - height / 2 };
}
