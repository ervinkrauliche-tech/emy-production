create or replace function public.reserve_chat_usage(
  p_user_id text,
  p_request_id text,
  p_mode text default null,
  p_reserved_seconds integer default 300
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
  v_active_messages integer := 0;
  v_active_credits integer := 0;
  v_effective_credits integer;
  v_daily_limit integer;
  v_charge_type text := 'none';
  v_credits_delta integer := 0;
  v_messages_delta integer := 1;
  v_status text := 'reserved';
  v_error_code text := null;
  v_usage jsonb;
  v_snapshot jsonb;
  v_inserted public.chat_usage_events%rowtype;
begin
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

    if v_existing.status = 'rejected' then
      return jsonb_build_object(
        'allowed', false,
        'duplicate', true,
        'status', 'rejected',
        'error', 'limit_reached',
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

  select
    coalesce(sum(messages_delta) filter (where charge_type in ('daily_message', 'credit', 'included')), 0),
    coalesce(sum(-credits_delta) filter (where charge_type = 'credit'), 0)
  into v_active_messages, v_active_credits
  from public.chat_usage_events
  where user_id = p_user_id
    and status = 'reserved'
    and reserved_until >= now()
    and usage_day = v_today;

  v_effective_credits := greatest(0, coalesce(v_profile.credits, 0) - coalesce(v_active_credits, 0));

  if v_plan = 'deluxe' then
    v_charge_type := 'included';
  elsif v_plan = 'premium' then
    if v_effective_credits > 0 then
      v_charge_type := 'credit';
      v_credits_delta := -1;
    else
      v_status := 'rejected';
      v_error_code := 'limit_reached';
      v_messages_delta := 0;
    end if;
  else
    if (v_effective_messages + coalesce(v_active_messages, 0)) < 10 then
      v_charge_type := 'daily_message';
    elsif v_effective_credits > 0 then
      v_charge_type := 'credit';
      v_credits_delta := -1;
    else
      v_status := 'rejected';
      v_error_code := 'limit_reached';
      v_messages_delta := 0;
    end if;
  end if;

  v_snapshot := jsonb_build_object(
    'plan', v_plan,
    'credits', coalesce(v_profile.credits, 0),
    'effectiveCredits', v_effective_credits,
    'messagesToday', v_effective_messages,
    'activeReservedMessages', coalesce(v_active_messages, 0),
    'activeReservedCredits', coalesce(v_active_credits, 0),
    'lastResetAt', v_profile.last_reset_at,
    'usageDay', v_today
  );

  v_usage := jsonb_build_object(
    'requestId', p_request_id,
    'status', v_status,
    'allowed', v_status = 'reserved',
    'reason', v_error_code,
    'plan', v_plan,
    'credits', v_effective_credits,
    'messagesToday', v_effective_messages,
    'messages_today', v_effective_messages,
    'last_reset_at', v_profile.last_reset_at,
    'dailyLimit', v_daily_limit,
    'chargeType', v_charge_type,
    'usedCredit', v_charge_type = 'credit',
    'creditsDelta', v_credits_delta,
    'messagesDelta', v_messages_delta,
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
    v_status,
    v_charge_type,
    v_credits_delta,
    v_messages_delta,
    v_today,
    case when v_status = 'reserved' then v_reserved_until else null end,
    v_usage,
    v_snapshot,
    v_error_code
  )
  on conflict (user_id, request_id) do nothing
  returning * into v_inserted;

  if not found then
    select *
    into v_existing
    from public.chat_usage_events
    where user_id = p_user_id
      and request_id = p_request_id;

    return jsonb_build_object(
      'allowed', v_existing.status = 'confirmed',
      'duplicate', true,
      'status', v_existing.status,
      'error', case
        when v_existing.status = 'confirmed' then null
        when v_existing.status = 'rejected' then 'limit_reached'
        when v_existing.status = 'reserved' then 'duplicate_in_progress'
        else coalesce(v_existing.error_code, 'request_not_retryable')
      end,
      'responsePayload', v_existing.response_payload,
      'usage', v_existing.usage_payload
    );
  end if;

  if v_status = 'rejected' then
    return jsonb_build_object(
      'allowed', false,
      'duplicate', false,
      'status', 'rejected',
      'error', 'limit_reached',
      'usage', v_usage
    );
  end if;

  return jsonb_build_object(
    'allowed', true,
    'duplicate', false,
    'status', 'reserved',
    'usage', v_usage
  );
end;
$$;
