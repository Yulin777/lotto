-- Usage limits for free tier tracking
CREATE TABLE usage_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  smart_picks_used INT NOT NULL DEFAULT 0,
  UNIQUE (user_id, week_start)
);

CREATE INDEX idx_usage_limits_user_week ON usage_limits (user_id, week_start);

ALTER TABLE usage_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own usage" ON usage_limits FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users update own usage" ON usage_limits FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users insert own usage" ON usage_limits FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Subscriptions
CREATE TABLE subscriptions (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'none' CHECK (status IN ('none', 'active', 'expired', 'trial')),
  expires_at TIMESTAMPTZ,
  platform TEXT CHECK (platform IN ('ios', 'android')),
  receipt_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own subscription" ON subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role writes subscriptions" ON subscriptions FOR INSERT WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Service role updates subscriptions" ON subscriptions FOR UPDATE USING (auth.role() = 'service_role');

-- Atomic smart pick increment (avoids read-then-write race condition)
CREATE OR REPLACE FUNCTION increment_smart_picks(p_user_id UUID, p_week_start DATE)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;
  INSERT INTO usage_limits (user_id, week_start, smart_picks_used)
  VALUES (p_user_id, p_week_start, 1)
  ON CONFLICT (user_id, week_start)
  DO UPDATE SET smart_picks_used = usage_limits.smart_picks_used + 1;
END;
$$;
