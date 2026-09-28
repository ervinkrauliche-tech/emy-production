create table if not exists public.ai_content_reports (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  conversation_id text,
  message_id text,
  message_text text not null,
  reason text not null check (reason in (
    'inappropriate',
    'unsafe',
    'harassment',
    'sexual',
    'self_harm',
    'misleading',
    'other'
  )),
  details text,
  mode text,
  source text not null default 'main_chat',
  platform text not null default 'unknown',
  status text not null default 'new' check (status in ('new', 'reviewing', 'resolved')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.ai_content_reports enable row level security;
create index if not exists ai_content_reports_created_at_idx
  on public.ai_content_reports (created_at desc);

create index if not exists ai_content_reports_user_id_idx
  on public.ai_content_reports (user_id);

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'ai_content_reports'
      and policyname = 'ai_content_reports_insert_own'
  ) then
    create policy "ai_content_reports_insert_own"
      on public.ai_content_reports
      for insert
      to authenticated
      with check (auth.uid()::text = user_id);
  end if;
end;
$$;

grant insert on public.ai_content_reports to authenticated;
