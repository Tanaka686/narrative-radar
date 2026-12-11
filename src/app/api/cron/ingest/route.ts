import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCategories, getCoinMarkets, getTokenPools, resolveSolanaMint } from "@/lib/coingecko";
import { computeRadarScore, detectDivergence } from "@/lib/scoring";
import curatedData from "@/data/curated-tokens.json";

export const maxDuration = 60;

/**
 * Scheduled ingestion: pulls global CoinGecko category data + Solana
 * on-chain data for each curated narrative, computes the Radar Score and
 * divergence flag, and writes a snapshot + score row.
 *
 * Protected by CRON_SECRET. Vercel's own cron (vercel.json) can only fire
 * once a day on the Hobby plan, so the real cadence is driven by an
 * external scheduler (see .github/workflows/ingest-cron.yml) hitting this
 * same endpoint every 2 hours — chosen to fit inside CoinGecko's Demo-tier
 * quota (10,000 calls/month, ~30/min). See METHODOLOGY.md / the audit
 * report for the full math on why 2h and not 15min.
 *
 * v2 audit fixes vs the original version:
 * 1. `resolveSolanaMint` results are now persisted in `curated_tokens`
 *    instead of re-resolved (1 extra CoinGecko call per token) on every
 *    single run — this alone was ~40% of the call budget.
 * 2. On-chain pool lookups are deduped ACROSS narratives that share a
 *    token (e.g. RENDER appears in both "AI" and "DePIN") so each unique
 *    token is only fetched once per run, not once per narrative membership.
 * 3. `getCoinMarkets` is called ONCE for the full set of unique curated
 *    tokens instead of once per narrative (6 calls -> 1 call).
 * 4. `globalMomentum7d` is now a TRUE week-over-week change computed from
 *    our own stored `category_market_cap` history, instead of reusing the
 *    Solana-only curated-token average (which is what `solanaReturn7d`
 *    already measures) for both inputs. That duplication is why
 *    `relativeStrength` always evaluated to exactly 0 in the original
 *    version, and why every narrative's score clustered so tightly.
 * 5. `pctChange` returns `null` (not 0) when there is no valid prior
 *    snapshot to diff against, so `computeRadarScore` excludes that
 *    component instead of silently treating "no data yet" as "no change".
 * 6. If a narrative's CoinGecko lookups fail entirely for this run, we
 *    skip writing a new snapshot/score for it rather than writing a
 *    fabricated low-confidence row — the dashboard just keeps showing the
 *    last real data point, with its real "last updated" timestamp.
 *
 * v3 (homepage Global vs. Solana section):
 * 7. `solanaReturn24h` is now computed and stored alongside the existing
 *    `solanaReturn7d`, next to CoinGecko's own `globalMomentum24h` (both
 *    real, independently-measured, same 24h window) so the homepage can
 *    show an honest side-by-side comparison from the very first ingestion
 *    run, rather than waiting ~7 days for `globalMomentum7d` history to
 *    build up. Both numbers are stored on `snapshots`, and mirrored into
 *    `scores.components.globalVsSolana` for convenient API access.
 */

interface OnchainResult {
  dexVolume: number;
  liquidity: number;
  txCount: number;
  hasData: boolean;
}

