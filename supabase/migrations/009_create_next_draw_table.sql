-- Upcoming Lotto draw: the announced first prize (jackpot), synced from the
-- Pais Lotto page (https://www.pais.co.il/lotto/) by the fetchDrawResults Edge
-- Function via scripts/relayPaisResults.py. Single row (id = 1).

create table if not exists next_draw (
  id smallint primary key default 1 check (id = 1),
  draw_number integer not null,
  jackpot bigint not null check (jackpot > 0),
  double_jackpot bigint check (double_jackpot is null or double_jackpot > 0),
  sales_close text,
  updated_at timestamptz not null default now()
);

-- RLS: public read; only the service role (Edge Function) writes.
alter table next_draw enable row level security;

drop policy if exists "Allow public read" on next_draw;
create policy "Allow public read" on next_draw
  for select using (true);

grant select on next_draw to anon, authenticated;
