# Product Spec — Narrative Radar by Tanaka

## Problem
Crypto "narratives" (AI, DePIN, RWA, memecoins, gaming, etc.) move global
market sentiment, but global category data (CoinGecko) doesn't tell you
whether a narrative's **Solana** tokens are seeing real on-chain traction —
or just riding global hype with no actual Solana-side activity. Traders
need a fast way to see: which narratives are hot globally, which of their
Solana tokens are *also* heating up on-chain, and where the two diverge.

## Target user
Crypto-native traders and researchers who already know what "narratives"
are, want a Solana-specific edge, and don't want to manually cross-reference
CoinGecko category pages with Solscan/DexScreener-style on-chain data.

## P0 — Must ship (MVP, hackathon-judged)
1. **Narrative Leaderboard** — global narrative/category momentum (via
   CoinGecko `/coins/categories`), ranked, with each narrative's curated
   Solana token basket shown underneath.
2. **Solana Radar Score** per narrative — weighted composite:
   - DEX volume acceleration — 25%
   - Relative strength (vs. global) — 20%
   - Liquidity momentum — 15%
   - Transaction activity — 10%
   - Global narrative momentum — 20%
   - Global breadth — 10%
   Shown with full explainability: each component's raw value, weight, and
   contribution, plus a confidence indicator.
3. **Global vs. Solana Divergence Engine** — flags narratives where global
   hype and Solana on-chain activity disagree (e.g. global pumping but
   Solana tokens flat on-chain, or vice versa).
4. **Token Explorer** — free-text search over *any* Solana token CoinGecko
   tracks (not limited to the curated list); shows price, volume, on-chain
   pool/liquidity/holder data. Unrestricted, no narrative classification
   required.
5. Bilingual UI (EN default / VI toggle).
6. Research-card image export (shareable PNG of a narrative or token card).
7. Hackathon submission package (`/submission`).

## P1 — Ship if time allows
- Historical score charting (sparkline trend per narrative over time)
- Alerting (score crosses threshold)
- Saved/watchlist tokens per browser session

## P2 — Explicitly cut for this hackathon
- User accounts / auth
- Multi-chain support (Solana-only for this entry)
- Public API for third parties
- Mobile app

## Non-negotiable constraints
- No AI-based auto-classification of a token into a narrative — classification
  is a curated, versioned, human-maintained list.
- Token Explorer and narrative-scoring are two separate systems; Explorer
  results are never auto-added to the scored/curated list.
