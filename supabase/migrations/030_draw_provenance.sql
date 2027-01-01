-- Draw provenance, disagreement records and a correction path (#50).
--
-- Every insert into `draws` used `ignoreDuplicates: true`, so the first row written for a
-- draw number won forever. Nothing recorded which feed produced it, when, or what the raw
-- payload said; a bad first insert - a truncated relay parse, the wrong game, a page that
-- was half-loaded - stayed wrong, matches were computed against it, and users were
-- notified about numbers that were never drawn. There was no way to repair it either: the
-- sync only ever inserts, so the bad row survived every later run.
--
-- Three pieces:
--   * provenance on the row itself (source, fetched_at, raw_hash) for anything written
--     from now on;
--   * `draw_sources`, one row per (draw, source), so a second feed reporting the same draw
--     is recorded and can agree or disagree with what is stored;
--   * `draw_corrections`, the audit trail, and one function that applies a correction:
--     replace the numbers, drop the matches computed against the old ones, and drop the
--     match-job plan so the draw is recomputed from scratch.
--
-- The rule the code follows: a single source contradicting a stored draw is a report, not
-- a verdict. Only agreement between two independent sources corrects a row, because the
-- stored one has already been computed against and announced (see
-- docs/decisions/2027-01-01-draw-provenance.md and _shared/drawProvenance.ts).

alter table public.draws
  add column if not exists source text,
  add column if not exists fetched_at timestamptz,
  add column if not exists raw_hash text;

comment on column public.draws.source is
  'Feed that supplied the stored values: pais, lotto-yashir, seed, or manual.';

-- The feed identity, not the parse path (#50 review). 'relay-results' and 'relay-archive'
-- are two parse paths of one Pais relay; stored as separate sources they would write two
-- draw_sources rows for one feed and those rows would "agree" with each other, letting one
-- feed correct a draw on its own. A new feed needs a migration, which is the point.
alter table public.draws
  drop constraint if exists draws_source_feed_check;
alter table public.draws
  add constraint draws_source_feed_check
  check (source is null or source in ('pais', 'lotto-yashir', 'seed', 'manual'));
comment on column public.draws.fetched_at is
  'When the source was read for the row that is stored, not when the row was written.';
comment on column public.draws.raw_hash is
  'sha256 of the raw payload the stored values came from, so a bad row can be traced back.';

create table if not exists public.draw_sources (
  draw_number integer not null references public.draws(draw_number) on delete cascade,
  source text not null check (source in ('pais', 'lotto-yashir', 'seed', 'manual')),
  draw_date date not null,
  numbers integer[] not null,
  strong_number integer not null,
  raw_hash text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (draw_number, source)
);

comment on table public.draw_sources is
  'Every feed that has reported a draw, with the values that feed reported most recently. Two rows that agree are what allows a correction.';

alter table public.draw_sources enable row level security;
revoke all on public.draw_sources from anon, authenticated;

create table if not exists public.draw_corrections (
  id bigserial primary key,
  draw_number integer not null,
  old_date date not null,
  new_date date not null,
  old_numbers integer[] not null,
  new_numbers integer[] not null,
  old_strong_number integer not null,
  new_strong_number integer not null,
  old_source text,
  -- Feed identities, same vocabulary as draws.source and draw_sources.source: an audit row
  -- that says "pais-relay" would be recording a parse path as if it were a feed (#50 review).
  sources text[] not null check (sources <@ array['pais', 'lotto-yashir', 'seed', 'manual']::text[]),
  reason text,
  corrected_at timestamptz not null default now()
);

comment on table public.draw_corrections is
  'Audit trail of draws whose stored values were replaced. Nothing updates this table; it exists so a corrected draw can be explained months later.';

alter table public.draw_corrections enable row level security;
revoke all on public.draw_corrections from anon, authenticated;

-- Record what a feed says about a draw and report which feeds agree with it.
-- Returns the agreeing source names so the caller can decide insert / agree / disagree /
-- correct without a second round trip.
create or replace function public.lotto_record_draw_sighting(
  p_draw_number integer,
  p_source text,
  p_draw_date date,
  p_numbers integer[],
  p_strong_number integer,
  p_raw_hash text
) returns text[]
language plpgsql security definer set search_path = public as $$
declare
  v_agreeing text[];
begin
  insert into public.draw_sources as s (
    draw_number, source, draw_date, numbers, strong_number, raw_hash, first_seen_at, last_seen_at
  ) values (
    p_draw_number, p_source, p_draw_date, p_numbers, p_strong_number, p_raw_hash, now(), now()
  )
  on conflict (draw_number, source) do update
    set draw_date = excluded.draw_date,
        numbers = excluded.numbers,
        strong_number = excluded.strong_number,
        raw_hash = excluded.raw_hash,
        last_seen_at = now();

  -- The distinct feeds reporting exactly these values, named rather than counted: a
  -- correction has to say which sources agreed, and the alert has to name them. The same
  -- feed reporting twice counts once, which the primary key makes impossible to get wrong.
  select array_agg(source order by source) into v_agreeing
  from public.draw_sources
  where draw_number = p_draw_number
    and numbers = p_numbers
    and strong_number = p_strong_number
    and draw_date = p_draw_date;

  return coalesce(v_agreeing, array[]::text[]);
end;
$$;

-- Replace a stored draw with values two sources agree on. Drops the matches computed
-- against the old numbers and the match-job plan, so the draw is recomputed instead of
-- keeping match rows that were calculated from the wrong draw. The caller then invokes
-- computeMatches for the draw, which re-plans and re-notifies.
create or replace function public.lotto_apply_draw_correction(
  p_draw_number integer,
  p_draw_date date,
  p_numbers integer[],
  p_strong_number integer,
  p_sources text[],
  p_reason text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_old public.draws;
begin
  select * into v_old from public.draws where draw_number = p_draw_number;
  if not found then
    return false;
  end if;

  insert into public.draw_corrections (
    draw_number, old_date, new_date, old_numbers, new_numbers,
    old_strong_number, new_strong_number, old_source, sources, reason
  ) values (
    p_draw_number, v_old.date, p_draw_date, v_old.numbers, p_numbers,
    v_old.strong_number, p_strong_number, v_old.source, p_sources, p_reason
  );

  update public.draws
     set date = p_draw_date,
         numbers = p_numbers,
         strong_number = p_strong_number,
         -- The stored values now come from the first agreeing feed, not from whoever
         -- supplied the wrong ones, and there is no single payload behind them any more.
         source = p_sources[1],
         fetched_at = now(),
         raw_hash = null
   where draw_number = p_draw_number;

  -- Matches and the job plan were computed from the old numbers; both have to go, or the
  -- corrected draw keeps rows that say a set won numbers that were never drawn.
  delete from public.matches where draw_number = p_draw_number;
  delete from public.match_jobs where draw_number = p_draw_number;

  -- 100 is MATCH_BATCH_SIZE in supabase/functions/_shared/matchJobQueue.ts: the queue is the
  -- owner of the batch size, and a plan that disagrees with the function would leave rows the
  -- function never claims.
  -- Plan the recompute here, not in the caller (#50 review). The caller's invoke is now an
  -- accelerator: if it is lost, the draw still has open job rows, so lotto-match-jobs-resume
  -- posts it within five minutes and computeMatches recomputes and announces it. Without
  -- this the corrected draw would have no matches, no plan and no notification claim, and
  -- nothing would ever pick it up - the feeds agree with the stored row from then on, so no
  -- second correction would come either.
  insert into public.match_jobs (draw_number, batch_index, notify)
  select p_draw_number, g, true
  from generate_series(
    0,
    greatest(1, ceil((select count(*) from public.sets)::numeric / 100))::integer - 1
  ) as g
  on conflict (draw_number, batch_index) do nothing;

  -- The draw was announced with the old numbers. Clearing the claim is what lets the
  -- corrected results be announced again: sendNotifications refuses a draw it has already
  -- sent, so without this the correction would be silent and every user who read the wrong
  -- numbers would keep believing them.
  delete from public.notification_runs where draw_number = p_draw_number;

  return true;
end;
$$;

revoke all on function public.lotto_record_draw_sighting(integer, text, date, integer[], integer, text) from public, anon, authenticated;
revoke all on function public.lotto_apply_draw_correction(integer, date, integer[], integer, text[], text) from public, anon, authenticated;
grant execute on function public.lotto_record_draw_sighting(integer, text, date, integer[], integer, text) to service_role;
grant execute on function public.lotto_apply_draw_correction(integer, date, integer[], integer, text[], text) to service_role;
