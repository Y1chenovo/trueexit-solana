import type {
  ExitCurvePoint,
  JupiterLiveQuote,
  MintSecurityFlags,
  PoolSnapshot,
  SmartExitRecipe,
  TokenHoldingRaw,
  TokenMetadataAndMarket,
  TokenRealityReport,
  VerdictLevel,
} from "./types";

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export const STABLE_MINTS = new Set([
  USDC_MINT, // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
]);

export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111112";

export function inferDexFeeRate(dex: string): number {
  const lower = dex.toLowerCase();
  if (lower.includes("meteora")) return 0.0025;
  if (lower.includes("raydium-clmm") || lower.includes("whirlpool")) return 0.0025;
  if (lower.includes("raydium")) return 0.0025;
  if (lower.includes("orca")) return 0.003;
  if (lower.includes("pumpswap") || lower.includes("pump")) return 0.003;
  if (lower.includes("lifinity")) return 0.002;
  return 0.003;
}

/**
 * Constant-product AMM single-pool exit output in USD.
 * For a balanced pool with total reserve L, quote-side depth r = L / 2.
 * Selling paper value V with fee f yields:
 *   out = (r * V * (1 - f)) / (r + V * (1 - f))
 */
export function computeSinglePoolExitUsd(
  sellPaperUsd: number,
  poolReserveUsd: number,
  feeRate = 0.003
): number {
  if (
    !Number.isFinite(sellPaperUsd) ||
    !Number.isFinite(poolReserveUsd) ||
    sellPaperUsd <= 0 ||
    poolReserveUsd <= 0
  ) {
    return 0;
  }
  const safeFee = Number.isFinite(feeRate)
    ? Math.min(Math.max(feeRate, 0), 0.1)
    : 0.003;
  const effectiveQuoteDepth = poolReserveUsd / 2;
  const netSell = sellPaperUsd * (1 - safeFee);
  if (!Number.isFinite(netSell) || netSell <= 0 || effectiveQuoteDepth <= 0) {
    return 0;
  }
  // Overflow-safe algebraically equivalent form: r * v / (r + v) = r / (1 + r / v)
  const out = effectiveQuoteDepth / (1 + effectiveQuoteDepth / netSell);
  return Number.isFinite(out) ? Math.min(out, netSell) : 0;
}

/**
 * Optimal multi-pool split exit across active pools.
 * Under constant-product pricing with similar fees, optimal marginal-price
 * allocation distributes sell volume proportionally to each pool's effective
 * quote depth r_i = reserve_i / 2.
 * Pools with zero 24h volume and very tiny reserves are discounted conservatively
 * because stale/abandoned LP pools rarely fill cleanly.
 */
export function computeOptimalMultiPoolExitUsd(
  sellPaperUsd: number,
  pools: PoolSnapshot[]
): {
  multiPoolOutUsd: number;
  singleBestOutUsd: number;
  effectiveLiquidityUsd: number;
} {
  if (!Number.isFinite(sellPaperUsd) || sellPaperUsd <= 0) {
    return { multiPoolOutUsd: 0, singleBestOutUsd: 0, effectiveLiquidityUsd: 0 };
  }

  const usablePools = pools
    .filter((p) => Number.isFinite(p.reserveUsd) && p.reserveUsd >= 50)
    .map((p) => {
      // Conservative weight if pool looks stale (zero 24h volume on small pool)
      const activityFactor =
        p.volume24hUsd <= 0 && p.reserveUsd < 25_000
          ? 0.25
          : p.volume24hUsd < 100 && p.reserveUsd < 10_000
            ? 0.5
            : 1.0;
      return {
        ...p,
        effectiveReserveUsd: p.reserveUsd * activityFactor,
      };
    })
    .filter((p) => p.effectiveReserveUsd >= 25);

  if (usablePools.length === 0) {
    return { multiPoolOutUsd: 0, singleBestOutUsd: 0, effectiveLiquidityUsd: 0 };
  }

  // Single best pool exit
  let singleBestOutUsd = 0;
  for (const pool of usablePools) {
    const out = computeSinglePoolExitUsd(
      sellPaperUsd,
      pool.effectiveReserveUsd,
      pool.feeRate
    );
    if (out > singleBestOutUsd) singleBestOutUsd = out;
  }

  // Optimal proportional split across top active pools (up to 6 deepest pools)
  const topPools = [...usablePools]
    .sort((a, b) => b.effectiveReserveUsd - a.effectiveReserveUsd)
    .slice(0, 6);

  const totalEffectiveReserve = topPools.reduce(
    (sum, p) => sum + p.effectiveReserveUsd,
    0
  );
  if (!Number.isFinite(totalEffectiveReserve) || totalEffectiveReserve <= 0) {
    return { multiPoolOutUsd: 0, singleBestOutUsd: 0, effectiveLiquidityUsd: 0 };
  }

  let multiPoolOutUsd = 0;
  for (const pool of topPools) {
    const weight = pool.effectiveReserveUsd / totalEffectiveReserve;
    const allocatedSell = sellPaperUsd * weight;
    multiPoolOutUsd += computeSinglePoolExitUsd(
      allocatedSell,
      pool.effectiveReserveUsd,
      pool.feeRate
    );
  }

  // Guard against floating point quirks
  multiPoolOutUsd = Math.max(multiPoolOutUsd, singleBestOutUsd);
  multiPoolOutUsd = Math.min(multiPoolOutUsd, sellPaperUsd);

  return {
    multiPoolOutUsd,
    singleBestOutUsd: Math.min(singleBestOutUsd, sellPaperUsd),
    effectiveLiquidityUsd: totalEffectiveReserve,
  };
}

