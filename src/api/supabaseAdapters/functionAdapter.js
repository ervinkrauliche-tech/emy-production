import { getSupabaseClient, supabaseConfig } from '@/api/supabaseClient';
import { withEmyRequestId } from '@/utils/emyRequestId';
import { classifyEmyError } from '@/utils/emyErrorMessages';

export const functionAdapterStatus = 'supabase-edge-functions';

const FUNCTION_NAME_MAP = {
  emyChat: 'emy-chat',
  emyVoice: 'emy-voice',
  processPurchase: 'process-purchase',
};

function normalizeFunctionName(name) {
  const normalized = String(name || '').trim();

  if (!normalized) {
    throw new Error('[functionAdapter] function name is required.');
  }

  return FUNCTION_NAME_MAP[normalized] || normalized;
}

function buildFunctionError(name, error, data) {
  const errorCode =
    data?.errorCode ||
    data?.code ||
    error?.code ||
    error?.errorCode ||
    data?.error ||
    classifyEmyError(error);
  const wrapped = new Error(`[functionAdapter] ${name} failed.`);

  wrapped.name = 'EmyApiError';
  wrapped.code = errorCode || 'server_error';
  wrapped.errorCode = errorCode || 'server_error';
  wrapped.functionName = name;
  wrapped.data = data || null;
  wrapped.originalError = error || null;
  wrapped.status = error?.context?.status || error?.status;
  wrapped.upstreamStatus = data?.upstreamStatus ?? null;
  wrapped.upstreamCode = data?.upstreamCode || '';
  wrapped.upstreamType = data?.upstreamType || '';
  wrapped.upstreamParam = data?.upstreamParam || '';
  wrapped.technicalMessage =
    error?.technicalMessage ||
    data?.upstreamMessage ||
    data?.details ||
    data?.error ||
    data?.message ||
    error?.message ||
    `[functionAdapter] ${name} failed.`;

  return wrapped;
}

function buildNetworkFunctionError(name, error) {
  const isTimeout = error?.name === 'AbortError';
  const wrapped = new Error(`[functionAdapter] ${name} request failed.`);

  wrapped.name = 'EmyApiError';
  wrapped.code = isTimeout ? 'timeout' : 'network_error';
  wrapped.errorCode = wrapped.code;
  wrapped.functionName = name;
  wrapped.status = null;
  wrapped.data = null;
  wrapped.originalError = error || null;
  wrapped.technicalMessage = error?.message || String(error || 'Network request failed.');

  return wrapped;
}

async function readFunctionResponse(response) {
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    return await response.json();
  }

  const text = await response.text();

  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

async function invokeEmyChat(payload = {}, options = {}) {
  const supabase = getSupabaseClient();
  const body = withEmyRequestId(payload);

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  if (sessionError || !accessToken) {
    throw buildFunctionError('emy-chat', sessionError, {
      success: false,
      error: 'Authentication required',
    });
  }

  let response;
  const timeoutMs = Number(options.timeoutMs);
  const requestController = new AbortController();
  const abortFromCaller = () => requestController.abort();
  const timeoutId = Number.isFinite(timeoutMs) && timeoutMs > 0
    ? globalThis.setTimeout(() => requestController.abort(), timeoutMs)
    : null;

  if (options.signal?.aborted) requestController.abort();
  else options.signal?.addEventListener?.('abort', abortFromCaller, { once: true });

  try {
    response = await fetch(`${supabaseConfig.url}/functions/v1/emy-chat`, {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        apikey: supabaseConfig.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
      signal: requestController.signal,
    });
  } catch (error) {
    throw buildNetworkFunctionError('emy-chat', error);
  } finally {
    if (timeoutId != null) globalThis.clearTimeout(timeoutId);
    options.signal?.removeEventListener?.('abort', abortFromCaller);
  }

  // mantém o resto do código original depois daqui

  const data = await readFunctionResponse(response);

  if (!response.ok || data?.success === false) {
    const error = new Error(`[functionAdapter] emy-chat failed.`);
    error.status = response.status;
    error.code = data?.errorCode || data?.code || data?.error;
    error.errorCode = data?.errorCode || data?.code || data?.error;
    error.technicalMessage = data?.details || data?.error || data?.message;
    throw buildFunctionError('emy-chat', error, data);
  }

  return { data };
}

async function invokeEmyLiveSession(payload = {}, options = {}) {
  const supabase = getSupabaseClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  if (sessionError || !accessToken) {
    throw buildFunctionError('emy-live-session', sessionError, {
      success: false,
      error: 'Authentication required',
    });
  }

  let response;
  try {
    response = await fetch(`${supabaseConfig.url}/functions/v1/emy-live-session`, {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        apikey: supabaseConfig.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
      signal: options.signal,
    });
  } catch (error) {
    throw buildNetworkFunctionError('emy-live-session', error);
  }

  const data = await readFunctionResponse(response);
  if (!response.ok || data?.success === false) {
    const error = new Error('[functionAdapter] emy-live-session failed.');
    error.status = response.status;
    error.code = data?.upstreamCode || data?.errorCode || data?.code || data?.error;
    error.errorCode = error.code;
    error.technicalMessage = data?.upstreamMessage || data?.details || data?.message || data?.error;
    throw buildFunctionError('emy-live-session', error, data);
  }

  return { data };
}

