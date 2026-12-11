import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCoinMarkets } from "@/lib/coingecko";
import curatedData from "@/data/curated-tokens.json";

/** Narrative Leaderboard: all narratives + their latest score + divergence flag + top 3 tokens to watch. */
export async function GET() {
  const supabase = supabaseServer();

  const { data: narratives, error } = await supabase.from("narratives").select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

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

      // Score trend: recent history for the summary line chart. Ordered
      // oldest-first so the frontend can plot it left-to-right as-is.
      const { data: historyRows } = await supabase
        .from("scores")
        .select("score, created_at")
        .eq("narrative_id", n.id)
        .order("created_at", { ascending: false })
        .limit(60);
      const history = (historyRows ?? []).slice().reverse();

      // Top 3 "tokens to watch" — biggest 24h movers in this narrative's
      // curated list, shown inline on the leaderboard card so you don't
      // have to click through to see what's driving the score.
      let topTokens: { coingeckoId: string; symbol: string; image: string | null; change24h: number | null }[] = [];
      const curated = curatedData.narratives.find((c) => c.slug === n.slug);
      if (curated) {
        try {
          const markets = await getCoinMarkets(curated.tokens.map((t) => t.coingecko_id));
          topTokens = curated.tokens
            .map((t) => {
              const m = markets.find((mkt) => mkt.id === t.coingecko_id);
              return {
                coingeckoId: t.coingecko_id,
                symbol: t.symbol,
                image: m?.image ?? null,
                change24h: m?.price_change_percentage_24h ?? null,
              };
            })
            .sort((a, b) => (b.change24h ?? -Infinity) - (a.change24h ?? -Infinity))
            .slice(0, 3);
        } catch {
          topTokens = [];
        }
      }

      return { ...n, latestScore, latestFlag, topTokens, history };
    })
  );

  leaderboard.sort((a, b) => (b.latestScore?.score ?? 0) - (a.latestScore?.score ?? 0));

  return NextResponse.json({ leaderboard });
}