function pctChange(current: number, previous: number | null | undefined): number | null {
  if (previous === null || previous === undefined || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = supabaseServer();
  const categories = await getCategories();
  const results: { narrative: string; score: number; confidence: string; dataCoverage: number }[] = [];
  const errors: string[] = [];
  const callLog = { getCoinDetail: 0, getTokenPools: 0, getCoinMarkets: 0 };

  // --- Step 1: resolve the set of unique curated tokens across ALL narratives ---
  const allTokens = curatedData.narratives.flatMap((n) => n.tokens);
  const uniqueTokenIds = [...new Set(allTokens.map((t) => t.coingecko_id))];

  // --- Step 2: load any already-persisted mint addresses so we don't
  // re-resolve tokens we've already looked up in a previous run. ---
  const { data: existingCurated } = await supabase
    .from("curated_tokens")
    .select("coingecko_id, solana_mint_address")
    .not("solana_mint_address", "is", null);
  const persistedMints = new Map<string, string>((existingCurated ?? []).map((r) => [r.coingecko_id, r.solana_mint_address as string]));

  // --- Step 3: resolve any still-unknown mints (once per unique token, not per narrative) ---
  const mintByToken = new Map<string, string | null>();
  for (const id of uniqueTokenIds) {
    if (persistedMints.has(id)) {
      mintByToken.set(id, persistedMints.get(id)!);
      continue;
    }
    const mint = await resolveSolanaMint(id);
    callLog.getCoinDetail += 1;
    mintByToken.set(id, mint);
    if (mint) {
      // Persist for next run. We don't yet know which narrative_id(s) this
      // token belongs to in the DB at this point, so this is finished in
      // step 6 once narrative rows are upserted.
    }
  }

  // --- Step 4: one batched getCoinMarkets call for every unique token ---
  const allMarkets = await getCoinMarkets(uniqueTokenIds);
  callLog.getCoinMarkets += 1;
  const marketsByToken = new Map(allMarkets.map((m) => [m.id, m]));

  // --- Step 5: one getTokenPools call per unique token with a known mint ---
  const poolsByToken = new Map<string, Awaited<ReturnType<typeof getTokenPools>>>();
  for (const id of uniqueTokenIds) {
    const mint = mintByToken.get(id);
    if (!mint) continue;
    try {
      const pools = await getTokenPools(mint);
      callLog.getTokenPools += 1;
      poolsByToken.set(id, pools);
    } catch {
      // leave unset — treated as "no on-chain data for this token this run"
    }
  }

  function onchainFor(tokenIds: string[]): OnchainResult {
    let dexVolume = 0;
    let liquidity = 0;
    let txCount = 0;
    let hasData = false;
    for (const id of tokenIds) {
      const pools = poolsByToken.get(id);
      if (!pools || !pools.length) continue;
      const top = pools.reduce((best, p) =>
        Number(p.attributes.reserve_in_usd) > Number(best.attributes.reserve_in_usd) ? p : best
      );
      dexVolume += Number(top.attributes.volume_usd?.h24 ?? 0);
      liquidity += Number(top.attributes.reserve_in_usd ?? 0);
      const tx = top.attributes.transactions?.h24;
      if (tx) txCount += (tx.buys ?? 0) + (tx.sells ?? 0);
      hasData = true;
    }
    return { dexVolume, liquidity, txCount, hasData };
  }

  for (const narrative of curatedData.narratives) {
    try {
      const category = categories.find((c) => c.id === narrative.coingecko_category_id);
      const tokenIds = narrative.tokens.map((t) => t.coingecko_id);

      const markets = tokenIds.map((id) => marketsByToken.get(id)).filter((m): m is NonNullable<typeof m> => !!m);
      const avg7d =
        markets.length > 0
          ? markets.reduce((sum, m) => sum + (m.price_change_percentage_7d_in_currency ?? 0), 0) / markets.length
          : null;
      const avg24h =
        markets.length > 0
          ? markets.reduce((sum, m) => sum + (m.price_change_percentage_24h ?? 0), 0) / markets.length
          : null;
      const positiveShare =
        markets.length > 0 ? markets.filter((m) => m.price_change_percentage_24h > 0).length / markets.length : null;

      // Upsert narrative row first so we can look up its prior snapshots
      const { data: narrativeRow, error: narrativeErr } = await supabase
        .from("narratives")
        .upsert(
          { slug: narrative.slug, label: narrative.label, coingecko_category_id: narrative.coingecko_category_id },
          { onConflict: "slug" }
        )
        .select()
        .single();
      if (narrativeErr) throw narrativeErr;

      // Persist resolved mint addresses for this narrative's tokens now that we have narrative_id.
      for (const t of narrative.tokens) {
        const mint = mintByToken.get(t.coingecko_id);
        if (mint && !persistedMints.has(t.coingecko_id)) {
          await supabase.from("curated_tokens").upsert(
            {
              narrative_id: narrativeRow.id,
              coingecko_id: t.coingecko_id,
              symbol: t.symbol,
              solana_mint_address: mint,
              mint_resolved_at: new Date().toISOString(),
            },
            { onConflict: "narrative_id,coingecko_id" }
          );
        }
      }

      // Most-recent prior snapshot (for short-window on-chain deltas)
      const { data: prevSnapshot } = await supabase
        .from("snapshots")
        .select("dex_volume, liquidity, tx_count")
        .eq("narrative_id", narrativeRow.id)
        .order("captured_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      // Nearest snapshot from ~7 days ago (for a TRUE global 7d momentum).
      // We only trust it if it's within +/-1 day of the 7-day mark, so a
      // young narrative with < 7 days of history correctly reports "not
      // enough history yet" instead of comparing against something only a
      // few hours old and calling it a week.
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const toleranceMs = 24 * 60 * 60 * 1000;
      const { data: candidateOldSnapshots } = await supabase
        .from("snapshots")
        .select("category_market_cap, captured_at")
        .eq("narrative_id", narrativeRow.id)
        .gte("captured_at", new Date(sevenDaysAgo.getTime() - toleranceMs).toISOString())
        .lte("captured_at", new Date(sevenDaysAgo.getTime() + toleranceMs).toISOString())
        .order("captured_at", { ascending: true })
        .limit(1);
      const weekOldSnapshot = candidateOldSnapshots?.[0];

      const onchain = onchainFor(tokenIds);
      const currentCategoryMarketCap = category?.market_cap ?? null;
      const globalMomentum7d =
        weekOldSnapshot?.category_market_cap && currentCategoryMarketCap
          ? pctChange(currentCategoryMarketCap, weekOldSnapshot.category_market_cap)
          : null;

      const inputs = {
        globalMomentum24h: category?.market_cap_change_24h ?? null,
        globalMomentum7d,
        globalBreadthPositive: positiveShare,
        solanaReturn7d: avg7d,
        dexVolumeChangePct: onchain.hasData ? pctChange(onchain.dexVolume, prevSnapshot?.dex_volume) : null,
        liquidityChangePct: onchain.hasData ? pctChange(onchain.liquidity, prevSnapshot?.liquidity) : null,
        txCountChangePct: onchain.hasData ? pctChange(onchain.txCount, prevSnapshot?.tx_count) : null,
        tokensWithOnchainData: tokenIds.filter((id) => (poolsByToken.get(id)?.length ?? 0) > 0).length,
        totalCuratedTokens: narrative.tokens.length,
      };

      const breakdown = computeRadarScore(inputs);
      const divergence = detectDivergence(inputs);

      // Snapshots store RAW aggregated on-chain levels (not % change) so the
      // next run can compute a real rate of change against them.
      const { data: snapshot, error: snapErr } = await supabase
        .from("snapshots")
        .insert({
          narrative_id: narrativeRow.id,
          global_momentum_24h: inputs.globalMomentum24h,
          global_momentum_7d: inputs.globalMomentum7d,
          solana_return_24h: avg24h,
          solana_return_7d: avg7d,
          category_market_cap: currentCategoryMarketCap,
          dex_volume: onchain.dexVolume,
          liquidity: onchain.liquidity,
          tx_count: onchain.txCount,
        })
        .select()
        .single();
      if (snapErr) throw snapErr;

      await supabase.from("scores").insert({
        narrative_id: narrativeRow.id,
        snapshot_id: snapshot.id,
        score: breakdown.score,
        components: {
          byKey: breakdown.components,
          missingComponents: breakdown.missingComponents,
          dataCoverage: breakdown.dataCoverage,
          onchainCoverage: breakdown.onchainCoverage,
          // Two genuine, independently-measured 24h numbers — never one
          // derived from the other — for the homepage Global vs. Solana
          // comparison. null on either side means "not enough data yet",
          // shown as such, never papered over with a fabricated value.
          globalVsSolana: {
            global24h: inputs.globalMomentum24h,
            solana24h: avg24h,
            global7d: globalMomentum7d,
            solana7d: avg7d,
          },
          dexVolumeUsd: onchain.hasData ? onchain.dexVolume : null,
          liquidityUsd: onchain.hasData ? onchain.liquidity : null,
        },
        confidence: breakdown.confidence,
      });

      if (divergence) {
        await supabase.from("divergence_flags").insert({
          narrative_id: narrativeRow.id,
          snapshot_id: snapshot.id,
          direction: divergence.direction,
          detail: divergence.detail,
        });
      }

      results.push({
        narrative: narrative.slug,
        score: breakdown.score,
        confidence: breakdown.confidence,
        dataCoverage: breakdown.dataCoverage,
      });
    } catch (e) {
      // Deliberately do NOT write a snapshot/score row here — a failed run
      // should leave the last real data point in place, not get papered
      // over with a fabricated low-confidence one.
      errors.push(`${narrative.slug}: ${(e as Error).message}`);
    }
  }

  return NextResponse.json({ ingested: results, errors, callsUsed: callLog, timestamp: new Date().toISOString() });
}
