import { NextRequest, NextResponse } from "next/server";
import { searchCoins, getCoinMarkets } from "@/lib/coingecko";


/**
 * Token Explorer — unrestricted free-text search over any token CoinGecko
 * tracks. Not limited to the curated narrative list; results here are never
 * auto-added to curated-tokens.json.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ results: [] });

  const found = await searchCoins(q);
  const top = found.slice(0, 10);
  const markets = await getCoinMarkets(top.map((c) => c.id));

  const results = top.map((c) => ({
    ...c,
    market: markets.find((m) => m.id === c.id) ?? null,
  }));

  return NextResponse.json({ results });
}
