# Match computation is a durable job queue, not a self-invoking chain (2027-01-01, #54)

`computeMatches` paged through `sets` by offset and re-invoked itself for the next page
with an un-awaited `fetch().catch(log)`. Everything that could go wrong with that was
silent: a cold start that timed out, a 5xx, a redeploy landing mid-chain. The chain
stopped, the rest of the draw's sets stayed unmatched, and the only record was a log line.
The draw's push then went out over a partial match table, so the reveal screen showed
"no win" for sets that had in fact won.

The batches are now rows in `public.match_jobs`, one per (draw, batch of 100 sets), and
the function works the queue instead of chaining invocations:

- **Claim before compute.** `lotto_claim_next_match_job` takes the lowest batch that is
  pending, or running but past its ten-minute claim timeout, and spends an attempt. The
  claim is the record that someone is working on it, so a killed invocation leaves a
  batch that another invocation can pick up instead of one nobody knows about.
- **Report after compute.** `lotto_finish_match_job` marks it done, or puts it back with
  the error and one attempt spent, and marks it failed after three. The error stays on the
  row, so "why is this draw incomplete" is a query, not a log hunt.
- **A resume, not a chain.** A five-minute pg_cron job posts the newest draw with open
  work. A lost invoke costs five minutes and one attempt, not the draw.
- **The push waits for the whole draw.** `lotto_match_job_progress` gates the notify step:
  every batch done and the plan's own `notify` flag set. A failed batch withholds the push
  and goes to Sentry, because announcing a partial table is worse than announcing late.

A table rather than pgmq, because the state worth keeping is per batch and not per
message: attempts, the last error, whether this draw still owes work, and the `notify`
flag that came from the invocation which planned it. All four are read by the resume and
by the notification gate; a message queue would hold them in message bodies that nothing
can query.

The queue stores the batch's **ordinal**, not a row offset, and `batchRange()` in
`matchJobQueue.ts` is the only place the two units meet. Handing the ordinal straight to
PostgREST's `.range()` made batch k read rows [k, k+99] instead of [k*100, k*100+99]: the
batches overlapped, sets past the first hundred or so never got a match row, and every
batch still reported done, so the completion gate would have announced the draw anyway.
The spec now asserts that the batches of a 2,536-set draw cover every row exactly once.

The plan is also a snapshot of the set count at planning time. Sets saved while a draw is
being computed fall outside every batch, so before announcing a draw the function recounts
and appends whatever batches the growth needs. And the resume posts up to three draws per
tick, so a catch-up of several draws does not take five minutes per draw.

Two consequences worth knowing:

- An invocation now computes for up to 25 seconds and then returns with work left. The
  response says so (`open`, `outcome`), and the resume finishes it.
- `offset` in the request body is accepted and ignored, so a caller from before the
  deploy (or a replay of an old request) does not start failing.
