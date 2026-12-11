"use client";

import { useRef, useState } from "react";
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

interface ScoreCardProps {
  label: string;
  score: number;
  confidence: "High" | "Medium" | "Low";
  components: Record<string, { raw: number; normalized: number; weight: number; contribution: number }>;
  divergenceDetail?: string | null;
}

const CONFIDENCE_COLOR: Record<string, string> = {
  High: "text-emerald-400",
  Medium: "text-amber-400",
  Low: "text-red-400",
};

export function ScoreCard({ label, score, confidence, components, divergenceDetail }: ScoreCardProps) {
  const { t } = useLocale();
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  async function handleShare() {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        backgroundColor: "#0a0a0a",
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
    <div className="relative rounded-xl border border-neutral-800 bg-neutral-900/60 p-5" ref={cardRef}>
      <button
        onClick={handleShare}
        disabled={exporting}
        data-html2canvas-ignore
        className="absolute right-3 top-3 rounded-md border border-neutral-700 bg-neutral-800/80 px-2 py-1 text-[10px] font-medium text-neutral-300 hover:text-neutral-100 disabled:opacity-50"
        title="Export as image"
      >
        {exporting ? "…" : "⤓ Share"}
      </button>

      <div className="flex items-start justify-between pr-14">
        <h3 className="text-lg font-semibold text-neutral-100">{label}</h3>
        <div className="text-right">
          <div className="text-2xl font-bold tabular-nums text-neutral-50">{score.toFixed(1)}</div>
          <div className={`text-xs font-medium ${CONFIDENCE_COLOR[confidence]}`}>
            {t("confidence")}: {confidence}
          </div>
        </div>
      </div>

      {divergenceDetail ? (
        <div className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          ⚡ {divergenceDetail}
        </div>
      ) : (
        <div className="mt-3 text-xs text-neutral-500">{t("noDivergence")}</div>
      )}

      <div className="mt-4 space-y-1.5">
        {Object.entries(components).map(([key, c]) => (
          <div key={key} className="flex items-center gap-2 text-xs">
            <span className="w-40 shrink-0 text-neutral-400">
              {t(COMPONENT_LABEL_KEYS[key] ?? "globalMomentum")}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.max(0, Math.min(100, c.normalized))}%` }}
              />
            </div>
            <span className="w-16 shrink-0 text-right tabular-nums text-neutral-500">
              {(c.weight * 100).toFixed(0)}% {t("weight")}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 text-[10px] text-neutral-600">narrative-radar-xi.vercel.app · by Tanaka_L2</div>
    </div>
  );
}
