/**
 * Solana Radar Score + Momentum + Divergence engine.
 * Pure functions — no network/DB calls — so they're easy to unit test.
 *
 * v2 audit notes (Dec 2026):
 * - Every raw input is now `number | null`. `null` means "we genuinely do
 *   not have this data point right now" (missing API field, no prior
 *   snapshot to diff against, a failed on-chain lookup, etc). A null
 *   component is EXCLUDED from the score and its weight is redistributed
 *   proportionally across the components that do have data — it is never
 *   treated as "neutral" or silently coerced to 0/50. This is why you may
 *   see `dataCoverage < 1` and a lower confidence on young narratives.
 * - `relativeStrength` previously compared the Solana token basket's 7d
 *   return against... itself (`globalMomentum7d` and `solanaReturn7d` were
 *   being fed the exact same number upstream), so it always evaluated to
 *   exactly 0 and contributed a constant +10 points to every narrative.
 *   That data-plumbing bug lived in the ingestion route, not here, but this
 *   module now exposes `rawByComponent` and `missingComponents` so a bug
 *   like that is visible in the stored score row instead of invisible.
 */

export interface NarrativeInputs {
  // Global (CoinGecko category, spans all chains) data
  globalMomentum24h: number | null; // % change, direct from CoinGecko category endpoint
  globalMomentum7d: number | null; // % change, derived from OUR OWN stored category snapshots
  globalBreadthPositive: number | null; // 0-1, share of category tokens that are up 24h

  // Solana on-chain data, aggregated across the narrative's curated tokens
  solanaReturn7d: number | null; // % change of the Solana token basket (CoinGecko market data for the curated set)
  dexVolumeChangePct: number | null; // % change in DEX volume vs the previous snapshot
  liquidityChangePct: number | null; // % change in pool liquidity vs the previous snapshot
  txCountChangePct: number | null; // % change in buy+sell tx count vs the previous snapshot

  // Data completeness, used for the confidence label
  tokensWithOnchainData: number;
  totalCuratedTokens: number;
}

export type ComponentKey =
  | "dexVolumeAcceleration"
  | "relativeStrength"
  | "liquidityMomentum"
  | "transactionActivity"
  | "globalMomentum"
  | "globalBreadth";

export const WEIGHTS: Record<ComponentKey, number> = {
  dexVolumeAcceleration: 0.25,
  relativeStrength: 0.2,
  liquidityMomentum: 0.15,
  transactionActivity: 0.1,
  globalMomentum: 0.2,
  globalBreadth: 0.1,
};

/** Clamp a raw percentage-like value into a 0-100 normalized score. */
function normalizePct(value: number, min = -50, max = 50): number {
  const clamped = Math.max(min, Math.min(max, value));
  return ((clamped - min) / (max - min)) * 100;
}

export interface ScoreComponent {
  raw: number | null;
  normalized: number | null;
  weight: number; // the ORIGINAL (pre-redistribution) weight, for display
  effectiveWeight: number; // the weight actually used after redistribution (0 if missing)
  contribution: number; // normalized * effectiveWeight, 0 if missing
  available: boolean;
}

export interface ScoreBreakdown {
  score: number;
  components: Record<ComponentKey, ScoreComponent>;
  missingComponents: ComponentKey[];
  /** Share of total component weight that had real data, 0-1. 1 = every component present. */
  dataCoverage: number;
  /** Share of curated tokens with resolved on-chain data, 0-1. */
  onchainCoverage: number;
  confidence: "High" | "Medium" | "Low";
}

