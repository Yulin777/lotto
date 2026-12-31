-- #53: sendNotifications needs to know which token holders own at least one set.
-- Returning one row per set made that lookup grow with sets x users and needed
-- paging. This returns distinct user ids, so one call per chunk of users is enough.
create or replace function public.lotto_users_with_sets(p_user_ids uuid[])
returns table (user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct s.user_id
  from public.sets s
  where s.user_id = any (p_user_ids);
$$;

revoke all on function public.lotto_users_with_sets(uuid[]) from public, anon, authenticated;
grant execute on function public.lotto_users_with_sets(uuid[]) to service_role;
