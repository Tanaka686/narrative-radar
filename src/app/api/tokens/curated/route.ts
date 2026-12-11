import { NextResponse } from "next/server";
import { getCoinMarkets } from "@/lib/coingecko";
import curatedData from "@/data/curated-tokens.json";

export interface CuratedTokenRow {
  coingeckoId: string;
  symbol: string;
  name: string;
  image: string | null;
  narrativeSlug: string;
  narrativeLabel: string;
  price: number | null;
  change24h: number | null;
  change7d: number | null;
  marketCap: number | null;
  volume24h: number | null;
}

// Same reasoning as /api/narratives: this makes a live CoinGecko call on
// every request and is hit by every Token Explorer visitor, so it needs
// an edge cache to avoid public traffic burning CoinGecko quota 1:1.
export const revalidate = 120;

/**
 * Backs the Token Explorer's default sortable/filterable table — the
 * curated Solana universe this project actually classifies into
 * narratives (unlike free-text search, which is unrestricted but has no
 * narrative label to sort/filter by). One batched CoinGecko call for every
 * unique curated token, same pattern as /api/narratives.
 */
export async function GET() {
  const narrativeByToken = new Map<string, { slug: string; label: string }>();
  for (const n of curatedData.narratives) {
    for (const t of n.tokens) {
      // A token can appear in more than one narrative (e.g. RENDER in both
      // "AI" and "DePIN") — first mapping wins for this table; the
      // narrative detail pages still show it under every narrative it
      // actually belongs to.
      if (!narrativeByToken.has(t.coingecko_id)) {
        narrativeByToken.set(t.coingecko_id, { slug: n.slug, label: n.label });
      }
    }
  }

  const uniqueIds = [...narrativeByToken.keys()];
  let markets: Awaited<ReturnType<typeof getCoinMarkets>> = [];
  try {
    markets = await getCoinMarkets(uniqueIds);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }

  const rows: CuratedTokenRow[] = markets.map((m) => {
    const nar = narrativeByToken.get(m.id);
    return {
      coingeckoId: m.id,
      symbol: m.symbol,
      name: m.name,
      image: m.image ?? null,
      narrativeSlug: nar?.slug ?? "unknown",
      narrativeLabel: nar?.label ?? "Unclassified",
      price: m.current_price ?? null,
      change24h: m.price_change_percentage_24h ?? null,
      change7d: m.price_change_percentage_7d_in_currency ?? null,
      marketCap: m.market_cap ?? null,
      volume24h: m.total_volume ?? null,
    };
  });

  return NextResponse.json(
    { tokens: rows },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
      },
    }
  );
}
