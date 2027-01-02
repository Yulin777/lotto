import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '019_smart_picks_server_week.sql'),
  'utf8',
);
const sql = migration.toLowerCase();
const entitlements = readFileSync(join(__dirname, '..', '..', 'lib', 'entitlements.ts'), 'utf8');
// The RPC calls themselves live in the repository since #57; the client-side
// shape this guards (no week sent, no week computed) spans both files.
const entitlementsRepository = readFileSync(
  join(__dirname, '..', '..', 'lib', 'entitlementsRepository.ts'),
  'utf8',
);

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

  it('keeps the read side working after the helper is revoked', () => {
    // smart_picks_used runs as the caller, so the revoke below would take the
    // week helper away from it and the free cap would read as 0 forever (#84).
    expect(sql).toContain('revoke all on function public.usage_week_start(timestamptz) from public');
    expect(sql).toMatch(
      /create or replace function public\.smart_picks_used\(\)[\s\S]*?language sql\s+security definer/,
    );
  });

  it('leaves the client no week to send and no week to compute', () => {
    expect(entitlements).not.toContain('p_week_start');
    expect(entitlements).not.toContain('toISOString');
    expect(entitlementsRepository).not.toContain('p_week_start');
    expect(entitlementsRepository).toContain("supabase.rpc('increment_smart_picks')");
    expect(entitlementsRepository).toContain("supabase.rpc('smart_picks_used')");
  });
});
