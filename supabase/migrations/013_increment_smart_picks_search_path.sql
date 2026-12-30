-- Pin search_path on the SECURITY DEFINER usage RPC and schema-qualify its table.
-- Code review §6 Low. Live DB already had search_path=public; '' is stricter.
create or replace function public.increment_smart_picks(p_user_id uuid, p_week_start date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'unauthorized';
  end if;
  insert into public.usage_limits (user_id, week_start, smart_picks_used)
  values (p_user_id, p_week_start, 1)
  on conflict (user_id, week_start)
  do update set smart_picks_used = public.usage_limits.smart_picks_used + 1;
end;
$$;
