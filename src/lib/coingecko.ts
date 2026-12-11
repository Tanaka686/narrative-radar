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
  address: string;
  attributes: {
    name: string;
    volume_usd: { h24: string };
    reserve_in_usd: string;
    transactions?: { h24?: { buys: number; sells: number } };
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
