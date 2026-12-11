# Security Notes

- All secrets (CoinGecko API key, Supabase service role key, CRON_SECRET)
  live in Vercel environment variables / local `.env.local` — never committed.
  `.env.example` lists variable names only, no real values.
- `/api/cron/ingest` checks `Authorization: Bearer $CRON_SECRET` and rejects
  any request without the correct header.
- Supabase: client-side code uses the anon key with row-level security;
  the service role key is server-only (used in cron/ingestion routes).
- No user authentication in this MVP — no PII is collected.
- Any GitHub Personal Access Token used for one-off manual pushes is
  treated as single-use and revoked after use; never stored in `git remote`
  URLs or config files.
