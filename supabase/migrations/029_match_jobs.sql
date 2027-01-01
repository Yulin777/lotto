-- Durable match-computation queue (#54).
--
-- computeMatches paged through `sets` by offset and re-invoked itself for the next page
-- with an un-awaited `fetch().catch(log)`. When that invoke failed - a cold start that
-- timed out, a 5xx, a redeploy landing mid-chain - the chain stopped with the rest of the
-- sets unmatched, and the only record was a log line nobody reads. The draw's
-- notification then went out over a partial match table, and the next draw night started
-- from scratch with no memory that the previous one was incomplete.
--
-- One row per (draw, batch) is the queue. The function claims a batch before it computes,
-- marks it done, or puts it back with the error and one more attempt spent. A five-minute
-- cron posts whatever is still open, so a killed invocation is resumed instead of lost,
-- and the draw is announced only once every batch of it is done.
--
-- The queue is a table rather than pgmq because the state worth keeping is per batch, not
-- per message: attempts, the last error, and whether this draw still owes work are what
-- the drain and the notification gate read. See docs/decisions/2027-01-01-match-jobs.md.

create table if not exists public.match_jobs (
  draw_number integer not null references public.draws(draw_number) on delete cascade,
  -- The batch's ordinal, not a row offset: batch k covers rows k*100 .. k*100+99.
  batch_index integer not null check (batch_index >= 0),
  -- From the invocation that planned the draw: a catch-up backfill stays silent (#108).
  notify boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed')),
  attempts integer not null default 0,
  last_error text,
  claimed_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (draw_number, batch_index)
);

-- The drain reads open work newest draw first; the partial index keeps it off the done rows.
create index if not exists match_jobs_open_idx
  on public.match_jobs (draw_number desc)
  where status in ('pending', 'running');

alter table public.match_jobs enable row level security;
revoke all on public.match_jobs from anon, authenticated;

-- How many attempts a batch gets before it is left for a human. Three is enough for a cold
-- start or a transient database error and short enough that a real bug surfaces the same
-- night instead of being retried until the next draw.
create or replace function public.lotto_match_job_max_attempts()
returns integer language sql immutable as $$ select 3 $$;

-- A running batch whose invocation was killed never reports back. Ten minutes is longer
-- than any healthy invocation's time budget, so a live run is never stolen.
create or replace function public.lotto_match_job_claim_timeout()
returns interval language sql immutable as $$ select interval '10 minutes' $$;

-- Plan the batches for a draw. Idempotent: a second invocation of the same draw adds
-- nothing, which is what makes the chain replay-safe. `notify` comes from the first
-- planning call, so a later replay cannot turn a silent backfill into a push (#108).
create or replace function public.lotto_enqueue_match_jobs(
  p_draw_number integer,
  p_batches integer,
  p_notify boolean
) returns integer
language plpgsql security definer set search_path = public as $$
begin
  insert into public.match_jobs (draw_number, batch_index, notify)
  select p_draw_number, g, p_notify
  from generate_series(0, greatest(p_batches - 1, 0)) as g
  on conflict (draw_number, batch_index) do nothing;

  return (select count(*)::integer from public.match_jobs where draw_number = p_draw_number);
end;
$$;

-- Claim the next batch worth computing for a draw: the lowest offset that is pending, or
-- running but abandoned. `for update skip locked` lets two invocations overlap without
-- computing the same batch twice, which matters on a catch-up of many draws at once.
create or replace function public.lotto_claim_next_match_job(p_draw_number integer)
returns setof public.match_jobs
language sql security definer set search_path = public as $$
  update public.match_jobs
     set status = 'running',
         attempts = attempts + 1,
         claimed_at = now(),
         last_error = null
   where (draw_number, batch_index) = (
     select j.draw_number, j.batch_index
     from public.match_jobs j
     where j.draw_number = p_draw_number
       and j.attempts < public.lotto_match_job_max_attempts()
       and (
         j.status = 'pending'
         or (j.status = 'running' and j.claimed_at < now() - public.lotto_match_job_claim_timeout())
       )
     order by j.batch_index
     limit 1
     for update skip locked
   )
  returning *;
$$;

-- Report a claimed batch. A null error marks it done; an error puts it back for another
-- attempt, or marks it failed once the attempts are spent. The row keeps the error either
-- way, so the reason a draw is incomplete is in the database and not only in a log.
create or replace function public.lotto_finish_match_job(
  p_draw_number integer,
  p_batch_index integer,
  p_error text default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
begin
  update public.match_jobs
     set status = case
           when p_error is null then 'done'
           when attempts >= public.lotto_match_job_max_attempts() then 'failed'
           else 'pending'
         end,
         last_error = p_error,
         finished_at = case when p_error is null then now() else finished_at end
   where draw_number = p_draw_number and batch_index = p_batch_index
   returning status into v_status;

  return v_status;
end;
$$;

-- Progress for one draw, for the notification gate and for the function's response.
create or replace function public.lotto_match_job_progress(p_draw_number integer)
returns table (total integer, done integer, open integer, failed integer, notify boolean)
language sql security definer set search_path = public as $$
  select
    count(*)::integer,
    count(*) filter (where status = 'done')::integer,
    count(*) filter (where status in ('pending', 'running') and attempts < public.lotto_match_job_max_attempts())::integer,
    count(*) filter (where status = 'failed')::integer,
    -- A resume posts only the draw number, so the plan's own flag is what decides whether
    -- this draw may push. A backfilled draw stays silent however many times it resumes (#108).
    coalesce(bool_and(notify), false)
  from public.match_jobs
  where draw_number = p_draw_number;
$$;

revoke all on function public.lotto_match_job_max_attempts() from public, anon, authenticated;
revoke all on function public.lotto_match_job_claim_timeout() from public, anon, authenticated;
revoke all on function public.lotto_enqueue_match_jobs(integer, integer, boolean) from public, anon, authenticated;
revoke all on function public.lotto_claim_next_match_job(integer) from public, anon, authenticated;
revoke all on function public.lotto_finish_match_job(integer, integer, text) from public, anon, authenticated;
revoke all on function public.lotto_match_job_progress(integer) from public, anon, authenticated;

-- Service role only, explicitly: the revokes above leave a function executable by whoever
-- owns it, and the edge function runs as service_role. Naming the grant means a future
-- `revoke ... from public` cannot take the queue away from the only caller it has.
grant execute on function public.lotto_match_job_max_attempts() to service_role;
grant execute on function public.lotto_match_job_claim_timeout() to service_role;
grant execute on function public.lotto_enqueue_match_jobs(integer, integer, boolean) to service_role;
grant execute on function public.lotto_claim_next_match_job(integer) to service_role;
grant execute on function public.lotto_finish_match_job(integer, integer, text) to service_role;
grant execute on function public.lotto_match_job_progress(integer) to service_role;

-- Resume a draw whose chain died (#54).
--
-- This is the piece the old self-invoke could not provide: nothing ran after a failed
-- invoke, so the remaining sets of that draw waited for a human. Every five minutes the
-- newest draw with open work is posted again; the function picks up the lowest unclaimed
-- batch and carries on. `net.http_post` is fire-and-forget, so the function's own
-- completion tracking is what says whether the resume worked.
do $$
declare
  cmd text := $cmd$
    with stale as (
      -- Three draws per tick, not one: a catch-up that backfilled several draws would
      -- otherwise take five minutes per draw to finish.
      select distinct j.draw_number
      from public.match_jobs j
      where j.status in ('pending', 'running')
        and j.attempts < public.lotto_match_job_max_attempts()
        and (j.status = 'pending' or j.claimed_at < now() - public.lotto_match_job_claim_timeout())
      order by j.draw_number desc
      limit 3
    )
    select net.http_post(
      url := 'https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/computeMatches',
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
  -- Without the secret the header is NULL, every resume 401s, and pg_cron's http_post is
  -- fire-and-forget, so nothing would surface it.
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'lotto_fetch_draw_results'
  ) then
    raise exception 'vault secret lotto_fetch_draw_results is missing; the match-job resume would 401 every five minutes';
  end if;

  perform cron.schedule('lotto-match-jobs-resume', '*/5 * * * *', cmd);
end $$;
