const COMPONENTS = [
  { name: "DEX volume acceleration", weight: "25%", source: "Solana on-chain pool volume, rate of change over trailing window" },
  { name: "Relative strength (Solana vs global)", weight: "20%", source: "Solana token-basket return vs. the broader multi-chain category return" },
  { name: "Liquidity momentum", weight: "15%", source: "Pool liquidity change over trailing window" },
  { name: "Transaction activity", weight: "10%", source: "DEX buy/sell transaction count growth" },
  { name: "Global narrative momentum", weight: "20%", source: "CoinGecko category 24h / 7d performance" },
  { name: "Global breadth", weight: "10%", source: "Share of the category's tokens that are positive" },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-neutral-50">Methodology</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        How the Radar Score, divergence flags, data confidence, and refresh cadence actually work — in full, not just the summary
        shown on hover.
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-neutral-100">Solana Radar Score (0–100, per narrative)</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          A weighted composite of six components, each normalized to 0–100 before weighting. <code>score = Σ (normalized × weight)</code>.
        </p>
        <div className="mt-4 overflow-hidden rounded-xl border border-[var(--border)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface)] text-xs uppercase tracking-wide text-[var(--muted)]">
              <tr>
                <th className="px-4 py-2 font-medium">Component</th>
                <th className="px-4 py-2 font-medium">Weight</th>
                <th className="px-4 py-2 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {COMPONENTS.map((c) => (
                <tr key={c.name} className="border-t border-[var(--border)]">
                  <td className="px-4 py-2 text-neutral-200">{c.name}</td>
                  <td className="px-4 py-2 font-mono text-[var(--accent)]">{c.weight}</td>
                  <td className="px-4 py-2 text-[var(--muted)]">{c.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[var(--muted)]">
          Any component with no real data for a given run is <strong>excluded</strong> entirely — its weight is redistributed
          proportionally across the components that do have data, never coerced to a neutral 50. The resulting{" "}
          <strong>data coverage</strong> (share of weight backed by real data) and{" "}
          <strong>on-chain coverage</strong> (share of curated tokens with resolved pool data) together set the{" "}
          <strong>confidence</strong> label — High (≥70%), Medium (≥40%), or Low — using whichever of the two is weaker.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-neutral-100">Momentum Score</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Separate from the Radar Score. Computed from the score&apos;s own stored history: 1H / 24H / 7D deltas are taken from the
          nearest historical point within a ±25% tolerance window around each target age — never fabricated from a point that&apos;s
          actually much older or newer than the window implies, so a young narrative honestly shows &quot;—&quot; instead of a
          misleading delta.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-neutral-100">Divergence engine</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">A narrative is flagged when either side has enough real data to compare:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]">
          <li>Global momentum is strongly positive but Solana relative strength is flat or negative → &quot;Global hype, no Solana follow-through&quot;.</li>
          <li>Global momentum is flat/negative but Solana on-chain activity (volume + tx count) is accelerating → &quot;Solana-side accumulation ahead of global&quot;.</li>
        </ul>
        <p className="mt-2 text-xs text-[var(--muted)]">
          If either side&apos;s underlying numbers are missing, no flag is raised for that narrative that run — the engine never
          guesses a direction from incomplete data.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-neutral-100">Global vs. Solana comparison</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Shows two independently-measured 24h numbers side by side: CoinGecko&apos;s own category 24h change (Global) and the
          curated Solana token basket&apos;s average 24h price change (Solana) — one is never derived from the other. A narrative
          with fewer than two data points in a given window shows &quot;insufficient data&quot; rather than a partial or
          interpolated bar.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-neutral-100">Curated token list</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          <code>src/data/curated-tokens.json</code> is hand-edited and version-controlled in the repository. Each entry maps a
          narrative to a CoinGecko token id and symbol; Solana mint addresses are resolved once and cached, not re-classified
          automatically — no token is assigned to a narrative without a human decision.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-neutral-100">Data sources &amp; refresh cadence</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Global narrative data comes from the CoinGecko API (categories + markets endpoints). Solana on-chain pool data (volume,
          liquidity, transaction count) comes from GeckoTerminal&apos;s public API, resolved against each token&apos;s Solana mint
          address.
        </p>
        <p className="mt-2 text-sm text-[var(--muted)]">
          CoinGecko&apos;s free Demo plan caps out at 10,000 calls/month (~30/min). An optimized ingestion run — deduplicated
          tokens, a persisted mint-address cache, one batched market-data call — costs roughly 19 calls. Vercel&apos;s Hobby plan
          also limits its own cron to once a day, so an external scheduler calls the ingestion endpoint every{" "}
          <strong>2 hours</strong> (≈228 calls/day, ≈6,840/month) — the fastest cadence that still leaves headroom for live site
          traffic. A literal 15-minute cadence would need roughly 55,000+ calls/month, about 5× the free quota, and isn&apos;t
          realistic without a paid CoinGecko key.
        </p>
      </section>

      <section className="mt-10 mb-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="text-sm font-semibold text-neutral-100">What the Radar Score is not</h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          The Radar Score is a transparent composite of historical and current on-chain/market signals. It is not a prediction, a
          probability of future gains, or investment advice.
        </p>
      </section>
    </div>
  );
}
