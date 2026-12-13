import { NextRequest, NextResponse } from "next/server";
import {
  fetchMultiTokenMarkets,
  fetchTokenPoolsDeep,
  getActiveDataSourceTier,
} from "@/lib/coingecko";
import {
  analyzeTokenHolding,
  NATIVE_SOL_MINT,
  STABLE_MINTS,
} from "@/lib/liquidity-math";
import {
  fetchJupiterSellQuoteUsd,
  fetchMintAuthorities,
  isValidSolanaAddress,
} from "@/lib/solana";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mint = (searchParams.get("mint") || "").trim();
  const sellUsdRaw = Number(searchParams.get("sellUsd") || "10000");
  const sellUsd =
    Number.isFinite(sellUsdRaw) && sellUsdRaw > 0
      ? Math.min(sellUsdRaw, 10_000_000)
      : 10_000;

  if (!mint || !isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { error: "Enter a valid Solana token mint address (Base58)." },
      { status: 400 }
    );
  }

  try {
    const [marketMap, securityMap] = await Promise.all([
      fetchMultiTokenMarkets([mint]),
      fetchMintAuthorities([mint], "mainnet-beta"),
    ]);
    const market = marketMap.get(mint);
    if (!market) {
      return NextResponse.json(
        { error: "Token not found on Solana DEX pools." },
        { status: 404 }
      );
    }

    // Only issue a second deep-pools call if multi-token response returned fewer than 3 pools
    if (market.pools.length < 3) {
      const deepPools = await fetchTokenPoolsDeep(mint);
      if (deepPools.length > 0) {
        market.pools = deepPools;
        const sumReserve = deepPools.reduce((s, p) => s + p.reserveUsd, 0);
        if (sumReserve > market.totalReserveUsd) {
          market.totalReserveUsd = sumReserve;
        }
        if (market.priceUsd <= 0 && deepPools[0].priceUsd > 0) {
          market.priceUsd = deepPools[0].priceUsd;
        }
        if (market.symbol.endsWith("…") && deepPools[0].name.includes("/")) {
          market.symbol = deepPools[0].name.split("/")[0].trim();
          market.name = market.symbol;
        }
      }
    }

    const isKnownMajor = mint === NATIVE_SOL_MINT || STABLE_MINTS.has(mint);
    if (
      !isKnownMajor &&
      market.pools.length === 0 &&
      market.priceUsd <= 0 &&
      market.totalReserveUsd <= 0
    ) {
      return NextResponse.json(
        { error: "Token not found on Solana DEX pools." },
        { status: 404 }
      );
    }

    const sec = securityMap.get(mint);
    const decimals = sec?.decimals ?? 6;
    const tokenAmount = market.priceUsd > 0 ? sellUsd / market.priceUsd : 0;
    const jupiterQuote = await fetchJupiterSellQuoteUsd(
      mint,
      tokenAmount,
      decimals
    );

    const report = analyzeTokenHolding(
      {
        mint,
        amount: tokenAmount,
        decimals,
        program:
          mint === NATIVE_SOL_MINT
            ? "native"
            : sec?.isToken2022
              ? "token-2022"
              : "spl-token",
      },
      market,
      { security: sec, jupiterQuote }
    );

    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      dataSourceTier: getActiveDataSourceTier(),
      simulatedSellUsd: sellUsd,
      report,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze token liquidity";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
