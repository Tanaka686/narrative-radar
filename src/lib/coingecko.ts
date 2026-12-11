/**
 * Typed CoinGecko API client.
 *
 * Supports both key types CoinGecko issues:
 * - Demo (free tier): api.coingecko.com + "x-cg-demo-api-key" header
 * - Pro/Analyst (paid / hackathon tier): pro-api.coingecko.com + "x-cg-pro-api-key" header
 *
 * Set COINGECKO_API_KEY_TYPE to "pro" once the Tanaka_L2 account has a
 * Pro/Analyst key; defaults to "demo" since that's what's in use today.
 */

const PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const DEMO_BASE = "https://api.coingecko.com/api/v3";

function apiKey() {
  return process.env.COINGECKO_API_KEY || "";
}

function isPro() {
  return (process.env.COINGECKO_API_KEY_TYPE || "demo").toLowerCase() === "pro";
}

function baseUrl() {
  if (!apiKey()) return DEMO_BASE;
  return isPro() ? PRO_BASE : DEMO_BASE;
}

async function cgFetch<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const url = new URL(baseUrl() + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = { accept: "application/json" };
  if (apiKey()) headers[isPro() ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = apiKey();

  const res = await fetch(url.toString(), { headers, next: { revalidate: 0 } });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`CoinGecko ${res.status} ${path}: ${body.slice(0, 300)}`);
  }
  return res.json() as Promise<T>;
}

export interface CategoryMarketData {
  id: string;
  name: string;
  market_cap: number;
  market_cap_change_24h: number;
  volume_24h: number;
  top_3_coins: string[];
}

export async function getCategories(): Promise<CategoryMarketData[]> {
  return cgFetch<CategoryMarketData[]>("/coins/categories");
}

export interface CoinMarketData {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  total_volume: number;
  price_change_percentage_24h: number;
  price_change_percentage_7d_in_currency?: number;
  price_change_percentage_30d_in_currency?: number;
}

export async function getCoinMarkets(ids: string[]): Promise<CoinMarketData[]> {
  if (ids.length === 0) return [];
  return cgFetch<CoinMarketData[]>("/coins/markets", {
    vs_currency: "usd",
    ids: ids.join(","),
    price_change_percentage: "24h,7d,30d",
  });
}

/** Free-text coin search, used by the unrestricted Token Explorer. */
export interface SearchResultCoin {
  id: string;
  name: string;
  symbol: string;
  thumb: string;
}

export async function searchCoins(query: string): Promise<SearchResultCoin[]> {
  const data = await cgFetch<{ coins: SearchResultCoin[] }>("/search", { query });
  return data.coins;
}

export interface SolanaPool {
  id: string;
  attributes: {
    address: string;
    name: string;
    volume_usd: { h24: string };
    reserve_in_usd: string;
    transactions?: { h24?: { buys: number; sells: number } };
    price_change_percentage?: { h24?: string };
  };
}

/** Trending Solana pools, used as a cross-check / discovery source for on-chain momentum. */
export async function getSolanaTrendingPools(): Promise<SolanaPool[]> {
  const data = await cgFetch<{ data: SolanaPool[] }>(
    "/onchain/networks/solana/trending_pools"
  );
  return data.data;
}

/** On-chain data for a specific Solana token's pools (buy/sell counts, liquidity). */
export async function getTokenPools(tokenAddress: string): Promise<SolanaPool[]> {
  const data = await cgFetch<{ data: SolanaPool[] }>(
    `/onchain/networks/solana/tokens/${tokenAddress}/pools`
  );
  return data.data;
}

export interface CoinDetail {
  id: string;
  platforms: Record<string, string>;
}

/** Resolves a CoinGecko coin's on-chain contract addresses (used to find its Solana mint). */
export async function getCoinDetail(id: string): Promise<CoinDetail> {
  const data = await cgFetch<{ id: string; platforms?: Record<string, string> }>(`/coins/${id}`, {
    localization: "false",
    tickers: "false",
    market_data: "false",
    community_data: "false",
    developer_data: "false",
  });
  return { id: data.id, platforms: data.platforms ?? {} };
}

// Shared cache for Solana mint-address resolution, reused by both the cron
// ingestion job and the on-demand token detail API.
const mintCache = new Map<string, string | null>();

export async function resolveSolanaMint(coingeckoId: string): Promise<string | null> {
  if (mintCache.has(coingeckoId)) return mintCache.get(coingeckoId)!;
  try {
    const detail = await getCoinDetail(coingeckoId);
    const mint = detail.platforms["solana"] || null;
    mintCache.set(coingeckoId, mint);
    return mint;
  } catch {
    mintCache.set(coingeckoId, null);
    return null;
  }
}

