"use client";

import { useEffect, useMemo, useState } from "react";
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

interface CuratedTokenRow {
  coingeckoId: string;
  symbol: string;
  name: string;
  image: string | null;
  narrativeSlug: string;
  narrativeLabel: string;
  price: number | null;
  change24h: number | null;
  change7d: number | null;
  marketCap: number | null;
  volume24h: number | null;
}

type SortKey = "marketCap" | "change24h" | "change7d" | "volume24h" | "price";

// Base58 Solana addresses are 32–44 chars; this is just a shape check, not
// full validation — an invalid address simply returns a 404 from the API.
const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function fmtUsd(n: number | null): string {
  if (n === null) return "—";
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

function ChangeCell({ value }: { value: number | null }) {
  if (value === null) return <span className="text-[var(--muted)]">—</span>;
  return (
    <span className={value >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"}>
      {value >= 0 ? "+" : ""}
      {value.toFixed(1)}%
    </span>
  );
}

/** Section 5 — Token Explorer. Default view: a sortable/filterable table of
 * the project's curated, narrative-classified Solana tokens. Below it, the
 * original unrestricted free-text/address search is preserved unchanged —
 * it can look up ANY Solana token CoinGecko tracks, classified or not. */
export default function ExplorePage() {
  const { t } = useLocale();
  const router = useRouter();

  // --- Curated, narrative-classified table ---
  const [tokens, setTokens] = useState<CuratedTokenRow[] | null>(null);
  const [tableError, setTableError] = useState<string | null>(null);
  const [narrativeFilter, setNarrativeFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("marketCap");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    fetch("/api/tokens/curated")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setTableError(d.error);
        else setTokens(d.tokens);
      })
      .catch((e) => setTableError(String(e)));
  }, []);

  const narratives = useMemo(() => {
    const map = new Map<string, string>();
    (tokens ?? []).forEach((tok) => map.set(tok.narrativeSlug, tok.narrativeLabel));
    return [...map.entries()];
  }, [tokens]);

  const filteredSorted = useMemo(() => {
    let list = tokens ?? [];
    if (narrativeFilter !== "all") list = list.filter((tok) => tok.narrativeSlug === narrativeFilter);
    list = list.slice().sort((a, b) => {
      const av = a[sortKey] ?? -Infinity;
      const bv = b[sortKey] ?? -Infinity;
      return sortDir === "desc" ? bv - av : av - bv;
    });
    return list;
  }, [tokens, narrativeFilter, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  function sortHeaderProps(k: SortKey) {
    return {
      onClick: () => toggleSort(k),
      className: "cursor-pointer select-none px-3 py-2 text-right font-medium text-[var(--muted)] hover:text-neutral-200",
    };
  }
  function sortArrow(k: SortKey) {
    return sortKey === k ? (sortDir === "desc" ? " ▼" : " ▲") : "";
  }

  // --- Unrestricted free-text / address search (unchanged behavior) ---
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
    <div className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="mb-1 text-3xl font-bold tracking-tight text-neutral-50">{t("tokenExplorer")}</h1>
      <p className="mb-6 text-sm text-[var(--muted)]">
        Curated, narrative-classified Solana tokens below — sortable and filterable. Unrestricted search further down covers
        any Solana token CoinGecko tracks, classified or not.
      </p>

      {tableError && <p className="mb-4 text-sm text-rose-400">{tableError}</p>}
      {!tokens && !tableError && <p className="mb-4 text-sm text-[var(--muted)]">{t("loading")}</p>}

      {tokens && (
        <div className="mb-12">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setNarrativeFilter("all")}
              className={`rounded-full border px-3 py-1 text-xs ${
                narrativeFilter === "all" ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"
              }`}
            >
              All narratives
            </button>
            {narratives.map(([slug, label]) => (
              <button
                key={slug}
                onClick={() => setNarrativeFilter(slug)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  narrativeFilter === slug ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <table className="w-full text-sm">
              <thead className="bg-[var(--surface)] text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-[var(--muted)]">Token</th>
                  <th className="px-3 py-2 text-left font-medium text-[var(--muted)]">Narrative</th>
                  <th {...sortHeaderProps("price")}>{t("price")}{sortArrow("price")}</th>
                  <th {...sortHeaderProps("change24h")}>{t("change24h")}{sortArrow("change24h")}</th>
                  <th {...sortHeaderProps("change7d")}>{t("change7d")}{sortArrow("change7d")}</th>
                  <th {...sortHeaderProps("marketCap")}>{t("marketCap")}{sortArrow("marketCap")}</th>
                  <th {...sortHeaderProps("volume24h")}>{t("volume")}{sortArrow("volume24h")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSorted.map((tok) => (
                  <tr
                    key={tok.coingeckoId}
                    onClick={() => router.push(`/token/${tok.coingeckoId}`)}
                    className="cursor-pointer border-t border-[var(--border)] hover:bg-[var(--surface)]"
                  >
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        {tok.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={tok.image} alt={tok.symbol} className="h-5 w-5 rounded-full" />
                        )}
                        <span className="font-medium text-neutral-100">{tok.symbol.toUpperCase()}</span>
                        <span className="hidden text-[var(--muted)] sm:inline">{tok.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[var(--muted)]">{tok.narrativeLabel}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-neutral-100">
                      {tok.price !== null ? `$${tok.price.toLocaleString(undefined, { maximumFractionDigits: 6 })}` : "—"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      <ChangeCell value={tok.change24h} />
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      <ChangeCell value={tok.change7d} />
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-neutral-200">{fmtUsd(tok.marketCap)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-neutral-200">{fmtUsd(tok.volume24h)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            Source: CoinGecko markets API. Click a row for on-chain liquidity, pool links and contract address.
          </p>
        </div>
      )}

      <div className="border-t border-[var(--border)] pt-8">
        <h2 className="mb-1 text-lg font-semibold text-neutral-100">Unrestricted search</h2>
        <p className="mb-4 text-sm text-[var(--muted)]">
          Any Solana token CoinGecko tracks, not just the curated narrative list above. Paste a Solana token (mint) contract
          address to look up any token on-chain, meme coins included.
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
                    <div className="font-mono text-xs tabular-nums">
                      <ChangeCell value={r.market.price_change_percentage_24h} />
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
