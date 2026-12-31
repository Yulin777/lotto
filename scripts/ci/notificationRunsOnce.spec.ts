import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

const migration = read('supabase', 'migrations', '018_notification_runs.sql');
const sql = migration.toLowerCase();
const fn = read('supabase', 'functions', 'sendNotifications', 'index.ts');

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
    expect(fn).toMatch(/Unexpected error:[\s\S]{0,120}await releaseClaim\(\);/);
  });

  it('gives the claim back when a run fails before sending', () => {
    const releases = fn.match(/await releaseClaim\(\);/g) ?? [];
    // catch block plus the three database-error paths after the claim
    expect(releases.length).toBeGreaterThanOrEqual(4);
    expect(fn).toMatch(/Token fetch failed:[\s\S]{0,160}await releaseClaim\(\);/);
    expect(fn).toMatch(/Latest draw lookup failed:[\s\S]{0,160}await releaseClaim\(\);/);
    expect(fn).toMatch(/Set owner fetch failed:[\s\S]{0,160}await releaseClaim\(\);/);
  });

  it('takes over a claim that a killed run left behind', () => {
    expect(fn).toMatch(/CLAIM_TIMEOUT_MS/);
    expect(fn).toMatch(/finished_at === null/);
    expect(fn).toMatch(/took over an abandoned claim/);
    const timeout = /CLAIM_TIMEOUT_MS = (\d+) \* 60 \* 1000/.exec(fn);
    expect(timeout).not.toBeNull();
  });
});