async function invokeEmyVision(payload = {}, options = {}) {
  const supabase = getSupabaseClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  if (sessionError || !accessToken) {
    throw buildFunctionError('emy-vision', sessionError, {
      success: false,
      error: 'Authentication required',
    });
  }

  const timeoutMs = Number(options.timeoutMs) || 20000;
  const requestController = new AbortController();
  const abortFromCaller = () => requestController.abort();
  const timeoutId = globalThis.setTimeout(() => requestController.abort(), timeoutMs);

  if (options.signal?.aborted) requestController.abort();
  else options.signal?.addEventListener?.('abort', abortFromCaller, { once: true });

  let response;
  try {
    response = await fetch(`${supabaseConfig.url}/functions/v1/emy-vision`, {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        apikey: supabaseConfig.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
      signal: requestController.signal,
    });
  } catch (error) {
    throw buildNetworkFunctionError('emy-vision', error);
  } finally {
    globalThis.clearTimeout(timeoutId);
    options.signal?.removeEventListener?.('abort', abortFromCaller);
  }

  const data = await readFunctionResponse(response);
  if (!response.ok || data?.success === false) {
    const error = new Error('[functionAdapter] emy-vision failed.');
    error.status = response.status;
    error.code = data?.upstreamCode || data?.errorCode || data?.code || data?.error;
    error.errorCode = error.code;
    error.technicalMessage = data?.upstreamMessage || data?.details || data?.message || data?.error;
    throw buildFunctionError('emy-vision', error, data);
  }

  return { data };
}

async function invokeEmyVoice(payload = {}, options = {}) {
  const supabase = getSupabaseClient();

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  if (sessionError || !accessToken) {
    throw buildFunctionError('emy-voice', sessionError, {
      success: false,
      error: 'Authentication required',
    });
  }

  let response;

  try {
    response = await fetch(`${supabaseConfig.url}/functions/v1/emy-voice`, {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        apikey: supabaseConfig.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
      signal: options.signal,
    });
  } catch (error) {
    throw buildNetworkFunctionError('emy-voice', error);
  }

  if (!response.ok) {
    const data = await readFunctionResponse(response);
    const error = new Error(`[functionAdapter] emy-voice failed.`);
    error.status = response.status;
    error.code = data?.errorCode || data?.code || data?.error;
    error.errorCode = data?.errorCode || data?.code || data?.error;
    error.technicalMessage = data?.details || data?.error || data?.message;
    throw buildFunctionError('emy-voice', error, data);
  }

  const contentType = response.headers.get('content-type') || '';

  if (import.meta.env.DEV) {
    console.log('[emyVoice] status:', response.status);
    console.log('[emyVoice] content-type:', contentType);
  }

  if (contentType.includes('audio/pcm')) {
    const metadata = {
      sampleRate: Number(response.headers.get('x-emy-audio-rate')) || 24000,
      durationMs: Number(response.headers.get('x-emy-audio-duration-ms')) || 0,
      contentType,
      provider: response.headers.get('x-emy-voice-provider') || 'openai',
      model: response.headers.get('x-emy-voice-model') || '',
      voice: response.headers.get('x-emy-voice') || '',
    };

    if (response.body?.getReader) {
      return {
        data: {
          ...metadata,
          audioStream: response.body,
        },
      };
    }

    const pcmBuffer = await response.arrayBuffer();
    return {
      data: {
        ...metadata,
        pcmBytes: new Uint8Array(pcmBuffer),
      },
    };
  }

  const audioBlob = await response.blob();

  if (import.meta.env.DEV) {
    console.log('[emyVoice] blob size:', audioBlob.size);
  }

  return {
    data: {
      audioBlob,
      contentType: contentType || audioBlob.type || 'audio/mpeg',
      provider: response.headers.get('x-emy-voice-provider') || 'openai',
      model: response.headers.get('x-emy-voice-model') || '',
      voice: response.headers.get('x-emy-voice') || '',
    },
  };
}

export async function invokeFunction(name, payload = {}, options = {}) {
  const functionName = normalizeFunctionName(name);

  if (functionName === 'emy-chat') {
    return invokeEmyChat(payload, options);
  }

  if (functionName === 'emy-voice') {
    return invokeEmyVoice(payload, options);
  }

  if (functionName === 'emy-live-session') {
    return invokeEmyLiveSession(payload, options);
  }

  if (functionName === 'emy-vision') {
    return invokeEmyVision(payload, options);
  }

  const { data, error } = await getSupabaseClient().functions.invoke(functionName, {
    body: payload,
    ...options,
  });

  if (error || data?.success === false) {
    throw buildFunctionError(functionName, error, data);
  }

  return { data };
}

export const functionAdapter = {
  invoke: invokeFunction,
};

export default functionAdapter;
