import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

const migration = read('supabase', 'migrations', '018_notification_runs.sql');
const sql = migration.toLowerCase();
const fn = read('supabase', 'functions', 'sendNotifications', 'index.ts');
// The cadence moved out of 018 and into its own migration (#319); the predicate
// stayed behind, so both files are read here.
const cadence = read('supabase', 'migrations', '033_notification_retry_cadence.sql');

// The edge function runs on Deno against a live project and the repo has no Deno
// test harness, so this pins the claim protocol rather than executing it (#89).
describe('one notification run per draw (#89)', () => {
  it('claims the draw with a primary key on draw_number', () => {
    expect(sql).toMatch(/create table if not exists public\.notification_runs/);
    expect(sql).toMatch(/draw_number integer primary key/);
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/revoke all on public\.notification_runs from anon, authenticated/);
  });

  it('treats an existing claim as a no-op instead of sending again', () => {
    const claim = fn.indexOf(".from('notification_runs')\n      .insert({ draw_number: drawNumber })");
    const send = fn.indexOf('await fetch(EXPO_PUSH_URL');

    expect(claim).toBeGreaterThan(-1);
    expect(fn).toMatch(/claimError\.code === '23505'/);
    expect(claim).toBeLessThan(send);
  });

  it('records the run when it finishes and releases the claim when it throws', () => {
    expect(fn).toMatch(/\.update\(\{ finished_at: new Date\(\)\.toISOString\(\), sent, failed \}\)/);
    expect(fn).toMatch(/if \(claimedDrawNumber === null\) return;/);
    expect(fn).toMatch(/\.delete\(\)\s*\n\s*\.eq\('draw_number', drawToRelease\)/);
    expect(fn).toMatch(/Unexpected error:[\s\S]{0,400}else \{\s*await releaseClaim\(\);/);
  });

  it('gives the claim back when a run fails before sending', () => {
    const releases = fn.match(/await releaseClaim\(\);/g) ?? [];
    // catch block plus the three database-error paths after the claim
    expect(releases.length).toBeGreaterThanOrEqual(4);
    expect(fn).toMatch(/Token fetch failed:[\s\S]{0,160}await releaseClaim\(\);/);
    expect(fn).toMatch(/Latest draw lookup failed:[\s\S]{0,160}await releaseClaim\(\);/);
    expect(fn).toMatch(/Set owner fetch failed:[\s\S]{0,160}await releaseClaim\(\);/);
  });

  it('releases the claim when Expo accepted nothing, so the retry can send', () => {
    // A total Expo failure used to finish the run and keep the claim, which lost
    // that draw's alert for good (#89).
    expect(fn).toMatch(/if \(sent === 0 && failed > 0\) \{[\s\S]{0,400}await releaseClaim\(\);/);
    expect(fn).toMatch(/No notification could be sent/);
  });

  it('keeps the claim when part of the draw was already sent', () => {
    // Releasing after a partial send would make the caller's retry push the same
    // alert again to everyone who already received it (#89).
    expect(fn).toMatch(/if \(sentTotal > 0\) \{[\s\S]{0,200}await finishClaim\(sentTotal, failedTotal\);/);
    expect(fn).toMatch(/sentTotal = sent;/);
  });

  it('closes the claim when an older draw is skipped instead of stranding it', () => {
    expect(fn).toMatch(/no push`\);\s*\/\/[\s\S]{0,300}await finishClaim\(0, 0\);/);
  });

  it('takes over a claim that a killed run left behind', () => {
    expect(fn).toMatch(/CLAIM_TIMEOUT_MS/);
    expect(fn).toMatch(/finished_at === null/);
    expect(fn).toMatch(/took over an abandoned claim/);
    const timeout = /CLAIM_TIMEOUT_MS = (\d+) \* 60 \* 1000/.exec(fn);
    expect(timeout).not.toBeNull();
  });
});

describe('a run that dies mid-send is retried (#89 review)', () => {
  const sql = readFileSync(
    join(__dirname, '..', '..', 'supabase', 'migrations', '018_notification_runs.sql'),
    'utf8',
  );

  it('schedules a retry that only picks up a claim left open past the timeout', () => {
    expect(cadence).toMatch(/r\.finished_at is null/);
    expect(cadence).toMatch(/r\.started_at < now\(\) - interval '15 minutes'/);
    // The request body is the one 018 shipped: this migration changes when the job
    // runs, not what it sends.
    expect(cadence).toContain('functions/v1/sendNotifications');
    expect(cadence).toContain('drawNumber');
  });

  it('retries every 30 minutes through the draw window and hourly outside it (#319)', () => {
    expect(cadence).toContain(
      "cron.schedule('lotto-notification-retry-draw-night', '7,37 19-23 * * 2,6'",
    );
    expect(cadence).toContain(
      "cron.schedule('lotto-notification-retry-draw-night-late', '7,37 0-1 * * 3,0'",
    );
    // A run can start outside the window (lotto-sync-hourly inserts a late draw), and
    // the retry is the only thing that clears a stuck one, so an out-of-window
    // cadence stays. It keeps the old job name, so pg_cron replaces the ten-minute
    // schedule instead of running both.
    expect(cadence).toContain("cron.schedule('lotto-notification-retry', '17 * * * *'");
    expect(cadence).not.toContain("'*/10 * * * *'");
  });

  it('fails at apply time when the secret the retry needs is missing', () => {
    expect(sql).toMatch(/raise exception 'vault secret lotto_fetch_draw_results is missing/);
    // The new schedules keep the same guard, since they make the same request.
    expect(cadence).toMatch(/raise exception 'vault secret lotto_fetch_draw_results is missing/);
  });
});
