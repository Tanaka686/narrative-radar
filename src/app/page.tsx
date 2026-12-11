"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { ScoreCard } from "@/components/ScoreCard";
import { NarrativeTrendChart } from "@/components/NarrativeTrendChart";
import { NarrativeInsights } from "@/components/NarrativeInsights";

interface TopToken {
  coingeckoId: string;
  symbol: string;
  image: string | null;
  change24h: number | null;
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

interface LeaderboardRow {
  id: string;
  slug: string;
  label: string;
  latestScore: {
    score: number;
    confidence: "High" | "Medium" | "Low";
    components: Record<string, ScoreComponent>;
  } | null;
  dataCoverage?: number | null;
  lastUpdatedAt?: string | null;
  latestFlag: { detail: string } | null;
  topTokens?: TopToken[];
  history?: { score: number; created_at: string }[];
  momentum?: Momentum;
}

export default function LeaderboardPage() {
  const { t } = useLocale();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/narratives")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setRows(d.leaderboard);
      })
      .catch((e) => setError(String(e)));
  }, []);

  const sortedRows = rows
    ?.slice()
    .sort((a, b) => (b.latestScore?.score ?? 0) - (a.latestScore?.score ?? 0));

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="mb-10 max-w-2xl">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/25 bg-[var(--accent)]/5 px-3 py-1 text-[11px] font-medium text-[var(--accent)]">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          </span>
          Live Solana on-chain signal
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-neutral-50">{t("leaderboard")}</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">{t("tagline")}</p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-900/50 bg-rose-950/20 p-4 text-sm text-rose-300">
          {t("error")}
          <div className="mt-1 font-mono text-xs text-rose-400">{error}</div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            This usually means Supabase env vars aren&apos;t set yet, or the ingestion cron hasn&apos;t run.
            See SECURITY.md / .env.example.
          </p>
        </div>
      )}

      {!rows && !error && <p className="text-sm text-[var(--muted)]">{t("loading")}</p>}

      {rows && rows.length === 0 && !error && (
        <p className="text-sm text-[var(--muted)]">
          No data yet — run the ingestion job (`/api/cron/ingest`) once CoinGecko + Supabase are configured.
        </p>
      )}

      {sortedRows && sortedRows.length > 0 && (
        <NarrativeInsights
          rows={sortedRows.map((r) => ({
            slug: r.slug,
            label: r.label,
            score: r.latestScore?.score ?? 0,
            confidence: r.latestScore?.confidence ?? "Low",
            components: r.latestScore?.components ?? {},
            momentum: r.momentum,
          }))}
        />
      )}

      {rows && rows.length > 0 && (
        <NarrativeTrendChart
          series={rows.map((r) => ({ slug: r.slug, label: r.label, history: r.history ?? [] }))}
        />
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {sortedRows?.map((row, i) => (
          <ScoreCard
            key={row.id}
            slug={row.slug}
            rank={i + 1}
            label={row.label}
            score={row.latestScore?.score ?? 0}
            confidence={row.latestScore?.confidence ?? "Low"}
            components={row.latestScore?.components ?? {}}
            divergenceDetail={row.latestFlag?.detail}
            topTokens={row.topTokens}
            dataCoverage={row.dataCoverage}
            lastUpdatedAt={row.lastUpdatedAt}
            momentum={row.momentum}
          />
        ))}
      </div>
    </div>
  );
}
