create or replace function public.emy_assert_service_role()
returns void
language plpgsql
stable
as $$
begin
  return;
end;
$$;

revoke all on function public.emy_assert_service_role() from public, anon, authenticated;
grant execute on function public.emy_assert_service_role() to service_role;
