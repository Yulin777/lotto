/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #99 / #199 review: the pg_net check is SQL, so a string-match spec cannot tell
// whether it runs. This executes it against a throwaway Postgres with a stub
// `net._http_response`, which is the shape pg_net actually creates.
const { requireConnection, isolatedDatabase, dropIsolated, stop, psql } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '026_pg_net_failures.sql'),
  'utf8',
);

const base = requireConnection();
// One database per suite, like the other behavioural SQL specs (#127): both pg_net specs
// create public.draws and public.pipeline_health, so a shared database makes them
// collide with "already exists" in parallel workers.
const conn = base ? isolatedDatabase(base, 'lotto_net') : null;
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[pgNetFailuresSql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create table public.draws (
  draw_number int primary key,
  date date not null,
  max_number int not null default 37
);
create table public.matches (id bigserial primary key, draw_number int);
create table public.analytics_cache (id bigserial primary key, computed_at timestamptz);
create table public.pipeline_health (
  id bigserial primary key,
  checked_at timestamptz not null default now(),
  check_name text not null,
  status text not null check (status in ('ok', 'fail')),
  detail text
);
insert into public.draws (draw_number, date) values (3999, current_date);
insert into public.matches (draw_number) values (3999);
insert into public.analytics_cache (computed_at) values (now());
`;

// pg_net's real columns: id, status_code, content_type, headers, content,
// timed_out, error_msg, created. The column name is the point of this test.
const netSchema = (column = 'created') => `
create schema net;
create table net._http_response (
  id bigserial primary key,
  status_code int,
  content_type text,
  headers jsonb,
  content text,
  timed_out boolean default false,
  error_msg text,
  ${column} timestamptz not null default now()
);
`;

const rows = `
insert into net._http_response (status_code) values (200), (204), (201);
insert into net._http_response (status_code) values (401), (500), (null);
insert into net._http_response (status_code, timed_out) values (200, true);
insert into net._http_response (status_code, error_msg) values (200, 'connection reset');
insert into net._http_response (status_code, created) values (500, now() - interval '12 hours');
`;

maybe('pg_net failure count (#99)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });

  afterAll(() => {
    dropIsolated();
    stop();
  });

  it('counts only the failures, reading the column pg_net actually has', () => {
    psql(conn, netSchema());
    psql(conn, rows);

    // 401, 500, null status, timed out, error_msg - five. The three 2xx rows are not
    // failures, and the 12-hour-old 500 is outside the hour asked for.
    expect(psql(conn, "select public.lotto_http_failures(now() - interval '1 hour');")).toBe('5');
  });

  it('clamps the window to the six hours pg_net keeps', () => {
    // A 30-day window would reach the 12-hour-old failure; the clamp does not.
    expect(psql(conn, "select public.lotto_http_failures(now() - interval '30 days');")).toBe('5');
  });

  it('counts nothing for a null window instead of everything', () => {
    expect(psql(conn, 'select public.lotto_http_failures(null);')).toBe('0');
  });

  it('records the check without losing the other rows when the function breaks', () => {
    // A response table without `created` is what a pg_net rename would look like;
    // the checker must record a fail and still write its other checks.
    psql(conn, 'drop schema net cascade;');
    psql(conn, netSchema('something_else'));
    psql(conn, 'select public.lotto_check_pipeline();');

    const out = psql(conn, "select check_name || ':' || status from public.pipeline_health order by id;");
    expect(out.split('\n')).toEqual([
      'draw_stored:ok',
      'matches_computed:ok',
      'analytics_fresh:ok',
      'http_sends:fail',
    ]);
  });
});
