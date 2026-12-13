import {
  computeMaxSafeExitUsd,
  computeSinglePoolExitUsd,
  classifyVerdict,
  inferDexFeeRate,
} from "./liquidity-math";
import { NATIVE_SOL_MINT, WELL_KNOWN_TOKENS } from "./solana";
import type {
  DataSourceTier,
  PoolSnapshot,
  TokenMetadataAndMarket,
  TokenSearchResult,
  TrendingPulseResponse,
  TrendingTokenStress,
} from "./types";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): void {
  if (memoryCache.size > 500) {
    // Evict oldest keys cleanly
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function getActiveDataSourceTier(): DataSourceTier {
  if (process.env.COINGECKO_PRO_API_KEY?.trim()) return "coingecko-pro";
  if (process.env.COINGECKO_DEMO_API_KEY?.trim()) return "coingecko-demo";
  return "geckoterminal-public";
}

function getOnchainRequestConfig(pathAfterNetworksSolana: string): {
  url: string;
  headers: Record<string, string>;
  tier: DataSourceTier;
} {
  const proKey = process.env.COINGECKO_PRO_API_KEY?.trim();
  const demoKey = process.env.COINGECKO_DEMO_API_KEY?.trim();

  if (proKey) {
    return {
      url: `https://pro-api.coingecko.com/api/v3/onchain/networks/solana${pathAfterNetworksSolana}`,
      headers: {
        Accept: "application/json",
        "x-cg-pro-api-key": proKey,
      },
      tier: "coingecko-pro",
    };
  }

  // GeckoTerminal v2 shares identical JSON:API schema with CoinGecko /onchain
  // and works out-of-the-box without a Pro key (or alongside Demo key for /simple/price)
  return {
    url: `https://api.geckoterminal.com/api/v2/networks/solana${pathAfterNetworksSolana}`,
    headers: {
      Accept: "application/json;version=20230302",
    },
    tier: demoKey ? "coingecko-demo" : "geckoterminal-public",
  };
}

async function fetchJsonWithRetry<T>(
  url: string,
  headers: Record<string, string>,
  fallbackUrl?: string
): Promise<T> {
  const attempt = async (targetUrl: string, hdrs: Record<string, string>) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(targetUrl, {
        headers: hdrs,
        signal: controller.signal,
        cache: "no-store",
      });
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 900));
        const retryController = new AbortController();
        const retryTimer = setTimeout(() => retryController.abort(), 10_000);
        try {
          const retry = await fetch(targetUrl, {
            headers: hdrs,
            signal: retryController.signal,
            cache: "no-store",
          });
          if (!retry.ok) throw new Error(`HTTP ${retry.status} on ${targetUrl}`);
          return (await retry.json()) as T;
        } finally {
          clearTimeout(retryTimer);
        }
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} on ${targetUrl}`);
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await attempt(url, headers);
  } catch (err) {
    if (fallbackUrl && fallbackUrl !== url) {
      return await attempt(fallbackUrl, {
        Accept: "application/json;version=20230302",
      });
    }
    throw err;
  }
}

export async function fetchSolPrice(): Promise<{
  priceUsd: number;
  change24hPct: number | null;
}> {
  const cacheKey = "sol:spot:price";
  const cached = getCached<{ priceUsd: number; change24hPct: number | null }>(
    cacheKey
  );
  if (cached) return cached;

  const proKey = process.env.COINGECKO_PRO_API_KEY?.trim();
  const demoKey = process.env.COINGECKO_DEMO_API_KEY?.trim();

  try {
    const url = proKey
      ? "https://pro-api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true"
      : "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true";
    const headers: Record<string, string> = { Accept: "application/json" };
    if (proKey) headers["x-cg-pro-api-key"] = proKey;
    else if (demoKey) headers["x-cg-demo-api-key"] = demoKey;

    const data = await fetchJsonWithRetry<{
      solana?: { usd?: number; usd_24h_change?: number };
    }>(url, headers);

    if (data.solana?.usd && data.solana.usd > 0) {
      const result = {
        priceUsd: data.solana.usd,
        change24hPct:
          typeof data.solana.usd_24h_change === "number"
            ? data.solana.usd_24h_change
            : null,
      };
      setCached(cacheKey, result, 45_000);
      return result;
    }
  } catch {
    // Fallback to GeckoTerminal WSOL token endpoint
  }

  try {
    const cfg = getOnchainRequestConfig(`/tokens/${NATIVE_SOL_MINT}`);
    const gt = await fetchJsonWithRetry<{
      data?: { attributes?: { price_usd?: string } };
    }>(cfg.url, cfg.headers);
    const p = Number(gt.data?.attributes?.price_usd || 0);
    if (p > 0) {
      const result = { priceUsd: p, change24hPct: null };
      setCached(cacheKey, result, 45_000);
      return result;
    }
  } catch {
    // ignore
  }

  return { priceUsd: 150, change24hPct: null };
}

interface RawPoolResource {
  id: string;
  type: "pool";
  attributes?: {
    address?: string;
    name?: string;
    reserve_in_usd?: string | number | null;
    volume_usd?: { h24?: string | number | null };
    base_token_price_usd?: string | number | null;
    price_change_percentage?: { h24?: string | number | null };
    pool_created_at?: string | null;
    transactions?: {
      h24?: { buys?: number; sells?: number };
    };
  };
  relationships?: {
    dex?: { data?: { id?: string } };
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
  };
}

interface RawTokenResource {
  id: string;
  type: "token";
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string | null;
    coingecko_coin_id?: string | null;
    price_usd?: string | number | null;
    fdv_usd?: string | number | null;
    market_cap_usd?: string | number | null;
    total_reserve_in_usd?: string | number | null;
    volume_usd?: { h24?: string | number | null };
  };
  relationships?: {
    top_pools?: { data?: Array<{ id: string; type: string }> };
  };
}

function parsePoolResource(pool: RawPoolResource): PoolSnapshot {
  const attr = pool.attributes || {};
  const reserveUsd = Number(attr.reserve_in_usd || 0);
  const volume24hUsd = Number(attr.volume_usd?.h24 || 0);
  const priceUsd = Number(attr.base_token_price_usd || 0);
  const rawChange = attr.price_change_percentage?.h24;
  const priceChange24hPct =
    rawChange !== undefined && rawChange !== null && rawChange !== ""
      ? Number(rawChange)
      : null;
  const dex = pool.relationships?.dex?.data?.id || "solana-dex";
  const name = attr.name || "Unknown Pool";
  const quoteSymbol = name.includes("/")
    ? name.split("/")[1].trim().split(" ")[0]
    : "SOL";
  const buys = attr.transactions?.h24?.buys ?? 0;
  const sells = attr.transactions?.h24?.sells ?? 0;

  const suspicionReasons: string[] = [];
  if (reserveUsd < 5_000) suspicionReasons.push("Low reserve (< $5K)");
  if (volume24hUsd === 0 && reserveUsd > 0)
    suspicionReasons.push("Zero 24h volume");
  if (buys > 15 && sells === 0)
    suspicionReasons.push("Buys with zero sells (possible sell restriction)");

  return {
    address: attr.address || pool.id.replace("solana_", ""),
    name,
    dex,
    reserveUsd: Number.isFinite(reserveUsd) ? reserveUsd : 0,
    volume24hUsd: Number.isFinite(volume24hUsd) ? volume24hUsd : 0,
    priceUsd: Number.isFinite(priceUsd) ? priceUsd : 0,
    priceChange24hPct:
      priceChange24hPct !== null && Number.isFinite(priceChange24hPct)
        ? priceChange24hPct
        : null,
    txns24hBuys: buys,
    txns24hSells: sells,
    createdAt: attr.pool_created_at || null,
    feeRate: inferDexFeeRate(dex),
    quoteSymbol,
    isSuspicious: suspicionReasons.length > 0,
    suspicionReasons,
  };
}

/**
 * Batch-fetches Solana token prices, metadata, and top pools via
 * CoinGecko Pro Onchain API (/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools)
 * or GeckoTerminal v2 fallback.
 */
export async function fetchMultiTokenMarkets(
  mints: string[]
): Promise<Map<string, TokenMetadataAndMarket>> {
  const resultMap = new Map<string, TokenMetadataAndMarket>();
  const uniqueMints = Array.from(new Set(mints.filter(Boolean)));
  const missingMints: string[] = [];

  for (const mint of uniqueMints) {
    const cached = getCached<TokenMetadataAndMarket>(`tok:${mint}`);
    if (cached) {
      resultMap.set(mint, { ...cached, pools: [...cached.pools] });
    } else {
      missingMints.push(mint);
    }
  }

  // Batch in chunks of 30 (API limit)
  const chunkSize = 30;
  for (let i = 0; i < missingMints.length; i += chunkSize) {
    const chunk = missingMints.slice(i, i + chunkSize);
    const path = `/tokens/multi/${chunk.join(",")}?include=top_pools`;
    const cfg = getOnchainRequestConfig(path);
    const fallbackUrl = `https://api.geckoterminal.com/api/v2/networks/solana${path}`;

    try {
      const payload = await fetchJsonWithRetry<{
        data?: RawTokenResource[];
        included?: RawPoolResource[];
      }>(cfg.url, cfg.headers, fallbackUrl);

      const poolById = new Map<string, PoolSnapshot>();
      for (const inc of payload.included || []) {
        if (inc.type === "pool") {
          poolById.set(inc.id, parsePoolResource(inc));
        }
      }

      for (const tok of payload.data || []) {
        const attr = tok.attributes || {};
        const mint = attr.address || tok.id.replace("solana_", "");
        const topPoolIds =
          tok.relationships?.top_pools?.data?.map((p) => p.id) || [];
        const pools = topPoolIds
          .map((id) => poolById.get(id))
          .filter((p): p is PoolSnapshot => Boolean(p))
          .sort((a, b) => b.reserveUsd - a.reserveUsd);

        const known = WELL_KNOWN_TOKENS[mint];
        const priceUsd = Number(attr.price_usd || 0);
        const totalReserveUsd = Number(attr.total_reserve_in_usd || 0);
        const volume24hUsd = Number(attr.volume_usd?.h24 || 0);
        const fdvUsd =
          attr.fdv_usd !== null && attr.fdv_usd !== undefined
            ? Number(attr.fdv_usd)
            : null;
        const marketCapUsd =
          attr.market_cap_usd !== null && attr.market_cap_usd !== undefined
            ? Number(attr.market_cap_usd)
            : null;

        const topPoolChange = pools[0]?.priceChange24hPct ?? null;

        const record: TokenMetadataAndMarket = {
          mint,
          symbol: attr.symbol || known?.symbol || `${mint.slice(0, 4)}..`,
          name: attr.name || known?.name || `SPL Token ${mint.slice(0, 6)}`,
          imageUrl:
            attr.image_url && attr.image_url !== "missing.png"
              ? attr.image_url
              : known?.imageUrl || null,
          priceUsd: Number.isFinite(priceUsd) ? priceUsd : 0,
          priceChange24hPct: topPoolChange,
          fdvUsd: fdvUsd !== null && Number.isFinite(fdvUsd) ? fdvUsd : null,
          marketCapUsd:
            marketCapUsd !== null && Number.isFinite(marketCapUsd)
              ? marketCapUsd
              : null,
          totalReserveUsd: Number.isFinite(totalReserveUsd)
            ? totalReserveUsd
            : pools.reduce((s, p) => s + p.reserveUsd, 0),
          volume24hUsd: Number.isFinite(volume24hUsd) ? volume24hUsd : 0,
          pools,
          coingeckoCoinId: attr.coingecko_coin_id || null,
        };

        setCached(`tok:${mint}`, record, 60_000);
        resultMap.set(mint, { ...record, pools: [...record.pools] });
      }
    } catch {
      // Populate safe unknown placeholders for any chunk failure
    }
  }

  // Fill placeholders for any mint not indexed on DEXs
  for (const mint of uniqueMints) {
    if (!resultMap.has(mint)) {
      const known = WELL_KNOWN_TOKENS[mint];
      resultMap.set(mint, {
        mint,
        symbol: known?.symbol || `${mint.slice(0, 4)}…`,
        name: known?.name || `Unlisted Token (${mint.slice(0, 6)})`,
        imageUrl: known?.imageUrl || null,
        priceUsd: 0,
        priceChange24hPct: null,
        fdvUsd: null,
        marketCapUsd: null,
        totalReserveUsd: 0,
        volume24hUsd: 0,
        pools: [],
        coingeckoCoinId: null,
      });
    }
  }

  return resultMap;
}

