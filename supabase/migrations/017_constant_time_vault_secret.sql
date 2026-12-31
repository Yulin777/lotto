-- #43: lotto_check_fetch_secret compared the Vault secret with plain `=` and
-- returned early for candidates shorter than 32 characters. Compare SHA-256
-- digests instead, and always compare, so the check does not depend on how
-- much of the candidate matches. Migration 017 because 014-016 belong to
-- earlier PRs in the merge order (#81, #82, #80).
create extension if not exists pgcrypto with schema extensions;

create or replace function public.lotto_check_fetch_secret(candidate text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select coalesce(bool_or(
    extensions.digest(s.decrypted_secret, 'sha256') = extensions.digest(coalesce(candidate, ''), 'sha256')
  ), false)
  from vault.decrypted_secrets s
  where s.name = 'lotto_fetch_draw_results'
    and s.decrypted_secret is not null
    and s.decrypted_secret <> '';
$$;

revoke all on function public.lotto_check_fetch_secret(text) from public, anon, authenticated;
grant execute on function public.lotto_check_fetch_secret(text) to service_role;
