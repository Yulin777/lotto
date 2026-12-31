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

-- Policies are ORed, so any *other* permissive SELECT policy on this table puts the
-- gate back. The drops above are by name, which cannot see drift, so say it out loud
-- at apply time instead of assuming there is none (#36 review).
DO $$
DECLARE
  strays text;
BEGIN
  SELECT string_agg(polname, ', ') INTO strays
  FROM pg_policy p
  JOIN pg_class c ON c.oid = p.polrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'analytics_cache'
    AND p.polcmd = 'r'
    AND polname <> 'Read free ranges, and Pro ranges as a subscriber';

  IF strays IS NOT NULL THEN
    RAISE WARNING 'analytics_cache still has permissive SELECT policies (%): they are ORed with the Pro gate and open the ranges it closes', strays;
  END IF;
END $$;
