-- The free Expert Pick week is derived on the server (#84).
--
-- Before: lib/entitlements.ts built the week key from the device clock, ran it
-- through toISOString() (UTC) and passed it to increment_smart_picks. East of
-- UTC the stored date was a day off, two devices in different timezones wrote
-- different rows for the same week, and any signed-in user could call the RPC
-- with a rotating p_week_start to get a fresh 0-count row and dodge the
-- 3-per-week cap.
--
-- After: the server owns both the week (Monday, Asia/Jerusalem) and the user
-- (auth.uid()). Nothing the client sends can move either, so the old
-- two-argument signature is dropped rather than kept as a deprecated parameter.

-- One definition of "this week", used for enforcement and for display.
create or replace function public.usage_week_start(p_at timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $$
  select (date_trunc('week', (p_at at time zone 'Asia/Jerusalem')))::date;
$$;

comment on function public.usage_week_start(timestamptz) is
  'Monday of the free-tier usage week in Asia/Jerusalem, derived on the server (#84).';

drop function if exists public.increment_smart_picks(uuid, date);

create or replace function public.increment_smart_picks()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_used int;
begin
  if v_user is null then
    raise exception 'unauthorized';
  end if;

  insert into public.usage_limits (user_id, week_start, smart_picks_used)
  values (v_user, public.usage_week_start(now()), 1)
  on conflict (user_id, week_start)
  do update set smart_picks_used = public.usage_limits.smart_picks_used + 1
  returning smart_picks_used into v_used;

  return v_used;
end;
$$;

-- Read side: the same week definition, so what the screen shows and what the
-- server enforces cannot disagree.
--
-- SECURITY DEFINER, because it runs as the caller: the revoke below takes the
-- week helper away from `authenticated`, so an invoker-side read would fail with
-- "permission denied for function usage_week_start" and the app would show the
-- free cap as never used. As the owner it reaches the helper, and the read is
-- still the caller's own row (auth.uid()), so nothing else is exposed.
create or replace function public.smart_picks_used()
returns int
language sql
security definer
stable
set search_path = ''
as $$
  select coalesce(
    (select u.smart_picks_used
       from public.usage_limits u
      where u.user_id = auth.uid()
        and u.week_start = public.usage_week_start(now())),
    0
  );
$$;

-- The week helper is called from inside the two definer functions, so nothing
-- outside needs execute on it; revoking keeps the hardening consistent and stops
-- anyone probing the definition with arbitrary timestamps.
revoke all on function public.usage_week_start(timestamptz) from public;
revoke all on function public.increment_smart_picks() from public;
revoke all on function public.smart_picks_used() from public;
grant execute on function public.increment_smart_picks() to authenticated;
grant execute on function public.smart_picks_used() to authenticated;
