import { NextRequest, NextResponse } from "next/server";
import {
  fetchMultiTokenMarkets,
  fetchSolPrice,
  fetchTokenPoolsDeep,
  getActiveDataSourceTier,
} from "@/lib/coingecko";
import { analyzeTokenHolding } from "@/lib/liquidity-math";
import {
  fetchJupiterSellQuoteUsd,
  fetchMintAuthorities,
  fetchWalletHoldings,
  isSolDomain,
  isValidSolanaAddress,
  NATIVE_SOL_MINT,
  resolveSolDomainOnChain,
  WELL_KNOWN_TOKENS,
} from "@/lib/solana";
import type {
  ExitCurvePoint,
  NetworkCluster,
  TokenRealityReport,
  VerdictLevel,
  WalletRealityResponse,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawInput = (searchParams.get("address") || "").trim();
  const clusterParam = searchParams.get("cluster");
  const cluster: NetworkCluster =
    clusterParam === "devnet" ? "devnet" : "mainnet-beta";

  let address = rawInput;
  let resolvedDomain: string | null = null;

  if (isSolDomain(rawInput)) {
    const owner = await resolveSolDomainOnChain(rawInput);
    if (!owner) {
      return NextResponse.json(
        {
          error: `Could not resolve "${rawInput}" on Solana Name Service (SNS). Check the spelling or paste a Base58 address.`,
        },
        { status: 404 }
      );
    }
    address = owner;
    resolvedDomain = rawInput.toLowerCase();
  }

  if (!address || !isValidSolanaAddress(address)) {
    return NextResponse.json(
      {
        error:
          "Please enter a valid Solana address (Base58) or .sol domain (e.g. toly.sol).",
      },
      { status: 400 }
    );
  }

  try {
    const [{ solBalance, holdings, rpcNotice }, solSpot] = await Promise.all([
      fetchWalletHoldings(address, cluster),
      fetchSolPrice(),
    ]);

    const totalTokensFound = holdings.length;
    // Prioritize native SOL, well-known liquid tokens, and larger balances before batch cap
    const prioritizedHoldings = [...holdings].sort((a, b) => {
      if (a.mint === NATIVE_SOL_MINT) return -1;
      if (b.mint === NATIVE_SOL_MINT) return 1;
      const aKnown = WELL_KNOWN_TOKENS[a.mint] ? 1 : 0;
      const bKnown = WELL_KNOWN_TOKENS[b.mint] ? 1 : 0;
      if (aKnown !== bKnown) return bKnown - aKnown;
      return b.amount - a.amount;
    });
    // Cap batch query at 90 mints (3 CoinGecko multi-token requests max) for fast consumer UX
    const cappedHoldings = prioritizedHoldings.slice(0, 90);
    const mints = cappedHoldings.map((h) => h.mint);

    const marketMap = await fetchMultiTokenMarkets(mints);

    // Ensure native SOL always has spot price
    const solMeta = marketMap.get(NATIVE_SOL_MINT);
    if (solMeta) {
      if (solMeta.priceUsd <= 0) solMeta.priceUsd = solSpot.priceUsd;
      if (solMeta.priceChange24hPct === null) {
        solMeta.priceChange24hPct = solSpot.change24hPct;
      }
      solMeta.symbol = "SOL";
      solMeta.name = "Solana";
    }

    // Preliminary sort by paper value so we fetch deep multi-pool liquidity for the top 5 non-SOL holdings
    const rankedForDeepPools = cappedHoldings
      .filter((h) => h.mint !== NATIVE_SOL_MINT)
      .map((h) => {
        const m = marketMap.get(h.mint);
        return {
          holding: h,
          paper: h.amount * (m?.priceUsd || 0),
        };
      })
      .filter((x) => x.paper >= 5)
      .sort((a, b) => b.paper - a.paper)
      .slice(0, 6);

    const pricedMints = cappedHoldings
      .map((h) => {
        const m = marketMap.get(h.mint);
        return {
          mint: h.mint,
          program: h.program,
          paper: h.amount * (m?.priceUsd || 0),
        };
      })
      .filter((x) => x.program === "native" || x.paper >= 0.05)
      .sort((a, b) => b.paper - a.paper)
      .map((x) => x.mint);

    // Parallel enrichment: Deep DEX pools + Live On-Chain Mint/Freeze Authority + Live Jupiter Executable Quotes
    const [deepPoolResults, securityMap, jupResults] = await Promise.all([
      Promise.allSettled(
        rankedForDeepPools.map(async (item) => ({
          mint: item.holding.mint,
          pools: await fetchTokenPoolsDeep(item.holding.mint),
        }))
      ),
      fetchMintAuthorities(pricedMints, cluster),
      cluster === "mainnet-beta"
        ? Promise.allSettled(
            rankedForDeepPools.slice(0, 5).map(async (item) => ({
              mint: item.holding.mint,
              quote: await fetchJupiterSellQuoteUsd(
                item.holding.mint,
                item.holding.amount,
                item.holding.decimals
              ),
            }))
          )
        : Promise.resolve([]),
    ]);

    const jupMap = new Map<string, Awaited<ReturnType<typeof fetchJupiterSellQuoteUsd>>>();
    for (const jr of jupResults) {
      if (jr.status === "fulfilled" && jr.value.quote) {
        jupMap.set(jr.value.mint, jr.value.quote);
      }
    }

    for (const res of deepPoolResults) {
      if (res.status === "fulfilled" && res.value.pools.length > 0) {
        const meta = marketMap.get(res.value.mint);
        if (meta) {
          meta.pools = res.value.pools;
          const sumReserve = res.value.pools.reduce(
            (s, p) => s + p.reserveUsd,
            0
          );
          if (sumReserve > meta.totalReserveUsd) {
            meta.totalReserveUsd = sumReserve;
          }
        }
      }
    }

    // Run liquidity reality engine for each holding
    const allReports: TokenRealityReport[] = [];
    let dustTokensHidden = 0;

    for (const h of cappedHoldings) {
      const market = marketMap.get(h.mint);
      if (!market) continue;
      const report = analyzeTokenHolding(h, market, {
        security: securityMap.get(h.mint),
        jupiterQuote: jupMap.get(h.mint) ?? null,
      });

      // Hide sub-penny zero-price spam/airdrop tokens unless user only has dust
      if (report.paperValueUsd < 0.05 && report.program !== "native") {
        dustTokensHidden += 1;
        continue;
      }
      allReports.push(report);
    }

    // Sort by Paper Value descending (so biggest illusions stand out immediately!)
    allReports.sort((a, b) => b.paperValueUsd - a.paperValueUsd);

    const totalPaperValueUsd = round2(
      allReports.reduce((s, t) => s + t.paperValueUsd, 0)
    );
    const totalRealizableValueUsd = round2(
      allReports.reduce((s, t) => s + t.realizableValueUsd, 0)
    );
    const totalHaircutUsd = round2(
      Math.max(0, totalPaperValueUsd - totalRealizableValueUsd)
    );
    const totalHaircutPct =
      totalPaperValueUsd > 0
        ? round2((totalHaircutUsd / totalPaperValueUsd) * 100)
        : 0;
    const totalMultiPoolSavingsUsd = round2(
      allReports.reduce((s, t) => s + t.multiPoolSavingsUsd, 0)
    );
    const trapValueUsd = round2(
      allReports
        .filter((t) => t.verdict === "trap")
        .reduce((s, t) => s + t.haircutUsd, 0)
    );
    const slippageLossUsd = round2(
      Math.max(0, totalHaircutUsd - trapValueUsd)
    );

    const verdictBreakdown: Record<VerdictLevel, number> = {
      safe: 0,
      caution: 0,
      thin: 0,
      trap: 0,
    };
    let weightedScoreSum = 0;
    for (const t of allReports) {
      verdictBreakdown[t.verdict] += 1;
      weightedScoreSum += t.healthScore * Math.max(t.paperValueUsd, 0.01);
    }
    const overallHealthScore =
      totalPaperValueUsd > 0
        ? Math.max(
            0,
            Math.min(100, Math.round(weightedScoreSum / totalPaperValueUsd))
          )
        : 100;

    const overallVerdict: VerdictLevel =
      totalHaircutPct >= 35
        ? "trap"
        : totalHaircutPct >= 12
          ? "thin"
          : totalHaircutPct >= 2.5
            ? "caution"
            : "safe";

    const overallHeadline =
      totalPaperValueUsd <= 0
        ? cluster === "devnet"
          ? "This devnet wallet has no priced holdings yet. Switch to Mainnet or try a sample wallet below."
          : "No priced SPL or SOL balances found in this wallet."
        : totalHaircutPct >= 25
          ? `Liquidity Illusion Alert: ${totalHaircutPct.toFixed(1)}% of this wallet's paper value vanishes on immediate exit.`
          : totalHaircutPct >= 8
            ? `Moderate Exit Haircut: Immediate liquidation loses ~${totalHaircutPct.toFixed(1)}% ($${totalHaircutUsd.toLocaleString()}) to thin long-tail pools.`
            : totalHaircutPct >= 2
              ? `Mostly Liquid: Exiting the whole wallet costs ~${totalHaircutPct.toFixed(1)}% in slippage & DEX fees.`
              : `Rock-Solid Liquidity: You can exit ${ (100 - totalHaircutPct).toFixed(1) }% of this wallet's displayed value right now.`;

    // Aggregate portfolio exit curve
    const steps = [10, 25, 50, 75, 100];
    const portfolioExitCurve: ExitCurvePoint[] = steps.map((sellPct, idx) => {
      const paperUsd = round2(
        allReports.reduce((s, t) => s + (t.exitCurve[idx]?.paperUsd || 0), 0)
      );
      const realizableUsd = round2(
        allReports.reduce(
          (s, t) => s + (t.exitCurve[idx]?.realizableUsd || 0),
          0
        )
      );
      const haircutPct =
        paperUsd > 0
          ? round2(Math.min(100, ((paperUsd - realizableUsd) / paperUsd) * 100))
          : 0;
      return { sellPct, paperUsd, realizableUsd, haircutPct };
    });

    const response: WalletRealityResponse = {
      address,
      resolvedDomain,
      cluster,
      checkedAt: new Date().toISOString(),
      dataSourceTier: getActiveDataSourceTier(),
      solBalance: round4(solBalance),
      solPriceUsd: round2(solSpot.priceUsd),
      totalTokensFound,
      analyzedTokensCount: allReports.length,
      dustTokensHidden,
      totalPaperValueUsd,
      totalRealizableValueUsd,
      totalHaircutUsd,
      totalHaircutPct,
      totalMultiPoolSavingsUsd,
      trapValueUsd,
      slippageLossUsd,
      overallHealthScore,
      overallVerdict,
      overallHeadline,
      verdictBreakdown,
      portfolioExitCurve,
      tokens: allReports.slice(0, 40),
      rpcNotice,
    };

    return NextResponse.json(response);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze Solana wallet";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}
