-- #36: analytics_cache is public-read, so the Pro-only ranges could be read by
-- anyone with the anon key. The app gates the ranges in the UI; this gates them
-- at the row, so the gate holds for a caller that skips the UI.
--
-- Free ranges stay readable by everyone, including signed-out users: those are
-- the numbers the free screens show. Everything else needs an active
-- subscription, read with the same rule the app uses.

DROP POLICY IF EXISTS "Public read analytics" ON public.analytics_cache;
-- Also drop the policy this migration creates, so re-running it is safe.
DROP POLICY IF EXISTS "Read free ranges, and Pro ranges as a subscriber" ON public.analytics_cache;

CREATE POLICY "Read free ranges, and Pro ranges as a subscriber"
  ON public.analytics_cache
  FOR SELECT
  USING (
    time_range IN ('last_6_months', 'last_30_days')
    OR EXISTS (
      SELECT 1
      FROM public.subscriptions s
      WHERE s.user_id = auth.uid()
        AND s.status IN ('active', 'trial')
        AND (s.expires_at IS NULL OR s.expires_at > now())
    )
  );

-- The owner (and any role with BYPASSRLS) would otherwise read everything.
ALTER TABLE public.analytics_cache FORCE ROW LEVEL SECURITY;
