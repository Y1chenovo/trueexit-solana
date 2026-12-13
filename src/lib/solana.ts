import crypto from "crypto";
import type {
  JupiterLiveQuote,
  MintSecurityFlags,
  NetworkCluster,
  TokenHoldingRaw,
} from "./types";

export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111112";
const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SOL_DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.sol$/i;

function setBoundedCache<K, V>(
  map: Map<K, V>,
  key: K,
  value: V,
  maxSize = 500
): void {
  if (!map.has(key) && map.size >= maxSize) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

export function isValidSolanaAddress(address: string): boolean {
  const trimmed = address.trim();
  if (!BASE58_REGEX.test(trimmed)) return false;
  try {
    return b58Decode(trimmed).length === 32;
  } catch {
    return false;
  }
}

export function isSolDomain(input: string): boolean {
  return SOL_DOMAIN_REGEX.test(input.trim());
}

// Pure zero-dependency Ed25519 off-curve PDA derivation for on-chain Solana Name Service (.sol)
const B58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ED25519_P = (1n << 255n) - 19n;

function b58Decode(str: string): Buffer {
  let num = 0n;
  for (const ch of str) {
    const idx = B58_ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error("Invalid Base58 character");
    num = num * 58n + BigInt(idx);
  }
  const bytes: number[] = [];
  while (num > 0n) {
    bytes.push(Number(num & 0xffn));
    num >>= 8n;
  }
  for (const ch of str) {
    if (ch === "1") bytes.push(0);
    else break;
  }
  return Buffer.from(bytes.reverse());
}

function b58Encode(buf: Buffer | Uint8Array): string {
  let num = 0n;
  for (const b of buf) num = (num << 8n) + BigInt(b);
  let out = "";
  while (num > 0n) {
    out = B58_ALPHABET[Number(num % 58n)] + out;
    num /= 58n;
  }
  for (const b of buf) {
    if (b === 0) out = "1" + out;
    else break;
  }
  return out;
}

function edMod(a: bigint): bigint {
  return ((a % ED25519_P) + ED25519_P) % ED25519_P;
}

function edModPow(base: bigint, exp: bigint): bigint {
  let res = 1n;
  let b = edMod(base);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = edMod(res * b);
    b = edMod(b * b);
    e >>= 1n;
  }
  return res;
}

const ED25519_D = edMod(-121665n * edModPow(121666n, ED25519_P - 2n));

function isOnEd25519Curve(bytes: Buffer): boolean {
  let y = 0n;
  for (let i = 0; i < 32; i++) y |= BigInt(bytes[i]) << BigInt(8 * i);
  const sign = (y >> 255n) & 1n;
  y &= (1n << 255n) - 1n;
  if (y >= ED25519_P) return false;
  const y2 = edMod(y * y);
  const u = edMod(y2 - 1n);
  const v = edMod(ED25519_D * y2 + 1n);
  if (u === 0n) return sign === 0n;
  const v3 = edMod(v * v * v);
  const v7 = edMod(v3 * v3 * v);
  const x = edMod(u * v3 * edModPow(edMod(u * v7), (ED25519_P - 5n) / 8n));
  const vx2 = edMod(v * x * x);
  return vx2 === u || vx2 === edMod(-u);
}

function derivePdaBase58(seeds: Buffer[], programIdBytes: Buffer): string {
  const marker = Buffer.from("ProgramDerivedAddress");
  for (let nonce = 255; nonce >= 0; nonce--) {
    const h = crypto.createHash("sha256");
    for (const s of seeds) h.update(s);
    h.update(Buffer.from([nonce]));
    h.update(programIdBytes);
    h.update(marker);
    const digest = h.digest();
    if (!isOnEd25519Curve(digest)) {
      return b58Encode(digest);
    }
  }
  throw new Error("Unable to derive SNS PDA");
}

const SNS_NAME_PROGRAM = b58Decode(
  "namesLPneVptA9Z5rqUDD9tMTWEJwofgaYwp8cawRkX"
);
const SNS_SOL_TLD = b58Decode("58PwtjSDuFHuUkYjH9BYnnQKHfwo9reZhC2zMJv9JPkx");
const snsCache = new Map<string, { expiresAt: number; owner: string | null }>();

/**
 * Resolves a `.sol` Solana Name Service domain directly on-chain via PDA derivation + RPC getAccountInfo.
 */
