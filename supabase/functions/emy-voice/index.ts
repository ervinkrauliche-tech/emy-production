import { createClient } from 'npm:@supabase/supabase-js@2.99.3';

const OPENAI_SPEECH_URL = 'https://api.openai.com/v1/audio/speech';
const OPENAI_SPEECH_MODEL = 'gpt-4o-mini-tts';
const OPENAI_SPEECH_VOICE = 'nova';
const MAX_SPEECH_TEXT_LENGTH = 2800;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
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
    {
      global: {
        headers: {
          Authorization: req.headers.get('Authorization') || '',
        },
      },
    },
  );
  const { data, error } = await supabase.auth.getUser();

  if (error || !data?.user) {
    const authError = new Error(error?.message || 'Unauthorized');
    authError.name = 'AuthError';
    throw authError;
  }

  return data.user;
}

function normalizeSpeechText(value: unknown) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed' }, 405);
  }

  try {
    console.log('[emy-voice] request received');

    await getAuthedUser(req);

    const openAIKey = Deno.env.get('OPENAI_API_KEY');

    if (!openAIKey) {
      return jsonResponse(
        {
          success: false,
          error: 'OPENAI_API_KEY não configurada',
        },
        500,
      );
    }

    const body = await req.json().catch(() => ({}));
    const text = normalizeSpeechText(body?.text);
    console.log('[emy-voice] text length:', text.length);

    if (!text) {
      return jsonResponse({ success: false, error: 'Texto obrigatório' }, 400);
    }

    if (text.length > MAX_SPEECH_TEXT_LENGTH) {
      return jsonResponse(
        {
          success: false,
          error: 'Texto muito longo para voz',
          maxLength: MAX_SPEECH_TEXT_LENGTH,
        },
        400,
      );
    }

    console.log('[emy-voice] calling OpenAI');

    const openAIRes = await fetch(OPENAI_SPEECH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAIKey}`,
      },
      body: JSON.stringify({
        model: OPENAI_SPEECH_MODEL,
        voice: OPENAI_SPEECH_VOICE,
        input: text,
        response_format: 'mp3',
      }),
    });

    console.log('[emy-voice] OpenAI status:', openAIRes.status);

    if (!openAIRes.ok) {
      const errorText = await openAIRes.text().catch(() => '');

      console.error('[emy-voice] OpenAI speech failed', {
        status: openAIRes.status,
        message: errorText.slice(0, 220),
      });

      return jsonResponse(
        {
          success: false,
          error: 'voice_generation_failed',
        },
        openAIRes.status,
      );
    }

    const audio = await openAIRes.arrayBuffer();
    console.log('[emy-voice] audio bytes:', audio.byteLength);

    return new Response(audio, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : '';
    const errorMessage = error instanceof Error ? error.message : String(error || 'Unknown error');
    const status = errorName === 'AuthError' ? 401 : 500;

    console.error('[emy-voice] request failed', {
      status,
      message: errorMessage,
    });

    return jsonResponse(
      {
        success: false,
        error: status === 401 ? 'Authentication required' : 'voice_request_failed',
      },
      status,
    );
  }
});
