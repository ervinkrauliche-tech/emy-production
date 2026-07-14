create or replace function public.emy_assert_service_role()
returns void
language plpgsql
stable
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.emy_chat_daily_limit(plan_value text)
returns integer
language sql
immutable
as $$
  select case
    when plan_value = 'free' then 10
    when plan_value = 'premium' then 200
    else null
  end;
$$;

create or replace function public.emy_chat_usage_day()
returns date
language sql
stable
as $$
  select (timezone('America/Sao_Paulo', now()))::date;
$$;
