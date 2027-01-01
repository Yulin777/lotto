/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #54 behavioral test: the match-job queue is SQL, so a string-match spec cannot tell
// whether the claim, the retry and the completion gate actually work. This runs migration
// 029 on a throwaway Postgres and drives the functions the edge function calls.
const { requireConnection, isolatedDatabase, dropIsolated, stop, psql } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '029_match_jobs.sql'),
  'utf8',
);

const base = requireConnection();
const conn = base ? isolatedDatabase(base, 'lotto_match_jobs') : null;
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[matchJobsSql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
create schema cron;
create table cron.jobs (jobname text primary key, schedule text, command text);
create function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint language sql as
  $$ insert into cron.jobs values (p_name, p_schedule, p_command)
     on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command
     returning 1::bigint $$;
create schema vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);
insert into vault.decrypted_secrets values ('lotto_fetch_draw_results', 'test-secret');
create table public.draws (draw_number integer primary key);
insert into public.draws values (3999);
`;

maybe('match-job queue (migration 029, #54)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });
  afterAll(() => {
    dropIsolated();
    stop();
  });

  beforeEach(() => {
    psql(conn, 'delete from public.match_jobs;');
  });

  it('plans one row per batch and stays idempotent when replayed', () => {
    expect(psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 26, true);')).toBe('26');
    // The chain can be replayed by a resume or a redeploy; the plan must not grow.
    expect(psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 26, true);')).toBe('26');
    expect(psql(conn, 'select count(*) from public.match_jobs where draw_number = 3999;')).toBe('26');
    expect(psql(conn, 'select count(*) from public.match_jobs where batch_index = 25;')).toBe('1');
  });

  it('keeps the notify flag of the first plan, so a replay cannot turn a backfill into a push', () => {
    psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 2, false);');
    psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 2, true);');
    expect(psql(conn, 'select count(*) from public.match_jobs where notify;')).toBe('0');
  });

  it('claims the lowest offset, spends an attempt and clears the last error', () => {
    psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 3, true);');
    psql(conn, "update public.match_jobs set last_error = 'boom', status = 'pending' where batch_index = 0;");

    expect(psql(conn, 'select batch_index from public.lotto_claim_next_match_job(3999);')).toBe('0');
    expect(psql(conn, 'select status from public.match_jobs where batch_index = 0;')).toBe('running');
    expect(psql(conn, 'select attempts from public.match_jobs where batch_index = 0;')).toBe('1');
    expect(psql(conn, 'select last_error is null from public.match_jobs where batch_index = 0;')).toBe('t');

    // The next claim is the next batch, not the one already running.
    expect(psql(conn, 'select batch_index from public.lotto_claim_next_match_job(3999);')).toBe('1');
  });

  it('leaves a running batch alone until its claim times out', () => {
    psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 2, true);');
    psql(conn, 'select public.lotto_claim_next_match_job(3999);');

    // A healthy invocation holds its claim; nothing else may steal the batch.
    expect(psql(conn, 'select count(*) from public.lotto_claim_next_match_job(3999);')).toBe('1');

    // A killed invocation never reports back: after the claim timeout the batch is claimable again.
    psql(conn, "update public.match_jobs set claimed_at = now() - interval '11 minutes' where batch_index = 0;");
    expect(psql(conn, 'select batch_index from public.lotto_claim_next_match_job(3999);')).toBe('0');
    expect(psql(conn, 'select attempts from public.match_jobs where batch_index = 0;')).toBe('2');
  });

  it('puts a failed batch back with its error, and fails it once the attempts are spent', () => {
    psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 1, true);');

    psql(conn, 'select public.lotto_claim_next_match_job(3999);');
    expect(psql(conn, "select public.lotto_finish_match_job(3999, 0, 'database error');")).toBe('pending');
    expect(psql(conn, "select last_error from public.match_jobs where batch_index = 0;")).toBe('database error');

    psql(conn, 'select public.lotto_claim_next_match_job(3999);');
    expect(psql(conn, "select public.lotto_finish_match_job(3999, 0, 'database error');")).toBe('pending');

    psql(conn, 'select public.lotto_claim_next_match_job(3999);');
    expect(psql(conn, "select public.lotto_finish_match_job(3999, 0, 'database error');")).toBe('failed');
    expect(psql(conn, 'select attempts from public.match_jobs where batch_index = 0;')).toBe('3');
    // A failed batch is not retried again.
    expect(psql(conn, 'select count(*) from public.lotto_claim_next_match_job(3999);')).toBe('0');
  });

  it('marks a clean batch done and reports progress for the notification gate', () => {
    psql(conn, 'select public.lotto_enqueue_match_jobs(3999, 3, true);');
    psql(conn, 'select public.lotto_claim_next_match_job(3999);');
    expect(psql(conn, 'select public.lotto_finish_match_job(3999, 0, null);')).toBe('done');
    expect(psql(conn, 'select finished_at is not null from public.match_jobs where batch_index = 0;')).toBe('t');

    expect(psql(conn, 'select total || \':\' || done || \':\' || open || \':\' || failed from public.lotto_match_job_progress(3999);'))
      .toBe('3:1:2:0');

    psql(conn, 'select public.lotto_claim_next_match_job(3999);');
    psql(conn, "select public.lotto_finish_match_job(3999, 1, 'boom');");
    expect(psql(conn, 'select total || \':\' || done || \':\' || open || \':\' || failed from public.lotto_match_job_progress(3999);'))
      .toBe('3:1:2:0');
  });

  it('schedules the five-minute resume and keeps the secret check', () => {
    expect(psql(conn, "select schedule from cron.jobs where jobname = 'lotto-match-jobs-resume';")).toBe('*/5 * * * *');
    expect(psql(conn, "select command like '%computeMatches%' from cron.jobs where jobname = 'lotto-match-jobs-resume';")).toBe('t');
    // A catch-up of several draws drains three per tick instead of one.
    expect(psql(conn, "select command like '%limit 3%' from cron.jobs where jobname = 'lotto-match-jobs-resume';")).toBe('t');
  });

  it('refuses to schedule the resume without the vault secret', () => {
    psql(conn, "delete from vault.decrypted_secrets where name = 'lotto_fetch_draw_results';");
    // The migration raises instead of scheduling a job that would 401 every five minutes.
    expect(() => psql(conn, migration)).toThrow(/vault secret lotto_fetch_draw_results is missing/);
    psql(conn, "insert into vault.decrypted_secrets values ('lotto_fetch_draw_results', 'test-secret');");
  });
});
