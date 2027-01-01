-- Abuse and cost controls for anonymous accounts (#49).
--
-- Anonymous sign-in gives a guest the `authenticated` role with no further check, and every
-- guest gets the full free tier: 10 sets and 3 smart picks per week, renewable by making a
-- new account. Three things in the schema made that cheap to abuse:
--
--   * `events.payload`, `sets.filter_config` and `push_tokens.token` were unbounded text and
--     JSON, so a client could write megabytes per row into tables nothing prunes;
--   * a push token was unique only per (user_id, token), so the same device could be
--     registered under any number of accounts and keep receiving the previous one's alerts;
--   * `events` had no rate limit at all, and it is written straight from the client.
--
-- CAPTCHA on anonymous sign-in is the other half of this ticket and is not in here: it needs
-- a site key and a Supabase Auth setting, both of which are Ivan's to create (see the issue).
-- The Auth rate limits and spend alerts are dashboard settings for the same reason.

-- Size limits, deliberately left NOT VALID: existing rows must not make the migration fail on a
-- production table, and every new row is still checked. (Migration 021 is a different shape -
-- it adds NOT VALID and then VALIDATEs once the legacy rows were fixed. There is no such
-- backfill here, so these stay unvalidated and that is the intent, not an oversight.)
alter table public.events
  drop constraint if exists events_payload_size_check;
alter table public.events
  add constraint events_payload_size_check
  check (pg_column_size(payload) <= 8192) not valid;

alter table public.sets
  drop constraint if exists sets_filter_config_size_check;
alter table public.sets
  add constraint sets_filter_config_size_check
  check (filter_config is null or pg_column_size(filter_config) <= 4096) not valid;

alter table public.push_tokens
  drop constraint if exists push_tokens_token_length_check;
alter table public.push_tokens
  add constraint push_tokens_token_length_check
  check (length(token) between 1 and 512) not valid;

-- One device token belongs to one account. A token is a device, and a device showing one
-- person's results should not keep receiving the previous account's pushes: the old
-- UNIQUE (user_id, token) allowed exactly that, and it also let a token be registered under
-- an account that never had the device.
--
-- Existing duplicates have to go before the index can exist. The newest row per token wins,
-- because that is the device's current account.
delete from public.push_tokens older
using public.push_tokens newer
where older.token = newer.token
  and (older.created_at < newer.created_at
       or (older.created_at = newer.created_at and older.id < newer.id));

create unique index if not exists push_tokens_token_key on public.push_tokens (token);

-- Registering a token now has to move it, not add it: with the index above, a plain upsert
-- under a second account would fail and the device would silently stop getting pushes.
-- Security definer so the delete of the other account's row is possible, with the caller's
-- own id taken from the JWT rather than from an argument.
create or replace function public.lotto_register_push_token(p_token text, p_platform text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'invalid platform';
  end if;
  if p_token is null or length(p_token) = 0 or length(p_token) > 512 then
    raise exception 'invalid token';
  end if;

  delete from public.push_tokens where token = p_token and user_id <> v_user_id;

  insert into public.push_tokens (user_id, token, platform)
  values (v_user_id, p_token, p_platform)
  -- Conflict on the token, not on (user_id, token): if a row for this device reappears between
  -- the delete above and this insert, moving it is the right answer and a unique violation is
  -- not (#49 review).
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform;
end;
$$;

revoke all on function public.lotto_register_push_token(text, text) from public, anon;
grant execute on function public.lotto_register_push_token(text, text) to authenticated;

-- A ceiling on event writes per account per day. Guests are free to create, so the table is
-- the cheapest place to spend someone else's storage: 5,000 rows a day is far above what the
-- app sends and far below what a loop can write.
--
-- Two triggers, because the cap has to see a whole statement and the timestamp has to be set
-- per row:
--
--   * a BEFORE ROW trigger that overwrites `created_at`. It is an ordinary column with a
--     default, and the insert policy checks only `user_id`, so without this a client can
--     backdate rows straight out of the window below.
--   * an AFTER STATEMENT trigger with a transition table, so `insert ... select
--     generate_series(1, n)` is counted as one batch. A per-row trigger cannot see rows the
--     same statement already inserted, so the count is still 0 when it runs and the cap never
--     fires - one PostgREST request with a JSON array would walk straight through it. Counting
--     once per statement is also the difference between one range scan and n of them.
create or replace function public.lotto_stamp_event_created_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists trg_events_stamp_created_at on public.events;
create trigger trg_events_stamp_created_at
  before insert on public.events
  for each row
  execute function public.lotto_stamp_event_created_at();

create or replace function public.lotto_cap_events_per_user()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_offender uuid;
begin
  -- The statement has already inserted, so the window count includes its own rows. Only the
  -- accounts this statement touched are counted: one range scan on the existing
  -- (user_id, created_at) index, and no work at all for a single-row insert by a quiet user.
  select e.user_id into v_offender
  from public.events e
  where e.created_at > now() - interval '24 hours'
    and e.user_id in (select distinct n.user_id from new_events n)
  group by e.user_id
  having count(*) > 5000
  limit 1;

  if v_offender is not null then
    raise exception 'event rate limit exceeded';
  end if;

  return null;
end;
$$;

drop trigger if exists trg_events_rate_cap on public.events;
create trigger trg_events_rate_cap
  after insert on public.events
  referencing new table as new_events
  for each statement
  execute function public.lotto_cap_events_per_user();

revoke all on function public.lotto_stamp_event_created_at() from public, anon, authenticated;
revoke all on function public.lotto_cap_events_per_user() from public, anon, authenticated;

-- Nothing in the app writes `events` today; the cap is here so the analytics writer cannot
-- arrive without one. `service_role` bypasses RLS but not this trigger, which is intended: a
-- backfill that needs more than 5,000 rows for one account in a day should say so explicitly
-- (disable the trigger in a migration) rather than be silently exempt.