/**
 * Enriches top non-trivial holdings with full pool lists via
 * /networks/solana/tokens/{address}/pools?page=1 for sharper multi-pool routing math.
 */
export async function fetchTokenPoolsDeep(
  mint: string
): Promise<PoolSnapshot[]> {
  const cacheKey = `pools:${mint}`;
  const cached = getCached<PoolSnapshot[]>(cacheKey);
  if (cached) return cached;

  const path = `/tokens/${mint}/pools?page=1`;
  const cfg = getOnchainRequestConfig(path);
  const fallbackUrl = `https://api.geckoterminal.com/api/v2/networks/solana${path}`;

  try {
    const payload = await fetchJsonWithRetry<{ data?: RawPoolResource[] }>(
      cfg.url,
      cfg.headers,
      fallbackUrl
    );
    const pools = (payload.data || [])
      .map(parsePoolResource)
      .sort((a, b) => b.reserveUsd - a.reserveUsd)
      .slice(0, 8);
    setCached(cacheKey, pools, 75_000);
    return pools;
  } catch {
    return [];
  }
}

/**
 * Live Solana Long-Tail Market Pulse: fetches trending Solana DEX pools from
 * CoinGecko Onchain API / GeckoTerminal and precomputes $5K & $25K real exit haircuts.
 */
