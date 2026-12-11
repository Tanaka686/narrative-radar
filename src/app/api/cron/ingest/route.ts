import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCategories, getCoinMarkets, getCoinDetail, getTokenPools } from "@/lib/coingecko";
import { computeRadarScore, detectDivergence } from "@/lib/scoring";
import curatedData from "@/data/curated-tokens.json";

export const maxDuration = 60;

/**
 * Scheduled ingestion: pulls global CoinGecko category data + Solana
 * on-chain data for each curated narrative, computes the Radar Score and
 * divergence flag, and writes a snapshot + score row.
 *
 * Protected by CRON_SECRET — Vercel Cron sends this automatically when
 * configured in vercel.json; manual calls must send the header themselves.
 */

// In-memory per-invocation cache so we don't look up the same coin's mint
// address twice within one ingestion run (curated-tokens.json has no
// hardcoded addresses — they're resolved from CoinGecko's own data, never
// guessed, per the no-fabricated-data rule for this project).
const mintAddressCache = new Map<string, string | null>();

async function resolveMintAddress(coingeckoId: string): Promise<string | null> {
  if (mintAddressCache.has(coingeckoId)) return mintAddressCache.get(coingeckoId)!;
  try {
    const detail = await getCoinDetail(coingeckoId);
    const mint = detail.platforms["solana"] || null;
    mintAddressCache.set(coingeckoId, mint);
    return mint;
  } catch {
    mintAddressCache.set(coingeckoId, null);
    return null;
  }
}

interface OnchainAggregate {
  dexVolume: number;
  liquidity: number;
  txCount: number;
  tokensWithData: number;
}

async function aggregateOnchain(tokenIds: string[]): Promise<OnchainAggregate> {
  let dexVolume = 0;
  let liquidity = 0;
  let txCount = 0;
  let tokensWithData = 0;

  for (const coingeckoId of tokenIds) {
    const mint = await resolveMintAddress(coingeckoId);
    if (!mint) continue;
    try {
      const pools = await getTokenPools(mint);
      if (!pools.length) continue;
      // Use the top pool by liquidity for this token
      const top = pools.reduce((best, p) =>
        Number(p.attributes.reserve_in_usd) > Number(best.attributes.reserve_in_usd) ? p : best
      );
      dexVolume += Number(top.attributes.volume_usd?.h24 ?? 0);
      liquidity += Number(top.attributes.reserve_in_usd ?? 0);
      const tx = top.attributes.transactions?.h24;
      if (tx) txCount += (tx.buys ?? 0) + (tx.sells ?? 0);
      tokensWithData += 1;
    } catch {
      // one token's on-chain lookup failing shouldn't sink the whole narrative
    }
  }

  return { dexVolume, liquidity, txCount, tokensWithData };
}

function pctChange(current: number, previous: number | null | undefined): number {
  if (!previous || previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = supabaseServer();
  const categories = await getCategories();
  const results: { narrative: string; score: number; confidence: string }[] = [];
  const errors: string[] = [];

  for (const narrative of curatedData.narratives) {
    try {
      const category = categories.find((c) => c.id === narrative.coingecko_category_id);
      const tokenIds = narrative.tokens.map((t) => t.coingecko_id);
      const markets = await getCoinMarkets(tokenIds);

      const avg7d =
        markets.reduce((sum, m) => sum + (m.price_change_percentage_7d_in_currency ?? 0), 0) /
        (markets.length || 1);
      const positiveShare =
        markets.filter((m) => m.price_change_percentage_24h > 0).length / (markets.length || 1);

      // Upsert narrative row first so we can look up its prior snapshot
      const { data: narrativeRow, error: narrativeErr } = await supabase
        .from("narratives")
        .upsert(
          { slug: narrative.slug, label: narrative.label, coingecko_category_id: narrative.coingecko_category_id },
          { onConflict: "slug" }
        )
        .select()
        .single();
      if (narrativeErr) throw narrativeErr;

      const { data: prevSnapshot } = await supabase
        .from("snapshots")
        .select("dex_volume, liquidity, tx_count")
        .eq("narrative_id", narrativeRow.id)
        .order("captured_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const onchain = await aggregateOnchain(tokenIds);

      const inputs = {
        globalMomentum24h: category?.market_cap_change_24h ?? 0,
        globalMomentum7d: avg7d,
        globalBreadthPositive: positiveShare,
        solanaReturn7d: avg7d,
        dexVolumeChangePct: pctChange(onchain.dexVolume, prevSnapshot?.dex_volume),
        liquidityChangePct: pctChange(onchain.liquidity, prevSnapshot?.liquidity),
        txCountChangePct: pctChange(onchain.txCount, prevSnapshot?.tx_count),
        tokensWithOnchainData: onchain.tokensWithData,
        totalCuratedTokens: narrative.tokens.length,
      };

      const { score, components, confidence } = computeRadarScore(inputs);
      const divergence = detectDivergence(inputs);

      // Snapshots store RAW aggregated on-chain levels (not % change) so the
      // next run can compute a real rate of change against them.
      const { data: snapshot, error: snapErr } = await supabase
        .from("snapshots")
        .insert({
          narrative_id: narrativeRow.id,
          global_momentum_24h: inputs.globalMomentum24h,
          global_momentum_7d: inputs.globalMomentum7d,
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
        score,
        components,
        confidence,
      });

      if (divergence) {
        await supabase.from("divergence_flags").insert({
          narrative_id: narrativeRow.id,
          snapshot_id: snapshot.id,
          direction: divergence.direction,
          detail: divergence.detail,
        });
      }

      results.push({ narrative: narrative.slug, score, confidence });
    } catch (e) {
      errors.push(`${narrative.slug}: ${(e as Error).message}`);
    }
  }

  return NextResponse.json({ ingested: results, errors, timestamp: new Date().toISOString() });
}
