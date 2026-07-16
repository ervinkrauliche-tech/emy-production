export const CHAT_MESSAGE_TEXT_SIZE_KEY = 'emy_chat_message_text_size';
export const CHAT_MESSAGE_TEXT_SIZE_EVENT = 'emy:chat-message-text-size-updated';

export const CHAT_MESSAGE_TEXT_SIZE_OPTIONS = [
  { value: 'small', label: 'Pequeno', scale: 0.94 },
  { value: 'normal', label: 'Padrão', scale: 1 },
  { value: 'large', label: 'Grande', scale: 1.12 },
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
  return (
    CHAT_MESSAGE_TEXT_SIZE_OPTIONS.find((option) => option.value === normalized) ||
    CHAT_MESSAGE_TEXT_SIZE_OPTIONS.find((option) => option.value === DEFAULT_TEXT_SIZE)
  );
}

export function applyChatMessageTextSize(value) {
  if (typeof document === 'undefined') return getChatMessageTextSizeOption(value);

  const option = getChatMessageTextSizeOption(value);
  document.documentElement.style.setProperty(
    '--emy-chat-message-font-scale',
    String(option.scale)
  );

  return option;
}

export function getStoredChatMessageTextSize() {
  if (typeof window === 'undefined') return DEFAULT_TEXT_SIZE;

  try {
    return normalizeChatMessageTextSize(
      window.localStorage.getItem(CHAT_MESSAGE_TEXT_SIZE_KEY)
    );
  } catch {
    return DEFAULT_TEXT_SIZE;
  }
}

export function saveChatMessageTextSize(value) {
  const normalized = normalizeChatMessageTextSize(value);

  try {
    window.localStorage.setItem(CHAT_MESSAGE_TEXT_SIZE_KEY, normalized);
  } catch {}

  const option = applyChatMessageTextSize(normalized);

  try {
    window.dispatchEvent(
      new CustomEvent(CHAT_MESSAGE_TEXT_SIZE_EVENT, {
        detail: { value: normalized, scale: option.scale },
      })
    );
  } catch {}

  return normalized;
}
