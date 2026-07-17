create or replace function public.protect_profile_sensitive_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_metadata_key text;
begin
  if v_request_role = 'service_role' then
    return new;
  end if;

  if v_request_role = '' and current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  if new.metadata is not null then
    for v_metadata_key in
      select key
      from jsonb_object_keys(coalesce(new.metadata, '{}'::jsonb)) as metadata_keys(key)
    loop
      if lower(v_metadata_key) in (
        'id',
        'email',
        'role',
        'plan',
        'credits',
        'messages_today',
        'messagestoday',
        'last_reset_at',
        'lastresetat',
        'subscription_status',
        'subscriptionstatus',
        'subscription_product_id',
        'subscriptionproductid',
        'subscription_expires_at',
        'subscriptionexpiresat',
        'subscription_expiry',
        'subscriptionexpiry',
        'billing_status',
        'billingstatus',
        'purchase_status',
        'purchasestatus',
        'is_admin',
        'isadmin'
      ) then
        raise exception 'profile metadata contains protected field: %', v_metadata_key
          using errcode = '42501';
      end if;
    end loop;
  end if;

  if tg_op = 'INSERT' then
    if coalesce(new.role, 'user') <> 'user'
      or coalesce(new.plan, 'free') <> 'free'
      or coalesce(new.credits, 0) <> 0
      or coalesce(new.messages_today, 0) <> 0
      or new.last_reset_at is not null
      or new.subscription_status is not null
      or new.subscription_product_id is not null
      or new.subscription_expires_at is not null
    then
      raise exception 'profile sensitive fields cannot be set by authenticated users'
        using errcode = '42501';
    end if;

    return new;
  end if;

  if old.id is distinct from new.id
    or old.email is distinct from new.email
    or old.role is distinct from new.role
    or old.plan is distinct from new.plan
    or old.credits is distinct from new.credits
    or old.messages_today is distinct from new.messages_today
    or old.last_reset_at is distinct from new.last_reset_at
    or old.subscription_status is distinct from new.subscription_status
    or old.subscription_product_id is distinct from new.subscription_product_id
    or old.subscription_expires_at is distinct from new.subscription_expires_at
  then
    raise exception 'profile sensitive fields are read-only for authenticated users'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_protect_sensitive_fields on public.profiles;
create trigger profiles_protect_sensitive_fields
before insert or update on public.profiles
for each row execute function public.protect_profile_sensitive_fields();

revoke update on public.profiles from public, anon, authenticated;
grant update (
  full_name,
  name,
  avatar_url,
  metadata,
  deletion_requested,
  deletion_requested_at
) on public.profiles to authenticated;

grant update on public.profiles to service_role;

revoke all on function public.protect_profile_sensitive_fields() from public, anon, authenticated;
grant execute on function public.protect_profile_sensitive_fields() to service_role;
