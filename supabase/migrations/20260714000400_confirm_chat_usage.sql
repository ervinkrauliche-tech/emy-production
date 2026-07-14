create or replace function public.confirm_chat_usage(
  p_user_id text,
  p_request_id text,
  p_response_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_profile public.profiles%rowtype;
  v_event public.chat_usage_events%rowtype;
  v_today date := public.emy_chat_usage_day();
  v_last_reset_day date;
  v_base_messages integer;
  v_next_messages integer;
  v_next_credits integer;
  v_plan text;
  v_daily_limit integer;
  v_last_reset_at timestamptz;
  v_usage jsonb;
begin
  perform public.emy_assert_service_role();

  p_user_id := nullif(trim(coalesce(p_user_id, '')), '');
  p_request_id := nullif(trim(coalesce(p_request_id, '')), '');

  if p_user_id is null or p_request_id is null then
    raise exception 'p_user_id and p_request_id are required' using errcode = '22023';
  end if;

  update public.chat_usage_events
  set status = 'expired',
      error_code = coalesce(error_code, 'reservation_expired'),
      expired_at = now(),
      updated_at = now()
  where user_id = p_user_id
    and status = 'reserved'
    and reserved_until < now();

  select *
  into v_profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  select *
  into v_event
  from public.chat_usage_events
  where user_id = p_user_id
    and request_id = p_request_id
  for update;

  if not found then
    raise exception 'usage reservation not found' using errcode = 'P0002';
  end if;

  if v_event.status = 'confirmed' then
    return jsonb_build_object(
      'status', 'confirmed',
      'duplicate', true,
      'responsePayload', v_event.response_payload,
      'usage', v_event.usage_payload
    );
  end if;

  if v_event.status <> 'reserved' then
    return jsonb_build_object(
      'status', v_event.status,
      'error', coalesce(v_event.error_code, 'request_not_confirmable'),
      'usage', v_event.usage_payload
    );
  end if;

  v_plan := case
    when v_profile.plan in ('free', 'premium', 'deluxe') then v_profile.plan
    else 'free'
  end;
  v_daily_limit := public.emy_chat_daily_limit(v_plan);
  v_last_reset_day := case
    when v_profile.last_reset_at is null then null
    else (timezone('America/Sao_Paulo', v_profile.last_reset_at))::date
  end;
  v_base_messages := case
    when v_last_reset_day = v_today then greatest(0, coalesce(v_profile.messages_today, 0))
    else 0
  end;
  v_last_reset_at := case
    when v_last_reset_day = v_today then v_profile.last_reset_at
    else now()
  end;
  v_next_messages := greatest(0, v_base_messages + coalesce(v_event.messages_delta, 0));
  v_next_credits := coalesce(v_profile.credits, 0) + coalesce(v_event.credits_delta, 0);

  if v_next_credits < 0 then
    update public.chat_usage_events
    set status = 'failed',
        error_code = 'insufficient_credits_at_confirm',
        failed_at = now(),
        updated_at = now()
    where id = v_event.id;

    return jsonb_build_object(
      'status', 'failed',
      'error', 'insufficient_credits_at_confirm'
    );
  end if;

  update public.profiles
  set messages_today = v_next_messages,
      credits = v_next_credits,
      last_reset_at = v_last_reset_at
  where id = p_user_id;

  v_usage := jsonb_build_object(
    'requestId', p_request_id,
    'status', 'confirmed',
    'allowed', true,
    'charged', v_event.charge_type <> 'none',
    'plan', v_plan,
    'credits', v_next_credits,
    'messagesToday', v_next_messages,
    'messages_today', v_next_messages,
    'last_reset_at', v_last_reset_at,
    'dailyLimit', v_daily_limit,
    'chargeType', v_event.charge_type,
    'usedCredit', v_event.charge_type = 'credit',
    'creditsDelta', v_event.credits_delta,
    'messagesDelta', v_event.messages_delta,
    'usageDay', v_today
  );

  update public.chat_usage_events
  set status = 'confirmed',
      response_payload = coalesce(p_response_payload, '{}'::jsonb),
      usage_payload = v_usage,
      confirmed_at = now(),
      updated_at = now()
  where id = v_event.id;

  return jsonb_build_object(
    'status', 'confirmed',
    'duplicate', false,
    'responsePayload', coalesce(p_response_payload, '{}'::jsonb),
    'usage', v_usage
  );
end;
$$;
