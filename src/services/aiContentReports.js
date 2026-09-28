import { getSupabaseClient } from '@/api/supabaseClient';

export const AI_REPORT_REASONS = [
  { id: 'inappropriate', label: 'Conteúdo inadequado' },
  { id: 'unsafe', label: 'Perigoso ou prejudicial' },
  { id: 'harassment', label: 'Ofensivo ou assédio' },
  { id: 'sexual', label: 'Conteúdo sexual' },
  { id: 'self_harm', label: 'Autolesão' },
  { id: 'misleading', label: 'Informação enganosa' },
  { id: 'other', label: 'Outro' },
];

function detectClientPlatform() {
  if (typeof window !== 'undefined' && (window.__TAURI_INTERNALS__ || window.__TAURI__)) {
    return 'windows';
  }

  const userAgent = typeof navigator !== 'undefined'
    ? String(navigator.userAgent || '').toLowerCase()
    : '';

  if (userAgent.includes('android')) return 'android';
  if (/iphone|ipad|ipod/.test(userAgent)) return 'ios';
  return 'web';
}

export async function submitAiContentReport({
  messageText,
  messageId = null,
  conversationId = null,
  mode = null,
  source = 'main_chat',
  reason,
  details = '',
  metadata = {},
}) {
  const text = String(messageText || '').trim();
  const normalizedReason = String(reason || '').trim();

  if (!text) throw new Error('report_message_missing');
  if (!AI_REPORT_REASONS.some((item) => item.id === normalizedReason)) {
    throw new Error('report_reason_invalid');
  }

  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user?.id) throw new Error('report_auth_required');

  const { error } = await supabase.from('ai_content_reports').insert({
    user_id: authData.user.id,
    conversation_id: conversationId ? String(conversationId) : null,
    message_id: messageId ? String(messageId) : null,
    message_text: text.slice(0, 12000),
    reason: normalizedReason,
    details: String(details || '').trim().slice(0, 1000) || null,
    mode: mode ? String(mode) : null,
    source: String(source || 'main_chat').slice(0, 80),
    platform: detectClientPlatform(),
    metadata: metadata && typeof metadata === 'object' ? metadata : {},
  });

  if (error) {
    const failure = new Error(error.message || 'report_submit_failed');
    failure.code = error.code || 'report_submit_failed';
    throw failure;
  }

  return { ok: true };
}
