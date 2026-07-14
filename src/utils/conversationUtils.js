const DEFAULT_CONVERSATION_TITLE = 'Nova conversa';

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