export interface CoinFullDetail {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  homepage: string | null;
  twitter: string | null;
  github: string | null;
  price: number | null;
  marketCapRank: number | null;
  marketCap: number | null;
  fdv: number | null;
  volume24h: number | null;
  high24h: number | null;
  low24h: number | null;
  change24h: number | null;
  change7d: number | null;
  change30d: number | null;
  circulatingSupply: number | null;
  totalSupply: number | null;
  maxSupply: number | null;
  ath: number | null;
  athChangePercent: number | null;
  athDate: string | null;
  atl: number | null;
  atlChangePercent: number | null;
  atlDate: string | null;
}

/** Full token detail (price, market stats, supply, links) for the token detail page. */
interface RawCoinGeckoDetail {
  id: string;
  symbol: string;
  name: string;
  image?: { large?: string; small?: string };
  market_cap_rank?: number | null;
  links?: {
    homepage?: string[];
    twitter_screen_name?: string;
    repos_url?: { github?: string[] };
  };
  market_data?: {
    current_price?: Record<string, number>;
    market_cap?: Record<string, number>;
    fully_diluted_valuation?: Record<string, number>;
    total_volume?: Record<string, number>;
    high_24h?: Record<string, number>;
    low_24h?: Record<string, number>;
    price_change_percentage_24h?: number;
    price_change_percentage_7d?: number;
    price_change_percentage_30d?: number;
    circulating_supply?: number;
    total_supply?: number | null;
    max_supply?: number | null;
    ath?: Record<string, number>;
    ath_change_percentage?: Record<string, number>;
    ath_date?: Record<string, string>;
    atl?: Record<string, number>;
    atl_change_percentage?: Record<string, number>;
    atl_date?: Record<string, string>;
  };
}

export async function getCoinFull(id: string): Promise<CoinFullDetail> {
  const data = await cgFetch<RawCoinGeckoDetail>(`/coins/${id}`, {
    localization: "false",
    tickers: "false",
    market_data: "true",
    community_data: "false",
    developer_data: "false",
    sparkline: "false",
  });
  const md = data.market_data ?? {};
  const pick = (obj: Record<string, number> | undefined) => (obj ? obj["usd"] ?? null : null);
  return {
    id: data.id,
    symbol: data.symbol,
    name: data.name,
    image: data.image?.large ?? data.image?.small ?? null,
    homepage: data.links?.homepage?.[0] || null,
    twitter: data.links?.twitter_screen_name || null,
    github: data.links?.repos_url?.github?.[0] || null,
    price: pick(md.current_price),
    marketCapRank: data.market_cap_rank ?? null,
    marketCap: pick(md.market_cap),
    fdv: pick(md.fully_diluted_valuation),
    volume24h: pick(md.total_volume),
    high24h: pick(md.high_24h),
    low24h: pick(md.low_24h),
    change24h: md.price_change_percentage_24h ?? null,
    change7d: md.price_change_percentage_7d ?? null,
    change30d: md.price_change_percentage_30d ?? null,
    circulatingSupply: md.circulating_supply ?? null,
    totalSupply: md.total_supply ?? null,
    maxSupply: md.max_supply ?? null,
    ath: pick(md.ath),
    athChangePercent: pick(md.ath_change_percentage),
    athDate: md.ath_date?.usd ?? null,
    atl: pick(md.atl),
    atlChangePercent: pick(md.atl_change_percentage),
    atlDate: md.atl_date?.usd ?? null,
  };
}

interface RawOnchainTokenAttributes {
  address: string;
  name: string;
  symbol: string;
  image_url?: string;
  coingecko_coin_id?: string | null;
  price_usd?: string;
  fdv_usd?: string;
  market_cap_usd?: string | null;
  total_reserve_in_usd?: string;
  volume_usd?: { h24?: string };
  total_supply?: string;
  decimals?: number;
}

export interface OnchainTokenInfo {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  coingeckoCoinId: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  totalReserveUsd: number | null;
  volume24hUsd: number | null;
  totalSupply: number | null;
  decimals: number | null;
}

/**
 * Looks up a Solana token directly by its mint address via GeckoTerminal's
 * on-chain indexer — works for any token with on-chain liquidity, including
 * meme coins CoinGecko's main coin list doesn't track.
 */
export async function getOnchainToken(address: string): Promise<OnchainTokenInfo> {
  const data = await cgFetch<{ data: { attributes: RawOnchainTokenAttributes } }>(
    `/onchain/networks/solana/tokens/${address}`
  );
  const a = data.data.attributes;
  return {
    address: a.address,
    name: a.name,
    symbol: a.symbol,
    imageUrl: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
    coingeckoCoinId: a.coingecko_coin_id ?? null,
    priceUsd: a.price_usd ? Number(a.price_usd) : null,
    fdvUsd: a.fdv_usd ? Number(a.fdv_usd) : null,
    marketCapUsd: a.market_cap_usd ? Number(a.market_cap_usd) : null,
    totalReserveUsd: a.total_reserve_in_usd ? Number(a.total_reserve_in_usd) : null,
    volume24hUsd: a.volume_usd?.h24 ? Number(a.volume_usd.h24) : null,
    totalSupply: a.total_supply ? Number(a.total_supply) : null,
    decimals: a.decimals ?? null,
  };
}
