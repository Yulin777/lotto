/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #319 behavioural test: nothing in CI executes a migration, so a syntax error in one is
// invisible to every source-text gate. This applies 036 on a throwaway Postgres and
// proves the removal half is idempotent, which is the part that needs no exception
// handler only if it really matches zero rows the second time.
const { requireConnection, stop, psql, isolatedDatabase, dropIsolated } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '036_precompute_weekly.sql'),
  'utf8',
);

const conn = (() => {
  const base = requireConnection();
  return base ? isolatedDatabase(base) : null;
})();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[precomputeWeeklySql] no Postgres available; behavioral SQL test skipped');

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
insert into cron.job (jobname, schedule, command) values ('lotto-precompute-analytics-daily', '17 3 * * *', 'select 1');
`;

maybe('the stats cache refreshes weekly (#319)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });

  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('schedules the weekly job and removes the daily one', () => {
    expect(psql(conn, "select jobname || '|' || schedule from cron.job order by jobname;")).toBe(
      'lotto-precompute-analytics-weekly|17 3 * * 0',
    );
  });

  it('keeps the request the daily job made', () => {
    const command = psql(conn, "select command from cron.job where jobname = 'lotto-precompute-analytics-weekly';");
    expect(command).toContain('functions/v1/precomputeAnalytics');
    expect(command).toContain("name = 'lotto_fetch_draw_results'");
  });

  it('is idempotent: applying it again neither fails nor duplicates a job', () => {
    // The removal is a `select ... from cron.job where jobname = ...`, so the second run
    // matches no row. If it needed an exception handler to survive, this would throw.
    psql(conn, migration);

    expect(psql(conn, 'select count(*) from cron.job;')).toBe('1');
    expect(psql(conn, "select schedule from cron.job where jobname = 'lotto-precompute-analytics-weekly';")).toBe(
      '17 3 * * 0',
    );
  });
});
