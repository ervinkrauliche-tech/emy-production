import { createClient } from 'npm:@supabase/supabase-js@2.99.3';

const OPENAI_SPEECH_URL = 'https://api.openai.com/v1/audio/speech';
const OPENAI_SPEECH_MODEL = 'gpt-4o-mini-tts';
const OPENAI_SPEECH_VOICE = 'nova';
const MAX_SPEECH_TEXT_LENGTH = 4096;
const MAX_SPEECH_INSTRUCTIONS_LENGTH = 900;
const OPENAI_SPEECH_VOICES = new Set([
  'alloy',
  'ash',
  'ballad',
  'coral',
  'echo',
  'fable',
  'onyx',
  'nova',
  'sage',
  'shimmer',
  'verse',
  'marin',
  'cedar',
]);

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

function normalizeSpeechVoice(value: unknown) {
  const normalized = String(value || '').trim().toLowerCase();
  return OPENAI_SPEECH_VOICES.has(normalized) ? normalized : OPENAI_SPEECH_VOICE;
}

function normalizeSpeechSpeed(value: unknown) {
  if (value == null || value === '') return null;

  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return null;

  return Math.max(0.25, Math.min(4, numericValue));
}

function normalizeSpeechInstructions(value: unknown) {
  const instructions = normalizeSpeechText(value);
  if (!instructions) return '';

  return instructions.slice(0, MAX_SPEECH_INSTRUCTIONS_LENGTH);
}

function isVoiceDebugEnabled() {
  const flag = String(Deno.env.get('EMY_VOICE_DEBUG') || '').trim().toLowerCase();
  const environment = String(Deno.env.get('ENVIRONMENT') || '').trim().toLowerCase();

  return ['1', 'true', 'yes', 'on'].includes(flag) || ['dev', 'development', 'local'].includes(environment);
}

function debugLog(message: string, data?: Record<string, unknown>) {
  if (!isVoiceDebugEnabled()) return;
  if (data) {
    console.log(message, data);
    return;
  }
  console.log(message);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed' }, 405);
  }

  try {
    debugLog('[emy-voice] request received');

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
    const voice = normalizeSpeechVoice(body?.voice);
    const speed = normalizeSpeechSpeed(body?.speed);
    const instructions = normalizeSpeechInstructions(body?.instructions);

    debugLog('[emy-voice] voice request normalized', {
      textLength: text.length,
      voice,
      speed,
      hasInstructions: Boolean(instructions),
      enhancedVoice: Boolean(body?.enhancedVoice),
      emotion: String(body?.emotion || '').slice(0, 40),
      voiceProfile: String(body?.voiceProfile || '').slice(0, 80),
    });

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

    debugLog('[emy-voice] calling OpenAI');

    const speechPayload: Record<string, unknown> = {
      model: OPENAI_SPEECH_MODEL,
      voice,
      input: text,
      response_format: 'mp3',
    };

    if (instructions) {
      speechPayload.instructions = instructions;
    }

    if (speed != null) {
      speechPayload.speed = speed;
    }

    const openAIRes = await fetch(OPENAI_SPEECH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAIKey}`,
      },
      body: JSON.stringify(speechPayload),
    });

    debugLog('[emy-voice] OpenAI status', { status: openAIRes.status });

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
    debugLog('[emy-voice] audio bytes', { byteLength: audio.byteLength });

    return new Response(audio, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
        'X-Emy-Voice-Provider': 'openai',
        'X-Emy-Voice-Model': OPENAI_SPEECH_MODEL,
        'X-Emy-Voice': voice,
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