/**
 * Maximum USD sell size that keeps pure price impact <= targetImpact (default 2%).
 * Solving V / (R_eff + V) = targetImpact => V = R_eff * targetImpact / (1 - targetImpact),
 * where R_eff = totalEffectiveReserve / 2.
 */
export function computeMaxSafeExitUsd(
  effectiveLiquidityUsd: number,
  targetPriceImpact = 0.02
): number {
  if (
    !Number.isFinite(effectiveLiquidityUsd) ||
    effectiveLiquidityUsd <= 0 ||
    !Number.isFinite(targetPriceImpact) ||
    targetPriceImpact <= 0 ||
    targetPriceImpact >= 1
  ) {
    return 0;
  }
  const quoteDepth = effectiveLiquidityUsd / 2;
  const res = (quoteDepth * targetPriceImpact) / (1 - targetPriceImpact);
  return Number.isFinite(res) ? res : 0;
}

export function classifyVerdict(
  haircutPct: number,
  effectiveLiquidityUsd: number,
  volume24hUsd: number,
  isBlueChipStableOrSol: boolean
): {
  verdict: VerdictLevel;
  verdictLabel: string;
  healthScore: number;
} {
  if (isBlueChipStableOrSol) {
    return {
      verdict: "safe",
      verdictLabel: "Liquid & Safe",
      healthScore: 98,
    };
  }

  if (effectiveLiquidityUsd < 1_000 || haircutPct >= 45) {
    const score = Math.max(
      0,
      Math.min(25, Math.round(25 - (haircutPct - 45) * 0.45))
    );
    return {
      verdict: "trap",
      verdictLabel: "Liquidity Trap",
      healthScore: score,
    };
  }

  if (effectiveLiquidityUsd < 10_000 || haircutPct >= 15 || (volume24hUsd < 250 && effectiveLiquidityUsd < 25_000)) {
    const score = Math.max(
      26,
      Math.min(55, Math.round(58 - haircutPct * 0.7))
    );
    return {
      verdict: "thin",
      verdictLabel: "Thin Pool",
      healthScore: score,
    };
  }

  if (haircutPct >= 2.5 || effectiveLiquidityUsd < 50_000) {
    const score = Math.max(
      56,
      Math.min(82, Math.round(85 - haircutPct * 1.8))
    );
    return {
      verdict: "caution",
      verdictLabel: "Watch Slippage",
      healthScore: score,
    };
  }

  const score = Math.max(83, Math.min(99, Math.round(97 - haircutPct * 4)));
  return {
    verdict: "safe",
    verdictLabel: "Liquid & Safe",
    healthScore: score,
  };
}

