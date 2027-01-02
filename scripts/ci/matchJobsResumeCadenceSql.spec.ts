/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #319 behavioural test: nothing in CI executes a migration, so a syntax error in one is
// invisible to every source-text gate. This applies 029 and then 038 on a throwaway
// Postgres and checks what the second one actually leaves in cron: the new cadence, the old
// five-minute job replaced rather than left beside it, and the command it runs unchanged.
const { requireConnection, isolatedDatabase, dropIsolated, stop, psql } = require('./sqlTestDb.cjs');
const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');
const queue = read('supabase', 'migrations', '029_match_jobs.sql');
const cadence = read('supabase', 'migrations', '038_match_jobs_resume_cadence.sql');

const base = requireConnection();
const conn = base ? isolatedDatabase(base, 'lotto_match_jobs_cadence') : null;
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[matchJobsResumeCadenceSql] no Postgres available; behavioral SQL test skipped');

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
`;

// Fires per week for a cron line, expanded rather than assumed, so a typo in a range or a
// wildcard shows up as a wrong count instead of passing. `max` is the field's own bound.
const expand = (field: string, max: number): number[] => {
  if (field === '*') return Array.from({ length: max + 1 }, (_, i) => i);
  if (field.startsWith('*/')) {
    const step = Number(field.slice(2));
    const out: number[] = [];
    for (let i = 0; i <= max; i += step) out.push(i);
    return out;
  }
  return field.split(',').flatMap((part) => {
    const [from, to] = part.split('-');
    if (to === undefined) return [Number(from)];
    const out: number[] = [];
    for (let i = Number(from); i <= Number(to); i += 1) out.push(i);
    return out;
  });
};
const firesPerWeek = (schedule: string): number => {
  const [minutes, hours, , , days] = schedule.split(' ');
  return expand(minutes, 59).length * expand(hours, 23).length * expand(days, 6).length;
};

maybe('match-job resume cadence (migration 038, #319)', () => {
  let fiveMinuteCommand = '';
  let fiveMinuteSchedule = '';

  beforeAll(() => {
    psql(conn, setup);
    psql(conn, queue);
    fiveMinuteCommand = psql(
      conn,
      "select command from cron.jobs where jobname = 'lotto-match-jobs-resume';",
    );
    fiveMinuteSchedule = psql(
      conn,
      "select schedule from cron.jobs where jobname = 'lotto-match-jobs-resume';",
    );
    psql(conn, cadence);
  });
  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('starts from the five-minute job 029 installed', () => {
    // Guards the comparison below: if 029 stops scheduling at */5, the rest of this file is
    // testing a schedule that was never live.
    expect(fiveMinuteSchedule).toBe('*/5 * * * *');
    expect(fiveMinuteCommand).toContain('computeMatches');
  });

  it('keeps the job and its command, and changes only when it runs', () => {
    const command = psql(conn, "select command from cron.jobs where jobname = 'lotto-match-jobs-resume';");
    // Byte-identical to 029's: the predicate, the three-draw limit and the request body all
    // stay, which is what makes this a cadence change and not a behaviour change.
    expect(command).toBe(fiveMinuteCommand);
    expect(command).toContain('limit 3');
    expect(command).toContain('lotto_match_job_claim_timeout()');
    expect(command).toContain('lotto_match_job_max_attempts()');
    expect(command).toContain('functions/v1/computeMatches');
    expect(command).toContain('drawNumber');
    expect(psql(conn, "select schedule from cron.jobs where jobname = 'lotto-match-jobs-resume';")).toBe('23 * * * *');
  });

  it('leaves no five-minute schedule behind under any name', () => {
    // cron.schedule is keyed on the job name, so reusing it is what removes the old
    // schedule; an orphaned copy would keep waking the disk (#319).
    expect(psql(conn, "select count(*) from cron.jobs where schedule = '*/5 * * * *';")).toBe('0');
    expect(psql(conn, "select count(*) from cron.jobs where jobname like 'lotto-match-jobs-resume%';")).toBe('3');
  });

  it('resumes every fifteen minutes through a draw night and the small hours after', () => {
    expect(
      psql(conn, "select schedule from cron.jobs where jobname = 'lotto-match-jobs-resume-draw-night';"),
    ).toBe('4,19,34,49 19-23 * * 2,6');
    expect(
      psql(conn, "select schedule from cron.jobs where jobname = 'lotto-match-jobs-resume-draw-night-late';"),
    ).toBe('4,19,34,49 0-1 * * 3,0');
    // Same command as the hourly job: the window changes when it runs, not what it does.
    expect(
      psql(
        conn,
        "select count(*) from cron.jobs where jobname like 'lotto-match-jobs-resume%' and command = (select command from cron.jobs where jobname = 'lotto-match-jobs-resume');",
      ),
    ).toBe('3');
  });

  it('wakes 224 times a week instead of 2,016, and no faster than the claim timeout', () => {
    const schedules = psql(conn, "select schedule from cron.jobs where jobname like 'lotto-match-jobs-resume%' order by jobname;")
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean);
    const total = schedules.reduce((sum: number, s: string) => sum + firesPerWeek(s), 0);

    expect(firesPerWeek('*/5 * * * *')).toBe(2016);
    expect(total).toBe(224);
    // A batch cannot be re-claimed until lotto_match_job_claim_timeout() (ten minutes) has
    // passed, so a cadence faster than that would only add wakes that find nothing to do.
    // Checked within each schedule, not across them: the hourly :23 tick can land four
    // minutes after the window's :19 tick on a draw night, which is one extra wake an hour
    // and harmless, since the predicate decides what actually gets posted.
    for (const schedule of schedules) {
      const minutes = expand(schedule.split(' ')[0], 59);
      const gaps = minutes.map((m, i) =>
        i === 0 ? m + 60 - minutes[minutes.length - 1] : m - minutes[i - 1],
      );
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(10);
    }
  });

  it('fails at apply time when the secret it needs is missing', () => {
    psql(conn, 'delete from vault.decrypted_secrets;');
    expect(() => psql(conn, cadence)).toThrow(/lotto_fetch_draw_results is missing/);
    psql(conn, "insert into vault.decrypted_secrets values ('lotto_fetch_draw_results', 'test-secret');");
  });
});
