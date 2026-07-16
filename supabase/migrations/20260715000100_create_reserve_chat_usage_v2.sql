drop function if exists public.reserve_chat_usage(text, text, text, integer, boolean);

create or replace function public.reserve_chat_usage_v2(
  p_user_id text,
  p_request_id text,
  p_mode text default null,
  p_reserved_seconds integer default 300,
  p_chargeable boolean default true
)
returns jsonb
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_existing public.chat_usage_events%rowtype;
  v_profile public.profiles%rowtype;
  v_plan text;
  v_today date := public.emy_chat_usage_day();
  v_reserved_until timestamptz := now() + make_interval(secs => greatest(60, least(coalesce(p_reserved_seconds, 300), 900)));
  v_last_reset_day date;
  v_effective_messages integer;
  v_daily_limit integer;
  v_usage jsonb;
  v_snapshot jsonb;
begin
  if coalesce(p_chargeable, true) then
    return public.reserve_chat_usage(p_user_id, p_request_id, p_mode, p_reserved_seconds);
  end if;

  perform public.emy_assert_service_role();

  p_user_id := nullif(trim(coalesce(p_user_id, '')), '');
  p_request_id := nullif(trim(coalesce(p_request_id, '')), '');

  if p_user_id is null then
    raise exception 'p_user_id is required' using errcode = '22023';
  end if;

  if p_request_id is null then
    raise exception 'p_request_id is required' using errcode = '22023';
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
  into v_existing
  from public.chat_usage_events
  where user_id = p_user_id
    and request_id = p_request_id
  for update;

  if found then
    if v_existing.status = 'confirmed' then
      return jsonb_build_object(
        'allowed', true,
        'duplicate', true,
        'status', 'confirmed',
        'responsePayload', v_existing.response_payload,
        'usage', v_existing.usage_payload
      );
    end if;

    if v_existing.status = 'reserved' and v_existing.reserved_until >= now() then
      return jsonb_build_object(
        'allowed', false,
        'duplicate', true,
        'status', 'reserved',
        'error', 'duplicate_in_progress',
        'usage', v_existing.usage_payload
      );
    end if;

    return jsonb_build_object(
      'allowed', false,
      'duplicate', true,
      'status', v_existing.status,
      'error', coalesce(v_existing.error_code, 'request_not_retryable'),
      'usage', v_existing.usage_payload
    );
  end if;

  insert into public.profiles (
    id,
    role,
    plan,
    credits,
    messages_today,
    last_reset_at,
    metadata
  )
  values (
    p_user_id,
    'user',
    'free',
    0,
    0,
    now(),
    '{}'::jsonb
  )
  on conflict (id) do nothing;

  select *
  into v_profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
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
  v_effective_messages := case
    when v_last_reset_day = v_today then greatest(0, coalesce(v_profile.messages_today, 0))
    else 0
  end;

  v_snapshot := jsonb_build_object(
    'plan', v_plan,
    'credits', coalesce(v_profile.credits, 0),
    'effectiveCredits', coalesce(v_profile.credits, 0),
    'messagesToday', v_effective_messages,
    'activeReservedMessages', 0,
    'activeReservedCredits', 0,
    'lastResetAt', v_profile.last_reset_at,
    'usageDay', v_today
  );

  v_usage := jsonb_build_object(
    'requestId', p_request_id,
    'status', 'reserved',
    'allowed', true,
    'charged', false,
    'reason', null,
    'plan', v_plan,
    'credits', coalesce(v_profile.credits, 0),
    'messagesToday', v_effective_messages,
    'messages_today', v_effective_messages,
    'last_reset_at', v_profile.last_reset_at,
    'dailyLimit', v_daily_limit,
    'chargeType', 'none',
    'usedCredit', false,
    'creditsDelta', 0,
    'messagesDelta', 0,
    'reservedUntil', v_reserved_until,
    'usageDay', v_today
  );

  insert into public.chat_usage_events (
    user_id,
    request_id,
    status,
    charge_type,
    credits_delta,
    messages_delta,
    usage_day,
    reserved_until,
    usage_payload,
    profile_snapshot,
    error_code
  )
  values (
    p_user_id,
    p_request_id,
    'reserved',
    'none',
    0,
    0,
    v_today,
    v_reserved_until,
    v_usage,
    v_snapshot,
    null
  );

  return jsonb_build_object(
    'allowed', true,
    'duplicate', false,
    'status', 'reserved',
    'usage', v_usage
  );
end;
$$;

revoke all on function public.reserve_chat_usage_v2(text, text, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.reserve_chat_usage_v2(text, text, text, integer, boolean) to service_role;
