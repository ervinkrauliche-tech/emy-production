export const MASCOT_BUBBLE_FONT = '13px Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
export const MASCOT_BUBBLE_LINE_HEIGHT = 20;
let measurementContext;

function measureLine(text) {
  if (!measurementContext && typeof document !== 'undefined') {
    measurementContext = document.createElement('canvas').getContext('2d');
  }
  if (!measurementContext) return Array.from(text).length * 7;
  measurementContext.font = MASCOT_BUBBLE_FONT;
  return measurementContext.measureText(text).width;
}

// Only measure visible text. A full answer must not resize the bubble before playback.
export function getMascotBubbleWidth(text = '', { mode = 'input', availableWidth = 700, measureText = measureLine } = {}) {
  if (mode === 'processing') return 44;
  const minWidth = mode === 'answer' ? 80 : 124;
  const maxWidth = Math.max(44, Math.min(360, Number(availableWidth) - 40));
  const longestLine = String(text).split(/\r?\n/).reduce((width, line) => Math.max(width, measureText(line)), 0);
  // 24px padding + 2px borders + 8px for caret/measurement rounding. Controls are outside.
  return Math.ceil(Math.min(maxWidth, Math.max(minWidth, longestLine + 34)));
}

// Keep the send button visible at all times. While a short single line fits,
// reserve space inside the bubble. Once the text needs the full bubble width
// (or becomes multiline), move only the send button outside to the right.
export function getMascotInputLayout(text = '', { availableWidth = 700, measureText = measureLine } = {}) {
  const value = String(text);
  const maxWidth = Math.max(44, Math.min(360, Number(availableWidth) - 40));
  const hasExplicitLineBreak = /[\r\n]/.test(value);
  const longest = value.split(/\r?\n/).reduce((width, line) => Math.max(width, measureText(line)), 0);
  const sendExternal = hasExplicitLineBreak || longest + 66 > maxWidth;
  const width = sendExternal
    ? (hasExplicitLineBreak
      ? Math.min(maxWidth, Math.max(124, longest + 34))
      : maxWidth)
    : Math.min(maxWidth, Math.max(124, longest + 66));

  return {
    width: Math.ceil(width),
    showSend: true,
    sendExternal,
  };
}

export function getMascotWindowHeight(areaHeight, scaleFactor = 1, bottomExtension = 0) {
  const scale = Math.max(0.5, Number(scaleFactor) || 1);
  return Math.min(Math.max(1, Number(areaHeight) || 900), Math.round(900 * scale) + Math.max(0, bottomExtension));
}

// Measure after width is committed; min-height must not masquerade as a second line.
export function fitMascotInput(input) {
  if (!input) return 1;
  const view = input.ownerDocument.defaultView;
  const style = view.getComputedStyle(input);
  const lineHeight = Number.parseFloat(style.lineHeight) || MASCOT_BUBBLE_LINE_HEIGHT;
  input.style.height = '0px';
  input.style.minHeight = '0px';
  const naturalHeight = Math.max(lineHeight, input.scrollHeight);
  const lineCount = Math.max(1, Math.ceil((naturalHeight - 1) / lineHeight));
  const panel = input.closest('.emy-mascot-panel');
  const panelStyle = panel ? view.getComputedStyle(panel) : null;
  const panelLimit = Number.parseFloat(panelStyle?.maxHeight) || 176;
  const errorHeight = panel?.querySelector('.emy-mascot-error')?.getBoundingClientRect().height || 0;
  const availableHeight = Math.max(lineHeight, Math.min(144, panelLimit - 14 - errorHeight));
  input.style.minHeight = `${lineHeight}px`;
  input.style.height = `${Math.min(naturalHeight, availableHeight)}px`;
  input.style.overflowY = naturalHeight > availableHeight + 1 ? 'auto' : 'hidden';
  return lineCount;
}
