-- Schedule the Lotto results + next-jackpot sync inside Supabase.
--
-- fetchDrawResults now reads https://www.lottoyashir.co.il/lotto/results when called
-- without a body (Pais blocks Supabase and GitHub networks; Lotto Yashir does not).
-- It skips without any outbound fetch when the latest closed draw and the next
-- jackpot are already stored, so frequent runs are cheap.
--
-- pg_cron runs in UTC. Israel is UTC+2 (winter) or UTC+3 (summer), so the draw-night
-- window is widened to cover both: 19:00-01:59 UTC on Tue/Sat nights and the early
-- hours of Wed/Sun. Outside that window the hourly job catches up.
-- The scheduler authenticates with the Vault secret 'lotto_fetch_draw_results'.

do $$
declare
  cmd text := $cmd$
    select net.http_post(
      url := 'https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/fetchDrawResults',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lotto_fetch_draw_results')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $cmd$;
begin
  perform cron.schedule('lotto-sync-hourly', '7 * * * *', cmd);
  perform cron.schedule('lotto-sync-draw-night', '37 19-23 * * 2,6', cmd);
  perform cron.schedule('lotto-sync-draw-night-late', '7,37 0-1 * * 3,0', cmd);
end $$;
