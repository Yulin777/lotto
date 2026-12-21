CREATE TABLE sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  numbers INT[] NOT NULL,
  strong_number INT NOT NULL CHECK (strong_number BETWEEN 1 AND 7),
  set_size INT NOT NULL DEFAULT 6 CHECK (set_size IN (6, 8, 10, 12)),
  CONSTRAINT numbers_length_matches_set_size CHECK (array_length(numbers, 1) = set_size),
  CONSTRAINT numbers_in_valid_range CHECK (
    numbers <@ ARRAY[
      1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,
      21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37
    ]::INT[]
  ),
  is_double_lotto BOOLEAN NOT NULL DEFAULT FALSE,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT NOT NULL CHECK (source IN ('manual', 'quick_pick', 'smart_pick')),
  filter_config JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce no duplicate numbers in a set (Postgres forbids subqueries inside CHECK constraints)
CREATE OR REPLACE FUNCTION check_sets_numbers_no_duplicates()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM unnest(NEW.numbers)) <> (SELECT COUNT(DISTINCT n) FROM unnest(NEW.numbers) AS n) THEN
    RAISE EXCEPTION 'numbers must not contain duplicates';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sets_numbers_no_duplicates
  BEFORE INSERT OR UPDATE ON sets
  FOR EACH ROW
  EXECUTE FUNCTION check_sets_numbers_no_duplicates();

-- RLS
ALTER TABLE sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users CRUD own sets"
  ON sets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Index for user queries
CREATE INDEX idx_sets_user_id ON sets (user_id);
