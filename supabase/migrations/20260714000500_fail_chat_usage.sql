create or replace function public.fail_chat_usage(
  p_user_id text,
  p_request_id text,
  p_error_code text default 'generation_failed'
)
returns jsonb
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_event public.chat_usage_events%rowtype;
  v_usage jsonb;
begin
  perform public.emy_assert_service_role();

  p_user_id := nullif(trim(coalesce(p_user_id, '')), '');
  p_request_id := nullif(trim(coalesce(p_request_id, '')), '');

  if p_user_id is null or p_request_id is null then
    raise exception 'p_user_id and p_request_id are required' using errcode = '22023';
  end if;

  select *
  into v_event
  from public.chat_usage_events
  where user_id = p_user_id
    and request_id = p_request_id
  for update;

  if not found then
    return jsonb_build_object('status', 'missing', 'error', 'usage_reservation_not_found');
  end if;

  if v_event.status = 'reserved' then
    v_usage := coalesce(v_event.usage_payload, '{}'::jsonb)
      || jsonb_build_object(
        'status', 'failed',
        'allowed', false,
        'reason', coalesce(nullif(trim(p_error_code), ''), 'generation_failed')
      );

    update public.chat_usage_events
    set status = 'failed',
        error_code = coalesce(nullif(trim(p_error_code), ''), 'generation_failed'),
        usage_payload = v_usage,
        failed_at = now(),
        updated_at = now()
    where id = v_event.id;

    return jsonb_build_object('status', 'failed', 'usage', v_usage);
  end if;

  return jsonb_build_object(
    'status', v_event.status,
    'usage', v_event.usage_payload,
    'responsePayload', v_event.response_payload
  );
end;
$$;
