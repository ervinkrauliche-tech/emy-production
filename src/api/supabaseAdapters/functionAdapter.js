import { getSupabaseClient, supabaseConfig } from '@/api/supabaseClient';
import { withEmyRequestId } from '@/utils/emyRequestId';

export const functionAdapterStatus = 'supabase-edge-functions';

const FUNCTION_NAME_MAP = {
  emyChat: 'emy-chat',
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
  const message =
    data?.error ||
    data?.message ||
    error?.message ||
    `[functionAdapter] ${name} failed.`;
  const wrapped = new Error(message);

  wrapped.name = 'SupabaseFunctionError';
  wrapped.functionName = name;
  wrapped.data = data || null;
  wrapped.originalError = error || null;
  wrapped.status = error?.context?.status || error?.status;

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

  const response = await fetch(`${supabaseConfig.url}/functions/v1/emy-chat`, {
    method: options.method || 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
      apikey: supabaseConfig.anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
    signal: options.signal,
  });

  const data = await readFunctionResponse(response);

  if (!response.ok || data?.success === false) {
    const error = new Error(data?.error || data?.message || `[functionAdapter] emy-chat failed.`);
    error.status = response.status;
    throw buildFunctionError('emy-chat', error, data);
  }

  return { data };
}

export async function invokeFunction(name, payload = {}, options = {}) {
  const functionName = normalizeFunctionName(name);

  if (functionName === 'emy-chat') {
    return invokeEmyChat(payload, options);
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
