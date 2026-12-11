# Methodology — Solana Radar Score & Divergence Engine

## Solana Radar Score (0-100, per narrative)
Weighted composite of six components, each normalized 0-100 before weighting:

| Component | Weight | Source |
|---|---|---|
| DEX volume acceleration | 25% | Solana on-chain pool volume, rate of change over trailing window |
| Relative strength (Solana vs global) | 20% | Solana basket return vs. global category return |
| Liquidity momentum | 15% | Pool liquidity change over trailing window |
| Transaction activity | 10% | DEX buy/sell tx count growth |
| Global narrative momentum | 20% | CoinGecko category 24h/7d/30d performance |
| Global breadth | 10% | Share of category's tokens that are positive |

`score = Σ (component_normalized * weight)`

Each narrative's score card shows every component's raw value, normalized
value, weight, and contribution to the total, plus a **confidence** label
(High/Medium/Low) based on data completeness (e.g. low confidence if fewer
than 3 curated tokens have on-chain data available).

## Divergence Engine
Flags a narrative when:
- Global momentum is strongly positive but Solana relative strength is flat
  or negative → "Global hype, no Solana follow-through"
- Global momentum is flat/negative but Solana on-chain activity (volume +
  tx count) is accelerating → "Solana-side accumulation ahead of global"

Thresholds are configurable constants in `lib/scoring.ts`, not hardcoded
magic numbers inline — tune during Phase 2 once real data is flowing.

## Curated token list versioning
`data/curated-tokens.json` is hand-edited and git-versioned. Each entry:
`{ narrative_slug, token_id (CoinGecko id), symbol, pool_address, added_at }`.
Changes to this file are reviewed like code — no automated classification.

## v2 audit (Dec 2026) — why scores used to cluster at 44-45

A full audit found the clustering was caused by a data-plumbing bug, not a
scoring-formula problem:

1. **`relativeStrength` always evaluated to exactly 0.** The ingestion job
   was feeding the *same* number (the Solana curated-token basket's own 7d
   return) into both `globalMomentum7d` and `solanaReturn7d`. Subtracting a
   number from itself is always 0, so this 20%-weighted "is Solana
   outperforming the broader multi-chain narrative" signal never actually
   measured anything — it contributed a constant +10 points to every
   narrative, every run.
2. **Short-window on-chain deltas were noisy-to-flat.** `dexVolumeChangePct`,
   `liquidityChangePct` and `txCountChangePct` compared each run's
   24h-rolling on-chain figures against the *immediately preceding*
   snapshot. With the cron only running ~once a day (and, during testing,
   sometimes just minutes apart), two reads of a 24h-rolling number barely
   move, so these three components (50% of total weight) were close to flat
   for almost every narrative.
3. **Missing data was silently scored as neutral.** Any missing input
   normalized to the midpoint of its range (effectively a "50" on a 0-100
   scale), which pulls every narrative toward the same baseline instead of
   excluding what we don't actually know.

Combined, roughly 70% of the score's weight was either a hard-coded zero or
flat/neutral noise, leaving only ~30% (global 24h momentum + breadth) to
actually differentiate narratives — which is why everything landed in a
tight band.

**Fixes shipped:**
- `globalMomentum7d` is now computed from our *own* stored
  `category_market_cap` snapshot history (true week-over-week change), kept
  independent from `solanaReturn7d` (the Solana curated-token basket's own
  7d return). `relativeStrength` is a genuine comparison again.
- Every input is now `number | null`. A `null` component is **excluded**
  from the score and its weight is redistributed proportionally across the
  components that do have data (see `computeRadarScore` in `lib/scoring.ts`)
  — never coerced to a neutral default. `dataCoverage` and
  `missingComponents` are stored and surfaced in the UI.
- `confidence` (High/Medium/Low) now reflects the *weaker* of on-chain
  token coverage and overall component coverage.
- A new **Momentum Score**, separate from the Radar Score, is derived from
  the score's own history: 1H/24H/7D deltas are computed from the nearest
  historical snapshot within a tolerance window (never fabricated from a
  point that's actually much older/newer than the window implies), and the
  24H delta feeds a normalized 0-100 momentum indicator.

**Known remaining limitation:** on-chain volume/liquidity are still sourced
as 24h-rolling figures (that's what GeckoTerminal's API exposes for a
Solana pool), so even with the data-plumbing bug fixed, short ingestion
intervals will still show a muted rate of change for those three
components specifically. A true instantaneous/windowed on-chain feed would
need a paid indexer and is out of scope for this hackathon build.

## Ingestion cadence & CoinGecko quota

CoinGecko's Demo API plan (free, used by this project) caps out at
**10,000 calls/month and ~30 calls/min**. An optimized ingestion run
(deduped tokens, persisted mint-address cache, one batched markets call)
costs ~19 CoinGecko calls. Vercel's Hobby plan also caps native cron jobs
at once per day, so an external scheduler
(`.github/workflows/ingest-cron.yml`, a GitHub Actions cron) calls
`/api/cron/ingest` every **2 hours** (12 runs/day, ~228 calls/day,
~6,840/month) — the fastest cadence that leaves headroom for live site
traffic. 15-minute ingestion, as originally requested, would need
~55,000+ calls/month on this data source — about 5x the free quota — so it
isn't realistic until the project has a paid CoinGecko Analyst/Pro key.
