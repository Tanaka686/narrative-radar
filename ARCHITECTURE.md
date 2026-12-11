# Architecture — Narrative Radar by Tanaka

## High level
```
CoinGecko API (global + Solana on-chain) ──┐
                                             ├─> Ingestion jobs (Vercel Cron, CRON_SECRET-protected API routes)
Solana on-chain pool/trade/holder data ────┘         │
                                                      v
                                          Supabase Postgres (versioned tables:
                                          narratives, curated_tokens, snapshots,
                                          scores, divergence_flags)
                                                      │
                                                      v
                                   Next.js App Router (Server Components read
                                   directly from Supabase; API routes for
                                   client-side Token Explorer search)
                                                      │
                                                      v
                                   UI: Leaderboard / Narrative detail / Token
                                   Explorer / Research-card export (EN/VI)
```

## Key modules (src/)
- `lib/coingecko.ts` — typed CoinGecko API client (global markets, categories,
  Solana on-chain endpoints), rate-limit aware
- `lib/scoring.ts` — Solana Radar Score + Divergence Engine (pure functions,
  unit-tested, no DB/network calls — takes data in, returns score + breakdown)
- `lib/supabase/` — server + client Supabase clients, typed queries
- `app/api/cron/ingest/route.ts` — scheduled ingestion endpoint (CRON_SECRET)
- `app/api/tokens/search/route.ts` — Token Explorer free-text search endpoint
- `app/(dashboard)/page.tsx` — Narrative Leaderboard
- `app/(dashboard)/narrative/[slug]/page.tsx` — narrative detail + component
  breakdown
- `app/(dashboard)/explore/page.tsx` — Token Explorer
- `data/curated-tokens.json` — versioned curated narrative→token mapping
  (hand-maintained, not AI-generated)

## Why Supabase + Vercel Cron (not just Vercel KV)
Need relational joins (narrative → tokens → time-series snapshots) and
historical querying for divergence detection — Postgres fits better than a
KV store. Vercel Cron triggers the ingestion route on a schedule; the route
itself does the CoinGecko calls and writes to Supabase.
