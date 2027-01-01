-- A user may mark their own match as revealed, and nothing else (#35).
--
-- The free set limit is enforced server-side by migration 024. What was left of this ticket
-- is the second half of the finding: the `Users update own matches` policy from migration 004
-- lets a signed-in user update any column of their own match rows. `best_match_count`,
-- `matched_numbers`, `percentile` and `strong_matched` are computed by `computeMatches` with
-- the service role, and a client that can rewrite them can show itself a win that did not
-- happen - which is exactly the value the reveal screen is built on.
--
-- RLS cannot restrict columns, but grants can: drop the table-level UPDATE and grant UPDATE on
-- `revealed` alone. The policy still scopes the rows to the caller's own sets. `revealed` is
-- the only column the app writes (mySetsScreen marks a match revealed after the animation).
revoke update on public.matches from public, anon, authenticated;
grant update (revealed) on public.matches to authenticated;

comment on column public.matches.revealed is
  'The only column a signed-in user may update (grant in migration 032). Everything else is written by computeMatches as the service role.';
