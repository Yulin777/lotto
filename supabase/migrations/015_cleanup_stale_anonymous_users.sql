-- Clean up stale anonymous (guest) users (#56), daily, via pg_cron.
--
-- Why: every install and every sign-out creates a new anonymous auth user, and
-- nothing removed old ones. Their sets also slow down match computation, which
-- runs over all sets.
--
-- Safety: only users with is_anonymous = true are ever deleted, and only when
-- they have no non-anonymous identity linked and have shown no activity for
-- 90 days. Activity is the latest of: account creation, last sign-in, user row
-- update, session update/refresh, and the newest saved set. Registered users
-- (is_anonymous = false) are never touched.
--
-- Deleting the auth user cascades to sets, matches (via sets), push_tokens,
-- usage_limits, subscriptions, events, sessions and identities.
-- auth.refresh_tokens.user_id is text without a foreign key, so those rows are
-- deleted explicitly.
--
-- Not applied yet: apply after the PR is merged and approved.

create or replace function public.lotto_delete_stale_anonymous_users()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  stale uuid[];
  deleted integer := 0;
begin
  select coalesce(array_agg(u.id), '{}')
  into stale
  from auth.users u
  where u.is_anonymous is true
    and not exists (
      select 1 from auth.identities i
      where i.user_id = u.id and i.provider <> 'anonymous'
    )
    and greatest(
      u.created_at,
      coalesce(u.last_sign_in_at, u.created_at),
      coalesce(u.updated_at, u.created_at),
      coalesce((
        select max(greatest(s.updated_at, coalesce(s.refreshed_at::timestamptz, s.updated_at)))
        from auth.sessions s where s.user_id = u.id
      ), u.created_at),
      coalesce((
        select max(st.created_at) from public.sets st where st.user_id = u.id
      ), u.created_at)
    ) < now() - interval '90 days';

  if array_length(stale, 1) is null then
    return 0;
  end if;

  delete from auth.refresh_tokens rt
  where rt.user_id in (select s::text from unnest(stale) s);

  -- Re-check is_anonymous at delete time, so a guest who registered meanwhile stays.
  delete from auth.users u
  where u.id = any (stale)
    and u.is_anonymous is true;
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

revoke all on function public.lotto_delete_stale_anonymous_users() from public, anon, authenticated;

-- Daily at 01:43 UTC (03:43 Israel in winter).
select cron.schedule('lotto-stale-anonymous-cleanup', '43 1 * * *', 'select public.lotto_delete_stale_anonymous_users()');
