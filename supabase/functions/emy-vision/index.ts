import { createClient } from 'npm:@supabase/supabase-js@2.99.3';

const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const PRIMARY_VISION_MODEL = 'gpt-5.6-luna';
const FALLBACK_VISION_MODEL = 'gpt-4o-mini';
const MAX_IMAGE_LENGTH = 1_000_000;
const VISION_TIMEOUT_MS = 18_000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}
function serviceClient() {
  return createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'));
}

async function requireUser(req: Request) {
  const supabase = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: req.headers.get('Authorization') || '' } },
  });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    const authError = new Error(error?.message || 'Unauthorized');
    authError.name = 'AuthError';
    throw authError;
  }
  return data.user;
}

async function logDiagnostic(values: Record<string, unknown>) {
  try {
    await serviceClient().from('emy_vision_diagnostics').insert(values);
  } catch {
    // Diagnostics must never block vision.
  }
}

function upstreamError(data: any) {
  const error = data?.error && typeof data.error === 'object' ? data.error : {};
  return {
    code: String(error?.code || error?.type || '').slice(0, 120),
    message: String(error?.message || data?.error || '').replace(/\s+/g, ' ').trim().slice(0, 320),
  };
}
function responsesText(data: any) {
  const direct = String(data?.output_text || '').trim();
  if (direct) return direct;
  const output = Array.isArray(data?.output) ? data.output : [];
  for (const item of output) {
    const content = Array.isArray(item?.content) ? item.content : [];
    for (const part of content) {
      if (part?.type === 'output_text' && String(part?.text || '').trim()) {
        return String(part.text).trim();
      }
    }
  }
  return '';
}

function chatText(data: any) {
  const choices = Array.isArray(data?.choices) ? data.choices : [];
  for (const choice of choices) {
    const text = String(choice?.message?.content || '').trim();
    if (text) return text;
  }
  return '';
}

async function fetchWithTimeout(url: string, body: Record<string, unknown>) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VISION_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${requiredEnv('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(body),
    });
  } finally {
    clearTimeout(timeout);
  }
}
async function tryPrimaryVision(imageBase64: string, instructions: string) {
  const response = await fetchWithTimeout(OPENAI_RESPONSES_URL, {
    model: PRIMARY_VISION_MODEL,
    input: [{ role: 'user', content: [
      { type: 'input_text', text: instructions },
      { type: 'input_image', image_url: imageBase64, detail: 'high' },
    ] }],
    max_output_tokens: 220,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data, text: response.ok ? responsesText(data) : '' };
}

async function tryFallbackVision(imageBase64: string, instructions: string) {
  const response = await fetchWithTimeout(OPENAI_CHAT_URL, {
    model: FALLBACK_VISION_MODEL,
    messages: [{ role: 'user', content: [
      { type: 'text', text: instructions },
      { type: 'image_url', image_url: { url: imageBase64, detail: 'high' } },
    ] }],
    max_completion_tokens: 220,
    temperature: 0.3,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data, text: response.ok ? chatText(data) : '' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'method_not_allowed' }, 405);

  let userId = '';
  let imageChars = 0;
  try {
    const user = await requireUser(req);
    userId = user.id;
    const body = await req.json().catch(() => ({}));
    const imageBase64 = String(body?.imageBase64 || '').trim();
    imageChars = imageBase64.length;
    const userPrompt = String(body?.prompt || body?.message || 'Olha minha tela e me diga o que voce ve.').trim().slice(0, 800);
    if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(imageBase64)) {
      await logDiagnostic({ user_id: userId, stage: 'validate', http_status: 400, error_code: 'invalid_image', image_chars: imageChars });
      return jsonResponse({ success: false, error: 'invalid_image' }, 400);
    }
    if (imageChars > MAX_IMAGE_LENGTH) {
      await logDiagnostic({ user_id: userId, stage: 'validate', http_status: 413, error_code: 'image_too_large', image_chars: imageChars });
      return jsonResponse({ success: false, error: 'image_too_large', imageChars }, 413);
    }

    const instructions = [
      'Voce e a Emy, a IA do aplicativo Emy. Fale em portugues do Brasil.',
      'A imagem anexada e uma captura REAL e atual do computador do usuario.',
      'Analise somente o que estiver visivel na imagem. Nao invente detalhes.',
      'Responda de forma natural, objetiva e curta, em 1 a 3 frases.',
      'Nunca diga que e so uma voz, que nao recebeu imagem ou que nao consegue ver a tela enquanto esta imagem estiver anexada.',
      `Pedido do usuario: ${userPrompt}`,
    ].join('\n');

    const primary = await tryPrimaryVision(imageBase64, instructions);
    if (primary.ok && primary.text) {
      await logDiagnostic({ user_id: userId, stage: 'success', http_status: 200, image_chars: imageChars, model: PRIMARY_VISION_MODEL });
      return jsonResponse({ success: true, text: primary.text, model: PRIMARY_VISION_MODEL });
    }

    const primaryError = upstreamError(primary.data);
    await logDiagnostic({
      user_id: userId, stage: 'primary', http_status: primary.status,
      error_code: primaryError.code || (primary.ok ? 'vision_empty' : 'vision_failed'),
      detail: primaryError.message, image_chars: imageChars, model: PRIMARY_VISION_MODEL,
    });
    const fallback = await tryFallbackVision(imageBase64, instructions);
    if (fallback.ok && fallback.text) {
      await logDiagnostic({ user_id: userId, stage: 'success_fallback', http_status: 200, image_chars: imageChars, model: FALLBACK_VISION_MODEL });
      return jsonResponse({ success: true, text: fallback.text, model: FALLBACK_VISION_MODEL, fallback: true });
    }

    const fallbackError = upstreamError(fallback.data);
    await logDiagnostic({
      user_id: userId, stage: 'fallback', http_status: fallback.status,
      error_code: fallbackError.code || (fallback.ok ? 'vision_empty' : 'vision_failed'),
      detail: fallbackError.message, image_chars: imageChars, model: FALLBACK_VISION_MODEL,
    });

    return jsonResponse({
      success: false,
      error: fallback.ok ? 'vision_empty' : 'vision_failed',
      upstreamStatus: fallback.status,
      upstreamCode: fallbackError.code || '',
      upstreamMessage: fallbackError.message || '',
      primaryStatus: primary.status,
      primaryCode: primaryError.code || '',
    }, 502);
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    const message = error instanceof Error ? error.message : String(error || 'unknown');
    if (userId) {
      await logDiagnostic({ user_id: userId, stage: 'exception', http_status: name === 'AbortError' ? 504 : 500, error_code: name || 'vision_request_failed', detail: message.slice(0, 320), image_chars: imageChars });
    }
    if (name === 'AbortError') return jsonResponse({ success: false, error: 'vision_timeout' }, 504);
    if (name === 'AuthError') return jsonResponse({ success: false, error: 'Authentication required' }, 401);
    console.error('[emy-vision] failed', { name, message });
    return jsonResponse({ success: false, error: 'vision_request_failed' }, 500);
  }
});

