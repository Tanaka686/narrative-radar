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
