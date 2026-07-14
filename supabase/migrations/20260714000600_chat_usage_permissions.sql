revoke all on function public.emy_assert_service_role() from public, anon, authenticated;
revoke all on function public.emy_chat_daily_limit(text) from public, anon, authenticated;
revoke all on function public.emy_chat_usage_day() from public, anon, authenticated;
revoke all on function public.reserve_chat_usage(text, text, text, integer) from public, anon, authenticated;
revoke all on function public.confirm_chat_usage(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.fail_chat_usage(text, text, text) from public, anon, authenticated;

grant execute on function public.reserve_chat_usage(text, text, text, integer) to service_role;
grant execute on function public.confirm_chat_usage(text, text, jsonb) to service_role;
grant execute on function public.fail_chat_usage(text, text, text) to service_role;
