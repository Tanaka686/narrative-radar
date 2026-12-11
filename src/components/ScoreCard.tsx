"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toPng } from "html-to-image";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { DictionaryKey } from "@/lib/i18n/dictionary";

const COMPONENT_LABEL_KEYS: Record<string, DictionaryKey> = {
  dexVolumeAcceleration: "dexVolumeAcceleration",
  relativeStrength: "relativeStrength",
  liquidityMomentum: "liquidityMomentum",
  transactionActivity: "transactionActivity",
  globalMomentum: "globalMomentum",
  globalBreadth: "globalBreadth",
};

interface TopToken {
  coingeckoId: string;
  symbol: string;
  image: string | null;
  change24h: number | null;
}

interface ScoreCardProps {
  slug: string;
  label: string;
  score: number;
  confidence: "High" | "Medium" | "Low";
  components: Record<string, { raw: number; normalized: number; weight: number; contribution: number }>;
  divergenceDetail?: string | null;
  rank?: number;
  topTokens?: TopToken[];
}

const CONFIDENCE_STYLE: Record<string, string> = {
  High: "text-[var(--accent)]",
  Medium: "text-amber-400",
  Low: "text-rose-400",
};

export function ScoreCard({ slug, label, score, confidence, components, divergenceDetail, rank, topTokens }: ScoreCardProps) {
  const { t } = useLocale();
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  async function handleShare(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        backgroundColor: "#050607",
        pixelRatio: 2,
      });
      const link = document.createElement("a");
      link.download = `narrative-radar-${label.toLowerCase().replace(/\s+/g, "-")}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setExporting(false);
    }
  }

  return (
    <Link href={`/narrative/${slug}`} className="group block">
      <div
        className="glow-border relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:border-[var(--accent)]/30"
        ref={cardRef}
      >
        {typeof rank === "number" && (
          <span className="absolute left-0 top-0 rounded-br-lg bg-[var(--surface-2)] px-2 py-1 font-mono text-[10px] text-[var(--muted)]">
            #{rank}
          </span>
        )}
        <button
          onClick={handleShare}
          disabled={exporting}
          data-html2canvas-ignore
          className="absolute right-3 top-3 rounded-md border border-[var(--border)] bg-black/40 px-2 py-1 text-[10px] font-medium text-neutral-300 opacity-0 transition-opacity hover:text-[var(--accent)] group-hover:opacity-100 disabled:opacity-50"
          title="Export as image"
        >
          {exporting ? "…" : "⤓ Share"}
        </button>

        <div className="flex items-start justify-between pr-14 pt-2">
          <h3 className="text-lg font-semibold text-neutral-100">{label}</h3>
          <div className="text-right">
            <div className="font-mono text-3xl font-bold tabular-nums text-gradient">{score.toFixed(1)}</div>
            <div className={`text-[11px] font-medium ${CONFIDENCE_STYLE[confidence]}`}>
              {t("confidence")}: {confidence}
            </div>
          </div>
        </div>

        {divergenceDetail ? (
          <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            ⚡ {divergenceDetail}
          </div>
        ) : (
          <div className="mt-3 text-xs text-[var(--muted)]">{t("noDivergence")}</div>
        )}

        <div className="mt-4 space-y-1.5">
          {Object.entries(components).map(([key, c]) => (
            <div key={key} className="flex items-center gap-2 text-xs">
              <span className="w-40 shrink-0 text-[var(--muted)]">
                {t(COMPONENT_LABEL_KEYS[key] ?? "globalMomentum")}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)]"
                  style={{ width: `${Math.max(0, Math.min(100, c.normalized))}%` }}
                />
              </div>
              <span className="w-16 shrink-0 text-right font-mono tabular-nums text-[var(--muted)]">
                {(c.weight * 100).toFixed(0)}%
              </span>
            </div>
          ))}
        </div>

        {topTokens && topTokens.length > 0 && (
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
              Tokens to watch
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topTokens.map((tok) => (
                <button
                  key={tok.coingeckoId}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    router.push(`/token/${tok.coingeckoId}`);
                  }}
                  className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[10px] font-medium text-neutral-300 transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                >
                  {tok.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={tok.image} alt={tok.symbol} className="h-3.5 w-3.5 rounded-full" />
                  )}
                  <span>{tok.symbol}</span>
                  {tok.change24h !== null && (
                    <span className={tok.change24h >= 0 ? "text-[var(--accent)]" : "text-rose-400"}>
                      {tok.change24h >= 0 ? "+" : ""}
                      {tok.change24h.toFixed(1)}%
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-[10px] text-[var(--muted)]">
          <span>narrative-radar-xi.vercel.app</span>
          <span className="font-medium text-neutral-400 group-hover:text-[var(--accent)]">{t("viewDetails")} →</span>
        </div>
      </div>
    </Link>
  );
}
