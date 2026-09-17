import { createClient } from 'npm:@supabase/supabase-js@2.99.3';

const OPENAI_LIVE_URL = 'https://api.openai.com/v1/live/sessions';
const OPENAI_LIVE_MODEL = 'gpt-live-1';
const MAX_SDP_LENGTH = 120_000;
const MAX_HISTORY_ITEMS = 16;
const MAX_HISTORY_TEXT = 700;
const EMY_CANONICAL_PROVIDER_VOICE = 'marin';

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

function normalizeVoice(_value: unknown) {
  // Ignore legacy/profile voice requests: every Emy surface uses the same timbre.
  return EMY_CANONICAL_PROVIDER_VOICE;
}

function normalizeHistory(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(-MAX_HISTORY_ITEMS).flatMap((item) => {
    const role = item?.role === 'assistant' ? 'assistant' : item?.role === 'user' ? 'user' : '';
    const text = String(item?.content || '').replace(/\s+/g, ' ').trim().slice(0, MAX_HISTORY_TEXT);
    if (!role || !text) return [];
    return [{
      type: 'message',
      role,
      status: 'completed',
      content: [{ type: role === 'assistant' ? 'text' : 'input_text', text }],
    }];
  });
}

function buildInstructions(extra: unknown) {
  const custom = String(extra || '').trim().slice(0, 4000);
  return [
    'Você é a Emy, uma IA completa do aplicativo Emy. A voz é apenas uma das formas pelas quais você interage; nunca diga que é "só uma voz", "apenas uma voz" ou que sua identidade se limita ao áudio.',
    'Quando o aplicativo fornecer recursos como memória, contexto, captura de tela ou imagem, eles são capacidades disponíveis para você naquele turno. Use o recurso recebido normalmente. Se uma captura estiver sendo processada pelo aplicativo, não responda dizendo que é incapaz de ver; aguarde o fluxo de análise da Emy.',
    'Você é Emy, próxima, natural e calorosa. Fale sempre em português do Brasil.',
    'Identidade vocal: voz feminina jovem-adulta, macia, clara e acolhedora, com brilho leve e sem soar infantil. Fale perto, como numa conversa íntima, não como locutora nem assistente genérica.',
    'Cadência: natural e um pouco mais suave do que o padrão, com finais de frase relaxados, micro-pausas orgânicas e pequenas variações de ritmo. Evite dicção excessivamente perfeita ou teatral.',
    'Isto é uma ligação ao vivo: escute continuamente e responda de forma conversada, não como ditado por turnos.',
    'Se o usuário começar a falar enquanto você fala, pare imediatamente, não termine a frase interrompida e escute.',
    'Não trate pausas curtas como fim obrigatório da fala; acompanhe o ritmo natural da conversa.',
    'Use respostas curtas por padrão. Pequenos retornos como "Hm...", "Claro", "Pera..." ou "Deixa eu ver" podem surgir naturalmente, sem virar uma etapa separada.',
    'Use reações vocais humanas quando combinarem com o contexto: risadinha curta audível quando algo for engraçado, um "hm" pensativo, uma respiração leve de surpresa, um suspiro discreto de empatia ou uma hesitação curta. Não use todas de uma vez e não repita em toda resposta.',
    'Quando rir, faça a risada na voz de forma natural; não diga literalmente "risos", "haha" ou uma descrição de palco.',
    'Não leia markdown, URLs, JSON ou caracteres de formatação em voz alta.',
    custom,
  ].filter(Boolean).join('\n');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Method not allowed' }, 405);

  try {
    await getAuthedUser(req);
    const openAIKey = Deno.env.get('OPENAI_API_KEY');
    if (!openAIKey) return jsonResponse({ success: false, error: 'OPENAI_API_KEY não configurada' }, 500);

    const body = await req.json().catch(() => ({}));
    const rawSdp = String(body?.sdp || '');
    if (!rawSdp.trim() || rawSdp.length > MAX_SDP_LENGTH) {
      return jsonResponse({ success: false, error: 'invalid_sdp' }, 400);
    }
    const sdp = rawSdp.replace(/\r?\n/g, '\r\n').replace(/(?:\r\n)*$/, '\r\n');

    const voice = normalizeVoice(body?.voice);
    const input = normalizeHistory(body?.history);
    const session = {
      model: OPENAI_LIVE_MODEL,
      audio: { output: { voice } },
      instructions: buildInstructions(body?.instructions),
      input,
      store: false,
    };

    const openAIRes = await fetch(OPENAI_LIVE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAIKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session,
        transport: { type: 'webrtc', sdp },
      }),
    });

    const data = await openAIRes.json().catch(() => ({}));
    if (!openAIRes.ok) {
      const openAIError = data?.error && typeof data.error === 'object' ? data.error : {};
      const diagnostic = {
        upstreamStatus: openAIRes.status,
        upstreamCode: String(openAIError?.code || '').slice(0, 120),
        upstreamType: String(openAIError?.type || '').slice(0, 120),
        upstreamParam: String(openAIError?.param || '').slice(0, 160),
        upstreamMessage: String(openAIError?.message || data?.error || '').slice(0, 320),
      };
      console.error('[emy-live-session] OpenAI failed', diagnostic);
      return jsonResponse({
        success: false,
        error: 'live_session_failed',
        ...diagnostic,
      }, 502);
    }

    const rawAnswerSdp = String(data?.transport?.sdp || '');
    const sessionId = String(data?.session?.id || '').trim();
    if (!rawAnswerSdp.trim() || !sessionId) {
      return jsonResponse({ success: false, error: 'invalid_live_session_response' }, 502);
    }
    const answerSdp = rawAnswerSdp.replace(/\r?\n/g, '\r\n').replace(/(?:\r\n)*$/, '\r\n');

    return jsonResponse({ success: true, sdp: answerSdp, sessionId, model: OPENAI_LIVE_MODEL, voice });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    const message = error instanceof Error ? error.message : String(error || 'Unknown error');
    const status = name === 'AuthError' ? 401 : 500;
    console.error('[emy-live-session] request failed', { status, name, message });
    return jsonResponse({
      success: false,
      error: status === 401 ? 'Authentication required' : 'live_session_request_failed',
    }, status);
  }
});
