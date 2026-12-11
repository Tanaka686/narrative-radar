import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCoinMarkets } from "@/lib/coingecko";
import curatedData from "@/data/curated-tokens.json";

/**
 * Narrative detail: latest score/divergence from Supabase, plus the
 * narrative's curated tokens enriched with live market data, sorted by
 * 24h momentum (biggest movers first) so the most "interesting" tokens
 * surface at the top.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const curated = curatedData.narratives.find((n) => n.slug === slug);
  if (!curated) {
    return NextResponse.json({ error: "Narrative not found" }, { status: 404 });
  }

  const supabase = supabaseServer();

  const { data: narrativeRow } = await supabase.from("narratives").select("*").eq("slug", slug).maybeSingle();

  let latestScore = null;
  let latestFlag = null;
  if (narrativeRow) {
    const { data: scoreRow } = await supabase
      .from("scores")
      .select("*")
      .eq("narrative_id", narrativeRow.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    latestScore = scoreRow;

    const { data: flagRow } = await supabase
      .from("divergence_flags")
      .select("*")
      .eq("narrative_id", narrativeRow.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    latestFlag = flagRow;
  }

  const tokenIds = curated.tokens.map((t) => t.coingecko_id);
  const markets = await getCoinMarkets(tokenIds);

  const tokens = curated.tokens
    .map((t) => {
      const m = markets.find((mkt) => mkt.id === t.coingecko_id);
      return {
        coingecko_id: t.coingecko_id,
        symbol: t.symbol,
        name: m?.name ?? t.symbol,
        image: m?.image ?? null,
        price: m?.current_price ?? null,
        change24h: m?.price_change_percentage_24h ?? null,
        change7d: m?.price_change_percentage_7d_in_currency ?? null,
        volume: m?.total_volume ?? null,
        marketCap: m?.market_cap ?? null,
      };
    })
    // Sorted by 24h momentum descending — the tokens worth paying attention
    // to right now surface first. Tokens with no market data sink to the end.
    .sort((a, b) => (b.change24h ?? -Infinity) - (a.change24h ?? -Infinity));

  return NextResponse.json({
    slug: curated.slug,
    label: curated.label,
    latestScore,
    latestFlag,
    tokens,
  });
}
