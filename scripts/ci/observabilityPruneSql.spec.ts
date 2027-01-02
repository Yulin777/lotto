/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #319 behavioural test: nothing in CI executes a migration, so a syntax error in one is
// invisible to every source-text gate. This applies 037 on a throwaway Postgres and
// checks what it actually deletes, what it keeps, and what it records.
const { requireConnection, stop, psql, isolatedDatabase, dropIsolated } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '037_observability_prune.sql'),
  'utf8',
);

const conn = (() => {
  const base = requireConnection();
  return base ? isolatedDatabase(base) : null;
})();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[observabilityPruneSql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema cron;
-- The migration schedules a job, so the stub has to be here: every sibling SQL spec
-- stubs cron.schedule before applying the migration that calls it.
create table cron.job (
  jobid bigserial primary key,
  jobname text unique,
  schedule text,
  command text
);
create function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint language sql as
  $$ insert into cron.job (jobname, schedule, command) values (p_name, p_schedule, p_command)
     on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command
     returning jobid $$;
create table cron.job_run_details (
  runid bigserial primary key,
  jobid bigint,
  status text,
  return_message text,
  start_time timestamptz,
  end_time timestamptz
);
create schema net;
create table net._http_response (
  id bigserial primary key,
  status_code int,
  created timestamptz not null default now()
);
create table public.lotto_maintenance_log (
  id bigint generated always as identity primary key,
  job text not null,
  ran_at timestamptz not null default now(),
  status text not null check (status in ('ok', 'error')),
  deleted_count integer not null default 0,
  details jsonb not null default '{}'::jsonb
);

-- Three cron runs and three responses past their window, two of each inside it.
insert into cron.job_run_details (jobid, status, end_time)
select 1, 'succeeded', now() - interval '10 days' from generate_series(1, 3);
insert into cron.job_run_details (jobid, status, end_time)
select 1, 'succeeded', now() - interval '2 days' from generate_series(1, 2);
-- A run that is still going: no end_time, so it must not be touched.
insert into cron.job_run_details (jobid, status, end_time) values (1, 'running', null);
insert into net._http_response (status_code, created)
select 200, now() - interval '2 days' from generate_series(1, 3);
insert into net._http_response (status_code, created)
select 200, now() - interval '1 hour' from generate_series(1, 2);
`;

maybe('observability prune (#319)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });

  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('schedules the weekly prune and no client may call it', () => {
    expect(psql(conn, "select jobname || '|' || schedule from cron.job;")).toBe(
      'lotto-observability-prune|53 4 * * 0',
    );
    // 037's revoke, asserted against the catalog rather than the file's text.
    expect(
      psql(conn, "select has_function_privilege('anon', 'public.lotto_prune_observability()', 'execute');"),
    ).toBe('f');
  });

  it('deletes the rows past their window and keeps the rest', () => {
    psql(conn, 'select public.lotto_prune_observability();');

    // Two finished recent runs plus the one still running.
    expect(psql(conn, 'select count(*) from cron.job_run_details;')).toBe('3');
    expect(psql(conn, 'select count(*) from cron.job_run_details where end_time is null;')).toBe('1');
    expect(psql(conn, 'select count(*) from net._http_response;')).toBe('2');
  });

  it('records what it removed', () => {
    const row = psql(
      conn,
      "select status || '|' || deleted_count || '|' || (details ->> 'job_run_details') || '|' || (details ->> 'http_responses') from public.lotto_maintenance_log where job = 'observability-prune' order by id desc limit 1;",
    );
    expect(row).toBe('ok|6|3|3');
  });

  it('is idempotent: a second run deletes nothing and still reports', () => {
    psql(conn, 'select public.lotto_prune_observability();');

    const row = psql(
      conn,
      "select deleted_count from public.lotto_maintenance_log where job = 'observability-prune' order by id desc limit 1;",
    );
    expect(row).toBe('0');
  });
});
