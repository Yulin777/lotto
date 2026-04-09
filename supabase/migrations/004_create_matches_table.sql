CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  set_id UUID NOT NULL REFERENCES sets(id) ON DELETE CASCADE,
  draw_number INTEGER NOT NULL REFERENCES draws(draw_number) ON DELETE CASCADE,
  matched_numbers INTEGER[] NOT NULL,
  strong_matched BOOLEAN NOT NULL,
  best_match_count INTEGER NOT NULL,
  best_combination INTEGER[],
  percentile FLOAT NOT NULL,
  revealed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (set_id, draw_number)
);

-- RLS
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own matches" ON matches
  FOR SELECT USING (
    auth.uid() = (SELECT user_id FROM sets WHERE sets.id = matches.set_id)
  );

CREATE POLICY "Service role inserts matches" ON matches
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users update own matches" ON matches
  FOR UPDATE USING (
    auth.uid() = (SELECT user_id FROM sets WHERE sets.id = matches.set_id)
  );

-- Index for efficient lookups
CREATE INDEX idx_matches_set_draw ON matches (set_id, draw_number);
CREATE INDEX idx_matches_draw_number ON matches (draw_number);
