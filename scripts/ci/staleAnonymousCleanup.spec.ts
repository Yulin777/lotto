import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #56: anonymous users inactive for 90 days are deleted daily, with their data.
// Registered users must never be touched.
const sql = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '015_cleanup_stale_anonymous_users.sql'),
  'utf8',
).toLowerCase();

describe('stale anonymous user cleanup (#56)', () => {
  it('selects only anonymous users', () => {
    expect(sql).toMatch(/where u\.is_anonymous is true/);
  });

  it('re-checks is_anonymous when deleting, and deletes nothing else from auth.users', () => {
    const deletes = [...sql.matchAll(/delete from auth\.users[\s\S]*?;/g)].map((m) => m[0]);
    expect(deletes).toHaveLength(1);
    expect(deletes[0]).toContain('u.id = any (stale)');
    expect(deletes[0]).toContain('u.is_anonymous is true');
  });

  it('skips users with a linked non-anonymous identity', () => {
    expect(sql).toMatch(/i\.provider <> 'anonymous'/);
  });

  it('requires 90 days without activity, counting sessions and saved sets', () => {
    expect(sql).toContain("interval '90 days'");
    expect(sql).toContain('from auth.sessions s where s.user_id = u.id');
    expect(sql).toContain('from public.sets st where st.user_id = u.id');
  });

  it('removes refresh tokens and relies on cascades for the user data', () => {
    expect(sql).toContain('delete from auth.refresh_tokens rt');
  });

  it('runs daily with pg_cron and keeps the function private', () => {
    expect(sql).toContain("cron.schedule('lotto-stale-anonymous-cleanup', '43 1 * * *'");
    expect(sql).toContain('security definer');
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain('revoke all on function public.lotto_delete_stale_anonymous_users(integer) from public, anon, authenticated');
  });
});
