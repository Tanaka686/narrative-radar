"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { ScoreCard } from "@/components/ScoreCard";

interface LeaderboardRow {
  id: string;
  slug: string;
  label: string;
  latestScore: {
    score: number;
    confidence: "High" | "Medium" | "Low";
    components: Record<string, { raw: number; normalized: number; weight: number; contribution: number }>;
  } | null;
  latestFlag: { detail: string } | null;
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

  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <h1 className="mb-1 text-2xl font-bold text-neutral-50">{t("leaderboard")}</h1>
      <p className="mb-6 text-sm text-neutral-500">{t("tagline")}</p>

      {error && (
        <div className="rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
          {t("error")}
          <div className="mt-1 font-mono text-xs text-red-400">{error}</div>
          <p className="mt-2 text-xs text-neutral-400">
            This usually means Supabase env vars aren&apos;t set yet, or the ingestion cron hasn&apos;t run.
            See SECURITY.md / .env.example.
          </p>
        </div>
      )}

      {!rows && !error && <p className="text-sm text-neutral-500">{t("loading")}</p>}

      {rows && rows.length === 0 && !error && (
        <p className="text-sm text-neutral-500">
          No data yet — run the ingestion job (`/api/cron/ingest`) once CoinGecko + Supabase are configured.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {rows?.map((row) => (
          <ScoreCard
            key={row.id}
            label={row.label}
            score={row.latestScore?.score ?? 0}
            confidence={row.latestScore?.confidence ?? "Low"}
            components={row.latestScore?.components ?? {}}
            divergenceDetail={row.latestFlag?.detail}
          />
        ))}
      </div>
    </div>
  );
}
