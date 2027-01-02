/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #199 review, blocker 2: pg_net keeps responses for six hours, so the morning
// checks were reading a table that had already forgotten draw night. This runs the
// snapshot migration against a throwaway Postgres and checks that the history it
// keeps is what the checks then read.
const { requireConnection, isolatedDatabase, dropIsolated, stop, psql } = require('./sqlTestDb.cjs');
const root = join(__dirname, '..', '..');
const migration026 = readFileSync(join(root, 'supabase', 'migrations', '026_pg_net_failures.sql'), 'utf8');
const migration027 = readFileSync(join(root, 'supabase', 'migrations', '027_pg_net_failure_snapshots.sql'), 'utf8');
// The cadence and the observation window moved together (#319): an hourly job that
// still counted half an hour would leave half of every period unobserved.
const migration034 = readFileSync(join(root, 'supabase', 'migrations', '034_http_failure_snapshot_hourly.sql'), 'utf8');

const base = requireConnection();
// One database per suite, like the other behavioural SQL specs (#127): both pg_net specs
// create public.draws and public.pipeline_health, so a shared database makes them
// collide with "already exists" in parallel workers.
const conn = base ? isolatedDatabase(base, 'lotto_net') : null;
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[pgNetSnapshotSql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema cron;
create table cron.jobs (jobname text primary key, schedule text, command text);
create function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint language sql as
  $$ insert into cron.jobs values (p_name, p_schedule, p_command)
     on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command
     returning 1::bigint $$;
create table public.draws (draw_number int primary key, date date not null, max_number int not null default 37);
create table public.matches (id bigserial primary key, draw_number int);
create table public.analytics_cache (id bigserial primary key, computed_at timestamptz);
create table public.pipeline_health (
  id bigserial primary key,
  checked_at timestamptz not null default now(),
  check_name text not null,
  status text not null check (status in ('ok', 'fail')),
  detail text
);
create schema net;
create table net._http_response (
  id bigserial primary key,
  status_code int,
  timed_out boolean default false,
  error_msg text,
  created timestamptz not null default now()
);
-- A draw whose close (22:45 Asia/Jerusalem) is yesterday evening.
insert into public.draws (draw_number, date) values (3999, (current_date - 1));
insert into public.matches (draw_number) values (3999);
insert into public.analytics_cache (computed_at) values (now());
`;

// The draw-night window the checker uses: the close, plus three hours.
const CLOSE = `(((current_date - 1)::text || ' 22:45:00')::timestamp at time zone 'Asia/Jerusalem')`;
const snapshotAt = (offset: string, failures: number, responses = 2) => `
insert into public.pipeline_health (checked_at, check_name, status, value, detail)
values (${CLOSE} + interval '${offset}', 'http_sends_window',
  '${failures === 0 ? 'ok' : 'fail'}', ${failures}, '${failures} of ${responses} pg_net responses failed');
`;

maybe('pg_net failure snapshots (#99)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration026);
    psql(conn, migration027);
    psql(conn, migration034);
  });

  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('schedules the hourly snapshot well inside the six-hour retention', () => {
    const schedule = psql(conn, "select schedule from cron.jobs where jobname = 'lotto-http-failure-snapshot';");
    // The job name is reused, so this row is the replacement, not a second schedule.
    expect(schedule).toBe('47 * * * *');
    expect(psql(conn, "select count(*) from cron.jobs where jobname like 'lotto-http-failure-snapshot%';")).toBe('1');
  });

  it('snapshots the failures it can still see, and the volume around them', () => {
    psql(conn, 'delete from net._http_response;');
    // Three recent responses, one of them a 401.
    psql(conn, "insert into net._http_response (status_code) values (200), (401), (200);");
    // And one 45 minutes old, which the half-hour window could not have seen. This is what
    // makes the window a behavioural assertion rather than a label: under
    // `interval '30 minutes'` this row is invisible and the expected counts below fail
    // (#319 review).
    psql(conn, "insert into net._http_response (status_code, created) values (401, now() - interval '45 minutes');");
    psql(conn, 'select public.lotto_snapshot_http_failures();');

    const row = psql(
      conn,
      "select status || '|' || value || '|' || detail from public.pipeline_health where check_name = 'http_sends_window' order by id desc limit 1;",
    );
    expect(row).toBe('fail|2|2 of 4 pg_net responses failed in the last hour');
  });

  it('counts a draw-night failure the live table no longer has', () => {
    psql(conn, 'delete from public.pipeline_health where check_name = $q$http_sends_window$q$;'.replace(/\$q\$/g, "'"));
    // The response table is empty: six hours have passed, exactly the case that made
    // the old check silently green. The snapshot rows are the only record left.
    psql(conn, 'delete from net._http_response;');
    psql(conn, snapshotAt('20 minutes', 2));
    psql(conn, snapshotAt('1 hour', 0));

    const report = psql(
      conn,
      `select public.lotto_http_failures_report(${CLOSE}, ${CLOSE} + interval '3 hours')::text;`,
    );
    expect(report).toContain('"inWindow": 2');
    expect(report).toContain('"snapshots": 2');
  });

  it('separates a draw-night break from a later hiccup', () => {
    psql(conn, snapshotAt('5 hours', 1));

    const report = psql(
      conn,
      `select public.lotto_http_failures_report(${CLOSE}, ${CLOSE} + interval '3 hours')::text;`,
    );
    expect(report).toContain('"inWindow": 2');
    expect(report).toContain('"afterWindow": 1');
  });

  it('records the draw-night failures in pipeline_health, not the morning ones', () => {
    psql(conn, 'select public.lotto_check_pipeline();');
    const row = psql(
      conn,
      "select status || '|' || value || '|' || detail from public.pipeline_health where check_name = 'http_sends' order by id desc limit 1;",
    );
    expect(row).toContain('fail|2|2 failed pg_net responses in the draw-night window');
  });

  it('falls back to the live count when no snapshot covers the window yet', () => {
    psql(conn, "delete from public.pipeline_health where check_name in ('http_sends_window', 'http_sends');");
    psql(conn, 'insert into net._http_response (status_code) values (500);');

    psql(conn, 'select public.lotto_check_pipeline();');
    const row = psql(
      conn,
      "select status || '|' || detail from public.pipeline_health where check_name = 'http_sends' order by id desc limit 1;",
    );
    expect(row).toContain('no snapshot covers the window yet');
    expect(row).toContain('fail');
  });
});
