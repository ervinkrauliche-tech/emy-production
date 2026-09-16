-- Memory v2 is additive: no legacy rows are copied, updated or deleted.
-- Deploy this migration before the matching Edge Function and frontend.
begin;
create table public.emy_memory_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'fact' check (kind in ('preference','fact','episode')),
  content text not null check (char_length(btrim(content)) between 3 and 1600),
  scope text not null default 'user' check (scope in ('user','conversation','person','project')),
  scope_id text not null default '' check (char_length(scope_id) <= 160),
  modes text[] not null default array['insight','mind','sparks']::text[]
    check (cardinality(modes) between 1 and 3 and modes <@ array['sparks','mind','insight']::text[]),
  status text not null default 'active' check (status in ('active','archived')),
  source text not null default 'manual' check (source in ('manual','chat_command','learning')),
  source_ref text check (char_length(source_ref) <= 160),
  source_excerpt text check (char_length(source_excerpt) <= 1600),
  fingerprint text not null default '', revision integer not null default 1 check (revision > 0),
  expires_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((scope = 'user' and scope_id = '') or (scope <> 'user' and char_length(btrim(scope_id)) > 0)),
  unique (user_id, fingerprint), unique (user_id, id)
);
create index emy_memory_items_lookup on public.emy_memory_items (user_id, status, updated_at desc);
create index emy_memory_items_scope on public.emy_memory_items (user_id, scope, scope_id);
create table public.emy_learning_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'preference' check (kind = 'preference'),
  content text not null check (char_length(btrim(content)) between 3 and 1600),
  scope text not null default 'user' check (scope in ('user','conversation','person','project')),
  scope_id text not null default '' check (char_length(scope_id) <= 160),
  modes text[] not null check (cardinality(modes) between 1 and 3 and modes <@ array['sparks','mind','insight']::text[]),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  skill_id text not null check (skill_id in ('sparks-compose','sparks-refine','mind-listen','insight-evidence')),
  source_ref text check (char_length(source_ref) <= 160),
  source_excerpt text not null check (char_length(source_excerpt) between 3 and 1600),
  fingerprint text not null default '', revision integer not null default 1 check (revision > 0),
  memory_id uuid, expires_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((scope = 'user' and scope_id = '') or (scope <> 'user' and char_length(btrim(scope_id)) > 0)),
  unique (user_id, fingerprint),
  foreign key (user_id, memory_id) references public.emy_memory_items(user_id, id) on delete cascade
);
create index emy_learning_events_lookup on public.emy_learning_events (user_id, status, created_at desc);
create or replace function public.emy_memory_v2_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.content := btrim(new.content);
  new.modes := array(select distinct m from unnest(new.modes) m order by m);
  new.fingerprint := encode(sha256(convert_to(new.kind || '|' || new.scope || '|' || new.scope_id || '|' || array_to_string(new.modes, ',') || '|' || new.content, 'UTF8')), 'hex');
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id or new.id is distinct from old.id then
      raise exception 'Memory ownership cannot be changed' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    new.revision := old.revision + 1;
  else
    new.created_at := now(); new.revision := 1;
  end if;
  return new;
end;
$$;
create trigger emy_memory_items_touch before insert or update on public.emy_memory_items
for each row execute function public.emy_memory_v2_touch();
create trigger emy_learning_events_touch before insert or update on public.emy_learning_events
for each row execute function public.emy_memory_v2_touch();
alter table public.emy_memory_items enable row level security;
alter table public.emy_learning_events enable row level security;
revoke all on public.emy_memory_items, public.emy_learning_events from anon, authenticated;
grant select, insert, delete on public.emy_memory_items to authenticated;
grant update (content, kind, scope, scope_id, modes, status, expires_at) on public.emy_memory_items to authenticated;
grant select, delete on public.emy_learning_events to authenticated;
grant update (status) on public.emy_learning_events to authenticated;
grant all on public.emy_memory_items, public.emy_learning_events to service_role;
create policy emy_memory_v2_select on public.emy_memory_items for select to authenticated using ((select auth.uid()) = user_id);
create policy emy_memory_v2_insert on public.emy_memory_items for insert to authenticated with check ((select auth.uid()) = user_id and source = 'manual');
create policy emy_memory_v2_update on public.emy_memory_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy emy_memory_v2_delete on public.emy_memory_items for delete to authenticated using ((select auth.uid()) = user_id);
create policy emy_learning_select on public.emy_learning_events for select to authenticated using ((select auth.uid()) = user_id);
create policy emy_learning_reject on public.emy_learning_events for update to authenticated
using ((select auth.uid()) = user_id and status = 'pending') with check ((select auth.uid()) = user_id and status = 'rejected');
create policy emy_learning_delete on public.emy_learning_events for delete to authenticated using ((select auth.uid()) = user_id);

-- Approval is atomic, owner-bound and retry-safe. Clients cannot set accepted directly.
create or replace function public.emy_approve_learning(p_user_id uuid, p_event_id uuid, p_expected_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_event public.emy_learning_events%rowtype;
  v_memory public.emy_memory_items%rowtype;
begin
  if p_user_id is null or not (coalesce(auth.role() = 'service_role', false) or coalesce(auth.uid() = p_user_id, false)) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into v_event from public.emy_learning_events
    where id = p_event_id and user_id = p_user_id for update;
  if not found then raise exception 'Learning event not found' using errcode = 'P0002'; end if;
  if v_event.status = 'accepted' then
    select * into v_memory from public.emy_memory_items where id = v_event.memory_id and user_id = p_user_id;
    return jsonb_build_object('success', true, 'memory', to_jsonb(v_memory));
  end if;
  if p_expected_revision is null or p_expected_revision < 1 or v_event.revision <> p_expected_revision then
    raise exception 'Learning event changed; reload before approval' using errcode = '40001';
  end if;
  if v_event.status <> 'pending' or (v_event.expires_at is not null and v_event.expires_at <= now()) then
    raise exception 'Learning event is not pending or has expired' using errcode = '22023';
  end if;
  insert into public.emy_memory_items (user_id, kind, content, scope, scope_id, modes, source, source_ref, source_excerpt)
    values (p_user_id, 'preference', v_event.content, v_event.scope, v_event.scope_id, v_event.modes, 'learning', v_event.source_ref, v_event.source_excerpt)
    on conflict (user_id, fingerprint) do update set status = 'active'
    returning * into v_memory;
  update public.emy_learning_events set status = 'accepted', memory_id = v_memory.id
    where id = v_event.id and user_id = p_user_id;
  return jsonb_build_object('success', true, 'memory', to_jsonb(v_memory));
end;
$$;
revoke all on function public.emy_approve_learning(uuid, uuid, integer) from public, anon;
grant execute on function public.emy_approve_learning(uuid, uuid, integer) to authenticated, service_role;
-- Removing a memory also removes its pending/accepted derivative with the same identity.
create or replace function public.emy_memory_v2_forget() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.emy_learning_events where user_id = old.user_id
    and (memory_id = old.id or fingerprint = old.fingerprint);
  return old;
end;
$$;
create trigger emy_memory_items_forget before delete on public.emy_memory_items
for each row execute function public.emy_memory_v2_forget();
revoke all on function public.emy_memory_v2_touch() from public, anon, authenticated;
revoke all on function public.emy_memory_v2_forget() from public, anon, authenticated;
commit;
