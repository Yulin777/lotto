-- Per-tier prize breakdown of a draw (#166).
--
-- The Results screen used to show hardcoded estimates. Pais publishes the real
-- numbers per draw: the per-draw page (currentlotto.aspx?lotteryId=N) carries them as
-- schema.org JSON-LD, and the unofficial Azure API carries the same numbers up to
-- draw 3744. Both feed this table through one parser (lib/paisDrawPrizes.ts), so the
-- source is a column here, not a different shape.
--
-- Write once. A draw's prize table never changes after the draw, so a stored row is
-- never updated or refetched: the ingest only inserts what is missing.
create table if not exists draw_prizes (
  draw_number integer not null references draws(draw_number) on delete cascade,
  game text not null check (game in ('lotto', 'double', 'extra')),
  tier text not null check (tier in ('6+strong', '6', '5+strong', '5', '4+strong', '4', '3+strong', '3', '2')),
  winners integer not null check (winners >= 0),
  prize_per_winner integer not null check (prize_per_winner >= 0),
  source text not null check (source in ('pais-page', 'pais-api')),
  created_at timestamptz not null default now(),
  primary key (draw_number, game, tier)
);

alter table draw_prizes enable row level security;

drop policy if exists "Allow public read" on draw_prizes;
create policy "Allow public read" on draw_prizes
  for select using (true);

drop policy if exists "Allow service role insert" on draw_prizes;
create policy "Allow service role insert" on draw_prizes
  for insert with check (auth.role() = 'service_role');

-- The Results screen reads one draw and the medians read the newest window, both by
-- draw number descending.
create index if not exists idx_draw_prizes_recent on draw_prizes (draw_number desc);

-- "Typical" prize per tier: the median over the last 52 draws that have prizes, not
-- the mean, so one freak jackpot does not move the number a user reads.
--
-- Two exclusions that decide the answer:
--   * a tier nobody won is left out, not counted as zero. Pais publishes 0 ₪ for an
--     unwon tier, and averaging those in would drag every typical value to the floor;
--   * the window is draws, not dates, so a missed draw does not shrink the sample.
-- Median is percentile_cont(0.5), which interpolates between the two middle values;
-- with a small sample that is the honest number, and draws_with_winners tells the
-- caller how much history stands behind it.
create or replace function public.lotto_prize_stats()
returns table (
  game text,
  tier text,
  draws_with_winners integer,
  median_prize integer
)
language sql
stable
security invoker
set search_path = public
as $$
  with recent as (
    select distinct draw_number
    from draw_prizes
    order by draw_number desc
    limit 52
  )
  select p.game,
         p.tier,
         count(*)::integer as draws_with_winners,
         round(percentile_cont(0.5) within group (order by p.prize_per_winner))::integer as median_prize
  from draw_prizes p
  join recent r on r.draw_number = p.draw_number
  where p.winners > 0
  group by p.game, p.tier
$$;
