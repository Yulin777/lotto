import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

const migration = read('supabase', 'migrations', '023_pipeline_health.sql');
const nightly = read('supabase', 'migrations', '035_nightly_maintenance_run.sql');
const workflow = read('.github', 'workflows', 'pipeline-health.yml');
const runbook = read('docs', 'runbook.md');

describe('pipeline_health migration', () => {
  it('records each check as a row rather than failing the whole run', () => {
    expect(migration).toContain('create table if not exists pipeline_health');
    expect(migration).toMatch(/status text not null check \(status in \('ok', 'fail'\)\)/);
    expect(migration).toContain('insert into pipeline_health');
  });

  it('checks the draw, the matches and the analytics cache', () => {
    expect(migration).toContain("'draw_stored'");
    expect(migration).toContain("'matches_computed'");
    expect(migration).toContain("'analytics_fresh'");
  });

  it('is scheduled daily after the draw-night window', () => {
    // 035 merged the three nightly jobs into one run at the same 05:30 UTC (#319):
    // the check still runs after the draw-night window, just from the merged job.
    expect(nightly).toContain('perform public.lotto_check_pipeline();');
    expect(nightly).toContain("cron.schedule('lotto-maintenance-nightly', '30 5 * * *'");
    // 023 keeps its own schedule line - migrations are history - and 035 removes it.
    expect(nightly).toContain("array['lotto-matches-retention', 'lotto-stale-anonymous-cleanup', 'lotto-pipeline-health']");
  });

  it('lets the anon REST check count matches without exposing rows', () => {
    expect(migration).toContain('create or replace function public.lotto_matches_count');
    expect(migration).toMatch(/grant execute on function public\.lotto_matches_count\(integer\) to anon/);
  });

  it('lets the anon REST check count notification runs without reading the log', () => {
    // The log is service-role only, so the anon key cannot read it directly and
    // the check would skip for ever (#153 review).
    expect(migration).toContain('create or replace function public.lotto_notification_runs');
    expect(migration).toMatch(/grant execute on function public\.lotto_notification_runs\(integer\) to anon/);
    expect(migration).toContain("to_regclass('public.notification_runs') is null");
  });

  it('does not let a client role run the checker', () => {
    expect(migration).toMatch(/revoke execute on function public\.lotto_check_pipeline\(\) from public, anon, authenticated/);
  });
});

describe('the GitHub checks', () => {
  it('runs the pipeline health check after the freshness check', () => {
    expect(workflow).toContain("cron: '10 8 * * *'");
    expect(workflow).toContain('node scripts/ci/checkPipelineHealth.cjs');
  });

  it('documents how to apply a migration and what to check afterwards', () => {
    expect(runbook).toContain('## Applying migrations');
    expect(runbook).toContain('Verify the cron jobs');
    expect(runbook).toContain('Redeploy the Edge Functions');
  });
});
