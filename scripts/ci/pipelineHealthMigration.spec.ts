import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

const migration = read('supabase', 'migrations', '023_pipeline_health.sql');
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
    expect(migration).toContain("cron.schedule('lotto-pipeline-health', '30 5 * * *'");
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
