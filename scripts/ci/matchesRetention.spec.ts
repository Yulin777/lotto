import { readFileSync } from 'node:fs';
import { join } from 'node:path';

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

  it('runs the cleanup daily with pg_cron', () => {
    expect(sql).toContain("cron.schedule('lotto-matches-retention', '23 1 * * *', 'select public.lotto_delete_old_matches()')");
  });

  it('keeps the cleanup function private and pins search_path', () => {
    expect(sql).toContain('security definer');
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain('revoke all on function public.lotto_delete_old_matches(integer) from public, anon, authenticated');
  });
});
