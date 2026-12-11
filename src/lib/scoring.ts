/**
 * Solana Radar Score + Divergence Engine.
 * Pure functions — no network/DB calls — so they're easy to unit test.
 * See METHODOLOGY.md for the weighting rationale.
 */

export interface NarrativeInputs {
  // Global (CoinGecko category) data
  globalMomentum24h: number; // % change
  globalMomentum7d: number;
  globalBreadthPositive: number; // 0-1, share of category tokens that are up

  // Solana on-chain data, aggregated across the narrative's curated tokens
  solanaReturn7d: number; // % change of the Solana token basket
  dexVolumeChangePct: number; // % change in DEX volume over trailing window
  liquidityChangePct: number; // % change in pool liquidity
  txCountChangePct: number; // % change in buy+sell tx count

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

export interface ScoreBreakdown {
  score: number;
  components: Record<ComponentKey, { raw: number; normalized: number; weight: number; contribution: number }>;
  confidence: "High" | "Medium" | "Low";
}

export function computeRadarScore(input: NarrativeInputs): ScoreBreakdown {
  const relativeStrengthRaw = input.solanaReturn7d - input.globalMomentum7d;

  const rawByComponent: Record<ComponentKey, number> = {
    dexVolumeAcceleration: input.dexVolumeChangePct,
    relativeStrength: relativeStrengthRaw,
    liquidityMomentum: input.liquidityChangePct,
    transactionActivity: input.txCountChangePct,
    globalMomentum: input.globalMomentum24h,
    globalBreadth: input.globalBreadthPositive * 100 - 50, // center at 0 for normalizePct
  };

  const components = {} as ScoreBreakdown["components"];
  let score = 0;
  for (const key of Object.keys(WEIGHTS) as ComponentKey[]) {
    const raw = rawByComponent[key];
    const normalized = key === "globalBreadth" ? input.globalBreadthPositive * 100 : normalizePct(raw);
    const weight = WEIGHTS[key];
    const contribution = normalized * weight;
    components[key] = { raw, normalized, weight, contribution };
    score += contribution;
  }

  const coverage = input.totalCuratedTokens > 0 ? input.tokensWithOnchainData / input.totalCuratedTokens : 0;
  const confidence: ScoreBreakdown["confidence"] = coverage >= 0.7 ? "High" : coverage >= 0.4 ? "Medium" : "Low";

  return { score: Math.round(score * 10) / 10, components, confidence };
}

export type DivergenceDirection = "global_ahead" | "solana_ahead";

export interface DivergenceFlag {
  direction: DivergenceDirection;
  detail: string;
}

const DIVERGENCE_THRESHOLD = 15; // percentage points gap to trigger a flag

export function detectDivergence(input: NarrativeInputs): DivergenceFlag | null {
  const gap = input.globalMomentum7d - input.solanaReturn7d;

  if (input.globalMomentum7d > 10 && gap > DIVERGENCE_THRESHOLD) {
    return {
      direction: "global_ahead",
      detail: `Global narrative up ${input.globalMomentum7d.toFixed(1)}% (7d) but Solana basket only ${input.solanaReturn7d.toFixed(1)}% — hype not yet reflected on-chain.`,
    };
  }

  if (input.dexVolumeChangePct > 20 && input.globalMomentum7d < 5 && -gap > DIVERGENCE_THRESHOLD) {
    return {
      direction: "solana_ahead",
      detail: `Solana on-chain volume up ${input.dexVolumeChangePct.toFixed(1)}% while global narrative is flat (${input.globalMomentum7d.toFixed(1)}% 7d) — possible early accumulation.`,
    };
  }

  return null;
}
