import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '014_smart_picks_server_week.sql'),
  'utf8',
);
const sql = migration.toLowerCase();
const entitlements = readFileSync(join(__dirname, '..', '..', 'lib', 'entitlements.ts'), 'utf8');

// CI has no Postgres, so these guard the shape of the fix rather than run it:
// the week must come from Jerusalem time on the server, and the client must not
// be able to name a week or a user at all (#84).
describe('the free Expert Pick week is derived on the server (#84)', () => {
  it('derives the week from Asia/Jerusalem time, not from the caller', () => {
    expect(sql).toMatch(/date_trunc\('week', \(p_at at time zone 'asia\/jerusalem'\)\)/);
  });

  it('drops the client-supplied week from increment_smart_picks', () => {
    expect(sql).toContain('drop function if exists public.increment_smart_picks(uuid, date)');
    expect(sql).toMatch(/create or replace function public\.increment_smart_picks\(\)/);
    expect(sql).not.toContain('p_week_start date');
  });

  it('increments only for the authenticated user', () => {
    expect(sql).toMatch(/v_user uuid := auth\.uid\(\)/);
    expect(sql).toContain("raise exception 'unauthorized'");
  });

  it('reads usage through the same server-side week', () => {
    expect(sql).toMatch(/create or replace function public\.smart_picks_used\(\)/);
    expect(sql).toContain('and u.week_start = public.usage_week_start(now())');
  });

  it('leaves the client no week to send and no week to compute', () => {
    expect(entitlements).not.toContain('p_week_start');
    expect(entitlements).not.toContain('toISOString');
    expect(entitlements).toContain("supabase.rpc('increment_smart_picks')");
    expect(entitlements).toContain("supabase.rpc('smart_picks_used')");
  });
});
