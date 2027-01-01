/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #35: the ten-set free limit used to exist only in the client, so a signed-in
// caller could insert rows directly. This runs the migration on a throwaway
// Postgres and checks what the trigger actually does. Skipped locally when no
// database is available; fails in CI, where one is (#127).
const { requireConnection, stop, psql, isolatedDatabase, dropIsolated } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '024_enforce_free_set_limit.sql'),
  'utf8',
);

// Its own database: these suites create the same tables and run in parallel (#127).
const conn = (() => {
  const base = requireConnection();
  return base ? isolatedDatabase(base) : null;
})();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[setLimitSql] no Postgres available; behavioral SQL test skipped');

const FREE = '00000000-0000-0000-0000-00000000000a';
const PRO = '00000000-0000-0000-0000-00000000000b';
const LAPSED = '00000000-0000-0000-0000-00000000000c';

const setup = `
create table public.sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  numbers int[] not null default '{1,2,3,4,5,6}',
  strong_number int not null default 1,
  set_size int not null default 6,
  is_double_lotto boolean not null default false,
  is_pinned boolean not null default false,
  source text not null default 'manual',
  filter_config jsonb,
  created_at timestamptz not null default now()
);
create table public.subscriptions (
  user_id uuid primary key,
  status text not null default 'none',
  expires_at timestamptz
);
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
insert into public.subscriptions (user_id, status) values ('${PRO}', 'active');
insert into public.subscriptions (user_id, status, expires_at)
  values ('${LAPSED}', 'active', now() - interval '1 day');
`;

const insert = (userId: string, n = 1) =>
  Array.from({ length: n }, () => `insert into public.sets (user_id) values ('${userId}');`).join('\n');

maybe('free set limit trigger (#35)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });

  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('allows ten sets for a user without a subscription', () => {
    expect(() => psql(conn, insert(FREE, 10))).not.toThrow();
  });

  it('refuses the eleventh set for a free user', () => {
    expect(() => psql(conn, insert(FREE, 1))).toThrow(/free set limit reached/);
  });

  it('keeps letting a Pro user past ten', () => {
    expect(() => psql(conn, insert(PRO, 12))).not.toThrow();
  });

  it('treats an expired subscription as free', () => {
    expect(() => psql(conn, insert(LAPSED, 10))).not.toThrow();
    expect(() => psql(conn, insert(LAPSED, 1))).toThrow(/free set limit reached/);
  });

  it('does not count another user sets', () => {
    const other = '00000000-0000-0000-0000-00000000000d';
    expect(() => psql(conn, insert(other, 10))).not.toThrow();
  });
});
