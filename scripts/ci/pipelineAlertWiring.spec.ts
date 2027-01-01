import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('draw-night alert wiring (#99)', () => {
  const workflow = read('.github/workflows/pipeline-health.yml');
  const migration = read('supabase/migrations/026_pg_net_failures.sql');

  test('the workflow may write issues and does nothing else with the token', () => {
    expect(workflow).toMatch(/permissions:\s*\n\s*contents: read/);
    expect(workflow).toMatch(/issues: write/);
  });

  test('the check output survives to the alert step, and a failure still fails the job', () => {
    expect(workflow).toContain('set -o pipefail');
    expect(workflow).toContain('tee /tmp/pipeline-health.txt');
    expect(workflow).toContain('HEALTH_SUMMARY_FILE: /tmp/pipeline-health.txt');
  });

  test('an overlapping manual run cannot open a second issue', () => {
    expect(workflow).toMatch(/concurrency:\s*\n\s*group: pipeline-health/);
  });

  test('the alert runs only when the check failed', () => {
    expect(workflow).toMatch(/if: failure\(\)[\s\S]*raisePipelineAlert\.cjs/);
  });

  test('the snapshot migration keeps the history the response log drops', () => {
    const snapshots = read('supabase/migrations/027_pg_net_failure_snapshots.sql');
    expect(snapshots).toContain("'lotto-http-failure-snapshot'");
    expect(snapshots).toMatch(/\*\/30 \* \* \* \*/);
    expect(snapshots).toMatch(/add column if not exists value integer/);
    expect(snapshots).toContain('lotto_http_failures_report');
  });

  test('the pg_net check reads the response log and stays quiet without pg_net', () => {
    expect(migration).toContain('net._http_response');
    expect(migration).toMatch(/to_regclass\('net\._http_response'\) is null/);
    expect(migration).toContain('timed_out');
    expect(migration).toContain('error_msg is not null');
  });

  test('the count function is callable by the check and the pipeline checker keeps its row', () => {
    expect(migration).toMatch(/grant execute on function public\.lotto_http_failures\(timestamptz\) to anon, authenticated/);
    expect(migration).toMatch(/create or replace function public\.lotto_check_pipeline\(\)/);
    expect(migration).toContain("'http_sends'");
    expect(migration).toMatch(/revoke execute on function public\.lotto_check_pipeline\(\) from public, anon, authenticated/);
  });
});
