"use client";

import { useMemo, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";

interface HistoryPoint {
  score: number;
  created_at: string;
}

interface NarrativeSeries {
  slug: string;
  label: string;
  history: HistoryPoint[];
}

// Fixed slug -> color mapping so a given narrative always keeps the same
// color across reloads/filters, rather than depending on array order.
const COLOR_BY_SLUG: Record<string, string> = {
  "artificial-intelligence": "#4ade80",
  depin: "#38bdf8",
  "meme-token": "#f472b6",
  gaming: "#fbbf24",
  "real-world-assets-rwa": "#a78bfa",
  "decentralized-finance-defi": "#fb7185",
};
const FALLBACK_COLORS = ["#2dd4bf", "#f97316", "#60a5fa", "#e879f9"];

function colorFor(slug: string, fallbackIndex: number): string {
  return COLOR_BY_SLUG[slug] ?? FALLBACK_COLORS[fallbackIndex % FALLBACK_COLORS.length];
}

type WindowKey = "1H" | "24H" | "7D" | "30D" | "ALL";
const WINDOW_HOURS: Record<WindowKey, number> = { "1H": 1, "24H": 24, "7D": 24 * 7, "30D": 24 * 30, ALL: Infinity };
const WINDOWS: WindowKey[] = ["1H", "24H", "7D", "30D", "ALL"];

interface ChartRow {
  t: number; // epoch ms, used as the numeric x-axis value
  [seriesLabel: string]: number | undefined;
}

function buildChartData(series: NarrativeSeries[], windowHours: number, now: number) {
  const cutoff = windowHours === Infinity ? -Infinity : now - windowHours * 3600_000;

  // Union of every real timestamp (rounded to the minute) that falls in
  // the window, across all series — no fabricated alignment or padding.
  const timestamps = new Set<number>();
  for (const s of series) {
    for (const p of s.history) {
      const t = Math.round(new Date(p.created_at).getTime() / 60000) * 60000;
      if (t >= cutoff && t <= now) timestamps.add(t);
    }
  }
  const sortedTimestamps = [...timestamps].sort((a, b) => a - b);

  const rows: ChartRow[] = sortedTimestamps.map((t) => ({ t }));
  const rowByT = new Map(rows.map((r) => [r.t, r]));

  const pointCountBySeries = new Map<string, number>();
  for (const s of series) {
    let count = 0;
    for (const p of s.history) {
      const t = Math.round(new Date(p.created_at).getTime() / 60000) * 60000;
      if (t < cutoff || t > now) continue;
      const row = rowByT.get(t);
      if (row) {
        row[s.label] = p.score;
        count += 1;
      }
    }
    pointCountBySeries.set(s.label, count);
  }

  return { rows, pointCountBySeries };
}

function fmtTime(ms: number) {
  return new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface TooltipPayloadEntry {
  dataKey?: string | number;
  value?: number | string;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: number | string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg"
      style={{ fontSize: 12 }}
    >
      <div className="mb-1 font-medium text-[var(--muted)]">{fmtTime(Number(label))}</div>
      {payload
        .filter((p): p is TooltipPayloadEntry & { value: number } => typeof p.value === "number")
        .sort((a, b) => b.value - a.value)
        .map((p) => (
          <div key={String(p.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-neutral-300">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
              {p.dataKey}
            </span>
            <span className="font-mono tabular-nums text-neutral-100">{p.value.toFixed(1)}</span>
          </div>
        ))}
    </div>
  );
}

export function NarrativeTrendChart({ series }: { series: NarrativeSeries[] }) {
  const [activeWindow, setWindowKey] = useState<WindowKey>("ALL");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  // Lazy useState initializer (not useMemo) so this impure Date.now() call
  // only ever runs once, on mount — not on every render pass.
  const [now] = useState(() => Date.now());

  const { rows, pointCountBySeries } = useMemo(
    () => buildChartData(series, WINDOW_HOURS[activeWindow], now),
    [series, activeWindow, now]
  );

  const totalPointsAvailable = Math.max(0, ...series.map((s) => s.history.length));
  const maxPointsInWindow = Math.max(0, ...[...pointCountBySeries.values()]);

  function toggle(label: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  // Last visible, in-window point per series — used to draw the
  // end-of-line value label.
  const lastTByLabel = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of rows) {
      for (const s of series) {
        if (row[s.label] !== undefined) map.set(s.label, row.t);
      }
    }
    return map;
  }, [rows, series]);

  return (
    <div className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
          Radar Score trend — all narratives
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-full border border-[var(--border)] text-[10px] font-medium">
            {WINDOWS.map((w) => (
              <button
                key={w}
                onClick={() => setWindowKey(w)}
                className={`px-2.5 py-1 transition-colors ${
                  activeWindow === w
                    ? "bg-[var(--accent)]/20 text-[var(--accent)]"
                    : "text-[var(--muted)] hover:text-neutral-200"
                }`}
              >
                {w}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[var(--muted)]">
            {totalPointsAvailable} snapshot{totalPointsAvailable === 1 ? "" : "s"} total
          </span>
        </div>
      </div>

      {totalPointsAvailable < 2 ? (
        <p className="py-10 text-center text-sm text-[var(--muted)]">
          Not enough history yet to plot a trend — this fills in as the ingestion job runs on its schedule. Check
          back after a few cycles for a real trend line.
        </p>
      ) : maxPointsInWindow < 2 ? (
        <p className="py-10 text-center text-sm text-[var(--muted)]">
          Insufficient data for the <span className="font-medium text-neutral-300">{activeWindow}</span> window — only{" "}
          {maxPointsInWindow} snapshot{maxPointsInWindow === 1 ? "" : "s"} fall in this range. Try a wider window
          (narrative history builds up as the ingestion job keeps running).
        </p>
      ) : (
        <>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows} margin={{ top: 8, right: 56, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="t"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={fmtTime}
                  tick={{ fill: "var(--muted)", fontSize: 10 }}
                  minTickGap={40}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  width={28}
                />
                <Tooltip content={<CustomTooltip />} />
                {series.map((s, i) => {
                  if (hidden.has(s.label)) return null;
                  const color = colorFor(s.slug, i);
                  const lastT = lastTByLabel.get(s.label);
                  return (
                    <Line
                      key={s.slug}
                      type="monotone"
                      dataKey={s.label}
                      stroke={color}
                      dot={{ r: 2 }}
                      strokeWidth={2}
                      connectNulls
                      isAnimationActive={false}
                      // Recharts' label-render prop type is intentionally loose
                      // (RenderableText includes null/ReactNode); narrowing it here
                      // for our one end-of-line-label use case.
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      label={(props: any) => {
                        const payload: ChartRow | undefined = props?.payload;
                        const value = typeof props?.value === "number" ? props.value : undefined;
                        if (!payload || payload.t !== lastT || value === undefined) return <g />;
                        return (
                          <text
                            x={Number(props?.x ?? 0) + 6}
                            y={Number(props?.y ?? 0) + 3}
                            fill={color}
                            fontSize={10}
                            fontWeight={600}
                          >
                            {s.label} {value.toFixed(0)}
                          </text>
                        );
                      }}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Custom clickable legend — click a narrative to isolate/hide it. */}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            {series.map((s, i) => {
              const isHidden = hidden.has(s.label);
              const color = colorFor(s.slug, i);
              return (
                <button
                  key={s.slug}
                  onClick={() => toggle(s.label)}
                  className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-medium transition-opacity ${
                    isHidden ? "opacity-35" : "opacity-100"
                  }`}
                  title={isHidden ? "Click to show" : "Click to isolate / hide"}
                >
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />
                  <span className="text-neutral-300">{s.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
