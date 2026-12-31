-- Add the usage_limits non-negative check without aborting on old rows (#110).
--
-- 012 added it with a plain `add constraint`, which validates every existing
-- row at that moment. A single negative smart_picks_used — a row the old client
-- could write before 012 revoked direct writes, or a hand-fixed row — aborts
-- the whole migration, including the revokes that come before it. Production
-- already applied 012, so the fix is a follow-up rather than an edit there.
--
-- Clamp the rows that would fail, add the constraint as NOT VALID (no table
-- scan), then validate it explicitly: same guarantee, no window where a fresh
-- environment or a restore cannot migrate.

update public.usage_limits
   set smart_picks_used = 0
 where smart_picks_used < 0;

alter table public.usage_limits
  drop constraint if exists usage_limits_smart_picks_used_non_negative;

alter table public.usage_limits
  add constraint usage_limits_smart_picks_used_non_negative
  check (smart_picks_used >= 0) not valid;

alter table public.usage_limits
  validate constraint usage_limits_smart_picks_used_non_negative;
