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

-- Size limits. `not valid` for the same reason as migration 021: existing rows must not make
-- the migration fail on a production table, and the constraint applies to every new row.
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
  on conflict (user_id, token) do update set platform = excluded.platform;
end;
$$;

revoke all on function public.lotto_register_push_token(text, text) from public, anon;
grant execute on function public.lotto_register_push_token(text, text) to authenticated;

-- A ceiling on event writes per account per day. Guests are free to create, so the table is
-- the cheapest place to spend someone else's storage: 5,000 rows a day is far above what the
-- app sends and far below what a loop can write. The check reads the existing index on
-- (user_id, created_at), so it is a range count and not a table scan.
create or replace function public.lotto_cap_events_per_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (
    select count(*)
    from public.events
    where user_id = new.user_id
      and created_at > now() - interval '24 hours'
  ) >= 5000 then
    raise exception 'event rate limit exceeded';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_events_rate_cap on public.events;
create trigger trg_events_rate_cap
  before insert on public.events
  for each row
  execute function public.lotto_cap_events_per_user();

revoke all on function public.lotto_cap_events_per_user() from public, anon, authenticated;