export function computeRadarScore(input: NarrativeInputs): ScoreBreakdown {
  // relativeStrength is a genuine comparison between the Solana basket and
  // the broader (multi-chain) narrative — only computable when BOTH sides
  // are known.
  const relativeStrengthRaw =
    input.solanaReturn7d !== null && input.globalMomentum7d !== null
      ? input.solanaReturn7d - input.globalMomentum7d
      : null;

  const rawByComponent: Record<ComponentKey, number | null> = {
    dexVolumeAcceleration: input.dexVolumeChangePct,
    relativeStrength: relativeStrengthRaw,
    liquidityMomentum: input.liquidityChangePct,
    transactionActivity: input.txCountChangePct,
    globalMomentum: input.globalMomentum24h,
    globalBreadth: input.globalBreadthPositive === null ? null : input.globalBreadthPositive * 100 - 50,
  };

  const missingComponents: ComponentKey[] = (Object.keys(WEIGHTS) as ComponentKey[]).filter(
    (key) => rawByComponent[key] === null
  );
  const availableWeightSum = (Object.keys(WEIGHTS) as ComponentKey[])
    .filter((key) => rawByComponent[key] !== null)
    .reduce((sum, key) => sum + WEIGHTS[key], 0);

  const components = {} as ScoreBreakdown["components"];
  let score = 0;

  for (const key of Object.keys(WEIGHTS) as ComponentKey[]) {
    const raw = rawByComponent[key];
    const weight = WEIGHTS[key];

    if (raw === null) {
      components[key] = { raw: null, normalized: null, weight, effectiveWeight: 0, contribution: 0, available: false };
      continue;
    }

    const normalized = key === "globalBreadth" ? (raw + 50) : normalizePct(raw);
    // Redistribute: if some components are missing, the available ones carry
    // the full 1.0 of weight proportionally, rather than quietly scoring out
    // of less than 100%.
    const effectiveWeight = availableWeightSum > 0 ? weight / availableWeightSum : 0;
    const contribution = normalized * effectiveWeight;
    components[key] = { raw, normalized, weight, effectiveWeight, contribution, available: true };
    score += contribution;
  }

  const dataCoverage = availableWeightSum; // already 0-1 since WEIGHTS sums to 1
  const onchainCoverage = input.totalCuratedTokens > 0 ? input.tokensWithOnchainData / input.totalCuratedTokens : 0;

  // Confidence reflects BOTH on-chain coverage and overall component
  // coverage — the weaker of the two sets the label, so a narrative can't
  // show "High" confidence just because its on-chain data is great while
  // half its scoring components are missing (or vice versa).
  const combinedCoverage = Math.min(onchainCoverage, dataCoverage);
  const confidence: ScoreBreakdown["confidence"] =
    combinedCoverage >= 0.7 ? "High" : combinedCoverage >= 0.4 ? "Medium" : "Low";

  return {
    score: availableWeightSum > 0 ? Math.round(score * 10) / 10 : 0,
    components,
    missingComponents,
    dataCoverage,
    onchainCoverage,
    confidence,
  };
}

export type DivergenceDirection = "global_ahead" | "solana_ahead";

export interface DivergenceFlag {
  direction: DivergenceDirection;
  detail: string;
}

const DIVERGENCE_THRESHOLD = 15; // percentage points gap to trigger a flag

/** Returns null both when there's no divergence AND when we don't have
 * enough data to evaluate it — callers should not assume null means "checked,
 * all clear" unless they also check that both 7d inputs are non-null. */
export function detectDivergence(input: NarrativeInputs): DivergenceFlag | null {
  if (input.globalMomentum7d === null || input.solanaReturn7d === null) return null;

  const gap = input.globalMomentum7d - input.solanaReturn7d;

  if (input.globalMomentum7d > 10 && gap > DIVERGENCE_THRESHOLD) {
    return {
      direction: "global_ahead",
      detail: `Global narrative up ${input.globalMomentum7d.toFixed(1)}% (7d) but Solana basket only ${input.solanaReturn7d.toFixed(1)}% — hype not yet reflected on-chain.`,
    };
  }

  if (
    input.dexVolumeChangePct !== null &&
    input.dexVolumeChangePct > 20 &&
    input.globalMomentum7d < 5 &&
    -gap > DIVERGENCE_THRESHOLD
  ) {
    return {
      direction: "solana_ahead",
      detail: `Solana on-chain volume up ${input.dexVolumeChangePct.toFixed(1)}% while global narrative is flat (${input.globalMomentum7d.toFixed(1)}% 7d) — possible early accumulation.`,
    };
  }

  return null;
}

