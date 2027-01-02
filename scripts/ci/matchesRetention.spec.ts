import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

// #55: match rows older than 1 year are deleted daily by pg_cron.
const sql = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '014_matches_retention.sql'),
  'utf8',
).toLowerCase();

describe('matches retention (#55)', () => {
  it('deletes only matches older than 1 year', () => {
    expect(sql).toMatch(/where old\.created_at < now\(\) - interval '1 year'/);
    expect(sql).toContain('limit greatest(p_batch_limit, 0)');
    expect(sql).not.toMatch(/truncate|drop table/);
  });

  it('runs the cleanup daily inside the one nightly maintenance run (#319)', () => {
    // 035 merged the three nightly jobs: the standalone schedule is gone and this
    // function is one step of the merged run, which is still daily.
    const nightly = read('supabase', 'migrations', '035_nightly_maintenance_run.sql');
    expect(nightly).toContain('perform public.lotto_delete_old_matches();');
    expect(nightly).toContain("cron.schedule('lotto-maintenance-nightly', '30 5 * * *'");
    // 014 keeps its own schedule line - migrations are history - and 035 removes it.
    expect(nightly).toContain("array['lotto-matches-retention', 'lotto-stale-anonymous-cleanup', 'lotto-pipeline-health']");
  });

  it('keeps the cleanup function private and pins search_path', () => {
    expect(sql).toContain('security definer');
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain('revoke all on function public.lotto_delete_old_matches(integer) from public, anon, authenticated');
  });
});
