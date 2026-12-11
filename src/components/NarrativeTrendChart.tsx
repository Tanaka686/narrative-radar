"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, CartesianGrid } from "recharts";

interface HistoryPoint {
  score: number;
  created_at: string;
}

interface NarrativeSeries {
  slug: string;
  label: string;
  history: HistoryPoint[];
}

// A small, high-contrast palette distinct enough on a dark background.
const COLORS = ["#4ade80", "#38bdf8", "#f472b6", "#fbbf24", "#a78bfa", "#fb7185", "#2dd4bf", "#f97316"];

function buildChartData(series: NarrativeSeries[]) {
  const maxLen = Math.max(0, ...series.map((s) => s.history.length));
  const data: Record<string, number | string>[] = [];

  for (let i = 0; i < maxLen; i++) {
    const point: Record<string, number | string> = {};
    let label: string | null = null;

    for (const s of series) {
      const offset = maxLen - s.history.length;
      const idx = i - offset;
      if (idx >= 0 && idx < s.history.length) {
        const entry = s.history[idx];
        point[s.label] = entry.score;
        if (!label) label = entry.created_at;
      }
    }

    point.time = label
      ? new Date(label).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
      : `#${i + 1}`;
    data.push(point);
  }

  return data;
}

export function NarrativeTrendChart({ series }: { series: NarrativeSeries[] }) {
  const pointCount = Math.max(0, ...series.map((s) => s.history.length));
  const data = buildChartData(series);

  return (
    <div className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-1 flex items-baseline justify-between">
        <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
          Radar Score trend — all narratives
        </div>
        <span className="text-[11px] text-[var(--muted)]">{pointCount} snapshot{pointCount === 1 ? "" : "s"}</span>
      </div>

      {pointCount < 2 ? (
        <p className="py-10 text-center text-sm text-[var(--muted)]">
          Not enough history yet to plot a trend — this fills in as the daily ingestion job runs. Check back after a
          few days for a real multi-day trend line.
        </p>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="time" tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
                labelStyle={{ color: "var(--muted)" }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {series.map((s, i) => (
                <Line
                  key={s.slug}
                  type="monotone"
                  dataKey={s.label}
                  stroke={COLORS[i % COLORS.length]}
                  dot={{ r: 2 }}
                  strokeWidth={2}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