// ---------------------------------------------------------------------------
// Momentum: rate-of-change of the Radar Score itself, kept separate from the
// Radar Score (a point-in-time level). Computed purely from stored score
// history, so it needs no extra ingestion inputs.
// ---------------------------------------------------------------------------

export interface ScoreHistoryPoint {
  score: number;
  created_at: string;
}

export interface WindowDelta {
  /** score(now) - score(nearest point at/within tolerance of the window edge) */
  delta: number | null;
  /** how old the comparison point actually is, in hours — for display/debugging */
  comparisonAgeHours: number | null;
}

export interface MomentumBreakdown {
  /** 0-100, centered on 50 = flat. Built from the 24h delta, clamped to a
   * +/-20 point swing mapped onto 0-100. Null if there's no valid 24h
   * comparison point yet (never fabricated as "neutral"). */
  momentumScore: number | null;
  change1h: WindowDelta;
  change24h: WindowDelta;
  change7d: WindowDelta;
}

const WINDOW_HOURS = { "1h": 1, "24h": 24, "7d": 24 * 7 } as const;
// A comparison point is only used if it falls within +/-25% of the target
// window age (and never further in the future than "now"). This keeps a
// sparse history from quietly comparing "24h ago" against a point that's
// actually 4 days old and calling it a 24h delta.
const TOLERANCE_FRACTION = 0.25;

function findNearestPast(
  history: ScoreHistoryPoint[],
  targetHoursAgo: number,
  nowMs: number
): { point: ScoreHistoryPoint; ageHours: number } | null {
  const targetMs = nowMs - targetHoursAgo * 3600_000;
  const toleranceMs = targetHoursAgo * TOLERANCE_FRACTION * 3600_000;

  let best: { point: ScoreHistoryPoint; diff: number; ageHours: number } | null = null;
  for (const p of history) {
    const t = new Date(p.created_at).getTime();
    if (Number.isNaN(t) || t > nowMs) continue;
    const diff = Math.abs(t - targetMs);
    if (diff > toleranceMs) continue;
    if (!best || diff < best.diff) {
      best = { point: p, diff, ageHours: (nowMs - t) / 3600_000 };
    }
  }
  return best ? { point: best.point, ageHours: best.ageHours } : null;
}

function windowDelta(history: ScoreHistoryPoint[], currentScore: number, hours: number, nowMs: number): WindowDelta {
  const match = findNearestPast(history, hours, nowMs);
  if (!match) return { delta: null, comparisonAgeHours: null };
  return {
    delta: Math.round((currentScore - match.point.score) * 10) / 10,
    comparisonAgeHours: Math.round(match.ageHours * 10) / 10,
  };
}

/**
 * `history` should be ordered oldest-first (or any order — we don't rely on
 * order, only on `created_at`) and should include the current/latest point.
 */
export function computeMomentum(history: ScoreHistoryPoint[], now: Date = new Date()): MomentumBreakdown {
  if (history.length === 0) {
    return {
      momentumScore: null,
      change1h: { delta: null, comparisonAgeHours: null },
      change24h: { delta: null, comparisonAgeHours: null },
      change7d: { delta: null, comparisonAgeHours: null },
    };
  }

  const sorted = [...history].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const latest = sorted[sorted.length - 1];
  const nowMs = now.getTime();

  const change1h = windowDelta(sorted, latest.score, WINDOW_HOURS["1h"], nowMs);
  const change24h = windowDelta(sorted, latest.score, WINDOW_HOURS["24h"], nowMs);
  const change7d = windowDelta(sorted, latest.score, WINDOW_HOURS["7d"], nowMs);

  const momentumScore = change24h.delta === null ? null : Math.round(normalizePct(change24h.delta, -20, 20) * 10) / 10;

  return { momentumScore, change1h, change24h, change7d };
}
