"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";

export interface NoteworthyRow {
  slug: string;
  label: string;
  topTokens?: { coingeckoId: string; symbol: string; image: string | null; change24h: number | null }[];
}

interface FlatToken {
  coingeckoId: string;
  symbol: string;
  image: string | null;
  change24h: number;
  narrativeSlug: string;
  narrativeLabel: string;
}

function TokenPill({ t: tok }: { t: FlatToken }) {
  return (
    <Link
      href={`/token/${tok.coingeckoId}`}
      className="flex items-center justify-between rounded-lg border border-[var(--border)]/60 px-3 py-2 hover:border-[var(--accent)]/40"
    >
      <span className="flex items-center gap-2">
        {tok.image && <img src={tok.image} alt={tok.symbol} className="h-5 w-5 rounded-full" />}
        <span className="text-sm font-medium text-neutral-100">{tok.symbol.toUpperCase()}</span>
        <span className="text-[11px] text-[var(--muted)]">{tok.narrativeLabel}</span>
      </span>
      <span className={`font-mono text-xs ${tok.change24h >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"}`}>
        {tok.change24h >= 0 ? "+" : ""}
        {tok.change24h.toFixed(1)}%
      </span>
    </Link>
  );
}

/** Section G — Noteworthy Tokens. Classification is a fixed, documented
 * rule — rank every curated token already shown on the leaderboard by its
 * real 24h change (from CoinGecko market data) and take the extremes —
 * never a manual/arbitrary pick. */
export function NoteworthyTokens({ rows }: { rows: NoteworthyRow[] }) {
  const { t } = useLocale();
  const flat: FlatToken[] = rows.flatMap((r) =>
    (r.topTokens ?? [])
      .filter((tok): tok is typeof tok & { change24h: number } => tok.change24h !== null)
      .map((tok) => ({ ...tok, change24h: tok.change24h as number, narrativeSlug: r.slug, narrativeLabel: r.label }))
  );
  if (flat.length === 0) return null;

  const sorted = flat.slice().sort((a, b) => b.change24h - a.change24h);
  const accelerating = sorted.slice(0, 3);
  const cooling = sorted.slice(-3).reverse();

  return (
    <div className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="mb-3 text-sm font-semibold text-neutral-200">{t("noteworthyTokens")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-[var(--positive)]">Accelerating (top 24h gainers)</div>
          <div className="space-y-1.5">
            {accelerating.map((tok) => (
              <TokenPill key={tok.coingeckoId + tok.narrativeSlug} t={tok} />
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-[var(--negative)]">Cooling (top 24h laggards)</div>
          <div className="space-y-1.5">
            {cooling.map((tok) => (
              <TokenPill key={tok.coingeckoId + tok.narrativeSlug} t={tok} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
