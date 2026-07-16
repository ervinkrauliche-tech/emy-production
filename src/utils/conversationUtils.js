const DEFAULT_CONVERSATION_TITLE = 'Nova conversa';

function normalizeTitleText(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isGenericConversationTitle(value = '') {
  const text = normalizeTitleText(value);

  if (!text) return true;

  const exactTitles = new Set([
    'nova conversa',
    'primeira conversa',
    'conversa atual',
    'conversa com a emy',
    'conversa sem titulo',
  ]);

  return exactTitles.has(text);
}

function extractLooseObjectField(value) {
  const match = String(value || '').match(
    /(?:^|[,{]\s*)["']?(?:title|message)["']?\s*:\s*(?:"([^"]+)"|'([^']+)'|([^,}\]]+))/i
  );

  return String(match?.[1] || match?.[2] || match?.[3] || '')
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

export function normalizeConversationTitle(value, fallback = DEFAULT_CONVERSATION_TITLE) {
  const safeFallback =
    typeof fallback === 'string' ? fallback.trim() : DEFAULT_CONVERSATION_TITLE;

  const extract = (candidate, depth = 0) => {
    if (depth > 4 || candidate == null) return '';

    if (typeof candidate === 'object') {
      if (Array.isArray(candidate)) return '';

      const nestedCandidates = [
        candidate.title,
        candidate.message,
        candidate.data?.title,
        candidate.data?.message,
      ];

      for (const nested of nestedCandidates) {
        const normalized = extract(nested, depth + 1);
        if (normalized) return normalized;
      }

      return '';
    }

    if (typeof candidate !== 'string') return '';

    const text = candidate.replace(/\s+/g, ' ').trim();
    if (!text || text === '[object Object]' || /^(?:true|false|null|undefined)$/i.test(text)) {
      return '';
    }

    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        return extract(JSON.parse(text), depth + 1);
      } catch {
        return extract(extractLooseObjectField(text), depth + 1);
      }
    }

    if (/\bsuccess\s*:\s*(?:true|false)\b/i.test(text)) {
      return extract(extractLooseObjectField(text), depth + 1);
    }

    return text.replace(/^["']+|["']+$/g, '').trim();
  };

  return extract(value) || safeFallback;
}

export function getConversationDisplayTitle(conv = {}, fallback = DEFAULT_CONVERSATION_TITLE) {
  const title = normalizeConversationTitle(
    conv?.title ||
      conv?.conversationTitle ||
      conv?.conversation_title ||
      conv?.name ||
      conv?.chatTitle ||
      conv?.chat_title,
    ''
  );

  if (title && !isGenericConversationTitle(title)) return title;

  const messages = Array.isArray(conv?.messages) ? conv.messages : [];
  const firstUserMessage = messages.find((msg) => {
    if (msg?.role !== 'user') return false;

    const content = normalizeConversationTitle(msg?.content, '');
    return content.length >= 10 && !isGenericConversationTitle(content);
  });

  const source = normalizeConversationTitle(
    firstUserMessage?.content ||
      conv?.last_message_preview ||
      conv?.preview ||
      '',
    ''
  );

  if (!source || isGenericConversationTitle(source)) return title || fallback;

  const clean = source
    .replace(/\s+/g, ' ')
    .replace(/^me\s+ajuda\s+(?:a|com|em)?\s*/i, '')
    .replace(/^quero\s+(?:que\s+)?/i, '')
    .replace(/^preciso\s+(?:de\s+)?/i, '')
    .replace(/[.!?]+$/g, '')
    .trim();

  return (clean || source).substring(0, 45);
}
export function getLocalArchivedConversationIds() {
  try {
    const key = 'emy_archived_conversation_ids';
    const raw = localStorage.getItem(key);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function isConversationArchived(conv) {
  if (!conv || !conv.id) return false;
  const archivedIds = getLocalArchivedConversationIds();
  return archivedIds.has(String(conv.id));
}

