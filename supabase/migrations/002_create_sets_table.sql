CREATE TABLE sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  numbers INT[] NOT NULL,
  strong_number INT NOT NULL CHECK (strong_number BETWEEN 1 AND 7),
  set_size INT NOT NULL DEFAULT 6 CHECK (set_size IN (6, 8, 10, 12)),
  CONSTRAINT numbers_length_matches_set_size CHECK (array_length(numbers, 1) = set_size),
  CONSTRAINT numbers_in_valid_range CHECK (numbers <@ ARRAY(SELECT generate_series(1, 37))),
  CONSTRAINT numbers_no_duplicates CHECK (array_length(numbers, 1) = cardinality(ARRAY(SELECT DISTINCT unnest(numbers)))),
  is_double_lotto BOOLEAN NOT NULL DEFAULT FALSE,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT NOT NULL CHECK (source IN ('manual', 'quick_pick', 'smart_pick')),
  filter_config JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users CRUD own sets"
  ON sets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Index for user queries
CREATE INDEX idx_sets_user_id ON sets (user_id);
