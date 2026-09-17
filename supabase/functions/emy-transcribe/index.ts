import { createClient } from 'npm:@supabase/supabase-js@2.99.3';

const OPENAI_TRANSCRIPT_URL = 'https://api.openai.com/v1/audio/transcriptions';
const OPENAI_TRANSCRIPT_MODEL = 'gpt-transcribe';
const MAX_AUDIO_BASE64_LENGTH = 8_000_000;
const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm',
  'audio/webm;codecs=opus',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/mp4',
]);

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

function getRequiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

async function getAuthedUser(req: Request) {
  const supabase = createClient(
    getRequiredEnv('SUPABASE_URL'),
    getRequiredEnv('SUPABASE_ANON_KEY'),
    { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } },
  );
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    const authError = new Error(error?.message || 'Unauthorized');
    authError.name = 'AuthError';
    throw authError;
  }
  return data.user;
}

function decodeBase64(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function normalizeMimeType(value: unknown) {
  const type = String(value || '').trim().toLowerCase();
  return ALLOWED_AUDIO_TYPES.has(type) ? type : '';
}

function fileExtensionForMimeType(type: string) {
  if (type.includes('webm')) return 'webm';
  if (type.includes('ogg')) return 'ogg';
  if (type.includes('wav')) return 'wav';
  if (type.includes('mpeg')) return 'mp3';
  if (type.includes('mp4')) return 'm4a';
  return 'webm';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Method not allowed' }, 405);

  try {
    await getAuthedUser(req);
    const openAIKey = Deno.env.get('OPENAI_API_KEY');
    if (!openAIKey) return jsonResponse({ success: false, error: 'OPENAI_API_KEY não configurada' }, 500);

    const body = await req.json().catch(() => ({}));
    const audioBase64 = String(body?.audioBase64 || '');
    const mimeType = normalizeMimeType(body?.mimeType);

    if (!audioBase64 || !mimeType) {
      return jsonResponse({ success: false, error: 'invalid_audio_payload' }, 400);
    }
    if (audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
      return jsonResponse({ success: false, error: 'audio_too_large' }, 413);
    }

    const audioBytes = decodeBase64(audioBase64);
    if (!audioBytes.byteLength) {
      return jsonResponse({ success: false, error: 'empty_audio' }, 400);
    }

    const form = new FormData();
    const extension = fileExtensionForMimeType(mimeType);
    form.append('file', new Blob([audioBytes], { type: mimeType }), `emy.${extension}`);
    form.append('model', OPENAI_TRANSCRIPT_MODEL);
    form.append('language', 'pt');
    form.append('response_format', 'json');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    let response: Response;

    try {
      response = await fetch(OPENAI_TRANSCRIPT_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${openAIKey}` },
        body: form,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const details = await response.text().catch(() => '');
      console.error('[emy-transcribe] OpenAI failed', {
        status: response.status,
        details: details.slice(0, 300),
      });
      return jsonResponse({ success: false, error: 'transcription_failed' }, 502);
    }

    const data = await response.json().catch(() => ({}));
    const text = String(data?.text || '').trim();
    if (!text) return jsonResponse({ success: false, error: 'transcription_empty' }, 502);

    return jsonResponse({ success: true, text });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    const message = error instanceof Error ? error.message : String(error || 'Unknown error');
    const status = name === 'AuthError' ? 401 : 500;
    console.error('[emy-transcribe] request failed', { status, name, message });
    return jsonResponse({
      success: false,
      error: status === 401 ? 'Authentication required' : 'transcription_request_failed',
    }, status);
  }
});
