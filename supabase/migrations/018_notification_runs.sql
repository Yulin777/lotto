-- One notification run per draw (#89).
--
-- Nothing recorded that a draw had been announced, so any second invocation of
-- sendNotifications for the same drawNumber sent the same push again: the
-- computeMatches chain can be replayed by an overlapping cron run, a self-invoke
-- that landed twice, or a redeploy mid-chain. The insert below is the claim: the
-- primary key on draw_number makes the second run's insert fail, and that run
-- becomes a no-op.
--
-- Service role only: the edge function writes it, nothing in the app reads it.
create table if not exists public.notification_runs (
  draw_number integer primary key references public.draws(draw_number) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  sent integer not null default 0,
  failed integer not null default 0
);

alter table public.notification_runs enable row level security;
revoke all on public.notification_runs from anon, authenticated;

-- Retry a draw whose notification run died mid-send (#89 review).
--
-- The claim above stops a second run from sending the same push, and a later
-- invocation takes over a claim that is still open after CLAIM_TIMEOUT_MS. What
-- was missing is that later invocation: if the only run for a draw is killed
-- (timeout, redeploy, container stop), nothing calls the function again and that
-- draw's push waits for the next draw night. This job looks for exactly that
-- state and posts once for the newest draw in it; the function then takes over
-- the abandoned claim itself.
--
-- Ten minutes, because the claim timeout is fifteen: a stale claim is retried
-- within ten minutes of becoming stale, and a healthy run is never interrupted.
do $$
declare
  cmd text := $cmd$
    with stale as (
      select d.draw_number
      from public.draws d
      join public.notification_runs r on r.draw_number = d.draw_number
      where d.max_number = 37
        and r.finished_at is null
        and r.started_at < now() - interval '15 minutes'
      order by d.draw_number desc
      limit 1
    )
    select net.http_post(
      url := 'https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/sendNotifications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lotto_fetch_draw_results')
      ),
      body := jsonb_build_object('drawNumber', stale.draw_number),
      timeout_milliseconds := 60000
    )
    from stale;
  $cmd$;
begin
  -- Without the secret the header is NULL, every retry 401s, and pg_cron's
  -- http_post is fire-and-forget, so nothing would surface it.
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'lotto_fetch_draw_results'
  ) then
    raise exception 'vault secret lotto_fetch_draw_results is missing; the notification retry would 401 every ten minutes';
  end if;

  perform cron.schedule('lotto-notification-retry', '*/10 * * * *', cmd);
end $$;
