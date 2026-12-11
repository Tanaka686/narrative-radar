# Changelog

## [Unreleased]
### Added
- Initial Next.js + TypeScript + Tailwind scaffold
- Project documentation (spec, architecture, methodology, data dictionary)
- GeckoTerminal chart widget embedded on the token detail page
- Radar Score trend line chart on the leaderboard, with per-narrative history
- Scoring engine v2 audit:
  - Fixed `relativeStrength` always evaluating to 0 (was comparing the
    Solana basket's 7d return against itself)
  - Missing data is now excluded from the score (weight redistributed)
    instead of silently scored as neutral
  - `globalMomentum7d` is now a true week-over-week change from stored
    category market cap history
  - New Momentum Score + 1H/24H/7D score deltas, separate from the Radar
    Score
  - `dataCoverage`, `missingComponents`, and last-updated time are now
    surfaced in the UI
- Narrative Score trend chart v2: real per-timestamp data (no fabricated
  alignment), 1H/24H/7D/30D/ALL time filters with explicit
  insufficient-data states, clickable legend to isolate a narrative,
  end-of-line value labels, fixed 0-100 scale
- "Hottest / Fastest Rising / Fastest Cooling" narrative insight cards
- Ingestion efficiency: deduped on-chain token lookups across narratives,
  persisted Solana mint-address resolution (`curated_tokens` table) instead
  of re-resolving every run, one batched CoinGecko markets call instead of
  one per narrative
- External ingestion scheduler (`.github/workflows/ingest-cron.yml`) running
  every 2 hours, since Vercel's Hobby plan caps native cron at once/day

### Fixed
- Ingestion job no longer writes a fabricated snapshot/score when a
  narrative's CoinGecko lookups fail entirely for a run — it leaves the
  last real data point in place instead
