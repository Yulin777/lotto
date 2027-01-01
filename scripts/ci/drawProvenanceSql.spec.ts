/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #50 behavioral test: provenance, agreement counting and the correction path are SQL, so a
// string-match spec cannot tell whether they work. This runs migration 030 on a throwaway
// Postgres and drives the two functions the edge functions call.
const { requireConnection, isolatedDatabase, dropIsolated, stop, psql } = require('./sqlTestDb.cjs');
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '030_draw_provenance.sql'),
  'utf8',
);

const base = requireConnection();
const conn = base ? isolatedDatabase(base, 'lotto_draw_provenance') : null;
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[drawProvenanceSql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
create table public.draws (
  draw_number integer primary key,
  date date not null,
  time text,
  numbers integer[] not null check (array_length(numbers, 1) = 6),
  strong_number integer not null check (strong_number between 1 and 7),
  total_prizes integer,
  created_at timestamptz not null default now()
);
create table public.matches (
  id bigserial primary key,
  set_id uuid not null,
  draw_number integer not null references public.draws(draw_number) on delete cascade
);
create table public.match_jobs (
  draw_number integer not null,
  batch_index integer not null,
  notify boolean not null default true,
  primary key (draw_number, batch_index)
);
create table public.sets (id uuid primary key default gen_random_uuid());
insert into public.sets (id) select gen_random_uuid() from generate_series(1, 250);
insert into public.draws (draw_number, date, numbers, strong_number)
values (3999, '2026-12-29', '{5,13,19,24,31,34}', 5);
insert into public.matches (set_id, draw_number) values ('00000000-0000-0000-0000-000000000001', 3999);
insert into public.match_jobs values (3999, 0), (3999, 1);
create table public.notification_runs (
  draw_number integer primary key references public.draws(draw_number) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
insert into public.notification_runs (draw_number, finished_at) values (3999, now());
`;

maybe('draw provenance and correction (migration 030, #50)', () => {
  beforeAll(() => {
    psql(conn, setup);
    psql(conn, migration);
  });
  afterAll(() => {
    dropIsolated();
    stop();
  });

  beforeEach(() => {
    // match_jobs too: the 2,536-set case leaves 26 plan rows, and a file that only passes in
    // one order is a file that will fail when someone adds a case above it (#50 review).
    psql(conn, 'delete from public.draw_sources; delete from public.draw_corrections; delete from public.match_jobs;');
    psql(conn, "update public.draws set numbers = '{5,13,19,24,31,34}', strong_number = 5, date = '2026-12-29' where draw_number = 3999;");
  });

  const record = (source: string, numbers: string, strong = 5, date = '2026-12-29') =>
    psql(
      conn,
      `select array_to_string(public.lotto_record_draw_sighting(3999, '${source}', '${date}', '${numbers}', ${strong}, 'hash-${source}'), ',');`,
    );

  it('adds provenance columns to draws', () => {
    psql(conn, "update public.draws set source = 'pais', fetched_at = now(), raw_hash = 'abc' where draw_number = 3999;");
    expect(psql(conn, 'select source || \':\' || raw_hash from public.draws where draw_number = 3999;')).toBe('pais:abc');
  });

  it('counts agreement by source, not by sighting', () => {
    // One feed reporting the same values twice is still one source: the primary key makes
    // the second record a update of the same row, so a correction cannot be triggered by a
    // feed repeating itself.
    expect(record('pais', '{5,13,19,24,31,34}')).toBe('pais');
    expect(record('pais', '{5,13,19,24,31,34}')).toBe('pais');
    expect(psql(conn, 'select count(*) from public.draw_sources where draw_number = 3999;')).toBe('1');
  });

  it('names every source that agrees on the same values', () => {
    record('pais', '{5,13,19,24,31,35}');
    expect(record('lotto-yashir', '{5,13,19,24,31,35}')).toBe('lotto-yashir,pais');
    // A third feed with different values does not join them.
    expect(record('seed', '{1,2,3,4,5,6}')).toBe('seed');
  });

  it('keeps the latest values each source reported', () => {
    record('pais', '{5,13,19,24,31,35}');
    record('pais', '{5,13,19,24,31,34}');
    expect(psql(conn, "select numbers from public.draw_sources where source = 'pais';")).toBe('{5,13,19,24,31,34}');
    expect(psql(conn, "select count(*) from public.draw_sources where source = 'pais';")).toBe('1');
  });

  it('replaces the draw, drops the matches computed from the old numbers, and keeps an audit row', () => {
    psql(conn, "update public.draws set source = 'pais' where draw_number = 3999;");
    expect(psql(conn, "select public.lotto_apply_draw_correction(3999, '2026-12-29', '{5,13,19,24,31,35}', 5, '{lotto-yashir,pais}', 'numbers 5,13,19,24,31,34 -> 5,13,19,24,31,35');")).toBe('t');
    expect(psql(conn, 'select numbers from public.draws where draw_number = 3999;')).toBe('{5,13,19,24,31,35}');
    // Matches computed against the old numbers are gone, and the recompute is planned here so
    // the resume cron owns it: 250 sets is 3 batches of 100.
    expect(psql(conn, 'select count(*) from public.matches where draw_number = 3999;')).toBe('0');
    expect(psql(conn, 'select count(*) from public.match_jobs where draw_number = 3999;')).toBe('3');
    expect(psql(conn, 'select bool_and(notify) from public.match_jobs where draw_number = 3999;')).toBe('t');
    expect(psql(conn, "select array_to_string(old_numbers, ',') || '->' || array_to_string(new_numbers, ',') from public.draw_corrections where draw_number = 3999;"))
      .toBe('5,13,19,24,31,34->5,13,19,24,31,35');
    expect(psql(conn, "select sources from public.draw_corrections where draw_number = 3999;")).toBe('{lotto-yashir,pais}');
    // The stored values now come from an agreeing feed, and the feed that supplied the old
    // ones is kept in the audit row instead of being lost (#50 review).
    expect(psql(conn, 'select coalesce(source, \'none\') from public.draws where draw_number = 3999;')).toBe('lotto-yashir');
    expect(psql(conn, "select old_source from public.draw_corrections;")).toBe('pais');
    // The draw was announced with the old numbers; clearing the claim is what lets the
    // corrected results be announced again.
    expect(psql(conn, 'select count(*) from public.notification_runs where draw_number = 3999;')).toBe('0');
  });

  it('corrects the date as well as the numbers', () => {
    psql(conn, "select public.lotto_apply_draw_correction(3999, '2026-12-30', '{5,13,19,24,31,34}', 5, '{pais,lotto-yashir}', null);");
    expect(psql(conn, 'select date from public.draws where draw_number = 3999;')).toBe('2026-12-30');
    expect(psql(conn, 'select old_date || \'->\' || new_date from public.draw_corrections;')).toBe('2026-12-29->2026-12-30');
  });

  it('refuses a source label that is not a feed identity', () => {
    // 'relay-results' and 'relay-archive' are two parse paths of one Pais relay; stored as
    // separate sources they would agree with each other and correct a draw on their own.
    expect(() => record('relay-results', '{5,13,19,24,31,34}')).toThrow(/draw_sources_source_check|violates check constraint/i);
    expect(record('pais', '{5,13,19,24,31,34}')).toBe('pais');
  });

  it('refuses an audit row whose sources are not feed identities', () => {
    // 'relay-results' is a parse path, not a feed; an audit row that names it would record
    // the wrong thing about who supplied the old values (#50 review).
    expect(() =>
      psql(conn, "select public.lotto_apply_draw_correction(3999, '2026-12-29', '{5,13,19,24,31,35}', 5, '{pais,relay-results}', null);"),
    ).toThrow(/draw_corrections_sources_check|violates check constraint/i);
    expect(psql(conn, 'select count(*) from public.draw_corrections;')).toBe('0');
  });

  it('plans one batch per 100 sets, the same count the function computes', () => {
    // The count that caught the batch-index bug in #255: 2,536 sets must plan 26 batches, and
    // the plan has to agree with planBatchCount in matchJobQueue.ts or the function never
    // claims the rows past the first hundred.
    psql(conn, 'delete from public.sets;');
    psql(conn, 'insert into public.sets (id) select gen_random_uuid() from generate_series(1, 2536);');
    psql(conn, "select public.lotto_apply_draw_correction(3999, '2026-12-29', '{5,13,19,24,31,34}', 5, '{pais,lotto-yashir}', null);");
    expect(psql(conn, 'select count(*) from public.match_jobs where draw_number = 3999;')).toBe('26');
    expect(psql(conn, 'select min(batch_index) || \':\' || max(batch_index) from public.match_jobs where draw_number = 3999;')).toBe('0:25');
    psql(conn, 'delete from public.sets;');
    psql(conn, 'insert into public.sets (id) select gen_random_uuid() from generate_series(1, 250);');
  });

  it('reports a correction for a draw that does not exist instead of inventing one', () => {
    expect(psql(conn, "select public.lotto_apply_draw_correction(1, '2026-01-01', '{1,2,3,4,5,6}', 1, '{pais,lotto-yashir}', null);")).toBe('f');
    expect(psql(conn, 'select count(*) from public.draw_corrections;')).toBe('0');
  });

  it('refuses a sighting for a draw that is not stored', () => {
    // The foreign key is the guard: a sighting is evidence about a stored row, and the
    // caller records new draws by inserting them with their provenance first.
    expect(() =>
      psql(conn, "select public.lotto_record_draw_sighting(1, 'pais', '2026-01-01', '{1,2,3,4,5,6}', 1, 'h');"),
    ).toThrow(/foreign key|violates/i);
  });
});
