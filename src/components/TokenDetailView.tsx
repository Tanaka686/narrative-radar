"use client";

interface CoinData {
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
  poolAddress?: string;
  poolUrl: string;
}

interface TokenHolder {
  owner: string;
  tokenAccount: string;
  uiAmount: number;
  pctOfSupply: number | null;
}

export interface TokenDetailData {
  coin: CoinData;
  onchain: OnchainData | null;
  holders: TokenHolder[] | null;
  solscanUrl: string | null;
  isOnchainOnly?: boolean;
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

function shortAddr(addr: string) {
  return addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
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

export function TokenDetailView({ data }: { data: TokenDetailData }) {
  return (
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
            {data.isOnchainOnly && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300">
                On-chain data only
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

      {data.onchain?.poolAddress && (
        <div className="mb-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
              Chart (GeckoTerminal)
            </span>
            <a
              href={data.onchain.poolUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Open on GeckoTerminal →
            </a>
          </div>
          <iframe
            key={data.onchain.poolAddress}
            src={`https://www.geckoterminal.com/solana/pools/${data.onchain.poolAddress}?embed=1&info=1&swaps=1&theme=dark`}
            title={`${data.coin.symbol} chart on GeckoTerminal`}
            className="h-[640px] w-full"
            frameBorder="0"
            allow="clipboard-write"
            allowFullScreen
          />
        </div>
      )}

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

      <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-1 flex items-baseline justify-between">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Top holders (on-chain)
          </div>
          {data.holders && data.holders.length > 0 && (
            <span className="text-[11px] text-[var(--muted)]">{data.holders.length} wallets · Solana RPC</span>
          )}
        </div>
        <p className="mb-3 text-[11px] text-[var(--muted)]">
          Raw on-chain balances (max 20 accounts) — not wallet-labeled, so this is not &quot;smart money&quot;
          tracking. That would need a paid indexer (Helius / Birdeye / Nansen).
        </p>
        {data.holders === null ? (
          <p className="text-sm text-[var(--muted)]">
            Holder lookups need a Solana RPC API key (every keyless public RPC now blocks this call) — not
            configured yet for this project.
          </p>
        ) : data.holders && data.holders.length > 0 ? (
          <div className="overflow-hidden rounded-lg border border-[var(--border)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/50 text-left text-[11px] text-[var(--muted)]">
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Wallet</th>
                  <th className="px-3 py-2 text-right font-medium">Balance</th>
                  <th className="px-3 py-2 text-right font-medium">% of supply</th>
                </tr>
              </thead>
              <tbody>
                {data.holders.map((h, i) => (
                  <tr key={h.tokenAccount} className="border-b border-[var(--border)]/60 last:border-0">
                    <td className="px-3 py-2 font-mono text-xs text-[var(--muted)]">{i + 1}</td>
                    <td className="px-3 py-2">
                      <a
                        href={`https://solscan.io/account/${h.owner}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-xs text-[var(--accent)] hover:underline"
                      >
                        {shortAddr(h.owner)}
                      </a>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-neutral-200">
                      {h.uiAmount.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-neutral-400">
                      {h.pctOfSupply !== null ? `${h.pctOfSupply.toFixed(2)}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-[var(--muted)]">No holder data available for this token right now.</p>
        )}
      </div>
    </>
  );
}
