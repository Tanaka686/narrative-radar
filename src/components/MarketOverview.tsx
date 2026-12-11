"use client";

import { useLocale } from "@/lib/i18n/LocaleProvider";

export interface OverviewData {
  trackedNarrativesCount: number;
  solanaAssetsCount: number;
  observedDexVolumeUsd: number | null;
  activeSignalsCount: number;
  lastSuccessfulUpdate: string | null;
  solPrice: number | null;
  solChange24h: number | null;
}

function fmtUsdCompact(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function relativeTime(iso: string | null): string {
  if (!iso) return "—";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

/** Section A — Market Overview. Every figure here is a direct, labeled
 * aggregate from /api/narratives (see route.ts) — never invented. */
export function MarketOverview({ overview }: { overview: OverviewData | null }) {
  const { t } = useLocale();
  if (!overview) return null;

  const solLabel =
    overview.solPrice !== null
      ? `$${overview.solPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
      : "—";
  const solChange =
    overview.solChange24h !== null ? `${overview.solChange24h >= 0 ? "+" : ""}${overview.solChange24h.toFixed(1)}%` : null;

  const tiles = [
    { label: "SOL", value: solLabel, sub: solChange, subPositive: (overview.solChange24h ?? 0) >= 0 },
    { label: t("trackedNarratives"), value: String(overview.trackedNarrativesCount) },
    { label: t("solanaAssets"), value: String(overview.solanaAssetsCount) },
    {
      label: t("observedDexVolume"),
      value: overview.observedDexVolumeUsd !== null ? fmtUsdCompact(overview.observedDexVolumeUsd) : t("insufficientData"),
    },
    { label: t("activeRadarSignals"), value: String(overview.activeSignalsCount) },
  ];

  return (
    <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)]">{tile.label}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold tabular-nums text-neutral-50">{tile.value}</span>
            {tile.sub && (
              <span className={`text-xs font-medium ${tile.subPositive ? "text-[var(--positive)]" : "text-[var(--negative)]"}`}>
                {tile.sub}
              </span>
            )}
          </div>
        </div>
      ))}
      <div className="col-span-2 flex items-center justify-start rounded-xl border border-dashed border-[var(--border)] px-4 py-2 text-xs text-[var(--muted)] sm:col-span-3 lg:col-span-5">
        Last successful data update: {relativeTime(overview.lastSuccessfulUpdate)}
      </div>
    </div>
  );
}
