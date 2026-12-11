/**
 * Solana RPC client — used only to read on-chain token holder
 * distribution (`getTokenLargestAccounts`, top 20 by balance).
 *
 * As of testing this project, every keyless public Solana RPC (the
 * official api.mainnet-beta.solana.com included) now rejects this method
 * with a 403 — it's considered a "heavy" call and is gated behind an API
 * key everywhere. Set HELIUS_API_KEY (Helius has a free tier, no credit
 * card) to enable this feature; without it, holder lookups simply return
 * null and the rest of the token detail page still works.
 *
 * Even with a key, this only gets the top 20 accounts by raw balance —
 * there's no keyless/free way to get a true top-100, and no wallet
 * labeling ("smart money" tagging) at all. That needs a paid indexer
 * (Birdeye / Nansen / Arkham).
 */

const RPC_URL = process.env.HELIUS_API_KEY
  ? `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}`
  : process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

const HAS_RPC_KEY = Boolean(process.env.HELIUS_API_KEY || process.env.SOLANA_RPC_URL);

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

/**
 * Top (up to 20) holders by balance for a Solana SPL token mint. Returns
 * null (not an empty array) specifically when no RPC key is configured,
 * so the UI can tell "not set up yet" apart from "token has no holders".
 */
export async function getTopHolders(mint: string): Promise<TokenHolder[] | null> {
  if (!HAS_RPC_KEY) return null;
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
