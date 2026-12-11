"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";

export interface SignalRow {
  slug: string;
  label: string;
  latestFlag: { direction: string; detail: string; created_at?: string } | null;
}

function relativeTime(iso?: string): string {
  if (!iso) return "";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

/** Section F — Latest Radar Signals. Every signal shown here is a real
 * `divergence_flags` row written by the scoring engine at ingest time
 * (see scoring.ts `detectDivergence`) — this list never free-writes a
 * "signal" that doesn't correspond to an actual stored flag + timestamp. */
export function RadarSignals({ rows }: { rows: SignalRow[] }) {
  const { t } = useLocale();
  const active = rows.filter((r) => r.latestFlag);

  return (
    <div className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="mb-3 text-sm font-semibold text-neutral-200">{t("radarSignals")}</h2>
      {active.length === 0 ? (
        <p className="text-xs text-[var(--muted)]">No divergence signals active right now across tracked narratives.</p>
      ) : (
        <ul className="space-y-2">
          {active.map((r) => (
            <li key={r.slug} className="flex items-start gap-3 rounded-lg border border-[var(--border)]/60 p-3">
              <span className="mt-0.5 text-base">{r.latestFlag!.direction === "solana_ahead" ? "🟢" : "🟠"}</span>
              <div className="flex-1">
                <Link href={`/narrative/${r.slug}`} className="text-sm font-medium text-neutral-100 hover:text-[var(--accent)]">
                  {r.label}
                </Link>
                <p className="text-xs text-[var(--muted)]">{r.latestFlag!.detail}</p>
              </div>
              {r.latestFlag!.created_at && (
                <span className="shrink-0 text-[11px] text-[var(--muted)]">{relativeTime(r.latestFlag!.created_at)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
