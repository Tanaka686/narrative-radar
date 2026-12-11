/**
 * Minimal public Solana RPC client — used only to read on-chain token
 * holder distribution. No API key: hits the public mainnet-beta RPC
 * endpoint, which is rate-limited but workable for an on-demand,
 * single-token lookup (not called in bulk/cron).
 *
 * Solana's own RPC only exposes the top 20 accounts by balance
 * (`getTokenLargestAccounts`) — there is no public, keyless way to get a
 * true top-100 list, and no wallet labeling ("smart money" tagging) at all.
 * A paid indexer (Helius / Solscan Pro / Birdeye / Nansen) would be needed
 * for either of those; this project doesn't have a key for one yet.
 */

const RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    next: { revalidate: 0 },
  });
  if (!res.ok) throw new Error(`Solana RPC ${res.status} ${method}`);
  const json = await res.json();
  if (json.error) throw new Error(`Solana RPC ${method}: ${json.error.message}`);
  return json.result as T;
}

interface BatchRpcResult {
  id: number;
  result?: { value?: { data?: { parsed?: { info?: { owner?: string } } } } };
}

export interface TokenHolder {
  owner: string;
  tokenAccount: string;
  uiAmount: number;
  pctOfSupply: number | null;
}

/** Top (up to 20) holders by balance for a Solana SPL token mint. */
export async function getTopHolders(mint: string): Promise<TokenHolder[]> {
  const [supply, largest] = await Promise.all([
    rpcCall<{ value: { amount: string; decimals: number } }>("getTokenSupply", [mint]),
    rpcCall<{ value: { address: string; amount: string }[] }>("getTokenLargestAccounts", [mint]),
  ]);

  const accounts = largest.value;
  if (!accounts.length) return [];

  const decimals = supply.value.decimals;
  const totalSupply = Number(supply.value.amount);

  // Resolve each token account's owning wallet in one batched RPC call.
  const batchBody = accounts.map((a, i) => ({
    jsonrpc: "2.0",
    id: i,
    method: "getAccountInfo",
    params: [a.address, { encoding: "jsonParsed" }],
  }));
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(batchBody),
    next: { revalidate: 0 },
  });
  const batchResults: BatchRpcResult[] = res.ok ? await res.json() : [];

  return accounts.map((a, i) => {
    const owner = batchResults.find((b) => b.id === i)?.result?.value?.data?.parsed?.info?.owner ?? a.address;
    const rawAmount = Number(a.amount);
    return {
      owner,
      tokenAccount: a.address,
      uiAmount: rawAmount / 10 ** decimals,
      pctOfSupply: totalSupply > 0 ? (rawAmount / totalSupply) * 100 : null,
    };
  });
}
