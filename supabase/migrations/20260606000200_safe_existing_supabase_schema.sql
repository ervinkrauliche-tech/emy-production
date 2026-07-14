create extension if not exists "pgcrypto";

-- Safe incremental migration for the existing Emy Supabase project.
-- The real database already has public.profiles and public.emy_memories.
-- Only additive changes are allowed for those tables in this phase.
-- User ids stay as text while legacy ids and Supabase Auth UUIDs coexist.

alter table public.profiles
  add column if not exists email text,
  add column if not exists role text default 'user',
  add column if not exists full_name text,
  add column if not exists name text,
  add column if not exists avatar_url text,
  add column if not exists subscription_status text,
  add column if not exists subscription_product_id text,
  add column if not exists subscription_expires_at timestamptz,
  add column if not exists deletion_requested boolean default false,
  add column if not exists deletion_requested_at timestamptz,
  add column if not exists updated_at timestamptz default now(),
  add column if not exists metadata jsonb default '{}'::jsonb;

alter table public.emy_memories
  add column if not exists memory_type text default 'manual',
  add column if not exists source text default 'user',
  add column if not exists is_active boolean default true,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  user_email text,
  created_by text,
  title text not null default 'Nova conversa',
  messages jsonb not null default '[]'::jsonb,
  last_message_preview text,
  mode text,
  archived boolean not null default false,
  is_archived boolean not null default false,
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
  user_email text,
  created_by text,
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

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  event_type text not null,
  mode text,
  messages_today integer,
  credits_delta integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  purchase_type text not null,
  product_id text,
  provider text,
  provider_transaction_id text,
  status text not null default 'pending',
  amount_cents integer,
  currency text,
  credits_delta integer not null default 0,
  plan text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_id_idx
  on public.profiles (id);

create index if not exists emy_memories_user_active_created_idx
  on public.emy_memories (user_id, is_active, created_at desc);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);

create index if not exists projects_user_created_idx
  on public.projects (user_id, created_at desc);

create index if not exists project_conversations_project_idx
  on public.project_conversations (project_id);

create index if not exists project_conversations_conversation_idx
  on public.project_conversations (conversation_id);

create index if not exists usage_events_user_created_idx
  on public.usage_events (user_id, created_at desc);

create index if not exists purchases_user_created_idx
  on public.purchases (user_id, created_at desc);

create or replace function public.emy_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'conversations_emy_set_updated_at'
      and tgrelid = 'public.conversations'::regclass
  ) then
    create trigger conversations_emy_set_updated_at
    before update on public.conversations
    for each row execute function public.emy_set_updated_at();
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'projects_emy_set_updated_at'
      and tgrelid = 'public.projects'::regclass
  ) then
    create trigger projects_emy_set_updated_at
    before update on public.projects
    for each row execute function public.emy_set_updated_at();
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'purchases_emy_set_updated_at'
      and tgrelid = 'public.purchases'::regclass
  ) then
    create trigger purchases_emy_set_updated_at
    before update on public.purchases
    for each row execute function public.emy_set_updated_at();
  end if;
end;
$$;

-- Keep RLS untouched on public.profiles and public.emy_memories for now.
-- Those tables are already used by the current hybrid legacy/Supabase flow.
-- RLS is enabled only on new tables that the current app does not call yet.

alter table public.conversations enable row level security;
alter table public.projects enable row level security;
alter table public.project_conversations enable row level security;
alter table public.usage_events enable row level security;
alter table public.purchases enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'conversations'
      and policyname = 'conversations_select_own'
  ) then
    create policy "conversations_select_own"
    on public.conversations for select
    to authenticated
    using (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'conversations'
      and policyname = 'conversations_insert_own'
  ) then
    create policy "conversations_insert_own"
    on public.conversations for insert
    to authenticated
    with check (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'conversations'
      and policyname = 'conversations_update_own'
  ) then
    create policy "conversations_update_own"
    on public.conversations for update
    to authenticated
    using (auth.uid()::text = user_id)
    with check (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'conversations'
      and policyname = 'conversations_delete_own'
  ) then
    create policy "conversations_delete_own"
    on public.conversations for delete
    to authenticated
    using (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'projects'
      and policyname = 'projects_select_own'
  ) then
    create policy "projects_select_own"
    on public.projects for select
    to authenticated
    using (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'projects'
      and policyname = 'projects_insert_own'
  ) then
    create policy "projects_insert_own"
    on public.projects for insert
    to authenticated
    with check (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'projects'
      and policyname = 'projects_update_own'
  ) then
    create policy "projects_update_own"
    on public.projects for update
    to authenticated
    using (auth.uid()::text = user_id)
    with check (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'projects'
      and policyname = 'projects_delete_own'
  ) then
    create policy "projects_delete_own"
    on public.projects for delete
    to authenticated
    using (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'project_conversations'
      and policyname = 'project_conversations_select_own'
  ) then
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
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'project_conversations'
      and policyname = 'project_conversations_insert_own'
  ) then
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
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'project_conversations'
      and policyname = 'project_conversations_update_own'
  ) then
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
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'project_conversations'
      and policyname = 'project_conversations_delete_own'
  ) then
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
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'usage_events'
      and policyname = 'usage_events_select_own'
  ) then
    create policy "usage_events_select_own"
    on public.usage_events for select
    to authenticated
    using (auth.uid()::text = user_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'purchases'
      and policyname = 'purchases_select_own'
  ) then
    create policy "purchases_select_own"
    on public.purchases for select
    to authenticated
    using (auth.uid()::text = user_id);
  end if;
end;
$$;

