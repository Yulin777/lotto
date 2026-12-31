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
