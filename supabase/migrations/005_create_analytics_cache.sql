CREATE TABLE analytics_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stat_type TEXT NOT NULL,
  time_range TEXT NOT NULL,
  data JSONB NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_type, time_range)
);

ALTER TABLE analytics_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read analytics" ON analytics_cache
  FOR SELECT USING (true);

CREATE POLICY "Service role writes analytics" ON analytics_cache
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role updates analytics" ON analytics_cache
  FOR UPDATE USING (auth.role() = 'service_role');
