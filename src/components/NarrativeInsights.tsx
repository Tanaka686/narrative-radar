import Link from "next/link";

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
  normalized: number | null;
  available?: boolean;
}

export interface InsightRow {
  slug: string;
  label: string;
  score: number;
  confidence: "High" | "Medium" | "Low";
  components: Record<string, ScoreComponent>;
  momentum?: Momentum;
}

const COMPONENT_DISPLAY_LABEL: Record<string, string> = {
  dexVolumeAcceleration: "DEX volume",
  relativeStrength: "Relative strength",
  liquidityMomentum: "Liquidity",
  transactionActivity: "Tx activity",
  globalMomentum: "Global momentum",
  globalBreadth: "Breadth",
};

function topComponent(components: Record<string, ScoreComponent>): string | null {
  const available = Object.entries(components).filter(([, c]) => c.available !== false && c.normalized !== null);
  if (available.length === 0) return null;
  const [key] = available.sort((a, b) => (b[1].normalized ?? 0) - (a[1].normalized ?? 0))[0];
  return COMPONENT_DISPLAY_LABEL[key] ?? key;
}

function InsightCard({
  title,
  icon,
  row,
  deltaWindow,
}: {
  title: string;
  icon: string;
  row: InsightRow | null;
  deltaWindow: "change24h" | null;
}) {
  if (!row) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-xs text-[var(--muted)]">
        <div className="mb-1 font-medium uppercase tracking-wide">
          {icon} {title}
        </div>
        Not enough data yet.
      </div>
    );
  }

  const delta = deltaWindow ? row.momentum?.[deltaWindow]?.delta ?? null : null;
  const driver = topComponent(row.components);

  return (
    <Link
      href={`/narrative/${row.slug}`}
      className="group block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]/30"
    >
      <div className="mb-1 text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
        {icon} {title}
      </div>
      <div className="flex items-baseline justify-between">
        <span className="text-base font-semibold text-neutral-100">{row.label}</span>
        <span className="font-mono text-xl font-bold tabular-nums text-gradient">{row.score.toFixed(1)}</span>
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--muted)]">
        <span>{driver ? `Driven by ${driver}` : "—"}</span>
        {delta !== null && (
          <span className={delta >= 0 ? "text-[var(--accent)]" : "text-rose-400"}>
            {delta >= 0 ? "+" : ""}
            {delta.toFixed(1)} / 24h
          </span>
        )}
      </div>
      <div className="mt-2 text-[11px] font-medium text-neutral-400 group-hover:text-[var(--accent)]">
        View tokens →
      </div>
    </Link>
  );
}

/** Three at-a-glance summary indicators, derived from the leaderboard rows
 * already fetched for the page — no extra API calls. */
export function NarrativeInsights({ rows }: { rows: InsightRow[] }) {
  if (rows.length === 0) return null;

  const hottest = [...rows].sort((a, b) => b.score - a.score)[0] ?? null;

  const withChange = rows.filter((r) => r.momentum?.change24h?.delta !== null && r.momentum?.change24h?.delta !== undefined);
  const fastestRising =
    withChange.length > 0 ? [...withChange].sort((a, b) => (b.momentum!.change24h.delta! - a.momentum!.change24h.delta!))[0] : null;
  const fastestCooling =
    withChange.length > 0 ? [...withChange].sort((a, b) => (a.momentum!.change24h.delta! - b.momentum!.change24h.delta!))[0] : null;

  // Don't show the same narrative as both "hottest" and "rising/cooling" pick
  // when there's genuinely only one with 24h data — the card already says
  // "not enough data" in that case via the null checks below.
  const risingDelta = fastestRising?.momentum?.change24h?.delta ?? null;
  const coolingDelta = fastestCooling?.momentum?.change24h?.delta ?? null;
  const showRising = fastestRising && risingDelta !== null && risingDelta > 0;
  const showCooling = fastestCooling && coolingDelta !== null && coolingDelta < 0;

  return (
    <div className="mb-6 grid gap-3 sm:grid-cols-3">
      <InsightCard title="Hottest narrative" icon="🔥" row={hottest} deltaWindow="change24h" />
      <InsightCard title="Fastest rising" icon="📈" row={showRising ? fastestRising : null} deltaWindow="change24h" />
      <InsightCard title="Fastest cooling" icon="📉" row={showCooling ? fastestCooling : null} deltaWindow="change24h" />
    </div>
  );
}
