"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/i18n/LocaleProvider";

interface SearchResult {
  id: string;
  name: string;
  symbol: string;
  thumb: string | null;
  navKind: "id" | "address";
  market: {
    current_price: number | null;
    price_change_percentage_24h: number | null;
    total_volume: number | null;
    market_cap: number | null;
  } | null;
}

// Base58 Solana addresses are 32–44 chars; this is just a shape check, not
// full validation — an invalid address simply returns a 404 from the API.
const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export default function ExplorePage() {
  const { t } = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [addressNotFound, setAddressNotFound] = useState(false);

  async function runSearch(q: string) {
    setQuery(q);
    setAddressNotFound(false);
    if (!q.trim()) {
      setResults(null);
      return;
    }
    setLoading(true);
    try {
      if (SOLANA_ADDRESS_RE.test(q.trim())) {
        const address = q.trim();
        const res = await fetch(`/api/tokens/by-address/${address}`);
        const d = await res.json();
        if (d.error) {
          setResults([]);
          setAddressNotFound(true);
          return;
        }
        setResults([
          {
            id: address,
            name: d.coin.name,
            symbol: d.coin.symbol,
            thumb: d.coin.image,
            navKind: "address",
            market: {
              current_price: d.coin.price,
              price_change_percentage_24h: d.coin.change24h,
              total_volume: d.coin.volume24h,
              market_cap: d.coin.marketCap,
            },
          },
        ]);
        return;
      }

      const res = await fetch(`/api/tokens/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(
        (data.results ?? []).map((r: { id: string; name: string; symbol: string; thumb: string; market: SearchResult["market"] }) => ({
          ...r,
          navKind: "id" as const,
        }))
      );
    } finally {
      setLoading(false);
    }
  }

  function openResult(r: SearchResult) {
    router.push(r.navKind === "address" ? `/token/address/${r.id}` : `/token/${r.id}`);
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="mb-1 text-3xl font-bold tracking-tight text-neutral-50">{t("tokenExplorer")}</h1>
      <p className="mb-6 text-sm text-[var(--muted)]">
        Unrestricted search — any Solana token CoinGecko tracks, not just the curated narrative list. Paste a
        Solana token (mint) contract address to look up any token on-chain, meme coins included.
      </p>

      <div className="relative">
        <input
          value={query}
          onChange={(e) => runSearch(e.target.value)}
          placeholder="Search by name, or paste a Solana contract address…"
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-sm text-neutral-100 placeholder-[var(--muted)] outline-none transition-colors focus:border-[var(--accent)]/50"
        />
      </div>

      {loading && <p className="mt-4 text-sm text-[var(--muted)]">{t("loading")}</p>}

      {addressNotFound && !loading && (
        <p className="mt-4 text-sm text-[var(--muted)]">
          No on-chain data found for that address — it may have no Solana liquidity pool indexed yet.
        </p>
      )}

      {results && results.length === 0 && !loading && !addressNotFound && (
        <p className="mt-4 text-sm text-[var(--muted)]">{t("noResults")}</p>
      )}

      <div className="mt-4 space-y-2">
        {results?.map((r) => (
          <div
            key={r.id}
            onClick={() => openResult(r)}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 transition-colors hover:border-[var(--accent)]/30"
          >
            <div className="flex items-center gap-3">
              {r.thumb && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.thumb} alt={r.symbol} className="h-7 w-7 rounded-full" />
              )}
              <div>
                <div className="text-sm font-medium text-neutral-100">{r.name}</div>
                <div className="text-xs uppercase text-[var(--muted)]">{r.symbol}</div>
              </div>
            </div>
            {r.market && r.market.current_price !== null && (
              <div className="text-right">
                <div className="font-mono text-sm font-medium tabular-nums text-neutral-100">
                  ${r.market.current_price?.toLocaleString("en-US", { maximumFractionDigits: 6 })}
                </div>
                {r.market.price_change_percentage_24h !== null && (
                  <div
                    className={`font-mono text-xs tabular-nums ${
                      (r.market.price_change_percentage_24h ?? 0) >= 0 ? "text-[var(--accent)]" : "text-rose-400"
                    }`}
                  >
                    {(r.market.price_change_percentage_24h ?? 0) >= 0 ? "+" : ""}
                    {r.market.price_change_percentage_24h?.toFixed(2)}% (24h)
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