export async function fetchTrendingPulse(): Promise<TrendingPulseResponse> {
  const cacheKey = "pulse:solana:trending";
  const cached = getCached<TrendingPulseResponse>(cacheKey);
  if (cached) return cached;

  const path = `/trending_pools?include=base_token,dex&page=1`;
  const cfg = getOnchainRequestConfig(path);
  const fallbackUrl = `https://api.geckoterminal.com/api/v2/networks/solana${path}`;

  const [solSpot, payload] = await Promise.all([
    fetchSolPrice(),
    fetchJsonWithRetry<{
      data?: RawPoolResource[];
      included?: Array<RawTokenResource | { id: string; type: string; attributes?: { name?: string } }>;
    }>(cfg.url, cfg.headers, fallbackUrl),
  ]);

  const tokenMetaById = new Map<
    string,
    { address: string; symbol: string; name: string; imageUrl: string | null }
  >();
  for (const inc of payload.included || []) {
    if (inc.type === "token") {
      const tok = inc as RawTokenResource;
      const addr = tok.attributes?.address || tok.id.replace("solana_", "");
      tokenMetaById.set(tok.id, {
        address: addr,
        symbol: tok.attributes?.symbol || "TOKEN",
        name: tok.attributes?.name || "Solana Token",
        imageUrl:
          tok.attributes?.image_url && tok.attributes.image_url !== "missing.png"
            ? tok.attributes.image_url
            : null,
      });
    }
  }

  const seenMints = new Set<string>();
  const items: TrendingTokenStress[] = [];

  for (const rawPool of payload.data || []) {
    const parsed = parsePoolResource(rawPool);
    const baseId = rawPool.relationships?.base_token?.data?.id || "";
    const meta = tokenMetaById.get(baseId);
    const mint = meta?.address || baseId.replace("solana_", "");
    if (!mint || seenMints.has(mint) || mint === NATIVE_SOL_MINT) continue;
    seenMints.add(mint);

    const sell5kRealizableUsd = computeSinglePoolExitUsd(
      5_000,
      parsed.reserveUsd,
      parsed.feeRate
    );
    const sell5kHaircutPct =
      ((5_000 - sell5kRealizableUsd) / 5_000) * 100;

    const sell25kRealizableUsd = computeSinglePoolExitUsd(
      25_000,
      parsed.reserveUsd,
      parsed.feeRate
    );
    const sell25kHaircutPct =
      ((25_000 - sell25kRealizableUsd) / 25_000) * 100;

    const sell10kReal = computeSinglePoolExitUsd(
      10_000,
      parsed.reserveUsd,
      parsed.feeRate
    );
    const sell10kHaircutPct = ((10_000 - sell10kReal) / 10_000) * 100;
    const { verdict } = classifyVerdict(
      sell10kHaircutPct,
      parsed.reserveUsd,
      parsed.volume24hUsd,
      false
    );

    items.push({
      mint,
      symbol: meta?.symbol || parsed.name.split("/")[0].trim(),
      name: meta?.name || parsed.name,
      imageUrl: meta?.imageUrl || null,
      poolAddress: parsed.address,
      dex: parsed.dex,
      priceUsd: parsed.priceUsd,
      priceChange24hPct: parsed.priceChange24hPct,
      reserveUsd: Math.round(parsed.reserveUsd),
      volume24hUsd: Math.round(parsed.volume24hUsd),
      buys24h: parsed.txns24hBuys,
      sells24h: parsed.txns24hSells,
      createdAt: parsed.createdAt,
      sell5kRealizableUsd: Math.round(sell5kRealizableUsd),
      sell5kHaircutPct: Math.round(sell5kHaircutPct * 10) / 10,
      sell25kRealizableUsd: Math.round(sell25kRealizableUsd),
      sell25kHaircutPct: Math.round(sell25kHaircutPct * 10) / 10,
      maxSafeExitUsd: Math.round(computeMaxSafeExitUsd(parsed.reserveUsd, 0.02)),
      verdictFor10k: verdict,
      geckoTerminalUrl: `https://www.geckoterminal.com/solana/pools/${parsed.address}`,
      jupiterSwapUrl: `https://jup.ag/swap/${mint}-EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`,
    });

    // Warm token cache so jumping directly from Trending Pulse -> Stress Tester is instant & never rate-limited
    if (!getCached(`tok:${mint}`)) {
      setCached<TokenMetadataAndMarket>(
        `tok:${mint}`,
        {
          mint,
          symbol: meta?.symbol || parsed.name.split("/")[0].trim(),
          name: meta?.name || parsed.name,
          imageUrl: meta?.imageUrl || null,
          priceUsd: parsed.priceUsd,
          priceChange24hPct: parsed.priceChange24hPct,
          fdvUsd: null,
          marketCapUsd: null,
          totalReserveUsd: parsed.reserveUsd,
          volume24hUsd: parsed.volume24hUsd,
          pools: [parsed],
          coingeckoCoinId: null,
        },
        60_000
      );
    }

    if (items.length >= 12) break;
  }

  const response: TrendingPulseResponse = {
    fetchedAt: new Date().toISOString(),
    dataSourceTier: getActiveDataSourceTier(),
    solPriceUsd: solSpot.priceUsd,
    solChange24hPct: solSpot.change24hPct,
    items,
  };

  setCached(cacheKey, response, 60_000);
  return response;
}

