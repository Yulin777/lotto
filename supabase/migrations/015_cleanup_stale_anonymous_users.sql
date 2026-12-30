-- Clean up stale anonymous (guest) users (#56), daily, via pg_cron.
-- Requires migration 014 (public.lotto_maintenance_log).
--
-- Why: every install and every sign-out creates a new anonymous auth user, and
-- nothing removed old ones. Their sets also slow down match computation, which
-- runs over all sets.
--
-- Safety: only users with is_anonymous = true are ever deleted, and only when
-- they have no non-anonymous identity linked, no active/trial subscription, and
-- have shown no activity for 90 days. Activity is the latest of: account
-- creation, last sign-in, user row update, session update/refresh, and the
-- newest saved set. Registered users (is_anonymous = false) are never touched.
-- Known gap: sets has no updated_at, so pinning or editing a set does not count
-- as activity; session refresh is the main signal that a guest still uses the app.
--
-- Order: the users are deleted first, with the full guard repeated in the DELETE,
-- and only the ids actually deleted are cleaned up afterwards. A guest who
-- registers or becomes active between selection and deletion keeps the account
-- and all of its tokens.
--
-- Deleting the auth user cascades to sets, matches (via sets), push_tokens,
-- usage_limits, subscriptions and events. Sessions, identities and refresh
-- tokens are also deleted explicitly for the deleted ids (refresh_tokens.user_id
-- is character varying on the live project and has no foreign key; the ::text
-- casts work for uuid too).
--
-- Each run deletes at most 1,000 users and writes a row with the deleted ids to
-- public.lotto_maintenance_log. A failed run rolls back and is recorded by
-- pg_cron in cron.job_run_details.
--
-- Not applied yet: apply after the PR is merged.

create or replace function public.lotto_delete_stale_anonymous_users(p_batch_limit integer default 1000)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  stale uuid[];
  removed uuid[];
  deleted integer := 0;
begin
  select coalesce(array_agg(c.id), '{}')
  into stale
  from (
    select u.id
    from auth.users u
    where u.is_anonymous is true
      and not exists (
        select 1 from auth.identities i
        where i.user_id = u.id and i.provider <> 'anonymous'
      )
      and not exists (
        select 1 from public.subscriptions sub
        where sub.user_id = u.id and sub.status in ('active', 'trial')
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
      ) < now() - interval '90 days'
    order by u.created_at
    limit greatest(p_batch_limit, 0)
  ) c;

  -- Delete the users first, repeating the anonymous and identity guards.
  with gone as (
    delete from auth.users u
    where u.id = any (stale)
      and u.is_anonymous is true
      and not exists (
        select 1 from auth.identities i
        where i.user_id = u.id and i.provider <> 'anonymous'
      )
    returning u.id
  )
  select coalesce(array_agg(gone.id), '{}') into removed from gone;
  deleted := coalesce(array_length(removed, 1), 0);

  -- Clean up auth rows only for users that were actually deleted.
  delete from auth.refresh_tokens rt
  where rt.user_id::text in (select r::text from unnest(removed) r);
  delete from auth.sessions s
  where s.user_id = any (removed);
  delete from auth.identities i
  where i.user_id = any (removed);

  insert into public.lotto_maintenance_log (job, status, deleted_count, details)
  values (
    'lotto-stale-anonymous-cleanup',
    'ok',
    deleted,
    jsonb_build_object('batch_limit', p_batch_limit, 'deleted_user_ids', to_jsonb(removed))
  );
  return deleted;
end;
$$;

revoke all on function public.lotto_delete_stale_anonymous_users(integer) from public, anon, authenticated;

-- Daily at 01:43 UTC (03:43 Israel in winter).
select cron.schedule('lotto-stale-anonymous-cleanup', '43 1 * * *', 'select public.lotto_delete_stale_anonymous_users()');
