# Observability: what to look at when draw night goes quiet (#99)

Saved queries for the questions the ticket asks, so they do not have to be retyped from the
Supabase SQL editor each time. Everything here reads tables the migrations already keep.

## Did the chain finish for a draw?

Every function logs `[<function> draw=<n>]`, so one filter on the draw number in the function
logs shows fetch -> compute -> notify -> analytics for that draw.

```sql
-- Draws stored, and whether their matches were planned and finished
select d.draw_number,
       d.date,
       d.source,
       (select count(*) from match_jobs j where j.draw_number = d.draw_number) as batches,
       (select count(*) from match_jobs j where j.draw_number = d.draw_number and j.status = 'done') as batches_done,
       (select count(*) from match_jobs j where j.draw_number = d.draw_number and j.status = 'failed') as batches_failed,
       (select count(*) from matches m where m.draw_number = d.draw_number) as match_rows,
       (select count(*) from notification_runs r where r.draw_number = d.draw_number) as notification_runs
from draws d
order by d.draw_number desc
limit 10;
```

A draw with `batches > 0` and `batches_done < batches` is work the resume is still picking up.
`batches_failed > 0` means a batch used all three attempts: that draw's match table is
incomplete and its push was withheld on purpose.

## Function errors and duration per day

Supabase keeps these for you: Project -> Logs -> Edge Functions, filtered by function name.
The per-day view the ticket asks for is the built-in log explorer's `count` and `duration`
aggregates, which is why there is no saved query here: the data is not in the database.

## Draws per week

```sql
select date_trunc('week', date)::date as week, count(*) as draws
from draws
group by 1
order by 1 desc
limit 12;
```

Two draws a week (Tuesday and Saturday) is the expected shape; a week with one is the signal
the freshness workflow already watches for.

## Notifications per draw

```sql
select draw_number, started_at, finished_at, sent, failed
from notification_runs
order by draw_number desc
limit 10;
```

`sent = 0` on a finished run means the run happened and found nobody to tell; a run with
`finished_at is null` older than fifteen minutes is the case the retry cron exists for.

## pg_cron sends that failed

```sql
select status_code, count(*), max(created_at) as last_seen
from net._http_response
where status_code is null or status_code >= 400
group by status_code
order by count(*) desc;
```

The 30-minute snapshot job (`lotto-http-failure-snapshot`) writes the count into
`pipeline_health`, which the pipeline-health workflow reads, so this is the drill-down rather
than the alert.

## Pipeline health, newest first

```sql
select checked_at, check_name, status, detail
from pipeline_health
order by checked_at desc
limit 20;
```

## Draws that were corrected

```sql
select draw_number, corrected_at, old_source, sources, reason
from draw_corrections
order by corrected_at desc;
```

## Still missing, and why it is not a query

- **An uptime check on the web build.** That is an external monitor (a scheduled HTTP check
  that fails loudly), not a database query.
- **Function error rate and duration per day.** Supabase's log explorer has it; pulling it into
  a table would mean a metrics pipeline this project does not have.
