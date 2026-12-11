"use client";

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
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
      <div className="flex items-start justify-between">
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
    </div>
  );
}
