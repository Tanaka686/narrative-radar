# Progress Log

## 2026-12-11
- Repo scaffolded (Next.js + TS + Tailwind), pushed to
  github.com/Tanaka686/narrative-radar
- Full doc set written (spec, architecture, methodology, data dictionary,
  API reference, security)
- Next: DB schema + migrations, scoring engine code, curated token list v1,
  UI shell with mock data, then wire in real CoinGecko key + Supabase once
  credentials are available.

## 2026-12-11 (later)
- Fixed CoinGecko client to use Demo-tier endpoint (api.coingecko.com +
  x-cg-demo-api-key) since the key in use is Demo, not Pro/Analyst.
- Deployed to Vercel: https://narrative-radar-xi.vercel.app
- Supabase schema live; ran /api/cron/ingest successfully — all 6 narratives
  scored with real CoinGecko data (confidence: Low, since on-chain pool
  addresses aren't filled in yet — see curated-tokens.json).
- Token Explorer tested live (search "bonk" returns real results).
- Added vercel.json with a daily cron (Hobby plan caps cron frequency at
  once/day) calling /api/cron/ingest at 02:00 UTC.
- Known gaps before submission: curated-tokens.json pool_address fields are
  empty (on-chain components stubbed at 0 in scoring — confidence stays Low
  until these are filled in), NEXT_PUBLIC_SITE_URL env var may not have saved
  correctly in Vercel UI (cosmetic, only affects share links), no Pro/Analyst
  CoinGecko key yet (on-chain /onchain/ endpoints need one).

## 2026-12-11 (final MVP pass)
- Added shareable research-card PNG export (html-to-image) on every score card.
- Wired real on-chain data end to end: mint addresses resolved live from
  CoinGecko (never hardcoded), DEX volume/liquidity/tx aggregated from the
  top Solana pool per token, % change computed against the previous
  snapshot. Re-ran ingestion on production: 5 of 6 narratives now at
  Confidence: High, 1 at Medium (DePIN — fewer curated tokens with
  resolvable on-chain pools yet).
- Wrote hackathon submission package: SUBMISSION.md, DEMO_SCRIPT.md,
  campaign-post-en.md, campaign-post-vi.md (all in /submission).
- Status: P0 scope from PRODUCT_SPEC.md is complete and live at
  https://narrative-radar-xi.vercel.app. Remaining before the Dec 16
  deadline is optional polish (P1 items, more curated tokens, a real
  Pro/Analyst CoinGecko key) — not required for submission.
