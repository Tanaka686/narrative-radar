"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";

export interface HeatmapRow {
  slug: string;
  label: string;
  score: number | null;
  solana24h: number | null;
}

/** Section B — Narrative Heatmap. Color intensity is driven by the same
 * real `solana24h` figure shown in the Global vs. Solana section (not a
 * separately invented number) — gray when that figure isn't available yet
 * rather than a fake neutral color. */
export function NarrativeHeatmap({ rows }: { rows: HeatmapRow[] }) {
  const { t } = useLocale();
  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.solana24h ?? 0)));

  function tileStyle(change: number | null) {
    if (change === null) return { background: "var(--surface-2)" };
    const intensity = Math.min(1, Math.abs(change) / maxAbs);
    const color = change >= 0 ? "34, 197, 94" : "244, 63, 94"; // positive/negative
    return { background: `rgba(${color}, ${0.12 + intensity * 0.35})` };
  }

  return (
    <div className="mb-8">
      <h2 className="mb-3 text-sm font-semibold text-neutral-200">{t("narrativeHeatmap")} · 24H</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {rows.map((r) => (
          <Link
            key={r.slug}
            href={`/narrative/${r.slug}`}
            style={tileStyle(r.solana24h)}
            className="rounded-lg border border-[var(--border)] p-3 transition-transform hover:scale-[1.02]"
          >
            <div className="text-xs font-medium text-neutral-100">{r.label}</div>
            <div className="mt-1 text-base font-bold tabular-nums text-neutral-50">
              {r.solana24h !== null ? `${r.solana24h >= 0 ? "+" : ""}${r.solana24h.toFixed(1)}%` : "—"}
            </div>
            {r.score !== null && <div className="mt-0.5 text-[10px] text-[var(--muted)]">{t("radarScore")}: {r.score.toFixed(1)}</div>}
          </Link>
        ))}
      </div>
    </div>
  );
}
