import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCoinMarkets } from "@/lib/coingecko";
import { computeMomentum } from "@/lib/scoring";
import curatedData from "@/data/curated-tokens.json";

// This route makes a live CoinGecko request on every call. It's hit by
// every public homepage visitor, not just the cron job, so without a cache
// header each visitor burns CoinGecko quota and waits out a fresh fetch.
// `s-maxage` lets Vercel's edge cache serve repeat requests instantly for
// 2 minutes; `stale-while-revalidate` keeps serving the last good response
// for up to 10 more minutes while a fresh one is fetched in the background,
// so a slow/failed CoinGecko call never turns into a visible outage.
export const revalidate = 120;

/** Narrative Leaderboard: all narratives + their latest score + divergence flag + top 3 tokens to watch. */
export async function GET() {
  const supabase = supabaseServer();

  const { data: narratives, error } = await supabase.from("narratives").select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // One batched call for every unique curated token across every
  // narrative, instead of one call per narrative on every single page
  // load — this was a meaningful share of live-traffic CoinGecko usage.
  // "solana" itself rides along in the same batched call (zero extra
  // CoinGecko quota) so the Market Overview strip can show a real SOL
  // price/24h change.
  const uniqueTokenIds = [...new Set([...curatedData.narratives.flatMap((n) => n.tokens.map((t) => t.coingecko_id)), "solana"])];
  let marketsByToken = new Map<string, Awaited<ReturnType<typeof getCoinMarkets>>[number]>();
  try {
    const markets = await getCoinMarkets(uniqueTokenIds);
    marketsByToken = new Map(markets.map((m) => [m.id, m]));
  } catch {
    // leave empty — topTokens will just be omitted below rather than
    // blocking the whole leaderboard on a CoinGecko hiccup
  }
  const sol = marketsByToken.get("solana");

  const leaderboard = await Promise.all(
    (narratives ?? []).map(async (n) => {
      const { data: latestScore } = await supabase
        .from("scores")
        .select("*")
        .eq("narrative_id", n.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: latestFlag } = await supabase
        .from("divergence_flags")
        .select("*")
        .eq("narrative_id", n.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      // Score trend: recent history for the summary line chart + momentum
      // calculation. Ordered oldest-first so the frontend can plot it
      // left-to-right as-is.
      const { data: historyRows } = await supabase
        .from("scores")
        .select("score, created_at")
        .eq("narrative_id", n.id)
        .order("created_at", { ascending: false })
        .limit(500); // ~500 points comfortably covers 30d even at a 1h cadence
      const history = (historyRows ?? []).slice().reverse();

      const momentum = computeMomentum(history);

      // Top 3 "tokens to watch" — biggest 24h movers in this narrative's
      // curated list, shown inline on the leaderboard card so you don't
      // have to click through to see what's driving the score.
      let topTokens: { coingeckoId: string; symbol: string; image: string | null; change24h: number | null }[] = [];
      const curated = curatedData.narratives.find((c) => c.slug === n.slug);
      if (curated) {
        topTokens = curated.tokens
          .map((t) => {
            const m = marketsByToken.get(t.coingecko_id);
            return {
              coingeckoId: t.coingecko_id,
              symbol: t.symbol,
              image: m?.image ?? null,
              change24h: m?.price_change_percentage_24h ?? null,
            };
          })
          .sort((a, b) => (b.change24h ?? -Infinity) - (a.change24h ?? -Infinity))
          .slice(0, 3);
      }

      // The components shape changed when we stopped fabricating missing
      // data as neutral (see scoring.ts): components are now nested under
      // `byKey`, alongside `missingComponents`/`dataCoverage`. Older score
      // rows written before this migration still have the flat shape —
      // normalize both so the frontend never has to care which era a row
      // came from.
      const rawComponents = latestScore?.components;
      const normalizedComponents = rawComponents?.byKey ?? rawComponents ?? {};
      const dataCoverage: number | null = rawComponents?.dataCoverage ?? null;
      const missingComponents: string[] = rawComponents?.missingComponents ?? [];
      // Global vs. Solana comparison + raw on-chain levels — both genuine,
      // independently-measured numbers written at ingest time (see
      // cron/ingest/route.ts v3). Absent entirely on score rows written
      // before that migration — the frontend shows "insufficient data"
      // rather than guessing.
      const globalVsSolana: { global24h: number | null; solana24h: number | null; global7d: number | null; solana7d: number | null } | null =
        rawComponents?.globalVsSolana ?? null;
      const dexVolumeUsd: number | null = rawComponents?.dexVolumeUsd ?? null;
      const liquidityUsd: number | null = rawComponents?.liquidityUsd ?? null;

      return {
        ...n,
        latestScore: latestScore ? { ...latestScore, components: normalizedComponents } : null,
        dataCoverage,
        missingComponents,
        lastUpdatedAt: latestScore?.created_at ?? null,
        latestFlag,
        topTokens,
        history,
        momentum,
        globalVsSolana,
        dexVolumeUsd,
        liquidityUsd,
      };
    })
  );

  leaderboard.sort((a, b) => (b.latestScore?.score ?? 0) - (a.latestScore?.score ?? 0));

  // Market Overview strip — every number here is a direct aggregate of the
  // same per-narrative data above, never a separately-invented figure.
  const uniqueCuratedTokenCount = new Set(curatedData.narratives.flatMap((n) => n.tokens.map((t) => t.coingecko_id))).size;
  const observedDexVolumeUsd = leaderboard.some((r) => r.dexVolumeUsd !== null)
    ? leaderboard.reduce((sum, r) => sum + (r.dexVolumeUsd ?? 0), 0)
    : null;
  const activeSignalsCount = leaderboard.filter((r) => r.latestFlag).length;
  const updateTimestamps = leaderboard.map((r) => r.lastUpdatedAt).filter((t): t is string => !!t);
  const lastSuccessfulUpdate = updateTimestamps.length > 0 ? updateTimestamps.sort().at(-1)! : null;

  const overview = {
    trackedNarrativesCount: leaderboard.length,
    solanaAssetsCount: uniqueCuratedTokenCount,
    observedDexVolumeUsd,
    activeSignalsCount,
    lastSuccessfulUpdate,
    solPrice: sol?.current_price ?? null,
    solChange24h: sol?.price_change_percentage_24h ?? null,
  };

  return NextResponse.json(
    { leaderboard, overview },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
      },
    }
  );
}
