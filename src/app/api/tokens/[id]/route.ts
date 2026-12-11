import { NextRequest, NextResponse } from "next/server";
import { getCoinFull, getTokenPools, resolveSolanaMint } from "@/lib/coingecko";

/**
 * Token detail: full CoinGecko market stats plus (if the token is on
 * Solana) real on-chain DEX data from GeckoTerminal — the same source used
 * for the Radar Score, so the numbers here are consistent with it.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let coin;
  try {
    coin = await getCoinFull(id);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }

  let onchain = null;
  const mint = await resolveSolanaMint(id);
  if (mint) {
    try {
      const pools = await getTokenPools(mint);
      if (pools.length) {
        const top = pools.reduce((best, p) =>
          Number(p.attributes.reserve_in_usd) > Number(best.attributes.reserve_in_usd) ? p : best
        );
        const tx = top.attributes.transactions?.h24;
        onchain = {
          mint,
          poolName: top.attributes.name,
          dexVolume24h: Number(top.attributes.volume_usd?.h24 ?? 0),
          liquidity: Number(top.attributes.reserve_in_usd ?? 0),
          buys24h: tx?.buys ?? 0,
          sells24h: tx?.sells ?? 0,
          poolUrl: `https://www.geckoterminal.com/solana/pools/${top.address}`,
        };
      }
    } catch {
      // on-chain lookup failing shouldn't break the rest of the detail page
    }
  }

  return NextResponse.json({ coin, onchain, solscanUrl: mint ? `https://solscan.io/token/${mint}` : null });
}
