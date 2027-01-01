/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #36: analytics_cache was public-read, so a caller could fetch the Pro-only
// ranges with the anon key. This runs the migration on a throwaway Postgres and
// asks the database itself, as three different callers, what each can see.
// Skipped locally when no database is available; fails in CI, where one is (#127).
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
if (!conn) console.warn('[analyticsRangesSql] no Postgres available; behavioral SQL test skipped');

const FREE_USER = '00000000-0000-0000-0000-0000000000f1';
const PRO_USER = '00000000-0000-0000-0000-0000000000f2';
const LAPSED_USER = '00000000-0000-0000-0000-0000000000f3';

const setup = `
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
$$;

create table public.analytics_cache (
  id uuid primary key default gen_random_uuid(),
  stat_type text not null,
  time_range text not null,
  data jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now(),
  unique (stat_type, time_range)
);
alter table public.analytics_cache enable row level security;
create policy "Public read analytics" on public.analytics_cache for select using (true);

create table public.subscriptions (
  user_id uuid primary key,
  status text not null default 'none',
  expires_at timestamptz
);
-- Same shape as 006_create_usage_and_subscriptions: a user reads only their own
-- row, and Supabase's default grants let anon/authenticated reach the table at
-- all (RLS, not a missing grant, is what hides the rows).
alter table public.subscriptions enable row level security;
create policy "Users read own subscription" on public.subscriptions
  for select using (auth.uid() = user_id);

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
end $$;
grant usage on schema public, auth to authenticated, anon;
grant select on public.analytics_cache, public.subscriptions to authenticated, anon;

insert into public.subscriptions (user_id, status) values ('${PRO_USER}', 'active');
insert into public.subscriptions (user_id, status, expires_at)
  values ('${LAPSED_USER}', 'active', now() - interval '1 day');

insert into public.analytics_cache (stat_type, time_range) values
  ('frequency', 'last_30_days'),
  ('frequency', 'last_6_months'),
  ('frequency', 'last_year'),
  ('frequency', 'all_time');
`;

/** Which ranges a caller can see, read as that caller. */
const visibleRanges = (role: string, sub?: string) => {
  const claims = sub ? `{"sub":"${sub}","role":"${role}"}` : `{"role":"${role}"}`;
  return psql(
    conn,
    // set local only lasts for the transaction, so the batch needs one.
    `begin;
     set local role ${role};
     select set_config('request.jwt.claims', '${claims}', true);
     select time_range from public.analytics_cache order by time_range;
     commit;`,
  )
    .split('\n')
    // The batch also echoes the set_config result; keep only range names.
    .filter((line: string) => /^(all_time|last_year|last_6_months|last_30_days)$/.test(line));
};

maybe('Pro analytics ranges are gated (#36)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });

  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('still shows the free ranges to a signed-out caller', () => {
    expect(visibleRanges('anon')).toEqual(['last_30_days', 'last_6_months']);
  });

  it('shows the free ranges to a signed-in free user', () => {
    expect(visibleRanges('authenticated', FREE_USER)).toEqual(['last_30_days', 'last_6_months']);
  });

  it('shows every range to a subscriber', () => {
    expect(visibleRanges('authenticated', PRO_USER)).toEqual([
      'all_time',
      'last_30_days',
      'last_6_months',
      'last_year',
    ]);
  });

  it('treats an expired subscription as free', () => {
    expect(visibleRanges('authenticated', LAPSED_USER)).toEqual(['last_30_days', 'last_6_months']);
  });

  it('does not depend on the table owner bypassing the policy', () => {
    expect(psql(conn, `select relforcerowsecurity from pg_class where relname = 'analytics_cache';`)).toBe('t');
  });
});
