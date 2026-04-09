-- ============================================
-- Israeli Lotto App - Supabase Schema (Phase 1)
-- Run this in your Supabase SQL Editor
-- ============================================

-- Profiles table (minimal for now)
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now() not null
);

-- Saved sets table
create table if not exists saved_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,  -- nullable for now
  numbers integer[] not null check (array_length(numbers, 1) = 6),
  strong_number integer not null check (strong_number between 1 and 7),
  is_double_lotto boolean not null default false,
  created_at timestamptz default now() not null
);

-- Enable Row Level Security (permissive for Phase 1)
alter table saved_sets enable row level security;

-- Allow anonymous inserts and reads for now (we'll lock this down with auth later)
create policy "Allow anonymous insert" on saved_sets for insert with check (true);
create policy "Allow anonymous select" on saved_sets for select using (true);
create policy "Allow anonymous delete" on saved_sets for delete using (true);
