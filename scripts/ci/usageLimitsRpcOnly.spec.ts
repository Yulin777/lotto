import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sql = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '012_usage_limits_rpc_only.sql'),
  'utf8',
).toLowerCase();

describe('usage_limits writes are RPC-only', () => {
  it('drops the user insert and update policies', () => {
    expect(sql).toContain('drop policy if exists "users update own usage" on public.usage_limits');
    expect(sql).toContain('drop policy if exists "users insert own usage" on public.usage_limits');
  });

  it('revokes direct writes from anon and authenticated', () => {
    expect(sql).toMatch(/revoke insert, update, delete, truncate on public\.usage_limits from anon, authenticated/);
  });

  it('adds a non-negative check on smart_picks_used', () => {
    expect(sql).toMatch(/check \(smart_picks_used >= 0\)/);
  });

  it('keeps the select policy so users can still read their usage', () => {
    expect(sql).not.toContain('users read own usage');
  });
});