export async function resolveSolDomainOnChain(
  rawDomain: string
): Promise<string | null> {
  const clean = rawDomain.trim().toLowerCase().replace(/\.sol$/, "");
  if (!clean) return null;
  const cached = snsCache.get(clean);
  if (cached && Date.now() < cached.expiresAt) return cached.owner;

  try {
    const hashed = crypto
      .createHash("sha256")
      .update("SPL Name Service" + clean)
      .digest();
    const pda = derivePdaBase58(
      [hashed, Buffer.alloc(32), SNS_SOL_TLD],
      SNS_NAME_PROGRAM
    );
    const { result } = await rpcCall<{
      value: { data?: [string, string] } | null;
    }>("mainnet-beta", "getAccountInfo", [pda, { encoding: "base64" }]);

    const b64 = result?.value?.data?.[0];
    if (!b64) {
      setBoundedCache(snsCache, clean, {
        expiresAt: Date.now() + 60_000,
        owner: null,
      });
      return null;
    }
    const raw = Buffer.from(b64, "base64");
    if (raw.length < 64) return null;
    const owner = b58Encode(raw.subarray(32, 64));
    const valid = isValidSolanaAddress(owner) ? owner : null;
    setBoundedCache(snsCache, clean, {
      expiresAt: Date.now() + 300_000,
      owner: valid,
    });
    return valid;
  } catch {
    return null;
  }
}

export const WELL_KNOWN_TOKENS: Record<
  string,
  { symbol: string; name: string; imageUrl?: string }
> = {
  [NATIVE_SOL_MINT]: {
    symbol: "SOL",
    name: "Solana",
    imageUrl:
      "https://assets.coingecko.com/coins/images/4128/standard/solana.png",
  },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    symbol: "USDC",
    name: "USD Coin",
    imageUrl:
      "https://assets.coingecko.com/coins/images/6319/standard/usdc.png",
  },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: {
    symbol: "USDT",
    name: "Tether USD",
    imageUrl:
      "https://assets.coingecko.com/coins/images/325/standard/Tether.png",
  },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: {
    symbol: "JUP",
    name: "Jupiter",
  },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: {
    symbol: "BONK",
    name: "Bonk",
  },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: {
    symbol: "WIF",
    name: "dogwifhat",
  },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: {
    symbol: "mSOL",
    name: "Marinade Staked SOL",
  },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: {
    symbol: "JitoSOL",
    name: "Jito Staked SOL",
  },
  "27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4": {
    symbol: "JLP",
    name: "Jupiter Perps LP",
  },
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R": {
    symbol: "RAY",
    name: "Raydium",
  },
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: {
    symbol: "ORCA",
    name: "Orca",
  },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: {
    symbol: "PYTH",
    name: "Pyth Network",
  },
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: {
    symbol: "JTO",
    name: "Jito",
  },
  "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN": {
    symbol: "TRUMP",
    name: "OFFICIAL TRUMP",
  },
};

function getRpcUrls(cluster: NetworkCluster): string[] {
  if (cluster === "devnet") {
    return [
      process.env.SOLANA_DEVNET_RPC_URL || "https://api.devnet.solana.com",
      "https://api.devnet.solana.com",
    ];
  }
  const configured = process.env.SOLANA_RPC_URL;
  const list = [
    ...(configured ? [configured] : []),
    "https://api.mainnet-beta.solana.com",
    "https://solana-rpc.publicnode.com",
  ];
  return Array.from(new Set(list));
}

interface RpcResponse<T> {
  result?: T;
  error?: { code: number; message: string };
}

