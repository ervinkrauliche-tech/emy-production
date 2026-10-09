export const CHAT_MESSAGE_TEXT_SIZE_KEY = 'emy_chat_message_text_size';
export const CHAT_MESSAGE_TEXT_SIZE_EVENT = 'emy:chat-message-text-size-updated';

export const CHAT_MESSAGE_TEXT_SIZE_OPTIONS = [
  { value: 'small', label: 'Pequeno', scale: 1 },
  { value: 'normal', label: 'Médio', scale: 1.1 },
  { value: 'large', label: 'Grande', scale: 1.25 },
];

const DEFAULT_TEXT_SIZE = 'normal';

export function normalizeChatMessageTextSize(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return CHAT_MESSAGE_TEXT_SIZE_OPTIONS.some((option) => option.value === normalized)
    ? normalized
    : DEFAULT_TEXT_SIZE;
}

export function getChatMessageTextSizeOption(value) {
  const normalized = normalizeChatMessageTextSize(value);
  return CHAT_MESSAGE_TEXT_SIZE_OPTIONS.find((option) => option.value === normalized);
}

// CSS variables resize existing DOM nodes without replacing messages or replaying text.
export function chatMessageFontSize(basePx) {
  return `calc(${basePx}px * var(--emy-chat-message-font-scale, 1.1))`;
}

export function applyChatMessageTextSize(value) {
  const option = getChatMessageTextSizeOption(value);
  if (typeof document === 'undefined') return option;
  const style = document.documentElement.style;
  const nextScale = String(option.scale);
  const changed = style.getPropertyValue('--emy-chat-message-font-scale') !== nextScale;
  style.setProperty('--emy-chat-message-font-scale', nextScale);
  if (changed && typeof window !== 'undefined') {
    window.requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent('emy:message-resized'));
    });
  }
  return option;
}

export function getStoredChatMessageTextSize() {
  if (typeof window === 'undefined') return DEFAULT_TEXT_SIZE;
  try {
    return normalizeChatMessageTextSize(window.localStorage.getItem(CHAT_MESSAGE_TEXT_SIZE_KEY));
  } catch {
    return DEFAULT_TEXT_SIZE;
  }
}

export function saveChatMessageTextSize(value) {
  const normalized = normalizeChatMessageTextSize(value);
  try { window.localStorage.setItem(CHAT_MESSAGE_TEXT_SIZE_KEY, normalized); } catch {}
  const option = applyChatMessageTextSize(normalized);
  try {
    window.dispatchEvent(new CustomEvent(CHAT_MESSAGE_TEXT_SIZE_EVENT, {
      detail: { value: normalized, scale: option.scale },
    }));
  } catch {}
  return normalized;
}

// Install once at the app root, including when the scene uses no ChatBubble component.
export function startChatAppearanceSync() {
  if (typeof window === 'undefined') return () => {};
  applyChatMessageTextSize(getStoredChatMessageTextSize());
  const onChange = (event) => {
    applyChatMessageTextSize(event.detail?.value ?? getStoredChatMessageTextSize());
  };
  const onStorage = (event) => {
    if (event.key === CHAT_MESSAGE_TEXT_SIZE_KEY || event.key === null) {
      applyChatMessageTextSize(getStoredChatMessageTextSize());
    }
  };
  window.addEventListener(CHAT_MESSAGE_TEXT_SIZE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHAT_MESSAGE_TEXT_SIZE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}
