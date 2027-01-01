/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #49 behavioral test: the abuse controls are SQL, so a string-match spec cannot tell whether
// they reject anything. This runs migration 031 on a throwaway Postgres and writes rows the
// way a client would.
const { requireConnection, isolatedDatabase, dropIsolated, stop, psql } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '031_abuse_controls.sql'),
  'utf8',
);

const base = requireConnection();
const conn = base ? isolatedDatabase(base, 'lotto_abuse') : null;
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[abuseControlsSql] no Postgres available; behavioral SQL test skipped');

const ALICE = '00000000-0000-0000-0000-00000000000a';
const BOB = '00000000-0000-0000-0000-00000000000b';

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub', true)::uuid $$;
create table auth.users (id uuid primary key);
insert into auth.users values ('${ALICE}'), ('${BOB}');
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index idx_events_user_created on public.events (user_id, created_at);
create table public.sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  filter_config jsonb
);
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  unique (user_id, token)
);
`;

const asUser = (id: string, sql: string) =>
  psql(conn, `set request.jwt.claim.sub = '${id}'; ${sql}`);

maybe('abuse controls (migration 031, #49)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });
  afterAll(() => {
    dropIsolated();
    stop();
  });

  beforeEach(() => {
    psql(conn, 'delete from public.events; delete from public.push_tokens;');
  });

  it('rejects an event payload over 8 KB', () => {
    const big = 'x'.repeat(9000);
    expect(() =>
      psql(conn, `insert into public.events (user_id, event_name, payload) values ('${ALICE}', 'e', '{"d":"${big}"}');`),
    ).toThrow(/events_payload_size_check|violates check constraint/i);
    expect(psql(conn, `insert into public.events (user_id, event_name, payload) values ('${ALICE}', 'e', '{"d":"small"}');`)).toBe('');
    expect(psql(conn, 'select count(*) from public.events;')).toBe('1');
  });

  it('rejects a filter config over 4 KB and accepts a normal one', () => {
    const big = 'x'.repeat(5000);
    expect(() =>
      psql(conn, `insert into public.sets (user_id, filter_config) values ('${ALICE}', '{"d":"${big}"}');`),
    ).toThrow(/sets_filter_config_size_check|violates check constraint/i);
    psql(conn, `insert into public.sets (user_id, filter_config) values ('${ALICE}', '{"primeBias":true}');`);
    psql(conn, `insert into public.sets (user_id, filter_config) values ('${ALICE}', null);`);
    expect(psql(conn, 'select count(*) from public.sets;')).toBe('2');
  });

  it('rejects an empty or oversized push token', () => {
    expect(() => psql(conn, `insert into public.push_tokens (user_id, token, platform) values ('${ALICE}', '', 'ios');`))
      .toThrow(/push_tokens_token_length_check|violates check constraint/i);
    expect(() => psql(conn, `insert into public.push_tokens (user_id, token, platform) values ('${ALICE}', '${'t'.repeat(513)}', 'ios');`))
      .toThrow(/push_tokens_token_length_check|violates check constraint/i);
  });

  it('keeps one row per device token, across accounts', () => {
    psql(conn, `insert into public.push_tokens (user_id, token, platform) values ('${ALICE}', 'ExponentPushToken[abc]', 'ios');`);
    expect(() =>
      psql(conn, `insert into public.push_tokens (user_id, token, platform) values ('${BOB}', 'ExponentPushToken[abc]', 'ios');`),
    ).toThrow(/push_tokens_token_key|duplicate key/i);
  });

  it('moves a device token to the account that registers it', () => {
    // A device that signs into another account must stop receiving the first account's
    // pushes; the registration function deletes the other account's row instead of failing.
    psql(conn, `insert into public.push_tokens (user_id, token, platform) values ('${ALICE}', 'ExponentPushToken[abc]', 'ios');`);
    asUser(BOB, "select public.lotto_register_push_token('ExponentPushToken[abc]', 'android');");
    expect(psql(conn, "select user_id::text || ':' || platform from public.push_tokens where token = 'ExponentPushToken[abc]';"))
      .toBe(`${BOB}:android`);
    expect(psql(conn, 'select count(*) from public.push_tokens;')).toBe('1');
  });

  it('lets authenticated call the registration function and refuses anon', () => {
    // The grant boundary, not the row scoping: the function is security definer, so the only
    // thing standing between an anonymous caller and it is the EXECUTE grant.
    expect(() =>
      psql(conn, `set role anon; select public.lotto_register_push_token('ExponentPushToken[abc]', 'ios');`),
    ).toThrow(/permission denied/i);
    psql(conn, `set role authenticated; set request.jwt.claim.sub = '${ALICE}'; select public.lotto_register_push_token('ExponentPushToken[abc]', 'ios');`);
    expect(psql(conn, `select count(*) from public.push_tokens where user_id = '${ALICE}';`)).toBe('1');
  });

  it('refuses to register a token without a session or with a bad platform', () => {
    expect(() => asUser(ALICE, "select public.lotto_register_push_token('ExponentPushToken[abc]', 'web');"))
      .toThrow(/invalid platform/);
    expect(() => asUser(ALICE, "select public.lotto_register_push_token('', 'ios');")).toThrow(/invalid token/);
    expect(() => psql(conn, "select public.lotto_register_push_token('ExponentPushToken[abc]', 'ios');"))
      .toThrow(/not authenticated/);
    expect(psql(conn, 'select count(*) from public.push_tokens;')).toBe('0');
  });

  it('refuses 5,001 rows in a single statement, which is one request', () => {
    // The cap used to be a per-row trigger, which cannot see rows the same statement already
    // inserted: a JSON array through PostgREST is one statement, so it walked straight past the
    // count. The statement-level trigger with a transition table is what closes that.
    expect(() =>
      psql(conn, `
        insert into public.events (user_id, event_name)
        select '${ALICE}', 'e' from generate_series(1, 5001);
      `),
    ).toThrow(/event rate limit exceeded/);
    // The statement is refused whole, so nothing from it landed.
    expect(psql(conn, 'select count(*) from public.events;')).toBe('0');
  });

  it('stamps created_at on the server, so the window cannot be backdated', () => {
    // created_at is an ordinary column with a default, and the insert policy checks only
    // user_id: without the stamp a client could write rows dated last year and stay outside
    // the 24-hour window forever.
    psql(conn, `insert into public.events (user_id, event_name, created_at) values ('${ALICE}', 'e', now() - interval '400 days');`);
    expect(psql(conn, "select (created_at > now() - interval '1 minute') from public.events;")).toBe('t');
  });

  it('caps event writes per account per day, and only for the account that wrote them', () => {
    // 5,000 rows is the ceiling; a loop past it is refused rather than billed.
    psql(conn, `
      insert into public.events (user_id, event_name)
      select '${ALICE}', 'e' from generate_series(1, 5000);
    `);
    expect(() =>
      psql(conn, `insert into public.events (user_id, event_name) values ('${ALICE}', 'e');`),
    ).toThrow(/event rate limit exceeded/);
    // The cap is per account: another account is unaffected.
    expect(psql(conn, `insert into public.events (user_id, event_name) values ('${BOB}', 'e');`)).toBe('');
    // And it is a window, not a lifetime total: rows older than a day do not count.
    psql(conn, "update public.events set created_at = now() - interval '2 days' where user_id = '" + ALICE + "';");
    expect(psql(conn, `insert into public.events (user_id, event_name) values ('${ALICE}', 'e');`)).toBe('');
  });
});
