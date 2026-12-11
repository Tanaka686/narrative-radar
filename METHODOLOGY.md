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
