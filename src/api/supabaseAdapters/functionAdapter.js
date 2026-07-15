import { getSupabaseClient } from '@/api/supabaseClient';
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

export async function invokeFunction(name, payload = {}, options = {}) {
  const functionName = normalizeFunctionName(name);
  const body = functionName === 'emy-chat' ? withEmyRequestId(payload) : payload;
  const supabase = getSupabaseClient();
  const invokeOptions = { ...options, body };

  if (functionName === 'emy-chat') {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;

    if (sessionError || !accessToken) {
      throw buildFunctionError(functionName, sessionError, {
        success: false,
        error: 'Authentication required',
      });
    }

    invokeOptions.headers = {
      ...(options.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    };
  }

  const { data, error } = await supabase.functions.invoke(functionName, invokeOptions);

  if (error || data?.success === false) {
    throw buildFunctionError(functionName, error, data);
  }

  return { data };
}

export const functionAdapter = {
  invoke: invokeFunction,
};

export default functionAdapter;
