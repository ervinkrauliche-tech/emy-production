import { createClient } from 'npm:@supabase/supabase-js@2.99.3';

const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const ORCHESTRATOR_MODEL = 'gpt-5.6-luna';
const MAX_IMAGE_CHARS = 950_000;
const REQUEST_TIMEOUT_MS = 30_000;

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
async function logDiagnostic(values: Record<string, unknown>) {
  try { await serviceClient().from('emy_vision_diagnostics').insert(values); } catch {}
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

function normalizeHistory(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(-10).flatMap((item) => {
    const role = item?.role === 'assistant' ? 'assistant' : item?.role === 'user' ? 'user' : '';
    const text = String(item?.content || item?.message || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
    return role && text ? [{ role, content: text }] : [];
  });
}

function outputText(data: any) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) return data.output_text.trim();
  for (const item of Array.isArray(data?.output) ? data.output : []) {
    for (const part of Array.isArray(item?.content) ? item.content : []) {
      if (part?.type === 'output_text' && String(part?.text || '').trim()) return String(part.text).trim();
    }
  }
  return '';
}
function collectSources(data: any) {
  const seen = new Set<string>();
  const sources: Array<{ title: string; url: string }> = [];
  for (const item of Array.isArray(data?.output) ? data.output : []) {
    for (const part of Array.isArray(item?.content) ? item.content : []) {
      for (const annotation of Array.isArray(part?.annotations) ? part.annotations : []) {
        const url = String(annotation?.url || annotation?.url_citation?.url || '').trim();
        if (!url || seen.has(url)) continue;
        seen.add(url);
        sources.push({
          title: String(annotation?.title || annotation?.url_citation?.title || '').trim().slice(0, 180),
          url: url.slice(0, 1200),
        });
      }
    }
  }
  return sources.slice(0, 8);
}

function buildInstructions({ hasImage, forceResearch }: { hasImage: boolean; forceResearch: boolean }) {
  return [
    'Você é a Emy, a mesma IA do aplicativo Emy. Fale sempre em português do Brasil.',
    'Responda de modo natural, próximo e objetivo, preservando a personalidade da Emy.',
    'Nunca diga que é apenas uma voz ou que é uma IA separada do aplicativo.',
    hasImage ? 'Há uma captura REAL e atual da tela do usuário anexada neste turno. Analise o que realmente estiver visível.' : '',
    forceResearch ? 'O usuário pediu informação que precisa de pesquisa atual. Use a ferramenta de pesquisa na web antes de responder.' : '',
    'Quando usar pesquisa, sintetize o resultado em linguagem natural; não descreva etapas internas nem diga nomes de ferramentas.',
    'Não invente informações que não estejam na imagem, na conversa ou nos resultados obtidos.',
    'No mascote, prefira até 3 frases curtas, salvo quando uma explicação um pouco maior for realmente necessária.',
  ].filter(Boolean).join('\n');
}
async function callResponses(body: Record<string, unknown>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${requiredEnv('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'method_not_allowed' }, 405);

  try {
    const user = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const message = String(body?.message || body?.prompt || '').trim().slice(0, 3000);
    const imageBase64 = String(body?.imageBase64 || '').trim();
    const forceResearch = body?.forceResearch === true || body?.capability === 'research';
    const hasImage = /^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(imageBase64);

    await logDiagnostic({ user_id: user.id, stage: 'orchestrator_receive', http_status: 0, image_chars: imageBase64.length, model: ORCHESTRATOR_MODEL, error_code: hasImage ? 'image_received' : forceResearch ? 'research_received' : 'text_received' });

    if (!message && !hasImage) return jsonResponse({ success: false, error: 'empty_request' }, 400);
    if (imageBase64 && !hasImage) return jsonResponse({ success: false, error: 'invalid_image' }, 400);
    if (imageBase64.length > MAX_IMAGE_CHARS) return jsonResponse({ success: false, error: 'image_too_large' }, 413);
    const content: Array<Record<string, unknown>> = [];
    if (message) content.push({ type: 'input_text', text: message });
    if (hasImage) content.push({ type: 'input_image', image_url: imageBase64, detail: 'high' });

    const input = [
      ...normalizeHistory(body?.history || body?.conversationHistory),
      { role: 'user', content },
    ];

    const requestBody: Record<string, unknown> = {
      model: ORCHESTRATOR_MODEL,
      instructions: buildInstructions({ hasImage, forceResearch }),
      input,
      max_output_tokens: 500,
      store: false,
    };

    if (forceResearch) {
      requestBody.tools = [{ type: 'web_search' }];
      requestBody.tool_choice = 'required';
    }

    const { response, data } = await callResponses(requestBody);
    if (!response.ok) {
      const upstream = data?.error && typeof data.error === 'object' ? data.error : {};
      await logDiagnostic({ user_id: user.id, stage: 'orchestrator_upstream', http_status: response.status, image_chars: imageBase64.length, model: ORCHESTRATOR_MODEL, error_code: String(upstream?.code || upstream?.type || 'orchestrator_failed').slice(0, 120), detail: String(upstream?.message || '').slice(0, 320) });
      return jsonResponse({
        success: false,
        error: 'orchestrator_failed',
        upstreamStatus: response.status,
        upstreamCode: String(upstream?.code || upstream?.type || '').slice(0, 120),
        upstreamMessage: String(upstream?.message || '').slice(0, 320),
      }, 502);
    }

    const text = outputText(data);
    if (!text) {
      await logDiagnostic({ user_id: user.id, stage: 'orchestrator_empty', http_status: 502, image_chars: imageBase64.length, model: ORCHESTRATOR_MODEL, error_code: 'orchestrator_empty' });
      return jsonResponse({ success: false, error: 'orchestrator_empty' }, 502);
    }
    await logDiagnostic({ user_id: user.id, stage: 'orchestrator_success', http_status: 200, image_chars: imageBase64.length, model: ORCHESTRATOR_MODEL, error_code: hasImage ? 'vision_ok' : forceResearch ? 'research_ok' : 'chat_ok' });

    return jsonResponse({
      success: true,
      text,
      message: text,
      reply: text,
      resolvedMode: 'mind',
      capability: forceResearch ? 'research' : hasImage ? 'vision' : 'chat',
      sources: collectSources(data),
      model: ORCHESTRATOR_MODEL,
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'AbortError') return jsonResponse({ success: false, error: 'orchestrator_timeout' }, 504);
    if (name === 'AuthError') return jsonResponse({ success: false, error: 'Authentication required' }, 401);
    console.error('[emy-orchestrator] failed', { name, message: error instanceof Error ? error.message : String(error) });
    return jsonResponse({ success: false, error: 'orchestrator_request_failed' }, 500);
  }
});
