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
- 2026-12-30: CI fails a pull request while any line-level review thread on its diff is unresolved; general PR comments have no resolved state so they are not counted. Resolving a thread fires no workflow event, so the check re-runs on the next push or when re-run by hand. Rulesets and branch protection are not enforced on this private repository (personal Free account), so the check reports without blocking the merge button.
