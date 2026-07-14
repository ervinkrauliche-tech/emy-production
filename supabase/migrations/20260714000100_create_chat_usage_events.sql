-- Move chat usage accounting to server-side, idempotent RPCs.
-- This migration is intentionally not applied by Codex; review and apply via the
-- normal Supabase migration flow.

create table if not exists public.chat_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  request_id text not null,
  status text not null check (status in ('reserved', 'confirmed', 'rejected', 'failed', 'expired')),
  charge_type text not null default 'none' check (charge_type in ('daily_message', 'credit', 'included', 'none')),
  credits_delta integer not null default 0,
  messages_delta integer not null default 0,
  usage_day date not null,
  reserved_until timestamptz,
  response_payload jsonb,
  usage_payload jsonb not null default '{}'::jsonb,
  profile_snapshot jsonb not null default '{}'::jsonb,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  failed_at timestamptz,
  expired_at timestamptz,
  unique (user_id, request_id)
);

create index if not exists chat_usage_events_user_status_idx
  on public.chat_usage_events (user_id, status, reserved_until);

create index if not exists chat_usage_events_user_day_idx
  on public.chat_usage_events (user_id, usage_day, status);

alter table public.chat_usage_events enable row level security;

revoke all on public.chat_usage_events from anon;
revoke all on public.chat_usage_events from authenticated;
revoke all on public.chat_usage_events from public;
