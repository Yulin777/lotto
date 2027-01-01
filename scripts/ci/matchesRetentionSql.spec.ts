import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #55 behavioral test: runs migration 014 on a throwaway Postgres and checks
// what the retention job actually deletes, logs and exposes.
// Skipped (with a message) where no Postgres is available, e.g. GitHub CI.
const { requireConnection, stop, psql, isolatedDatabase, dropIsolated } = require('./sqlTestDb.cjs');
const migration = readFileSync(join(__dirname, '..', '..', 'supabase', 'migrations', '014_matches_retention.sql'), 'utf8');

// Throws in CI when no database is available, instead of skipping (#127).
// Its own database: these suites create the same tables and run in parallel (#127).
const conn = (() => {
  const base = requireConnection();
  return base ? isolatedDatabase(base) : null;
})();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[matchesRetentionSql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema cron;
create table cron.jobs (jobname text primary key, schedule text, command text);
create function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint language sql as
  $$ insert into cron.jobs values (p_name, p_schedule, p_command) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning 1::bigint $$;
create table draws (draw_number integer primary key);
create table sets (id uuid primary key default gen_random_uuid());
create table matches (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references sets(id) on delete cascade,
  draw_number integer not null references draws(draw_number) on delete cascade,
  created_at timestamptz not null default now()
);
insert into draws values (1);
insert into sets (id) values ('00000000-0000-0000-0000-000000000001');
insert into matches (set_id, draw_number, created_at)
select '00000000-0000-0000-0000-000000000001', 1, now() - interval '2 years' from generate_series(1, 3);
insert into matches (set_id, draw_number, created_at)
select '00000000-0000-0000-0000-000000000001', 1, now() - interval '10 days' from generate_series(1, 2);
insert into matches (set_id, draw_number, created_at)
values ('00000000-0000-0000-0000-000000000001', 1, now() - interval '1 year' + interval '1 day');
`;

maybe('matches retention job (#55), behavioral', () => {
  beforeAll(() => {
    psql(conn, 'drop database if exists lotto_ret; create database lotto_ret;');
    psql(conn, setup, 'lotto_ret');
    psql(conn, migration, 'lotto_ret');
  });
  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('deletes only rows older than 1 year and logs the run', () => {
    const deleted = psql(conn, 'select public.lotto_delete_old_matches();', 'lotto_ret');
    expect(deleted).toBe('3');
    expect(psql(conn, 'select count(*) from matches;', 'lotto_ret')).toBe('3');
    expect(psql(conn, "select count(*) from matches where created_at < now() - interval '1 year';", 'lotto_ret')).toBe('0');
    expect(psql(conn, "select status || ':' || deleted_count || ':' || (details->>'remaining_old_rows') from lotto_maintenance_log where job = 'lotto-matches-retention';", 'lotto_ret')).toBe('ok:3:0');
  });

  it('caps each run at the batch limit, oldest first, and reports the backlog', () => {
    psql(conn, "insert into matches (set_id, draw_number, created_at) select '00000000-0000-0000-0000-000000000001', 1, now() - interval '3 years' from generate_series(1, 5);", 'lotto_ret');
    expect(psql(conn, 'select public.lotto_delete_old_matches(2);', 'lotto_ret')).toBe('2');
    expect(psql(conn, "select details->>'remaining_old_rows' from lotto_maintenance_log order by id desc limit 1;", 'lotto_ret')).toBe('3');
    expect(psql(conn, 'select public.lotto_delete_old_matches(2);', 'lotto_ret')).toBe('2');
    expect(psql(conn, 'select public.lotto_delete_old_matches(2);', 'lotto_ret')).toBe('1');
  });

  it('is scheduled daily and cannot be run or read by app users', () => {
    expect(psql(conn, "select schedule from cron.jobs where jobname = 'lotto-matches-retention';", 'lotto_ret')).toBe('23 1 * * *');
    expect(psql(conn, "select has_function_privilege('anon', 'public.lotto_delete_old_matches(integer)', 'execute') or has_function_privilege('authenticated', 'public.lotto_delete_old_matches(integer)', 'execute');", 'lotto_ret')).toBe('f');
    expect(psql(conn, "select has_table_privilege('anon', 'public.lotto_maintenance_log', 'select') or has_table_privilege('authenticated', 'public.lotto_maintenance_log', 'select');", 'lotto_ret')).toBe('f');
  });
});
