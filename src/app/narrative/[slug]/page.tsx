"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { ScoreCard } from "@/components/ScoreCard";

interface TokenRow {
  coingecko_id: string;
  symbol: string;
  name: string;
  image: string | null;
  price: number | null;
  change24h: number | null;
  change7d: number | null;
  volume: number | null;
  marketCap: number | null;
}

interface WindowDelta {
  delta: number | null;
  comparisonAgeHours: number | null;
}

interface Momentum {
  momentumScore: number | null;
  change1h: WindowDelta;
  change24h: WindowDelta;
  change7d: WindowDelta;
}

interface ScoreComponent {
  raw: number | null;
  normalized: number | null;
  weight: number;
  effectiveWeight?: number;
  contribution: number;
  available?: boolean;
}

interface NarrativeDetail {
  slug: string;
  label: string;
  latestScore: {
    score: number;
    confidence: "High" | "Medium" | "Low";
    components: Record<string, ScoreComponent>;
  } | null;
  latestFlag: { detail: string } | null;
  dataCoverage?: number | null;
  lastUpdatedAt?: string | null;
  momentum?: Momentum;
  tokens: TokenRow[];
  error?: string;
}

function fmtUsd(n: number | null, maxDigits = 2) {
  if (n === null || n === undefined) return "—";
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: maxDigits })}`;
}

function fmtCompact(n: number | null) {
  if (n === null || n === undefined) return "—";
  return `$${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n)}`;
}

export default function NarrativeDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { t } = useLocale();
  const router = useRouter();
  const [data, setData] = useState<NarrativeDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/narratives/${slug}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch((e) => setError(String(e)));
  }, [slug]);

  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)]"
      >
        ← {t("backToLeaderboard")}
      </Link>

      {error && <p className="text-sm text-rose-400">{t("notFound")}</p>}
      {!data && !error && <p className="text-sm text-[var(--muted)]">{t("loading")}</p>}

      {data && (
        <>
          <div className="mb-8 max-w-md">
            <ScoreCard
              slug={data.slug}
              label={data.label}
              score={data.latestScore?.score ?? 0}
              confidence={data.latestScore?.confidence ?? "Low"}
              components={data.latestScore?.components ?? {}}
              divergenceDetail={data.latestFlag?.detail}
              dataCoverage={data.dataCoverage}
              lastUpdatedAt={data.lastUpdatedAt}
              momentum={data.momentum}
            />
          </div>

          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-neutral-100">{t("curatedTokens")}</h2>
            <span className="text-xs text-[var(--muted)]">{t("sortedByMomentum")}</span>
          </div>

          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface)] text-left text-xs text-[var(--muted)]">
                  <th className="px-4 py-3 font-medium">#</th>
                  <th className="px-4 py-3 font-medium">Token</th>
                  <th className="px-4 py-3 text-right font-medium">{t("price")}</th>
                  <th className="px-4 py-3 text-right font-medium">{t("change24h")}</th>
                  <th className="px-4 py-3 text-right font-medium">{t("change7d")}</th>
                  <th className="px-4 py-3 text-right font-medium">{t("volume")}</th>
                  <th className="px-4 py-3 text-right font-medium">{t("marketCap")}</th>
                </tr>
              </thead>
              <tbody>
                {data.tokens.map((tok, i) => (
                  <tr
                    key={tok.coingecko_id}
                    onClick={() => router.push(`/token/${tok.coingecko_id}`)}
                    className="cursor-pointer border-b border-[var(--border)] bg-[var(--surface)]/40 last:border-0 hover:bg-[var(--surface-2)]/60"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-[var(--muted)]">{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {tok.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={tok.image} alt={tok.symbol} className="h-5 w-5 rounded-full" />
                        )}
                        <div>
                          <div className="font-medium text-neutral-100">{tok.name}</div>
                          <div className="text-[11px] uppercase text-[var(--muted)]">{tok.symbol}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-200">
                      {fmtUsd(tok.price, 6)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums ${
                        (tok.change24h ?? 0) >= 0 ? "text-[var(--accent)]" : "text-rose-400"
                      }`}
                    >
                      {tok.change24h !== null ? `${tok.change24h >= 0 ? "+" : ""}${tok.change24h.toFixed(2)}%` : "—"}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums ${
                        (tok.change7d ?? 0) >= 0 ? "text-[var(--accent)]" : "text-rose-400"
                      }`}
                    >
                      {tok.change7d !== null ? `${tok.change7d >= 0 ? "+" : ""}${tok.change7d.toFixed(2)}%` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-400">
                      {fmtCompact(tok.volume)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-400">
                      {fmtCompact(tok.marketCap)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
