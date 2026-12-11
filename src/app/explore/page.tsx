"use client";

import { useState } from "react";
import { useLocale } from "@/lib/i18n/LocaleProvider";

interface SearchResult {
  id: string;
  name: string;
  symbol: string;
  thumb: string;
  market: {
    current_price: number;
    price_change_percentage_24h: number;
    total_volume: number;
    market_cap: number;
  } | null;
}

export default function ExplorePage() {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);

  async function runSearch(q: string) {
    setQuery(q);
    if (!q.trim()) {
      setResults(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/tokens/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(data.results ?? []);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="mb-1 text-2xl font-bold text-neutral-50">{t("tokenExplorer")}</h1>
      <p className="mb-6 text-sm text-neutral-500">
        Unrestricted search — any Solana token CoinGecko tracks, not just the curated narrative list.
      </p>

      <input
        value={query}
        onChange={(e) => runSearch(e.target.value)}
        placeholder={t("searchPlaceholder")}
        className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-3 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-emerald-500"
      />

      {loading && <p className="mt-4 text-sm text-neutral-500">{t("loading")}</p>}

      {results && results.length === 0 && !loading && (
        <p className="mt-4 text-sm text-neutral-500">{t("noResults")}</p>
      )}

      <div className="mt-4 space-y-2">
        {results?.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3"
          >
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.thumb} alt={r.symbol} className="h-6 w-6 rounded-full" />
              <div>
                <div className="text-sm font-medium text-neutral-100">{r.name}</div>
                <div className="text-xs uppercase text-neutral-500">{r.symbol}</div>
              </div>
            </div>
            {r.market && (
              <div className="text-right">
                <div className="text-sm font-medium tabular-nums text-neutral-100">
                  ${r.market.current_price?.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                </div>
                <div
                  className={`text-xs tabular-nums ${
                    r.market.price_change_percentage_24h >= 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {r.market.price_change_percentage_24h >= 0 ? "+" : ""}
                  {r.market.price_change_percentage_24h?.toFixed(2)}% (24h)
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
