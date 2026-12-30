-- Free-tier usage is written only by increment_smart_picks (SECURITY DEFINER).
-- Users could previously INSERT/UPDATE their own usage_limits rows via PostgREST
-- and reset smart_picks_used. Code review §6 finding 4.

drop policy if exists "Users update own usage" on public.usage_limits;
drop policy if exists "Users insert own usage" on public.usage_limits;

revoke insert, update, delete, truncate on public.usage_limits from anon, authenticated;

alter table public.usage_limits
  drop constraint if exists usage_limits_smart_picks_used_non_negative;
alter table public.usage_limits
  add constraint usage_limits_smart_picks_used_non_negative check (smart_picks_used >= 0);
