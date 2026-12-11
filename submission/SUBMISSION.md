# Narrative Radar by Tanaka

**CoinGecko x Superteam "Long Tail" Hackathon submission**

- Live app: https://narrative-radar-xi.vercel.app
- GitHub: https://github.com/Tanaka686/narrative-radar
- Built by: Tanaka (X: [@Tanaka_L2](https://x.com/Tanaka_L2))

## The problem

Crypto narratives (AI, DePIN, RWA, memecoins, gaming, DeFi...) drive global
market sentiment, and CoinGecko's category data shows that sentiment clearly.
But a trader focused on Solana has no fast way to tell whether a hot global
narrative is actually showing up on-chain in Solana — real DEX volume, real
liquidity, real holder growth — or whether it's hype on other chains that
Solana's own tokens in that category haven't caught up to yet (or vice versa:
Solana already quietly accumulating before the global crowd notices).

## The solution

Narrative Radar cross-references CoinGecko's global category/market data
against live Solana on-chain data (DEX pool volume, liquidity, transaction
counts, sourced from CoinGecko's on-chain/GeckoTerminal endpoints) for a
curated, versioned list of each narrative's Solana tokens. It computes:

1. **Solana Radar Score** (0-100) — a transparent, weighted composite of six
   components (DEX volume acceleration, relative strength vs. global,
   liquidity momentum, transaction activity, global momentum, global
   breadth), shown with full explainability (every raw value, normalized
   score, weight and contribution — never a black box).
2. **Divergence Engine** — flags when global sentiment and Solana on-chain
   activity disagree, in either direction.
3. **Token Explorer** — unrestricted free-text search over any Solana token
   CoinGecko tracks, for ad-hoc lookups outside the curated/scored list.
4. **Shareable research cards** — one-click PNG export of any narrative's
   score card, ready to post.
5. **Bilingual UI** — English (default) and Vietnamese.

## What makes the scoring trustworthy

Narrative→token classification is a **hand-maintained, versioned JSON file**
(`src/data/curated-tokens.json`) — never AI-guessed. Each curated token's
Solana mint address is resolved live from CoinGecko's own `/coins/{id}`
platform data (never hardcoded from memory), and on-chain pool data is
pulled from CoinGecko's on-chain endpoints using that address. This keeps
every number traceable back to a CoinGecko API response.

## Tech stack

Next.js 16 (App Router, TypeScript strict) · Tailwind CSS · Supabase
Postgres (5-table versioned schema, RLS) · Vercel (hosting + daily Cron
ingestion) · CoinGecko API (global markets, categories, Solana on-chain) ·
Vitest (8 passing unit tests on the scoring engine) · ESLint.

## What's P0 (shipped) vs. cut for time

Shipped: everything above. Cut given the Dec 1–15 build window: historical
score charts, watchlists/alerts, multi-chain support, user accounts — see
`PRODUCT_SPEC.md` in the repo root for the full P0/P1/P2 breakdown.

## Team

Solo build: Tanaka (idea, product direction, review) + AI-assisted
implementation (Claude).
