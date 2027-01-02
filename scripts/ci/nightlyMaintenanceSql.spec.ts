/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #319 behavioural test: runs migration 035 on a throwaway Postgres, because nothing in
// CI executes a migration and a syntax error in one is invisible to every source-text
// gate. Two things are proven here that a grep cannot: the SQL parses and applies, and a
// failing step does not stop the others while the run as a whole still fails.
const { requireConnection, stop, psql, isolatedDatabase, dropIsolated } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '035_nightly_maintenance_run.sql'),
  'utf8',
);

const conn = (() => {
  const base = requireConnection();
  return base ? isolatedDatabase(base) : null;
})();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[nightlyMaintenanceSql] no Postgres available; behavioral SQL test skipped');

// pg_cron's real shape: `cron.job` keyed by jobid, `cron.schedule` upserting by name, and
// `cron.unschedule` taking the id. A stub that only knew the name overload would let the
// migration pass here and fail on deploy.
const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema cron;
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
create function cron.unschedule(p_jobid bigint) returns boolean language sql as
  $$ delete from cron.job where jobid = p_jobid returning true $$;

-- The three steps, stubbed. Each one bumps its own sequence, which survives a rollback:
-- that is how "the other steps still ran" is observable when the whole run is undone.
create sequence public.step_matches;
create sequence public.step_anon;
create sequence public.step_pipeline;
create table public.step_calls (step text not null, ran_at timestamptz not null default now());
create or replace function public.lotto_delete_old_matches() returns integer language plpgsql as
  $$ begin perform nextval('public.step_matches'); insert into public.step_calls (step) values ('matches'); return 0; end $$;
create or replace function public.lotto_delete_stale_anonymous_users() returns integer language plpgsql as
  $$ begin perform nextval('public.step_anon'); insert into public.step_calls (step) values ('anon'); return 0; end $$;
create or replace function public.lotto_check_pipeline() returns void language plpgsql as
  $$ begin perform nextval('public.step_pipeline'); insert into public.step_calls (step) values ('pipeline'); end $$;

-- The three jobs the migration removes.
insert into cron.job (jobname, schedule, command) values
  ('lotto-matches-retention', '23 1 * * *', 'select 1'),
  ('lotto-stale-anonymous-cleanup', '43 1 * * *', 'select 1'),
  ('lotto-pipeline-health', '30 5 * * *', 'select 1');
`;

// `last_value` alone cannot tell "never called" from "called once": a fresh sequence
// reports 1 either way. `is_called` is the flag that records it, so the probe carries both.
const probe = (name: string) => `(select last_value || ':' || is_called from public.${name})`;
const steps = () =>
  psql(conn, `select ${probe('step_matches')} || '|' || ${probe('step_anon')} || '|' || ${probe('step_pipeline')};`);

maybe('one nightly maintenance run (#319)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });

  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('schedules one job and removes the three standalone ones', () => {
    expect(
      psql(conn, "select jobname || '|' || schedule from cron.job order by jobname;"),
    ).toBe('lotto-maintenance-nightly|30 5 * * *');
    // The migration applied: the function it schedules exists.
    expect(psql(conn, "select count(*) from pg_proc where proname = 'lotto_run_nightly_maintenance';")).toBe('1');
  });

  it('runs every step, then fails the run when one of them failed', () => {
    // The first step raises. The run must still reach the other two, and must fail.
    psql(
      conn,
      `create or replace function public.lotto_delete_old_matches() returns integer language plpgsql as
         $$ begin raise exception 'retention exploded'; end $$;`,
    );

    expect(() => psql(conn, 'select public.lotto_run_nightly_maintenance();')).toThrow(/retention exploded/);

    // Sequences are not transactional, so they prove the later steps ran even though the
    // whole run rolled back. The first step threw before touching its sequence, so its
    // is_called is still false; the other two ran once each.
    expect(steps()).toBe('1:false|1:true|1:true');
  });

  it('succeeds when every step succeeds', () => {
    // Put the working first step back: the previous test replaced it with one that raises.
    psql(
      conn,
      `create or replace function public.lotto_delete_old_matches() returns integer language plpgsql as
         $$ begin perform nextval('public.step_matches'); insert into public.step_calls (step) values ('matches'); return 0; end $$;`,
    );

    psql(conn, 'select public.lotto_run_nightly_maintenance();');

    // The first step now runs too (1, called), and the other two take their second value.
    expect(steps()).toBe('1:true|2:true|2:true');
    // The successful run commits: its side effects are there afterwards.
    expect(psql(conn, 'select count(*) from public.step_calls;')).toBe('3');
  });
});
