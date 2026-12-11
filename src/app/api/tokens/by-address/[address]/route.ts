import { NextRequest, NextResponse } from "next/server";
import { getOnchainToken, getTokenPools, getCoinFull } from "@/lib/coingecko";
import { getTopHolders } from "@/lib/solana";

/**
 * Token detail by raw Solana mint address — works for ANY token with an
 * on-chain liquidity pool indexed by GeckoTerminal, including meme coins
 * CoinGecko's main coin list doesn't track. If GeckoTerminal happens to
 * know the token's CoinGecko coin id, we enrich with full CoinGecko stats
 * (ATH/ATL, links, etc.); otherwise the response is on-chain data only.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;

  let onchainInfo;
  try {
    onchainInfo = await getOnchainToken(address);
  } catch {
    return NextResponse.json(
      { error: "No on-chain data found for this address on Solana." },
      { status: 404 }
    );
  }

  let full = null;
  if (onchainInfo.coingeckoCoinId) {
    try {
      full = await getCoinFull(onchainInfo.coingeckoCoinId);
    } catch {
      full = null;
    }
  }

  let onchain = null;
  try {
    const pools = await getTokenPools(address);
    if (pools.length) {
      const top = pools.reduce((best, p) =>
        Number(p.attributes.reserve_in_usd) > Number(best.attributes.reserve_in_usd) ? p : best
      );
      const tx = top.attributes.transactions?.h24;
      onchain = {
        mint: address,
        poolName: top.attributes.name,
        dexVolume24h: Number(top.attributes.volume_usd?.h24 ?? 0),
        liquidity: Number(top.attributes.reserve_in_usd ?? 0),
        buys24h: tx?.buys ?? 0,
        sells24h: tx?.sells ?? 0,
        change24h: top.attributes.price_change_percentage?.h24
          ? Number(top.attributes.price_change_percentage.h24)
          : null,
        poolAddress: top.attributes.address,
        poolUrl: `https://www.geckoterminal.com/solana/pools/${top.attributes.address}`,
      };
    }
  } catch {
    // no pool data available
  }

  let holders = null;
  try {
    holders = await getTopHolders(address);
  } catch {
    holders = null;
  }

  const coin = {
    id: full?.id ?? onchainInfo.address,
    symbol: onchainInfo.symbol,
    name: onchainInfo.name,
    image: full?.image ?? onchainInfo.imageUrl,
    homepage: full?.homepage ?? null,
    twitter: full?.twitter ?? null,
    github: full?.github ?? null,
    price: full?.price ?? onchainInfo.priceUsd,
    marketCapRank: full?.marketCapRank ?? null,
    marketCap: full?.marketCap ?? onchainInfo.marketCapUsd,
    fdv: full?.fdv ?? onchainInfo.fdvUsd,
    volume24h: full?.volume24h ?? onchainInfo.volume24hUsd,
    high24h: full?.high24h ?? null,
    low24h: full?.low24h ?? null,
    change24h: full?.change24h ?? onchain?.change24h ?? null,
    change7d: full?.change7d ?? null,
    change30d: full?.change30d ?? null,
    circulatingSupply: full?.circulatingSupply ?? null,
    totalSupply: full?.totalSupply ?? onchainInfo.totalSupply,
    maxSupply: full?.maxSupply ?? null,
    ath: full?.ath ?? null,
    athChangePercent: full?.athChangePercent ?? null,
    athDate: full?.athDate ?? null,
    atl: full?.atl ?? null,
    atlChangePercent: full?.atlChangePercent ?? null,
    atlDate: full?.atlDate ?? null,
  };

  return NextResponse.json({
    coin,
    onchain,
    holders,
    solscanUrl: `https://solscan.io/token/${address}`,
    isOnchainOnly: !full,
  });
}
