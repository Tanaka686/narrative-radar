import { describe, it, expect } from "vitest";
import { computeRadarScore, detectDivergence, computeMomentum, WEIGHTS } from "../scoring";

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

  it("gives High confidence when all tokens have on-chain data and all components present", () => {
    const { confidence, dataCoverage, onchainCoverage } = computeRadarScore(baseInput);
    expect(confidence).toBe("High");
    expect(dataCoverage).toBeCloseTo(1, 5);
    expect(onchainCoverage).toBe(1);
  });

  it("gives Low confidence when on-chain coverage is poor", () => {
    const { confidence } = computeRadarScore({ ...baseInput, tokensWithOnchainData: 1, totalCuratedTokens: 4 });
    expect(confidence).toBe("Low");
  });

  it("every present component contributes at its original weight when nothing is missing", () => {
    const { components } = computeRadarScore(baseInput);
    for (const key of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
      expect(components[key].weight).toBe(WEIGHTS[key]);
      expect(components[key].effectiveWeight).toBeCloseTo(WEIGHTS[key], 5);
      expect(components[key].available).toBe(true);
    }
  });

  it("computes relativeStrength as a genuine basket-vs-global comparison, not always zero", () => {
    const { components } = computeRadarScore({ ...baseInput, solanaReturn7d: 8, globalMomentum7d: 10 });
    expect(components.relativeStrength.raw).toBeCloseTo(-2, 5);
  });

  it("never fabricates a missing component as neutral — excludes it and redistributes weight instead", () => {
    const withGap = computeRadarScore({ ...baseInput, dexVolumeChangePct: null });
    expect(withGap.components.dexVolumeAcceleration.available).toBe(false);
    expect(withGap.components.dexVolumeAcceleration.raw).toBeNull();
    expect(withGap.components.dexVolumeAcceleration.contribution).toBe(0);
    expect(withGap.missingComponents).toContain("dexVolumeAcceleration");
    expect(withGap.dataCoverage).toBeCloseTo(1 - WEIGHTS.dexVolumeAcceleration, 5);

    // the remaining components should now carry more than their nominal weight
    const remainingWeightSum = Object.values(withGap.components)
      .filter((c) => c.available)
      .reduce((sum, c) => sum + c.effectiveWeight, 0);
    expect(remainingWeightSum).toBeCloseTo(1, 5);
  });

  it("relativeStrength is unavailable (not zero) when either side of the comparison is missing", () => {
    const { components, missingComponents } = computeRadarScore({ ...baseInput, globalMomentum7d: null });
    expect(components.relativeStrength.available).toBe(false);
    expect(missingComponents).toContain("relativeStrength");
    expect(missingComponents).not.toContain("globalMomentum"); // globalMomentum comes from the 24h field, unaffected
  });

  it("returns score 0 with 0 coverage only when every single component is missing", () => {
    const allMissing = computeRadarScore({
      globalMomentum24h: null,
      globalMomentum7d: null,
      globalBreadthPositive: null,
      solanaReturn7d: null,
      dexVolumeChangePct: null,
      liquidityChangePct: null,
      txCountChangePct: null,
      tokensWithOnchainData: 0,
      totalCuratedTokens: 4,
    });
    expect(allMissing.score).toBe(0);
    expect(allMissing.dataCoverage).toBe(0);
    expect(allMissing.confidence).toBe("Low");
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

  it("returns null (not a false 'all clear') when 7d data is missing rather than genuinely flat", () => {
    const flag = detectDivergence({ ...baseInput, globalMomentum7d: null });
    expect(flag).toBeNull();
  });
});

describe("computeMomentum", () => {
  const now = new Date("2026-12-11T12:00:00Z");

  it("returns all-null when there is no history", () => {
    const m = computeMomentum([], now);
    expect(m.momentumScore).toBeNull();
    expect(m.change24h.delta).toBeNull();
  });

  it("computes a real 24h delta when a point ~24h ago exists", () => {
    const history = [
      { score: 40, created_at: "2026-12-10T12:05:00Z" }, // ~24h ago
      { score: 50, created_at: "2026-12-11T12:00:00Z" }, // now
    ];
    const m = computeMomentum(history, now);
    expect(m.change24h.delta).toBeCloseTo(10, 5);
    expect(m.momentumScore).not.toBeNull();
  });

  it("does not fabricate a 24h delta from a point that is actually days away", () => {
    const history = [
      { score: 40, created_at: "2026-12-05T12:00:00Z" }, // 6 days ago — outside 24h tolerance
      { score: 50, created_at: "2026-12-11T12:00:00Z" },
    ];
    const m = computeMomentum(history, now);
    expect(m.change24h.delta).toBeNull();
    expect(m.momentumScore).toBeNull();
  });

  it("computes 1h and 7d deltas independently when both are available", () => {
    const history = [
      { score: 30, created_at: "2026-12-04T12:00:00Z" }, // 7d ago
      { score: 45, created_at: "2026-12-11T11:00:00Z" }, // 1h ago
      { score: 50, created_at: "2026-12-11T12:00:00Z" }, // now
    ];
    const m = computeMomentum(history, now);
    expect(m.change1h.delta).toBeCloseTo(5, 5);
    expect(m.change7d.delta).toBeCloseTo(20, 5);
  });
});
