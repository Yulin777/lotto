/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #36 review: the Pro gate is a row policy, so it can only be trusted if it is the
// only permissive SELECT policy on the table and re-applying the migration leaves one.
const { requireConnection, stop, psql, isolatedDatabase, dropIsolated } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '025_gate_pro_analytics_ranges.sql'),
  'utf8',
);

// Its own database: these suites create the same tables and run in parallel (#127).
const conn = (() => {
  const base = requireConnection();
  return base ? isolatedDatabase(base) : null;
})();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[analyticsGateSql] no Postgres available; behavioral SQL test skipped');

const setup = `
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create table public.subscriptions (
  user_id uuid primary key,
  status text not null default 'none',
  expires_at timestamptz
);
create table public.analytics_cache (
  id bigserial primary key,
  stat_type text not null,
  time_range text not null,
  data jsonb
);
alter table public.analytics_cache enable row level security;
create policy "Public read analytics" on public.analytics_cache for select using (true);
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
`;

const policyCount = () =>
  psql(
    conn,
    "select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname = 'analytics_cache' and p.polcmd = 'r';",
  );

maybe('Pro analytics gate (#36)', () => {
  beforeAll(() => psql(conn, setup));
  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('replaces the public-read policy with the gated one', () => {
    psql(conn, migration);
    expect(policyCount()).toBe('1');
    const names = psql(
      conn,
      "select polname from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname = 'analytics_cache';",
    );
    expect(names).toBe('Read free ranges, and Pro ranges as a subscriber');
  });

  it('can be applied twice without leaving two policies behind', () => {
    psql(conn, migration);
    expect(policyCount()).toBe('1');
  });

  it('cannot remove a stray permissive policy, and says so at apply time', () => {
    psql(conn, 'create policy "Another public read" on public.analytics_cache for select using (true);');
    psql(conn, migration);

    // Name-based drops cannot see drift, so the stray survives and the gate is ORed
    // away by it. That is the documented limit of this migration; what it can do is
    // warn the person applying it, which the next assertion pins.
    expect(policyCount()).toBe('2');
    expect(migration).toMatch(/RAISE WARNING 'analytics_cache still has permissive SELECT policies/);

    psql(conn, 'drop policy "Another public read" on public.analytics_cache;');
  });
});
