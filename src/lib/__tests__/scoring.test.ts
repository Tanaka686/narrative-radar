import { describe, it, expect } from "vitest";
import { computeRadarScore, detectDivergence, WEIGHTS } from "../scoring";

const baseInput = {
  globalMomentum24h: 5,
  globalMomentum7d: 10,
  globalBreadthPositive: 0.6,
  solanaReturn7d: 8,
  dexVolumeChangePct: 15,
  liquidityChangePct: 5,
  txCountChangePct: 10,
  tokensWithOnchainData: 4,
  totalCuratedTokens: 4,
};

describe("computeRadarScore", () => {
  it("weights sum to 1", () => {
    const total = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 5);
  });

  it("returns a score between 0 and 100", () => {
    const { score } = computeRadarScore(baseInput);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("gives High confidence when all tokens have on-chain data", () => {
    const { confidence } = computeRadarScore(baseInput);
    expect(confidence).toBe("High");
  });

  it("gives Low confidence when on-chain coverage is poor", () => {
    const { confidence } = computeRadarScore({ ...baseInput, tokensWithOnchainData: 1, totalCuratedTokens: 4 });
    expect(confidence).toBe("Low");
  });

  it("every component contributes proportional to its weight", () => {
    const { components } = computeRadarScore(baseInput);
    for (const key of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
      expect(components[key].weight).toBe(WEIGHTS[key]);
    }
  });
});

describe("detectDivergence", () => {
  it("flags global-ahead when global pumps but Solana basket lags", () => {
    const flag = detectDivergence({ ...baseInput, globalMomentum7d: 40, solanaReturn7d: 2 });
    expect(flag?.direction).toBe("global_ahead");
  });

  it("flags solana-ahead when on-chain volume surges but global is flat", () => {
    const flag = detectDivergence({ ...baseInput, globalMomentum7d: 1, solanaReturn7d: 25, dexVolumeChangePct: 40 });
    expect(flag?.direction).toBe("solana_ahead");
  });

  it("returns null when global and Solana move together", () => {
    const flag = detectDivergence({ ...baseInput, globalMomentum7d: 10, solanaReturn7d: 9 });
    expect(flag).toBeNull();
  });
});