export function computeSmartExitRecipe(
  paperValueUsd: number,
  effectiveLiquidityUsd: number,
  immediateHaircutPct: number,
  realizableValueUsd: number
): SmartExitRecipe | null {
  if (
    paperValueUsd < 25 ||
    effectiveLiquidityUsd < 1_000 ||
    immediateHaircutPct < 5
  ) {
    return null;
  }

  // Target <= 5% single-chunk price impact, bounded between 2 and 12 tranches
  const targetChunkUsd = Math.max(
    50,
    computeMaxSafeExitUsd(effectiveLiquidityUsd, 0.05)
  );
  const recommendedChunks = Math.min(
    12,
    Math.max(2, Math.ceil(paperValueUsd / targetChunkUsd))
  );
  const chunkSizeUsd = paperValueUsd / recommendedChunks;
  const singleChunkOut = computeSinglePoolExitUsd(
    chunkSizeUsd,
    effectiveLiquidityUsd,
    0.003
  );
  const singleChunkImpactPct =
    chunkSizeUsd > 0
      ? Math.min(100, ((chunkSizeUsd - singleChunkOut) / chunkSizeUsd) * 100)
      : 0;

  // Conservative estimate assuming ~50% arb replenishment between staggered chunks
  const staggeredRealizableUsd = Math.min(
    paperValueUsd * 0.995,
    realizableValueUsd +
      (singleChunkOut * recommendedChunks - realizableValueUsd) * 0.55
  );
  const estimatedSavingsVsDumpUsd = Math.max(
    0,
    staggeredRealizableUsd - realizableValueUsd
  );

  return {
    recommendedChunks,
    chunkSizeUsd: round2(chunkSizeUsd),
    singleChunkImpactPct: round2(singleChunkImpactPct),
    estimatedSavingsVsDumpUsd: round2(estimatedSavingsVsDumpUsd),
    advice: `Instead of dumping 100% (-${immediateHaircutPct.toFixed(1)}% loss), split into ${recommendedChunks} staggered sells of ~$${formatCompact(chunkSizeUsd)} (~${singleChunkImpactPct.toFixed(1)}% impact per tranche) to let DEX arbitrageurs refill the pool.`,
  };
}

