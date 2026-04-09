-- Create draws table for storing Pais Lotto draw results
create table if not exists draws (
  draw_number integer primary key,
  date date not null,
  time text,
  numbers integer[] not null check (array_length(numbers, 1) = 6),
  strong_number integer not null check (strong_number between 1 and 7),
  total_prizes integer,
  created_at timestamptz default now() not null
);

-- RLS: public read, insert restricted to service role
alter table draws enable row level security;

create policy "Allow public read" on draws
  for select using (true);

create policy "Allow service role insert" on draws
  for insert with check (auth.role() = 'service_role');

-- Index for date-ordered queries (Results screen)
create index idx_draws_date on draws (date desc);
