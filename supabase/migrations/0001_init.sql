-- Narrative Radar by Tanaka — initial schema
-- Run this in the Supabase SQL editor (or via `supabase db push` once CLI is linked)

create extension if not exists "pgcrypto";

create table if not exists narratives (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  label text not null,
  coingecko_category_id text not null,
  created_at timestamptz not null default now()
);

create table if not exists curated_tokens (
  id uuid primary key default gen_random_uuid(),
  narrative_id uuid not null references narratives(id) on delete cascade,
  coingecko_id text not null,
  symbol text not null,
  solana_mint_address text,
  pool_address text,
  added_at timestamptz not null default now(),
  version int not null default 1
);

create table if not exists snapshots (
  id uuid primary key default gen_random_uuid(),
  narrative_id uuid not null references narratives(id) on delete cascade,
  captured_at timestamptz not null default now(),
  global_momentum_24h numeric,
  global_momentum_7d numeric,
  global_momentum_30d numeric,
  dex_volume numeric,
  liquidity numeric,
  tx_count numeric,
  holder_count numeric
);

create table if not exists scores (
  id uuid primary key default gen_random_uuid(),
  narrative_id uuid not null references narratives(id) on delete cascade,
  snapshot_id uuid not null references snapshots(id) on delete cascade,
  score numeric not null,
  components jsonb not null,
  confidence text not null check (confidence in ('High', 'Medium', 'Low')),
  created_at timestamptz not null default now()
);

create table if not exists divergence_flags (
  id uuid primary key default gen_random_uuid(),
  narrative_id uuid not null references narratives(id) on delete cascade,
  snapshot_id uuid not null references snapshots(id) on delete cascade,
  direction text not null check (direction in ('global_ahead', 'solana_ahead')),
  detail text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_curated_tokens_narrative on curated_tokens(narrative_id);
create index if not exists idx_snapshots_narrative on snapshots(narrative_id, captured_at desc);
create index if not exists idx_scores_narrative on scores(narrative_id, created_at desc);

-- Row Level Security: public read-only, writes only via service role (server-side ingestion)
alter table narratives enable row level security;
alter table curated_tokens enable row level security;
alter table snapshots enable row level security;
alter table scores enable row level security;
alter table divergence_flags enable row level security;

create policy "public read narratives" on narratives for select using (true);
create policy "public read curated_tokens" on curated_tokens for select using (true);
create policy "public read snapshots" on snapshots for select using (true);
create policy "public read scores" on scores for select using (true);
create policy "public read divergence_flags" on divergence_flags for select using (true);
