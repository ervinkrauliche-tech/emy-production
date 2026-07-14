export function createEmyRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

export function withEmyRequestId(payload = {}, requestId = null) {
  /** @type {any} */
  const source = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  const resolvedRequestId = requestId || source.requestId || source.request_id || createEmyRequestId();

  return {
    ...source,
    requestId: resolvedRequestId,
  };
}
