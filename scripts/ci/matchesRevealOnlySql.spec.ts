/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #35 behavioral test: the grant is what stops a client rewriting its own match fields, and a
// string-match spec cannot tell whether a grant actually restricts anything. This runs
// migration 032 on a throwaway Postgres and switches roles.
//
// It is a grant unit test: the fixture does not enable RLS, so the row-scoping policies are not
// exercised here, only what each role may write. That is deliberate - the policy is unchanged by
// this migration and covered by the app's own path.
const { requireConnection, isolatedDatabase, dropIsolated, stop, psql } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '032_matches_reveal_only.sql'),
  'utf8',
);

const base = requireConnection();
const conn = base ? isolatedDatabase(base, 'lotto_matches_reveal') : null;
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[matchesRevealOnlySql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null,
  draw_number integer not null,
  matched_numbers integer[] not null default '{}',
  strong_matched boolean not null default false,
  best_match_count integer not null default 0,
  best_combination integer[] not null default '{}',
  percentile numeric,
  revealed boolean not null default false
);
grant select, insert, update, delete on public.matches to authenticated;
grant select, insert, update, delete on public.matches to service_role;
insert into public.matches (set_id, draw_number, best_match_count) values (gen_random_uuid(), 3999, 3);
`;

maybe('matches: reveal only (migration 032, #35)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });
  afterAll(() => {
    dropIsolated();
    stop();
  });

  const asAuthenticated = (sql: string) => psql(conn, `set role authenticated; ${sql}`);

  it('lets a user mark a match revealed', () => {
    asAuthenticated('update public.matches set revealed = true;');
    expect(psql(conn, 'select bool_and(revealed) from public.matches;')).toBe('t');
  });

  it('refuses a user rewriting the numbers that say they won', () => {
    // The failure this ticket is about: the reveal screen reads best_match_count and
    // percentile, so a client that can set them can show itself a win that did not happen.
    expect(() => asAuthenticated('update public.matches set best_match_count = 6;'))
      .toThrow(/permission denied/i);
    expect(() => asAuthenticated("update public.matches set matched_numbers = '{1,2,3,4,5,6}';"))
      .toThrow(/permission denied/i);
    expect(() => asAuthenticated('update public.matches set percentile = 100;'))
      .toThrow(/permission denied/i);
    expect(psql(conn, 'select best_match_count from public.matches;')).toBe('3');
  });

  it('refuses anon the update as well', () => {
    // anon has no grant at all, so the reveal path is closed to it too - a signed-out client
    // cannot mark anything revealed.
    expect(() => psql(conn, 'set role anon; update public.matches set revealed = true;'))
      .toThrow(/permission denied/i);
  });

  it('still lets the service role write every column', () => {
    // As service_role, not as postgres: running this as the superuser would pass whatever the
    // grants said, which is not a test of anything (#35 review).
    psql(conn, 'set role service_role; update public.matches set best_match_count = 6, percentile = 100;');
    expect(psql(conn, 'select best_match_count || \':\' || percentile from public.matches;')).toBe('6:100');
  });
});
