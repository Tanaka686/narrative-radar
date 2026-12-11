# CLAUDE.md — Project Context for Narrative Radar by Tanaka

## What this is
Narrative Radar by Tanaka is a Solana-first crypto narrative intelligence
platform, built as an entry for the **CoinGecko x Superteam "Long Tail" Hackathon**.
Owner: Tanaka (X handle: @Tanaka_L2). GitHub: Tanaka686.
Separate project from Tanaka's other CoinGecko-API build ("Market Rotation
Tracker", X account Okada_DeFi0x) — do not mix credentials, repos, or content
between the two.

## Timeline (hard constraint)
- Build window: Dec 1–15
- Creator-content deadline: Dec 16
- Results: Dec 22
Given the short window, **P0 (MVP) features ship first**. P1/P2 are cut or
stubbed if time runs out — see PRODUCT_SPEC.md for what's in each tier.

## Core idea
Track crypto "narratives" (categories/sectors) at the global level via
CoinGecko market data, then cross-check each narrative's Solana-specific
tokens against **on-chain activity** (DEX volume, liquidity, holder growth,
tx counts) to catch divergences between "global hype" and "real Solana
on-chain traction." Output: a weighted **Solana Radar Score** per narrative,
explainable (shows each component + weight), plus a **Token Explorer** for
ad-hoc lookup of any Solana token (not limited to the curated list).

## Hard rules from the master build prompt
- **No AI auto-classification of tokens into narratives.** Narrative→token
  mapping is a curated, versioned list maintained by hand (starts at 20-30
  tokens). Never let a model guess a token's narrative.
- The Token Explorer (free-text search any Solana token via CoinGecko) is
  separate from the curated scoring list — unrestricted, not narrative-scored.
- Source code, docs, commit messages, and default app content: **English**.
  UI is bilingual EN(default)/VI.
- CRON-protected ingestion endpoints only (`CRON_SECRET` header check).

## Accounts / infra
- GitHub: `Tanaka686/narrative-radar` (public repo)
- CoinGecko API key: tied to **Tanaka_L2** account specifically (Analyst tier,
  free for hackathon participants: 500k calls/mo, 500 RPM)
- Supabase: new project under Tanaka's existing Supabase account (not reused
  from any other project)
- Vercel: new project under Tanaka's existing Vercel account, linked to the
  GitHub repo above
- Hosting/dev machine: Tanaka's own MacBook, project lives at
  `~/Projects/narrative-radar`

## Stack
Next.js (App Router) + TypeScript (strict) + Tailwind CSS + shadcn/ui +
Recharts/TanStack Table · Supabase Postgres (versioned migrations) · Vercel
hosting + Cron · CoinGecko Pro/Analyst API (global + Solana on-chain
endpoints) · Vitest + Playwright + ESLint.

## Where to look
- `PRODUCT_SPEC.md` — features, P0/P1/P2 scope
- `ARCHITECTURE.md` — system design
- `IMPLEMENTATION_PLAN.md` — phased build plan against the deadline
- `METHODOLOGY.md` — Solana Radar Score formula + divergence engine logic
- `DATA_DICTIONARY.md` — DB tables/fields
- `API_REFERENCE.md` — internal API routes
- `SECURITY.md` — secrets handling
- `PROGRESS.md` — running build log (update after every work session)
- `CHANGELOG.md` — user-facing changes