export function analyzeTokenHolding(
  holding: TokenHoldingRaw,
  market: TokenMetadataAndMarket,
  options?: {
    security?: MintSecurityFlags;
    jupiterQuote?: JupiterLiveQuote | null;
  }
): TokenRealityReport {
  const isStable = STABLE_MINTS.has(holding.mint);
  const isNativeSol =
    holding.program === "native" || holding.mint === NATIVE_SOL_MINT;

  const priceUsd = isStable
    ? market.priceUsd > 0.9 && market.priceUsd < 1.1
      ? market.priceUsd
      : 1.0
    : market.priceUsd;

  const rawPaper = holding.amount * priceUsd;
  const paperValueUsd = Number.isFinite(rawPaper) && rawPaper > 0 ? rawPaper : 0;

  // Build synthetic deep pool fallback ONLY for native SOL / verified major stables if pool call missed
  let pools = [...market.pools];
  if ((isNativeSol || isStable) && pools.length === 0) {
    pools = [
      {
        address: "deep-major-liquidity",
        name: isNativeSol ? "SOL / USDC (Major DEXs)" : `${market.symbol} / USDC (Major DEXs)`,
        dex: "raydium / orca / meteora",
        reserveUsd: 150_000_000,
        volume24hUsd: 250_000_000,
        priceUsd,
        priceChange24hPct: market.priceChange24hPct,
        txns24hBuys: 50_000,
        txns24hSells: 50_000,
        createdAt: null,
        feeRate: isStable ? 0.0004 : 0.002,
        quoteSymbol: "USDC",
        isSuspicious: false,
        suspicionReasons: [],
      },
    ];
  } else if (pools.length === 0 && market.totalReserveUsd > 0) {
    pools = [
      {
        address: "aggregate-token-reserve",
        name: `${market.symbol} Aggregate DEX Pool`,
        dex: "solana-dex",
        reserveUsd: market.totalReserveUsd,
        volume24hUsd: market.volume24hUsd,
        priceUsd,
        priceChange24hPct: market.priceChange24hPct,
        txns24hBuys: 0,
        txns24hSells: 0,
        createdAt: null,
        feeRate: 0.003,
        quoteSymbol: "SOL/USDC",
        isSuspicious: market.totalReserveUsd < 5_000,
        suspicionReasons:
          market.totalReserveUsd < 5_000 ? ["Total DEX reserve under $5,000"] : [],
      },
    ];
  }

  let realizableValueUsd = 0;
  let singleBestPoolValueUsd = 0;
  let effectiveLiquidityUsd = 0;

  if (isStable) {
    realizableValueUsd = paperValueUsd * 0.9995;
    singleBestPoolValueUsd = paperValueUsd * 0.9995;
    effectiveLiquidityUsd = Math.max(
      market.totalReserveUsd,
      100_000_000
    );
  } else if (isNativeSol) {
    const res = computeOptimalMultiPoolExitUsd(paperValueUsd, pools);
    // Native SOL always has deep multi-hundred-million DEX liquidity across Solana
    const solFloorReserve = Math.max(res.effectiveLiquidityUsd, 150_000_000);
    realizableValueUsd = computeSinglePoolExitUsd(
      paperValueUsd,
      solFloorReserve,
      0.0015
    );
    singleBestPoolValueUsd = realizableValueUsd;
    effectiveLiquidityUsd = solFloorReserve;
  } else {
    const res = computeOptimalMultiPoolExitUsd(paperValueUsd, pools);
    realizableValueUsd = res.multiPoolOutUsd;
    singleBestPoolValueUsd = res.singleBestOutUsd;
    effectiveLiquidityUsd = res.effectiveLiquidityUsd;
  }

  const haircutUsd = Math.max(0, paperValueUsd - realizableValueUsd);
  const haircutPct =
    paperValueUsd > 0 ? Math.min(100, (haircutUsd / paperValueUsd) * 100) : 0;
  const multiPoolSavingsUsd = Math.max(
    0,
    realizableValueUsd - singleBestPoolValueUsd
  );
  const maxSafeExitUsd = isStable
    ? Math.max(paperValueUsd, 1_000_000)
    : computeMaxSafeExitUsd(effectiveLiquidityUsd, 0.02);

  const totalVolume24h = Math.max(
    market.volume24hUsd,
    pools.reduce((s, p) => s + p.volume24hUsd, 0)
  );

  const { verdict, verdictLabel, healthScore: rawHealthScore } = classifyVerdict(
    haircutPct,
    effectiveLiquidityUsd,
    totalVolume24h,
    isStable || isNativeSol
  );

  const security: MintSecurityFlags = options?.security || {
    mintAuthorityEnabled: null,
    freezeAuthorityEnabled: null,
  };
  const jupiterQuote = options?.jupiterQuote ?? null;

  let healthScore = rawHealthScore;
  const warnings: string[] = [];
  if (!isStable && !isNativeSol) {
    if (security.freezeAuthorityEnabled === true) {
      warnings.push(
        "Freeze Authority ENABLED on-chain — token issuer can freeze accounts from selling"
      );
      healthScore = Math.max(0, healthScore - 25);
    }
    if (security.mintAuthorityEnabled === true) {
      warnings.push(
        "Mint Authority ENABLED on-chain — issuer can mint unlimited supply"
      );
      healthScore = Math.max(0, healthScore - 15);
    }
  }
  if (effectiveLiquidityUsd < 1_000 && !isStable && !isNativeSol) {
    warnings.push("No meaningful DEX pool depth (< $1,000) — effectively unexitable");
  } else if (effectiveLiquidityUsd < 10_000 && !isStable && !isNativeSol) {
    warnings.push("Thin DEX liquidity (< $10,000 total reserves)");
  }
  if (haircutPct >= 15) {
    warnings.push(
      `Immediate market sell loses ~${haircutPct.toFixed(1)}% to price impact & fees`
    );
  }
  if (totalVolume24h < 250 && !isStable && !isNativeSol && paperValueUsd > 5) {
    warnings.push("Very low 24h trading volume (< $250) — stale market");
  }
  if (holding.program === "token-2022") {
    warnings.push("Token-2022 standard (check for transfer-fee extensions before swapping)");
  }
  const youngestPoolHours = getYoungestPoolAgeHours(pools);
  if (youngestPoolHours !== null && youngestPoolHours < 24 && !isStable && !isNativeSol) {
    warnings.push(`Newly created pool (${Math.max(1, Math.round(youngestPoolHours))}h old) — elevated rug risk`);
  }

  const exitRecipe =
    isStable || isNativeSol
      ? null
      : computeSmartExitRecipe(
          paperValueUsd,
          effectiveLiquidityUsd,
          haircutPct,
          realizableValueUsd
        );

  let plainSummary = "";
  if (isStable) {
    plainSummary = "Major stablecoin — exits 1:1 with negligible slippage.";
  } else if (isNativeSol) {
    plainSummary = "Native SOL — deepest liquidity on Solana, exits cleanly anytime.";
  } else if (verdict === "trap") {
    plainSummary =
      effectiveLiquidityUsd < 1_000
        ? "Paper value illusion: pool depth is too tiny to cash this out."
        : `Selling your whole bag right now would crash the pool by ${haircutPct.toFixed(1)}%. Consider exiting in tiny chunks under $${formatCompact(maxSafeExitUsd)}.`;
  } else if (verdict === "thin") {
    plainSummary = `Thin liquidity: you can sell up to ~$${formatCompact(maxSafeExitUsd)} with <2% slippage, but dumping everything costs ${haircutPct.toFixed(1)}%.`;
  } else if (verdict === "caution") {
    plainSummary = `Moderate depth: full exit loses ~${haircutPct.toFixed(1)}%. Splitting across pools via Jupiter helps protect your payout.`;
  } else {
    plainSummary = `Healthy liquidity: full bag exits with only ~${haircutPct.toFixed(2)}% estimated slippage & fees.`;
  }

  // Build exit curve at 10%, 25%, 50%, 75%, 100%
  const curveSteps = [10, 25, 50, 75, 100];
  const exitCurve: ExitCurvePoint[] = curveSteps.map((sellPct) => {
    const slicePaper = (paperValueUsd * sellPct) / 100;
    let sliceReal = 0;
    if (isStable) {
      sliceReal = slicePaper * 0.9995;
    } else if (isNativeSol) {
      sliceReal = computeSinglePoolExitUsd(slicePaper, effectiveLiquidityUsd, 0.0015);
    } else {
      sliceReal = computeOptimalMultiPoolExitUsd(slicePaper, pools).multiPoolOutUsd;
    }
    const sliceHaircut =
      slicePaper > 0 ? Math.min(100, ((slicePaper - sliceReal) / slicePaper) * 100) : 0;
    return {
      sellPct,
      paperUsd: round2(slicePaper),
      realizableUsd: round2(sliceReal),
      haircutPct: round2(sliceHaircut),
    };
  });

  // Recommended slippage tolerance in bps for Jupiter
  const recommendedSlippageBps = Math.min(
    5000,
    Math.max(50, Math.ceil((haircutPct + 1.0) * 100))
  );

  const liquidityToHoldingRatio =
    paperValueUsd > 0 ? effectiveLiquidityUsd / paperValueUsd : null;

  return {
    mint: holding.mint,
    symbol: market.symbol,
    name: market.name,
    imageUrl: market.imageUrl,
    program: holding.program,
    amount: holding.amount,
    decimals: holding.decimals,
    priceUsd,
    priceChange24hPct: market.priceChange24hPct,
    paperValueUsd: round2(paperValueUsd),
    realizableValueUsd: round2(realizableValueUsd),
    singleBestPoolValueUsd: round2(singleBestPoolValueUsd),
    multiPoolSavingsUsd: round2(multiPoolSavingsUsd),
    haircutUsd: round2(haircutUsd),
    haircutPct: round2(haircutPct),
    maxSafeExitUsd: round2(maxSafeExitUsd),
    totalActiveLiquidityUsd: round2(effectiveLiquidityUsd),
    volume24hUsd: round2(totalVolume24h),
    liquidityToHoldingRatio:
      liquidityToHoldingRatio !== null ? round2(liquidityToHoldingRatio) : null,
    healthScore,
    verdict,
    verdictLabel,
    plainSummary,
    warnings,
    security,
    jupiterQuote,
    exitRecipe,
    recommendedSlippageBps,
    jupiterSwapUrl:
      holding.mint === USDC_MINT
        ? `https://jup.ag/swap/${USDC_MINT}-${NATIVE_SOL_MINT}`
        : `https://jup.ag/swap/${holding.mint}-${USDC_MINT}`,
    geckoTerminalUrl: `https://www.geckoterminal.com/solana/tokens/${holding.mint}`,
    pools: pools.slice(0, 6),
    exitCurve,
  };
}

function getYoungestPoolAgeHours(pools: PoolSnapshot[]): number | null {
  const now = Date.now();
  let maxReserve = -1;
  let primaryCreated: string | null = null;
  for (const p of pools) {
    if (p.reserveUsd > maxReserve && p.createdAt) {
      maxReserve = p.reserveUsd;
      primaryCreated = p.createdAt;
    }
  }
  if (!primaryCreated) return null;
  const ts = Date.parse(primaryCreated);
  if (Number.isNaN(ts)) return null;
  return Math.max(0, (now - ts) / 3_600_000);
}

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(0);
}
