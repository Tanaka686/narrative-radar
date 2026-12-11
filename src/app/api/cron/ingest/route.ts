import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCategories, getCoinMarkets } from "@/lib/coingecko";
import { computeRadarScore, detectDivergence } from "@/lib/scoring";
import curatedData from "@/data/curated-tokens.json";


/**
 * Scheduled ingestion: pulls global CoinGecko category data + Solana
 * on-chain data for each curated narrative, computes the Radar Score and
 * divergence flag, and writes a snapshot + score row.
 *
 * Protected by CRON_SECRET — Vercel Cron sends this automatically when
 * configured in vercel.json; manual calls must send the header themselves.
 */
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

      // On-chain components (DEX volume/liquidity/tx) are stubbed at 0 until
      // curated-tokens.json pool_address fields are filled in — see PROGRESS.md.
      const inputs = {
        globalMomentum24h: category?.market_cap_change_24h ?? 0,
        globalMomentum7d: avg7d,
        globalBreadthPositive: positiveShare,
        solanaReturn7d: avg7d,
        dexVolumeChangePct: 0,
        liquidityChangePct: 0,
        txCountChangePct: 0,
        tokensWithOnchainData: 0,
        totalCuratedTokens: narrative.tokens.length,
      };

      const { score, components, confidence } = computeRadarScore(inputs);
      const divergence = detectDivergence(inputs);

      // Upsert narrative row
      const { data: narrativeRow, error: narrativeErr } = await supabase
        .from("narratives")
        .upsert(
          { slug: narrative.slug, label: narrative.label, coingecko_category_id: narrative.coingecko_category_id },
          { onConflict: "slug" }
        )
        .select()
        .single();
      if (narrativeErr) throw narrativeErr;

      const { data: snapshot, error: snapErr } = await supabase
        .from("snapshots")
        .insert({
          narrative_id: narrativeRow.id,
          global_momentum_24h: inputs.globalMomentum24h,
          global_momentum_7d: inputs.globalMomentum7d,
          dex_volume: inputs.dexVolumeChangePct,
          liquidity: inputs.liquidityChangePct,
          tx_count: inputs.txCountChangePct,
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
