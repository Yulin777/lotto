-- Extra data from the Lotto Yashir archive.
-- extra_numbers: the six EXTRA digits (published since draw 3891).
-- max_number: the highest ball in the lottery matrix of that draw's era
--   (49 until draw 1079, 45 until draw 1463, 37 from draw 1464).
--   The current game, as stored before this migration, starts at draw 2254.
alter table draws add column if not exists extra_numbers integer[];
alter table draws add column if not exists max_number integer not null default 37;

-- Older eras used "strong"/additional numbers above 7 (up to 48).
alter table draws drop constraint if exists draws_strong_number_check;
alter table draws add constraint draws_strong_number_check check (strong_number >= 1 and strong_number <= 49);

-- Exact sales-close instant of the upcoming draw (sales_close stays the display text).
alter table next_draw add column if not exists sales_close_at timestamptz;
