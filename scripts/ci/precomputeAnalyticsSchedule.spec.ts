import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

const migration = read('supabase', 'migrations', '022_schedule_precompute_analytics.sql');
const fetchDrawResults = read('supabase', 'functions', 'fetchDrawResults', 'index.ts');
const shared = read('supabase', 'functions', '_shared', 'runPrecomputeAnalytics.ts');

describe('precomputeAnalytics has its own schedule (#100)', () => {
  it('schedules the function daily through pg_cron', () => {
    expect(migration).toContain("cron.schedule('lotto-precompute-analytics-daily', '17 3 * * *'");
  });

  it('calls the precomputeAnalytics endpoint with the scheduler vault secret', () => {
    expect(migration).toContain('functions/v1/precomputeAnalytics');
    expect(migration).toContain("name = 'lotto_fetch_draw_results'");
    expect(migration).toContain('net.http_post');
  });
});

describe('fetchDrawResults no longer swallows a precompute failure (#100)', () => {
  it('runs the precompute through the retrying helper', () => {
    expect(fetchDrawResults).toContain('runPrecomputeAnalyticsWithRetry(supabaseAdmin, undefined, undefined, undefined, log)');
    expect(fetchDrawResults).not.toMatch(/catch \(err[^)]*\) \{\s*console\.error\('\[fetchDrawResults\] precomputeAnalytics failed/);
  });

  it('reports the failure as a failed run instead of a 200', () => {
    const respond = fetchDrawResults.slice(
      fetchDrawResults.indexOf('async function respondWithAnalytics'),
    );
    expect(respond).toContain('analyticsRecomputed: false');
    expect(respond).toMatch(/analyticsAttempts: analytics\.attempts,\s*\},\s*500,/);
  });
});

describe('the retry helper', () => {
  it('makes two attempts and returns the outcome instead of throwing', () => {
    expect(shared).toContain('runPrecomputeAnalyticsWithRetry');
    expect(shared).toContain('attempts = 2');
    expect(shared).toContain('ok: false');
  });
});
