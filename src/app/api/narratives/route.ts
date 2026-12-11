import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCoinMarkets } from "@/lib/coingecko";
import { computeMomentum } from "@/lib/scoring";
import curatedData from "@/data/curated-tokens.json";

/** Narrative Leaderboard: all narratives + their latest score + divergence flag + top 3 tokens to watch. */
export async function GET() {
  const supabase = supabaseServer();

  const { data: narratives, error } = await supabase.from("narratives").select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // One batched call for every unique curated token across every
  // narrative, instead of one call per narrative on every single page
  // load — this was a meaningful share of live-traffic CoinGecko usage.
  const uniqueTokenIds = [...new Set(curatedData.narratives.flatMap((n) => n.tokens.map((t) => t.coingecko_id)))];
  let marketsByToken = new Map<string, Awaited<ReturnType<typeof getCoinMarkets>>[number]>();
  try {
    const markets = await getCoinMarkets(uniqueTokenIds);
    marketsByToken = new Map(markets.map((m) => [m.id, m]));
  } catch {
    // leave empty — topTokens will just be omitted below rather than
    // blocking the whole leaderboard on a CoinGecko hiccup
  }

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
      };
    })
  );

  leaderboard.sort((a, b) => (b.latestScore?.score ?? 0) - (a.latestScore?.score ?? 0));

  return NextResponse.json({ leaderboard });
}
