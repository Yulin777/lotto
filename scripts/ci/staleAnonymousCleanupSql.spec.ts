import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #56 behavioral test: runs migrations 014 + 015 on a throwaway Postgres with a
// minimal auth schema and seeded users, then checks exactly who gets deleted.
// Skipped (with a message) where no Postgres is available, e.g. GitHub CI.
const { requireConnection, stop, psql, isolatedDatabase, dropIsolated } = require('./sqlTestDb.cjs');
const migDir = join(__dirname, '..', '..', 'supabase', 'migrations');
const m014 = readFileSync(join(migDir, '014_matches_retention.sql'), 'utf8');
const m015 = readFileSync(join(migDir, '015_cleanup_stale_anonymous_users.sql'), 'utf8');

// Throws in CI when no database is available, instead of skipping (#127).
// Its own database: these suites create the same tables and run in parallel (#127).
const conn = (() => {
  const base = requireConnection();
  return base ? isolatedDatabase(base) : null;
})();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[staleAnonymousCleanupSql] no Postgres available; behavioral SQL test skipped');

const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema cron;
create table cron.jobs (jobname text primary key, schedule text, command text);
create function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint language sql as
  $$ insert into cron.jobs values (p_name, p_schedule, p_command) on conflict (jobname) do update set schedule = excluded.schedule returning 1::bigint $$;
create schema auth;
create table auth.users (
  id uuid primary key,
  is_anonymous boolean,
  created_at timestamptz not null,
  last_sign_in_at timestamptz,
  updated_at timestamptz
);
create table auth.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null
);
create table auth.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  updated_at timestamptz not null,
  refreshed_at timestamp
);
create table auth.refresh_tokens (
  id bigserial primary key,
  user_id character varying,
  session_id uuid
);
create table draws (draw_number integer primary key);
create table sets (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create table matches (id uuid primary key default gen_random_uuid(), set_id uuid references sets(id) on delete cascade, draw_number integer references draws(draw_number), created_at timestamptz not null default now());
create table subscriptions (user_id uuid primary key references auth.users(id) on delete cascade, status text not null);
create table push_tokens (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade);

-- 1 stale guest (with set, match, push token, session, refresh token, anonymous identity)
-- 2 registered user, inactive 200 days
-- 3 guest flagged anonymous but with a Google identity linked, inactive 200 days
-- 4 guest active yesterday
-- 5 guest created 200 days ago but session refreshed 5 days ago
-- 6 guest inactive 200 days but with an active subscription
-- 7 guest with is_anonymous null, inactive 200 days
-- 8 guest created 200 days ago but saved a set 3 days ago
insert into auth.users (id, is_anonymous, created_at, last_sign_in_at, updated_at) values
  ('${id(1)}', true,  now() - interval '200 days', now() - interval '200 days', now() - interval '200 days'),
  ('${id(2)}', false, now() - interval '200 days', now() - interval '200 days', now() - interval '200 days'),
  ('${id(3)}', true,  now() - interval '200 days', now() - interval '200 days', now() - interval '200 days'),
  ('${id(4)}', true,  now() - interval '200 days', now() - interval '1 day',    now() - interval '1 day'),
  ('${id(5)}', true,  now() - interval '200 days', now() - interval '200 days', now() - interval '200 days'),
  ('${id(6)}', true,  now() - interval '200 days', now() - interval '200 days', now() - interval '200 days'),
  ('${id(7)}', null,  now() - interval '200 days', now() - interval '200 days', now() - interval '200 days'),
  ('${id(8)}', true,  now() - interval '200 days', now() - interval '200 days', now() - interval '200 days');
insert into auth.identities (user_id, provider) values ('${id(1)}', 'anonymous'), ('${id(3)}', 'google'), ('${id(2)}', 'google');
insert into auth.sessions (user_id, updated_at, refreshed_at) values
  ('${id(1)}', now() - interval '200 days', now() - interval '200 days'),
  ('${id(5)}', now() - interval '5 days', now() - interval '5 days');
insert into auth.refresh_tokens (user_id) values ('${id(1)}'), ('${id(2)}'), ('${id(5)}');
insert into sets (user_id, created_at) values ('${id(1)}', now() - interval '150 days'), ('${id(8)}', now() - interval '3 days');
insert into draws values (1);
insert into matches (set_id, draw_number) select id, 1 from sets;
insert into push_tokens (user_id) values ('${id(1)}');
insert into subscriptions (user_id, status) values ('${id(6)}', 'active');
`;

maybe('stale anonymous user cleanup (#56), behavioral', () => {
  beforeAll(() => {
    psql(conn, 'drop database if exists lotto_anon; create database lotto_anon;');
    psql(conn, setup, 'lotto_anon');
    psql(conn, m014, 'lotto_anon');
    psql(conn, m015, 'lotto_anon');
  });
  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('deletes only the stale guest, with its data, and keeps everyone else and their tokens', () => {
    expect(psql(conn, 'select public.lotto_delete_stale_anonymous_users();', 'lotto_anon')).toBe('1');
    const remaining = psql(conn, "select string_agg(right(id::text, 1), ',' order by id) from auth.users;", 'lotto_anon');
    expect(remaining).toBe('2,3,4,5,6,7,8');
    // the stale guest's data is gone
    expect(psql(conn, `select (select count(*) from sets where user_id = '${id(1)}') + (select count(*) from matches m join sets s on s.id = m.set_id where s.user_id = '${id(1)}') + (select count(*) from push_tokens where user_id = '${id(1)}') + (select count(*) from auth.sessions where user_id = '${id(1)}') + (select count(*) from auth.identities where user_id = '${id(1)}') + (select count(*) from auth.refresh_tokens where user_id = '${id(1)}');`, 'lotto_anon')).toBe('0');
    // other users keep their refresh tokens
    expect(psql(conn, 'select string_agg(right(user_id, 1), \',\' order by user_id) from auth.refresh_tokens;', 'lotto_anon')).toBe('2,5');
    // audit log records the deleted id
    expect(psql(conn, "select deleted_count || ':' || right(details->'deleted_user_ids'->>0, 1) from lotto_maintenance_log where job = 'lotto-stale-anonymous-cleanup';", 'lotto_anon')).toBe('1:1');
  });

  it('respects the batch limit', () => {
    psql(conn, "insert into auth.users (id, is_anonymous, created_at) select gen_random_uuid(), true, now() - interval '300 days' from generate_series(1, 3);", 'lotto_anon');
    expect(psql(conn, 'select public.lotto_delete_stale_anonymous_users(2);', 'lotto_anon')).toBe('2');
    expect(psql(conn, 'select public.lotto_delete_stale_anonymous_users(2);', 'lotto_anon')).toBe('1');
  });

  it('is scheduled daily and cannot be run by app users', () => {
    expect(psql(conn, "select schedule from cron.jobs where jobname = 'lotto-stale-anonymous-cleanup';", 'lotto_anon')).toBe('43 1 * * *');
    expect(psql(conn, "select has_function_privilege('anon', 'public.lotto_delete_stale_anonymous_users(integer)', 'execute') or has_function_privilege('authenticated', 'public.lotto_delete_stale_anonymous_users(integer)', 'execute');", 'lotto_anon')).toBe('f');
  });
});
