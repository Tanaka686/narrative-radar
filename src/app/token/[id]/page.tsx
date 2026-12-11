"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";

interface CoinFullDetail {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  homepage: string | null;
  twitter: string | null;
  github: string | null;
  price: number | null;
  marketCapRank: number | null;
  marketCap: number | null;
  fdv: number | null;
  volume24h: number | null;
  high24h: number | null;
  low24h: number | null;
  change24h: number | null;
  change7d: number | null;
  change30d: number | null;
  circulatingSupply: number | null;
  totalSupply: number | null;
  maxSupply: number | null;
  ath: number | null;
  athChangePercent: number | null;
  athDate: string | null;
  atl: number | null;
  atlChangePercent: number | null;
  atlDate: string | null;
}

interface OnchainData {
  mint: string;
  poolName: string;
  dexVolume24h: number;
  liquidity: number;
  buys24h: number;
  sells24h: number;
  poolUrl: string;
}

interface TokenDetailResponse {
  coin: CoinFullDetail;
  onchain: OnchainData | null;
  solscanUrl: string | null;
  error?: string;
}

function fmtUsd(n: number | null, maxDigits = 2) {
  if (n === null || n === undefined) return "—";
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: maxDigits })}`;
}

function fmtCompact(n: number | null) {
  if (n === null || n === undefined) return "—";
  return `$${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n)}`;
}

function fmtSupply(n: number | null) {
  if (n === null || n === undefined) return "—";
  return Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n);
}

function fmtPct(n: number | null) {
  if (n === null || n === undefined) return "—";
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function StatCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-3 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: React.ReactNode; accent?: "up" | "down" }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-[var(--muted)]">{label}</span>
      <span
        className={`font-mono tabular-nums ${
          accent === "up" ? "text-[var(--accent)]" : accent === "down" ? "text-rose-400" : "text-neutral-200"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default function TokenDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<TokenDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting state for a new token id before refetching
    setData(null);
    setError(null);
    fetch(`/api/tokens/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch((e) => setError(String(e)));
  }, [id]);

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)]"
      >
        ← Back
      </Link>

      {error && <p className="text-sm text-rose-400">Token not found.</p>}
      {!data && !error && <p className="text-sm text-[var(--muted)]">Loading…</p>}

      {data && (
        <>
          <div className="mb-6 flex items-center gap-3">
            {data.coin.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.coin.image} alt={data.coin.symbol} className="h-12 w-12 rounded-full" />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-neutral-50">{data.coin.name}</h1>
                <span className="text-sm uppercase text-[var(--muted)]">{data.coin.symbol}</span>
                {data.coin.marketCapRank && (
                  <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--muted)]">
                    Rank #{data.coin.marketCapRank}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-gradient font-mono text-2xl font-bold">{fmtUsd(data.coin.price, 6)}</span>
                <span className={`font-mono text-sm ${(data.coin.change24h ?? 0) >= 0 ? "text-[var(--accent)]" : "text-rose-400"}`}>
                  {fmtPct(data.coin.change24h)} (24h)
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard title="Price">
              <Row label="24h high" value={fmtUsd(data.coin.high24h, 6)} />
              <Row label="24h low" value={fmtUsd(data.coin.low24h, 6)} />
              <Row label="7d change" value={fmtPct(data.coin.change7d)} accent={(data.coin.change7d ?? 0) >= 0 ? "up" : "down"} />
              <Row label="30d change" value={fmtPct(data.coin.change30d)} accent={(data.coin.change30d ?? 0) >= 0 ? "up" : "down"} />
              <Row label="All-time high" value={`${fmtUsd(data.coin.ath, 6)} (${fmtDate(data.coin.athDate)})`} />
              <Row label="From ATH" value={fmtPct(data.coin.athChangePercent)} accent="down" />
              <Row label="All-time low" value={`${fmtUsd(data.coin.atl, 6)} (${fmtDate(data.coin.atlDate)})`} />
            </StatCard>

            <StatCard title="Market">
              <Row label="Market cap" value={fmtCompact(data.coin.marketCap)} />
              <Row label="Fully diluted valuation" value={fmtCompact(data.coin.fdv)} />
              <Row label="Volume (24h)" value={fmtCompact(data.coin.volume24h)} />
              <Row label="Circulating supply" value={fmtSupply(data.coin.circulatingSupply)} />
              <Row label="Total supply" value={fmtSupply(data.coin.totalSupply)} />
              <Row label="Max supply" value={fmtSupply(data.coin.maxSupply)} />
            </StatCard>

            <StatCard title="Solana on-chain (GeckoTerminal)">
              {data.onchain ? (
                <>
                  <Row label="DEX volume (24h)" value={fmtCompact(data.onchain.dexVolume24h)} />
                  <Row label="Liquidity" value={fmtCompact(data.onchain.liquidity)} />
                  <Row label="Buys (24h)" value={data.onchain.buys24h.toLocaleString("en-US")} accent="up" />
                  <Row label="Sells (24h)" value={data.onchain.sells24h.toLocaleString("en-US")} accent="down" />
                  <Row label="Top pool" value={data.onchain.poolName} />
                  <a
                    href={data.onchain.poolUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    View pool on GeckoTerminal →
                  </a>
                </>
              ) : (
                <p className="text-sm text-[var(--muted)]">No on-chain Solana pool data found for this token.</p>
              )}
            </StatCard>

            <StatCard title="Links">
              {data.coin.homepage && (
                <a href={data.coin.homepage} target="_blank" rel="noreferrer" className="block text-sm text-[var(--accent)] hover:underline">
                  Website →
                </a>
              )}
              {data.coin.twitter && (
                <a
                  href={`https://x.com/${data.coin.twitter}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-sm text-[var(--accent)] hover:underline"
                >
                  X / Twitter →
                </a>
              )}
              {data.coin.github && (
                <a href={data.coin.github} target="_blank" rel="noreferrer" className="block text-sm text-[var(--accent)] hover:underline">
                  GitHub →
                </a>
              )}
              {data.solscanUrl && (
                <a href={data.solscanUrl} target="_blank" rel="noreferrer" className="block text-sm text-[var(--accent)] hover:underline">
                  View on Solscan →
                </a>
              )}
              {!data.coin.homepage && !data.coin.twitter && !data.coin.github && !data.solscanUrl && (
                <p className="text-sm text-[var(--muted)]">No links available.</p>
              )}
            </StatCard>
          </div>
        </>
      )}
    </div>
  );
}
