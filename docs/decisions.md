> **Frozen (2026-12-31).** This log is history only. New decisions go in their own file under [docs/decisions/](decisions/README.md), one file per decision.

# Decisions

- 2026-12-29: Prize card on Home, ticket style; notches without border.
- 2026-12-29: Removed gambler's-fallacy sentence from overdue tooltip; removed "1–37" heatmap label.
- 2026-12-29: Countdown targets 22:45 Israel (sales close).
- 2026-12-30: Countdown bar and prize card show only on draw days.
- 2026-12-30: Lotto Yashir is the primary results source, synced inside Supabase by pg_cron. Pais parser kept as dormant fallback. Box relay stays hourly as backup.
- 2026-12-30: Store EXTRA, official draw time, full archive with `max_number`, next draw and sales close.
- 2026-12-30: Analytics count chips Last 50/100/500/1000; order: time ranges, counts, All time last.
- 2026-12-30: Regular-number stats use all `max_number = 37` draws (1464 onward). Strong-number logic stays draws >= 2254.
- 2026-12-30: RTL spacing uses flex gap, not directional margins.
- 2026-12-30: Test suite and CI: every logic/data/UI commit needs a test; Playwright baselines generated in the Playwright Docker image.
- 2026-12-30: Prize card and banner hide a closed draw whose results are missing after its results window.
- 2026-12-30: Docs next to code (AGENTS.md, folder READMEs, this log), updated in the same commit as the change.
- 2026-12-30: Quick Pick uses crypto randomness (expo-crypto getRandomValues, rejection sampling) instead of Math.random (#66).
- 2026-12-30: Edge Functions return generic error reasons and log details server-side (#44).
- 2026-12-30: Deleted Expo template leftovers, unused reveal/analytics hooks and English-only TIME_RANGE_LABELS (#60).
- 2026-12-30: Removed unused NativeWind/Tailwind (deps, babel/metro wiring, tailwind.config.js); styling stays inline styles from lib/theme.ts (#59).
- 2026-12-30: Neutral legal disclaimer in Profile (not affiliated with Mifal HaPais, entertainment only, 18+) with a privacy policy link; store listing disclaimer aligned and privacy URL filled in (#39).
- 2026-12-30: Removed unused trackEvent stub; store listing no longer lists usage events (#61).
- 2026-12-30: Match rows older than 1 year are deleted daily by pg_cron (migration 014, not applied until merged) (#55).
- 2026-12-30: Matches retention runs are capped at 50,000 rows and logged to lotto_maintenance_log (#55 review).
- 2026-12-30: Anonymous users inactive for 90 days, with no linked identity, are deleted daily with their data by pg_cron; registered users are never touched (migration 015, not applied until merged) (#56).
- 2026-12-30: Guest cleanup deletes users first and removes tokens only for deleted ids, skips guests with active/trial subscriptions, deletes at most 1,000 per run, logs deleted ids, and is covered by a behavioral SQL test (#56 review). A guest deleted after 90 days keeps local sets on the device, which sync to a new guest account; server-side data is gone.
- 2026-12-30: Dropped #17 (notification tap opens My Sets). Push text no longer says "Your set matched N"; draw-results alerts stay. matches table stays for in-app match display.
- 2026-12-30: Draw-results push body is "Tonight's results are in" with no "tap to reveal" and no screen in the payload, because tapping does not open a screen (#17 dropped). Only the newest stored draw sends the alert, so a catch-up sync does not push once per backfilled draw. Signing out removes this device's push token first. Push text is English only for now (known gap).
- 2026-12-30: sendNotifications pages through push tokens, matches and set owners so no user is skipped past 1,000 rows (#53).
- 2026-12-30: sendNotifications review follow-up: pages are 500 rows and use keyset paging by id (stable under concurrent inserts), set owners come from the distinct-user RPC lotto_users_with_sets (migration 016), duplicate tokens per user are dropped, and computeMatches retries a failed sendNotifications call once.
- 2026-12-30: Failed draws/analytics loads show an error with Try again instead of an empty screen (#41).
- 2026-12-30: Load-error copy is neutral ("Couldn't load the data. Try again.") because a failure can be the server, not the connection. A failed jackpot fetch with no cached jackpot shows its own retry on Results, and a failed match-history fetch shows a retry on Analytics instead of hiding the chart. Cached data is still shown without a "couldn't refresh" note, so #41 is only partly done.
- 2026-12-30: Expert Pick filters use the full 6-of-37 draw history instead of the latest 50 draws (#65).
- 2026-12-30: With the full history, Expert Pick scales pair co-occurrence to a 50-draw window and measures overdue against 50 draws (capped at 1), so the filters keep the strength they had on 50 draws. Hot/Cold uses a ratio to the average, which does not grow with the window, but over ~2,500 draws the differences between numbers are small, so it only nudges. Filter descriptions (EN+HE) now say "since 2005" and describe the effect honestly. The full history is not saved to AsyncStorage. If it is still loading or failed, Expert Pick says so and offers Try again. The analytics local fallback still uses the latest 50 draws, so #65 is only partly done.
- 2026-12-30: Privileged Edge Functions validate inputs: whole-number drawNumber/offset, 400 for invalid JSON, 5 MB cap on relay HTML (#45).
- 2026-12-30: Edge Function bodies are read as a stream and stopped past the cap (64 KB for JSON bodies, 5 MB for relay HTML), so a huge body is not buffered. fetchDrawResults answers 400 for a non-empty body that is not a JSON object or has a non-string html/lottoHtml. drawNumber is capped at 100,000 and offset at 10,000,000. validateIap requires a non-empty string receipt (max 20,000 chars) and platform ios or android.
- 2026-12-30: Edge Functions compare bearer secrets in constant time (#43).
- 2026-12-30: The Vault fallback check lotto_check_fetch_secret compares SHA-256 digests instead of plain `=` (migration 017, pgcrypto), so every bearer-secret check for #43 is constant-time.
- 2026-12-30: Web build adds a Content-Security-Policy (scripts from this site only, network only to this site and Supabase) to reduce the risk of the localStorage session being read by injected script (#48).
- 2026-12-30: The web CSP is written into dist/index.html as the first tag in <head> after export (scripts/injectWebCsp.mjs), so it covers the whole document. connect-src is pinned to this app's Supabase origin, img-src to this site, data/blob and Google profile photos, and base-uri and form-action are 'none'. The runtime meta stays as a fallback and is skipped in dev. A host response header is still stronger, so #48 stays open. The web app is not republished by this change.
