-- Finalize frontend Supabase Auth access for the Emy migration.
-- This migration is additive: it does not drop tables and does not delete data.

alter table public.profiles enable row level security;
alter table public.emy_memories enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_own'
  ) then
    create policy "profiles_select_own"
    on public.profiles for select
    to authenticated
    using (auth.uid()::text = id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_insert_own'
  ) then
    create policy "profiles_insert_own"
    on public.profiles for insert
    to authenticated
    with check (auth.uid()::text = id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_update_own'
  ) then
    create policy "profiles_update_own"
    on public.profiles for update
    to authenticated
    using (auth.uid()::text = id)
    with check (auth.uid()::text = id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'emy_memories'
      and policyname = 'emy_memories_select_own'
  ) then
    create policy "emy_memories_select_own"
    on public.emy_memories for select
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
      and tablename = 'emy_memories'
      and policyname = 'emy_memories_insert_own'
  ) then
    create policy "emy_memories_insert_own"
    on public.emy_memories for insert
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
      and tablename = 'emy_memories'
      and policyname = 'emy_memories_update_own'
  ) then
    create policy "emy_memories_update_own"
    on public.emy_memories for update
    to authenticated
    using (auth.uid()::text = user_id)
    with check (auth.uid()::text = user_id);
  end if;
end;
$$;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'emy-uploads',
  'emy-uploads',
  true,
  10485760,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'emy_uploads_public_read'
  ) then
    create policy "emy_uploads_public_read"
    on storage.objects for select
    to public
    using (bucket_id = 'emy-uploads');
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'emy_uploads_insert_own_folder'
  ) then
    create policy "emy_uploads_insert_own_folder"
    on storage.objects for insert
    to authenticated
    with check (
      bucket_id = 'emy-uploads'
      and (storage.foldername(name))[1] = auth.uid()::text
    );
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'emy_uploads_update_own_folder'
  ) then
    create policy "emy_uploads_update_own_folder"
    on storage.objects for update
    to authenticated
    using (
      bucket_id = 'emy-uploads'
      and (storage.foldername(name))[1] = auth.uid()::text
    )
    with check (
      bucket_id = 'emy-uploads'
      and (storage.foldername(name))[1] = auth.uid()::text
    );
  end if;
end;
$$;
