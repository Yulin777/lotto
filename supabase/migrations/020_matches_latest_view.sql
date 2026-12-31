-- One row per set: its most recent match (#91).
--
-- The client used to over-fetch `matches` ordered by draw_number desc with a
-- 2x-N limit and dedup in JS. That only worked while every set had a row for
-- each of the two latest draws: when a set was skipped for the latest draw (a
-- partially failed computeMatches batch), the window filled up with other
-- sets' rows and the skipped set's previous match was pushed out, so its card
-- showed no result at all.
--
-- With DISTINCT ON the database picks the latest row per set, so the answer
-- does not depend on how many rows other sets have. security_invoker keeps the
-- caller's RLS on `matches` in force.
create or replace view public.matches_latest
with (security_invoker = true)
as
select distinct on (set_id)
       id,
       set_id,
       draw_number,
       matched_numbers,
       strong_matched,
       best_match_count,
       best_combination,
       percentile,
       revealed,
       created_at
  from public.matches
 order by set_id, draw_number desc;

comment on view public.matches_latest is
  'Latest match per set, one row per set (#91). Inherits the caller''s RLS through security_invoker.';

-- Say what the surface is, rather than relying on the RLS behind the view:
-- anon has no business reading it even if `matches` RLS changes later.
revoke all on public.matches_latest from anon, public;
grant select on public.matches_latest to authenticated;
