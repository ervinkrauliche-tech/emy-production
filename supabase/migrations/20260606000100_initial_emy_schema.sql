create extension if not exists "pgcrypto";

-- User ids are text during the transition so rows can be written by the
-- the legacy auth bridge now and by Supabase Auth UUIDs later.

create table if not exists public.profiles (
  id text primary key,
  email text,
  role text not null default 'user' check (role in ('admin', 'user')),
  plan text not null default 'free' check (plan in ('free', 'premium', 'deluxe')),
  credits integer not null default 0 check (credits >= 0),
  messages_today integer not null default 0 check (messages_today >= 0),
  last_reset_at timestamptz,
  full_name text,
  name text,
  avatar_url text,
  subscription_status text check (
    subscription_status is null or subscription_status in ('active', 'expired', 'cancelled')
  ),
  subscription_product_id text,
  subscription_expires_at timestamptz,
  deletion_requested boolean not null default false,
  deletion_requested_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  title text not null default 'Nova conversa',
  messages jsonb not null default '[]'::jsonb,
  last_message_preview text,
  mode text check (mode is null or mode in ('sparks', 'insight', 'mind')),
  archived boolean not null default false,
  archived_at timestamptz,
  pinned boolean not null default false,
  title_manually_edited boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  icon_emoji text,
  icon_color text not null default '#A78BFA',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  position integer,
  created_at timestamptz not null default now(),
  unique (project_id, conversation_id)
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  text text not null,
  label text,
  source text not null default 'emy_memory',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  event_type text not null,
  mode text check (mode is null or mode in ('sparks', 'insight', 'mind')),
  messages_today integer,
  credits_delta integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  purchase_type text not null check (purchase_type in ('credits', 'subscription', 'consume')),
  product_id text,
  provider text,
  provider_transaction_id text,
  status text not null default 'pending' check (
    status in ('pending', 'completed', 'failed', 'cancelled', 'refunded')
  ),
  amount_cents integer,
  currency text,
  credits_delta integer not null default 0,
  plan text check (plan is null or plan in ('free', 'premium', 'deluxe')),
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);

create index if not exists projects_user_created_idx
  on public.projects (user_id, created_at desc);

create index if not exists project_conversations_project_idx
  on public.project_conversations (project_id);

create index if not exists project_conversations_conversation_idx
  on public.project_conversations (conversation_id);

create index if not exists memories_user_created_idx
  on public.memories (user_id, created_at desc);

create index if not exists usage_events_user_created_idx
  on public.usage_events (user_id, created_at desc);

create index if not exists purchases_user_created_idx
  on public.purchases (user_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

drop trigger if exists memories_set_updated_at on public.memories;
create trigger memories_set_updated_at
before update on public.memories
for each row execute function public.set_updated_at();

drop trigger if exists purchases_set_updated_at on public.purchases;
create trigger purchases_set_updated_at
before update on public.purchases
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.projects enable row level security;
alter table public.project_conversations enable row level security;
alter table public.memories enable row level security;
alter table public.usage_events enable row level security;
alter table public.purchases enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (auth.uid()::text = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (auth.uid()::text = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (auth.uid()::text = id)
with check (auth.uid()::text = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
on public.profiles for delete
to authenticated
using (auth.uid()::text = id);

drop policy if exists "conversations_select_own" on public.conversations;
create policy "conversations_select_own"
on public.conversations for select
to authenticated
using (auth.uid()::text = user_id);

drop policy if exists "conversations_insert_own" on public.conversations;
create policy "conversations_insert_own"
on public.conversations for insert
to authenticated
with check (auth.uid()::text = user_id);

drop policy if exists "conversations_update_own" on public.conversations;
create policy "conversations_update_own"
on public.conversations for update
to authenticated
using (auth.uid()::text = user_id)
with check (auth.uid()::text = user_id);

drop policy if exists "conversations_delete_own" on public.conversations;
create policy "conversations_delete_own"
on public.conversations for delete
to authenticated
using (auth.uid()::text = user_id);

drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
on public.projects for select
to authenticated
using (auth.uid()::text = user_id);

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
on public.projects for insert
to authenticated
with check (auth.uid()::text = user_id);

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
on public.projects for update
to authenticated
using (auth.uid()::text = user_id)
with check (auth.uid()::text = user_id);

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
on public.projects for delete
to authenticated
using (auth.uid()::text = user_id);

drop policy if exists "project_conversations_select_own" on public.project_conversations;
create policy "project_conversations_select_own"
on public.project_conversations for select
to authenticated
using (
  exists (
    select 1
    from public.projects p
    where p.id = project_id and p.user_id = auth.uid()::text
  )
);

drop policy if exists "project_conversations_insert_own" on public.project_conversations;
create policy "project_conversations_insert_own"
on public.project_conversations for insert
to authenticated
with check (
  exists (
    select 1
    from public.projects p
    where p.id = project_id and p.user_id = auth.uid()::text
  )
  and exists (
    select 1
    from public.conversations c
    where c.id = conversation_id and c.user_id = auth.uid()::text
  )
);

drop policy if exists "project_conversations_update_own" on public.project_conversations;
create policy "project_conversations_update_own"
on public.project_conversations for update
to authenticated
using (
  exists (
    select 1
    from public.projects p
    where p.id = project_id and p.user_id = auth.uid()::text
  )
)
with check (
  exists (
    select 1
    from public.projects p
    where p.id = project_id and p.user_id = auth.uid()::text
  )
  and exists (
    select 1
    from public.conversations c
    where c.id = conversation_id and c.user_id = auth.uid()::text
  )
);

drop policy if exists "project_conversations_delete_own" on public.project_conversations;
create policy "project_conversations_delete_own"
on public.project_conversations for delete
to authenticated
using (
  exists (
    select 1
    from public.projects p
    where p.id = project_id and p.user_id = auth.uid()::text
  )
);

drop policy if exists "memories_select_own" on public.memories;
create policy "memories_select_own"
on public.memories for select
to authenticated
using (auth.uid()::text = user_id);

drop policy if exists "memories_insert_own" on public.memories;
create policy "memories_insert_own"
on public.memories for insert
to authenticated
with check (auth.uid()::text = user_id);

drop policy if exists "memories_update_own" on public.memories;
create policy "memories_update_own"
on public.memories for update
to authenticated
using (auth.uid()::text = user_id)
with check (auth.uid()::text = user_id);

drop policy if exists "memories_delete_own" on public.memories;
create policy "memories_delete_own"
on public.memories for delete
to authenticated
using (auth.uid()::text = user_id);

drop policy if exists "usage_events_select_own" on public.usage_events;
create policy "usage_events_select_own"
on public.usage_events for select
to authenticated
using (auth.uid()::text = user_id);

drop policy if exists "purchases_select_own" on public.purchases;
create policy "purchases_select_own"
on public.purchases for select
to authenticated
using (auth.uid()::text = user_id);
