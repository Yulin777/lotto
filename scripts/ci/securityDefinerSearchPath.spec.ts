import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sql = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '013_increment_smart_picks_search_path.sql'),
  'utf8',
).toLowerCase();

describe('increment_smart_picks pins search_path', () => {
  it('is security definer with an empty search_path', () => {
    expect(sql).toContain('security definer');
    expect(sql).toMatch(/set search_path = ''/);
  });

  it('schema-qualifies usage_limits and keeps the caller check', () => {
    expect(sql).toContain('insert into public.usage_limits');
    expect(sql).toContain('auth.uid() is distinct from p_user_id');
  });
});
