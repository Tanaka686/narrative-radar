"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";

export interface GlobalVsSolanaRow {
  slug: string;
  label: string;
  globalVsSolana: { global24h: number | null; solana24h: number | null; global7d: number | null; solana7d: number | null } | null;
}

function Bar({ pct, max, colorVar }: { pct: number; max: number; colorVar: string }) {
  const width = Math.min(100, (Math.abs(pct) / max) * 100);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
      <div className="h-full rounded-full" style={{ width: `${width}%`, background: `var(${colorVar})` }} />
    </div>
  );
}

/** Section C — Global vs. Solana comparison. Uses `globalVsSolana` exactly
 * as returned by the API: two independently-measured 24h numbers, never one
 * derived from the other. Rows without both sides show "insufficient data"
 * instead of a fabricated bar. */
export function GlobalVsSolana({ rows }: { rows: GlobalVsSolanaRow[] }) {
  const { t } = useLocale();
  const withData = rows.filter((r) => r.globalVsSolana?.global24h !== null && r.globalVsSolana?.solana24h !== null);
  const maxAbs = Math.max(
    1,
    ...withData.flatMap((r) => [Math.abs(r.globalVsSolana!.global24h ?? 0), Math.abs(r.globalVsSolana!.solana24h ?? 0)])
  );

  return (
    <div className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-200">{t("globalVsSolana")} · 24H</h2>
        <div className="flex items-center gap-3 text-[11px] text-[var(--muted)]">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-neutral-400" /> {t("global")}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" /> {t("solana")}
          </span>
        </div>
      </div>
      <div className="space-y-4">
        {rows.map((r) => {
          const g = r.globalVsSolana;
          const hasData = g && g.global24h !== null && g.solana24h !== null;
          return (
            <div key={r.slug}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <Link href={`/narrative/${r.slug}`} className="font-medium text-neutral-200 hover:text-[var(--accent)]">
                  {r.label}
                </Link>
                {hasData && (
                  <span
                    className={`font-mono text-[11px] ${
                      (g!.solana24h! - g!.global24h!) >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                    }`}
                  >
                    {(g!.solana24h! - g!.global24h!) >= 0 ? "+" : ""}
                    {(g!.solana24h! - g!.global24h!).toFixed(1)}pp
                  </span>
                )}
              </div>
              {hasData ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Bar pct={g!.global24h!} max={maxAbs} colorVar="--muted" />
                    <span className="w-14 shrink-0 text-right font-mono text-[11px] text-neutral-400">
                      {g!.global24h! >= 0 ? "+" : ""}
                      {g!.global24h!.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Bar pct={g!.solana24h!} max={maxAbs} colorVar="--accent" />
                    <span className="w-14 shrink-0 text-right font-mono text-[11px] text-[var(--accent)]">
                      {g!.solana24h! >= 0 ? "+" : ""}
                      {g!.solana24h!.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[var(--muted)]">{t("insufficientData")} — waiting on the next ingestion run.</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