async function rpcCall<T>(
  cluster: NetworkCluster,
  method: string,
  params: unknown[]
): Promise<{ result: T; endpoint: string }> {
  const endpoints = getRpcUrls(cluster);
  let lastError: Error | null = null;

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 11_000);
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params,
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timer);

      if (!res.ok) {
        lastError = new Error(`RPC ${endpoint} HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as RpcResponse<T>;
      if (data.error) {
        lastError = new Error(`RPC error: ${data.error.message}`);
        continue;
      }
      if (data.result === undefined) {
        lastError = new Error(`RPC empty result from ${endpoint}`);
        continue;
      }
      return { result: data.result, endpoint };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError || new Error("All Solana RPC endpoints failed");
}

interface ParsedTokenAccountItem {
  account: {
    data: {
      parsed?: {
        info?: {
          mint?: string;
          tokenAmount?: {
            uiAmount?: number | null;
            uiAmountString?: string;
            decimals?: number;
          };
        };
      };
    };
  };
}

const walletCache = new Map<
  string,
  {
    expiresAt: number;
    data: {
      solBalance: number;
      holdings: TokenHoldingRaw[];
      rpcNotice: string | null;
    };
  }
>();

export async function fetchWalletHoldings(
  address: string,
  cluster: NetworkCluster = "mainnet-beta"
): Promise<{
  solBalance: number;
  holdings: TokenHoldingRaw[];
  rpcNotice: string | null;
}> {
  const cacheKey = `${cluster}:${address}`;
  const cached = walletCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const [balanceRes, splRes, token2022Res] = await Promise.allSettled([
    rpcCall<{ value: number }>(cluster, "getBalance", [address]),
    rpcCall<{ value: ParsedTokenAccountItem[] }>(
      cluster,
      "getTokenAccountsByOwner",
      [
        address,
        { programId: SPL_TOKEN_PROGRAM_ID },
        { encoding: "jsonParsed" },
      ]
    ),
    rpcCall<{ value: ParsedTokenAccountItem[] }>(
      cluster,
      "getTokenAccountsByOwner",
      [
        address,
        { programId: TOKEN_2022_PROGRAM_ID },
        { encoding: "jsonParsed" },
      ]
    ),
  ]);

  if (balanceRes.status === "rejected" && splRes.status === "rejected") {
    throw new Error(
      `Unable to read Solana wallet on ${cluster}. Public RPC may be rate-limited; try again or set SOLANA_RPC_URL.`
    );
  }

  const notices: string[] = [];
  if (balanceRes.status !== "fulfilled") {
    notices.push("Native SOL balance query hit public RPC rate limit.");
  }
  const solLamports =
    balanceRes.status === "fulfilled" ? balanceRes.value.result.value : 0;
  const solBalance = solLamports / 1e9;

  // Aggregate duplicate token accounts by mint
  const byMint = new Map<string, TokenHoldingRaw>();

  if (solBalance > 0.00001) {
    byMint.set(NATIVE_SOL_MINT, {
      mint: NATIVE_SOL_MINT,
      amount: solBalance,
      decimals: 9,
      program: "native",
    });
  }

  const ingest = (
    settled: PromiseSettledResult<{
      result: { value: ParsedTokenAccountItem[] };
      endpoint: string;
    }>,
    program: "spl-token" | "token-2022"
  ) => {
    if (settled.status !== "fulfilled") {
      notices.push(
        program === "token-2022"
          ? "Token-2022 accounts query hit public RPC rate limit."
          : "SPL token accounts query hit public RPC rate limit."
      );
      return;
    }
    for (const item of settled.value.result.value || []) {
      const info = item.account?.data?.parsed?.info;
      const mint = info?.mint;
      const decimals = info?.tokenAmount?.decimals ?? 0;
      const uiAmount =
        info?.tokenAmount?.uiAmount ??
        (info?.tokenAmount?.uiAmountString
          ? Number(info.tokenAmount.uiAmountString)
          : 0);

      if (!mint || !Number.isFinite(uiAmount) || uiAmount <= 0) continue;
      // Skip likely NFTs (0 decimals and amount === 1)
      if (decimals === 0 && uiAmount === 1) continue;

      const existing = byMint.get(mint);
      if (existing) {
        existing.amount += uiAmount;
      } else {
        byMint.set(mint, {
          mint,
          amount: uiAmount,
          decimals,
          program,
        });
      }
    }
  };

  ingest(splRes, "spl-token");
  ingest(token2022Res, "token-2022");

  const rpcNotice = notices.length > 0 ? notices.join(" ") : null;

  const result = {
    solBalance,
    holdings: Array.from(byMint.values()),
    rpcNotice,
  };

  // Cache clean reads for 60s (partial rate-limited reads only 12s)
  setBoundedCache(walletCache, cacheKey, {
    expiresAt: Date.now() + (rpcNotice ? 12_000 : 60_000),
    data: result,
  });

  return result;
}

const mintSecurityCache = new Map<
  string,
  { expiresAt: number; flags: MintSecurityFlags }
>();

/**
 * Batch-checks live Solana onchain Mint Authority & Freeze Authority via getMultipleAccounts.
 * Lets everyday users immediately spot tokens where creators can mint infinite supply or freeze wallets.
 */
export async function fetchMintAuthorities(
  mints: string[],
  cluster: NetworkCluster = "mainnet-beta"
): Promise<Map<string, MintSecurityFlags>> {
  const result = new Map<string, MintSecurityFlags>();
  const toQuery: string[] = [];

  for (const mint of Array.from(new Set(mints))) {
    if (mint === NATIVE_SOL_MINT) {
      result.set(mint, {
        mintAuthorityEnabled: false,
        freezeAuthorityEnabled: false,
        decimals: 9,
      });
      continue;
    }
    const cached = mintSecurityCache.get(`${cluster}:${mint}`);
    if (cached && Date.now() < cached.expiresAt) {
      result.set(mint, cached.flags);
    } else {
      toQuery.push(mint);
    }
  }

  if (toQuery.length === 0) return result;

  for (let i = 0; i < toQuery.length; i += 100) {
    const batch = toQuery.slice(i, i + 100);
    try {
      const { result: rpcRes } = await rpcCall<{
        value: Array<{
          owner?: string;
          data?: {
            parsed?: {
              info?: {
                mintAuthority?: string | null;
                freezeAuthority?: string | null;
                decimals?: number;
              };
            };
          };
        } | null>;
      }>(cluster, "getMultipleAccounts", [batch, { encoding: "jsonParsed" }]);

      batch.forEach((mint, idx) => {
        const acct = rpcRes.value?.[idx];
        const info = acct?.data?.parsed?.info;
        const flags: MintSecurityFlags = info
          ? {
              mintAuthorityEnabled: Boolean(info.mintAuthority),
              freezeAuthorityEnabled: Boolean(info.freezeAuthority),
              decimals:
                typeof info.decimals === "number" ? info.decimals : undefined,
              isToken2022: acct?.owner === TOKEN_2022_PROGRAM_ID,
            }
          : {
              mintAuthorityEnabled: null,
              freezeAuthorityEnabled: null,
            };
        result.set(mint, flags);
        setBoundedCache(mintSecurityCache, `${cluster}:${mint}`, {
          expiresAt: Date.now() + 300_000,
          flags,
        });
      });
    } catch {
      for (const mint of batch) {
        if (!result.has(mint)) {
          result.set(mint, {
            mintAuthorityEnabled: null,
            freezeAuthorityEnabled: null,
          });
        }
      }
    }
  }

  return result;
}

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const jupCache = new Map<
  string,
  { expiresAt: number; quote: JupiterLiveQuote | null }
>();

const U64_MAX = 18_446_744_073_709_551_615n;

export function toBaseUnitsBigInt(
  uiAmount: number,
  decimals: number
): bigint | null {
  if (
    !Number.isFinite(uiAmount) ||
    uiAmount <= 0 ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 12
  ) {
    return null;
  }
  const fixed = uiAmount.toLocaleString("en-US", {
    useGrouping: false,
    maximumFractionDigits: decimals,
  });
  if (/[eE]/.test(fixed)) return null;
  const [intPartRaw, fracPartRaw = ""] = fixed.split(".");
  const intPart = intPartRaw.replace(/[^0-9]/g, "") || "0";
  const fracPart = fracPartRaw.replace(/[^0-9]/g, "");
  const padded = fracPart.slice(0, decimals).padEnd(decimals, "0");
  try {
    const raw = BigInt(`${intPart}${padded}`);
    return raw > 0n && raw <= U64_MAX ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Fetches a live executable swap quote from Jupiter Aggregator (token -> USDC)
 * so users can cross-check TrueExit's AMM pool simulation against real Solana DEX routing.
 */
export async function fetchJupiterSellQuoteUsd(
  mint: string,
  uiAmount: number,
  decimals: number
): Promise<JupiterLiveQuote | null> {
  if (!mint || mint === USDC_MINT || uiAmount <= 0 || decimals < 0 || decimals > 12) {
    return null;
  }

  const rawBig = toBaseUnitsBigInt(uiAmount, decimals);
  if (!rawBig) return null;

  const rawAmountStr = rawBig.toString();
  const cacheKey = `${mint}:${rawAmountStr.slice(0, 6)}:${rawAmountStr.length}`;
  const cached = jupCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.quote;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_500);
  try {
    const url = `https://lite-api.jup.ag/swap/v1/quote?inputMint=${encodeURIComponent(
      mint
    )}&outputMint=${USDC_MINT}&amount=${rawAmountStr}&slippageBps=100`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      setBoundedCache(jupCache, cacheKey, {
        expiresAt: Date.now() + 25_000,
        quote: null,
      });
      return null;
    }

    const data = (await res.json()) as {
      outAmount?: string;
      priceImpactPct?: string | number;
      routePlan?: unknown[];
    };
    const outUsdc = Number(data.outAmount || 0) / 1e6;
    if (!Number.isFinite(outUsdc) || outUsdc <= 0) {
      setBoundedCache(jupCache, cacheKey, {
        expiresAt: Date.now() + 25_000,
        quote: null,
      });
      return null;
    }
    const rawImpact = Number(data.priceImpactPct);
    const quote: JupiterLiveQuote = {
      outUsdc: Math.round(outUsdc * 100) / 100,
      priceImpactPct: Number.isFinite(rawImpact)
        ? Math.round(Math.abs(rawImpact) * 10000) / 100
        : null,
      routeSteps: Array.isArray(data.routePlan) ? data.routePlan.length : 1,
    };
    setBoundedCache(jupCache, cacheKey, {
      expiresAt: Date.now() + 30_000,
      quote,
    });
    return quote;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
