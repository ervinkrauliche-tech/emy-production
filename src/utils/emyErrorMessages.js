const MAX_TECHNICAL_TEXT_LENGTH = 520;

const SENSITIVE_PATTERNS = [
  /(access_token=)[^&\s]+/gi,
  /(refresh_token=)[^&\s]+/gi,
  /(authorization\s*[:=]\s*bearer\s+)[^\s,}]+/gi,
  /(apikey\s*[:=]\s*)[^\s,}]+/gi,
  /(api[_-]?key\s*[:=]\s*)[^\s,}]+/gi,
  /(token\s*[:=]\s*)[^\s,}]+/gi,
  /(jwt\s*[:=]\s*)[^\s,}]+/gi,
];

function limitText(value, max = MAX_TECHNICAL_TEXT_LENGTH) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max).trim()}...`;
}

function sanitizeTechnicalText(value) {
  let text = limitText(value);

  SENSITIVE_PATTERNS.forEach((pattern) => {
    text = text.replace(pattern, '$1[redacted]');
  });

  return text;
}

function safeReadString(value) {
  if (typeof value === 'string') return sanitizeTechnicalText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function safeStringify(value) {
  const seen = new WeakSet();

  try {
    return sanitizeTechnicalText(
      JSON.stringify(value, (_key, current) => {
        if (typeof current === 'function') return '[function]';
        if (typeof current === 'symbol') return String(current);
        if (typeof current === 'object' && current !== null) {
          if (seen.has(current)) return '[circular]';
          seen.add(current);
        }
        return current;
      })
    );
  } catch {
    return '';
  }
}

function getNestedValue(source, path) {
  return path.reduce((current, key) => {
    if (!current || typeof current !== 'object') return undefined;
    return current[key];
  }, source);
}

function firstDefined(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '');
}

export function getTechnicalErrorDetails(error) {
  try {
    const rawType = error === null ? 'null' : Array.isArray(error) ? 'array' : typeof error;
    const status = firstDefined(
      error?.status,
      error?.context?.status,
      error?.response?.status,
      error?.originalError?.status,
      error?.data?.status,
      getNestedValue(error, ['response', 'data', 'status'])
    );
    const code = firstDefined(
      error?.code,
      error?.errorCode,
      error?.data?.code,
      error?.data?.errorCode,
      getNestedValue(error, ['response', 'data', 'code']),
      getNestedValue(error, ['response', 'data', 'errorCode'])
    );
    const publicError = firstDefined(
      error?.data?.error,
      getNestedValue(error, ['response', 'data', 'error'])
    );
    const message = firstDefined(
      error?.technicalMessage,
      error?.message,
      error?.originalError?.message,
      error?.cause?.message,
      error?.data?.message,
      getNestedValue(error, ['response', 'data', 'message']),
      typeof error === 'string' ? error : ''
    );
    const cause = firstDefined(error?.cause?.name, error?.originalError?.name, error?.cause?.message);

    return {
      name: safeReadString(error?.name || error?.originalError?.name),
      message: sanitizeTechnicalText(message || safeStringify(error)),
      code: safeReadString(code),
      status: typeof status === 'number' || typeof status === 'string' ? status : undefined,
      errorCode: safeReadString(firstDefined(error?.errorCode, error?.data?.errorCode, publicError)),
      cause: safeReadString(cause),
      rawType,
    };
  } catch {
    return {
      name: '',
      message: 'Unable to extract technical error details.',
      code: '',
      status: undefined,
      errorCode: '',
      cause: '',
      rawType: 'unknown',
    };
  }
}

export function classifyEmyError(error) {
  const details = getTechnicalErrorDetails(error);
  const status = Number(details.status || 0);
  const source = [
    details.name,
    details.message,
    details.code,
    details.errorCode,
    details.cause,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (details.errorCode === 'usage_blocked' || /limit_reached|usage_not_allowed|insufficient_credits|daily_limit|plan_required|credits_required/.test(source)) {
    return 'usage_blocked';
  }

  if (status === 401 || /auth_expired|authentication required|unauthorized|jwt expired|invalid session|session/.test(source)) {
    return 'auth_expired';
  }

  if (/aborterror|timeout|timed out|request_timeout/.test(source)) {
    return 'timeout';
  }

  if (/failed to fetch|networkerror|fetch failed|load failed|network_error|internet|connection/.test(source)) {
    return 'network_error';
  }

  if (status === 429 || /rate_limited|too many requests/.test(source)) {
    return 'rate_limited';
  }

  if (/image_processing_failed|upload|image|screenshot|foto|arquivo/.test(source)) {
    return 'image_processing_failed';
  }

  if (/invalid_response|resposta invalida|resposta inválida|json|parse/.test(source)) {
    return 'invalid_response';
  }

  if (/generation_failed|openai|model|provider|api error/.test(source)) {
    return 'generation_failed';
  }

  if (status >= 500 && status <= 599) {
    return 'server_error';
  }

  return 'unknown_error';
}

export function getSafeChatErrorMessage({ mode = '', errorType = '', hasImage = false } = {}) {
  if (errorType === 'auth_expired') {
    return 'Sua sessão expirou. Entre novamente para continuar.';
  }

  if (errorType === 'network_error') {
    return 'Parece que a conexão falhou. Verifique sua internet e tente novamente.';
  }

  if (errorType === 'timeout') {
    return 'A resposta demorou mais do que o esperado. Tente novamente em alguns instantes.';
  }

  if (hasImage || errorType === 'image_processing_failed') {
    return 'Não consegui analisar essa imagem agora. Tente reenviá-la.';
  }

  if (errorType === 'rate_limited') {
    return 'A Emy recebeu muitos pedidos agora. Tente novamente em alguns instantes.';
  }

  const normalizedMode = String(mode || '').toLowerCase();

  if (normalizedMode === 'sparks') {
    return 'Não consegui gerar as opções agora. Tente novamente em alguns segundos.';
  }

  if (normalizedMode === 'insight') {
    return 'Não consegui concluir a análise agora. Tente novamente ou reenvie a conversa.';
  }

  if (normalizedMode === 'mind') {
    return 'Não consegui responder agora. Tente novamente em alguns segundos.';
  }

  return 'Não consegui concluir sua solicitação agora. Tente novamente em alguns instantes.';
}
