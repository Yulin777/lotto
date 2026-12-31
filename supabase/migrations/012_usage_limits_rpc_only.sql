-- Free-tier usage is written only by increment_smart_picks (SECURITY DEFINER).
-- Users could previously INSERT/UPDATE their own usage_limits rows via PostgREST
-- and reset smart_picks_used. Code review §6 finding 4.

drop policy if exists "Users update own usage" on public.usage_limits;
drop policy if exists "Users insert own usage" on public.usage_limits;

revoke insert, update, delete, truncate on public.usage_limits from anon, authenticated;

-- Clamp first, then add the check without a validating scan and validate it
-- explicitly. A plain `add constraint` validates every row, so a single negative
-- row — written before the revokes above took effect, or carried in by a restore
-- — aborted this migration and the whole chain behind it (#110).
update public.usage_limits
   set smart_picks_used = 0
 where smart_picks_used < 0;

alter table public.usage_limits
  drop constraint if exists usage_limits_smart_picks_used_non_negative;
alter table public.usage_limits
  add constraint usage_limits_smart_picks_used_non_negative check (smart_picks_used >= 0) not valid;
alter table public.usage_limits
  validate constraint usage_limits_smart_picks_used_non_negative;
