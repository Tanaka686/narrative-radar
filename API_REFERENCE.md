# API Reference (internal)

## GET /api/narratives
Returns leaderboard: all narratives with latest score + divergence flag.

## GET /api/narratives/[slug]
Full detail for one narrative: score breakdown, curated tokens, history.

## GET /api/tokens/search?q=
Token Explorer — free-text search any Solana token via CoinGecko
(unrestricted, not limited to curated list). Returns price, volume,
on-chain pool data when available.

## POST /api/cron/ingest
Header required: `Authorization: Bearer $CRON_SECRET`.
Pulls CoinGecko global + Solana on-chain data, computes scores, writes
snapshot + score + divergence rows. Triggered by Vercel Cron.