/**
 * Searches Solana tokens by human-friendly name or ticker via CoinGecko Onchain API
 * (/onchain/search/pools?query={q}&network=solana) so beginners never have to paste a 44-char CA.
 */
export async function searchSolanaTokens(
  query: string
): Promise<TokenSearchResult[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  const cacheKey = `search:sol:${clean.toLowerCase()}`;
  const cached = getCached<TokenSearchResult[]>(cacheKey);
  if (cached) return cached;

  const proKey = process.env.COINGECKO_PRO_API_KEY?.trim();
  const path = `/search/pools?query=${encodeURIComponent(clean)}&network=solana&include=base_token,dex&page=1`;
  const url = proKey
    ? `https://pro-api.coingecko.com/api/v3/onchain${path}`
    : `https://api.geckoterminal.com/api/v2${path}`;
  const headers: Record<string, string> = proKey
    ? { Accept: "application/json", "x-cg-pro-api-key": proKey }
    : { Accept: "application/json;version=20230302" };
  const fallbackUrl = `https://api.geckoterminal.com/api/v2${path}`;

  try {
    const payload = await fetchJsonWithRetry<{
      data?: RawPoolResource[];
      included?: RawTokenResource[];
    }>(url, headers, fallbackUrl);

    const tokenById = new Map<string, RawTokenResource>();
    for (const inc of payload.included || []) {
      if (inc.type === "token") tokenById.set(inc.id, inc);
    }

    const bestByMint = new Map<string, TokenSearchResult>();
    for (const rawPool of payload.data || []) {
      const parsed = parsePoolResource(rawPool);
      const baseId = rawPool.relationships?.base_token?.data?.id || "";
      const tok = tokenById.get(baseId);
      const mint = tok?.attributes?.address || baseId.replace("solana_", "");
      if (!mint || mint === NATIVE_SOL_MINT) continue;

      const existing = bestByMint.get(mint);
      if (!existing || parsed.reserveUsd > existing.reserveUsd) {
        bestByMint.set(mint, {
          mint,
          symbol: tok?.attributes?.symbol || parsed.name.split("/")[0].trim(),
          name: tok?.attributes?.name || parsed.name,
          imageUrl:
            tok?.attributes?.image_url &&
            tok.attributes.image_url !== "missing.png"
              ? tok.attributes.image_url
              : null,
          priceUsd: parsed.priceUsd,
          reserveUsd: Math.round(parsed.reserveUsd),
          volume24hUsd: Math.round(parsed.volume24hUsd),
          dex: parsed.dex,
        });
      }
    }

    const results = Array.from(bestByMint.values())
      .sort((a, b) => b.reserveUsd - a.reserveUsd)
      .slice(0, 8);
    setCached(cacheKey, results, 60_000);
    return results;
  } catch {
    return [];
  }
}
