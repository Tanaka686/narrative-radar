-- Narrative Radar by Tanaka — scoring engine v2 audit migration
-- Run this in the Supabase SQL editor after 0001_init.sql.

-- Store the category's own market cap per snapshot so we can compute a
-- TRUE 7-day global momentum from our own history, instead of reusing the
-- Solana-only curated-token average for both "global" and "Solana" inputs
-- (that bug made relativeStrength always evaluate to exactly 0).
alter table snapshots add column if not exists category_market_cap numeric;

-- Persist each curated token's resolved Solana mint address once, so the
-- cron job doesn't re-resolve it (an extra CoinGecko /coins/{id} call) on
-- every single run — this was silently burning a large share of the
-- 10,000 calls/month Demo-tier quota on data that never changes.
alter table curated_tokens add column if not exists mint_resolved_at timestamptz;

-- Needed so the ingestion job can upsert into curated_tokens by
-- (narrative_id, coingecko_id) instead of inserting duplicate rows on every run.
create unique index if not exists idx_curated_tokens_narrative_coingecko
  on curated_tokens(narrative_id, coingecko_id);
