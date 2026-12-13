import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeTokenHolding,
  computeMaxSafeExitUsd,
  computeOptimalMultiPoolExitUsd,
  computeSinglePoolExitUsd,
  NATIVE_SOL_MINT,
  STABLE_MINTS,
  USDC_MINT,
} from "../src/lib/liquidity-math.ts";
import {
  isValidSolanaAddress,
  toBaseUnitsBigInt,
} from "../src/lib/solana.ts";

test("Single-pool constant product exit reflects thin-pool slippage accurately", () => {
  const out = computeSinglePoolExitUsd(8000, 12000, 0.003);
  assert.ok(out > 3400 && out < 3450, `Expected ~3424, got ${out}`);
});

test("Optimal multi-pool split strictly improves realizable exit over single pool", () => {
  const pools = [20000, 15000, 10000].map((reserveUsd, i) => ({
    address: `pool-${i}`,
    name: `T / USDC`,
    dex: "raydium",
    reserveUsd,
    volume24hUsd: 50000,
    priceUsd: 1,
    priceChange24hPct: 0,
    txns24hBuys: 100,
    txns24hSells: 100,
    createdAt: null,
    feeRate: 0.003,
    quoteSymbol: "USDC",
    isSuspicious: false,
    suspicionReasons: [],
  }));
  const res = computeOptimalMultiPoolExitUsd(10000, pools);
  assert.ok(res.multiPoolOutUsd > res.singleBestOutUsd);
  assert.ok(res.multiPoolOutUsd < 10000);
});

test("Deep liquidity pool has minimal haircut (< 0.5%) on retail size", () => {
  const out = computeSinglePoolExitUsd(5000, 50_000_000, 0.0025);
  const haircutPct = ((5000 - out) / 5000) * 100;
  assert.ok(haircutPct < 0.5, `Expected < 0.5% haircut, got ${haircutPct}%`);
});

test("NaN, Infinity, extreme overflow, and invalid targetPriceImpact are guarded", () => {
  assert.equal(computeSinglePoolExitUsd(NaN, 10000), 0);
  assert.equal(computeSinglePoolExitUsd(Infinity, 10000), 0);
  assert.equal(computeSinglePoolExitUsd(1e200, 1e200), computeSinglePoolExitUsd(1e200, 1e200));
  assert.ok(Number.isFinite(computeSinglePoolExitUsd(1e200, 1e200)));
  assert.equal(computeMaxSafeExitUsd(100000, 1), 0);
  assert.equal(computeMaxSafeExitUsd(100000, NaN), 0);
});

test("toBaseUnitsBigInt scales large 9-decimal bags accurately without MAX_SAFE_INTEGER clamp", () => {
  // 250,000,000 tokens * 10^9 = 250_000_000_000_000_000n (> Number.MAX_SAFE_INTEGER)
  const raw = toBaseUnitsBigInt(250_000_000, 9);
  assert.equal(raw, 250_000_000_000_000_000n);
  // Overflow above u64::MAX returns null
  assert.equal(toBaseUnitsBigInt(1e15, 9), null);
});

test("isValidSolanaAddress rejects non-32-byte Base58 strings and accepts real pubkeys", () => {
  assert.equal(isValidSolanaAddress("z".repeat(44)), false);
  assert.equal(isValidSolanaAddress("2".repeat(32)), false);
  assert.equal(isValidSolanaAddress(USDC_MINT), true);
  assert.equal(isValidSolanaAddress(NATIVE_SOL_MINT), true);
});

test("Whale native SOL exit is smooth across $2.5M boundary and USDC swap link targets SOL", () => {
  const solMarket = {
    mint: NATIVE_SOL_MINT,
    symbol: "SOL",
    name: "Solana",
    imageUrl: null,
    priceUsd: 100,
    priceChange24hPct: 0,
    fdvUsd: null,
    marketCapUsd: null,
    totalReserveUsd: 10_000_000,
    volume24hUsd: 20_000_000,
    pools: [],
    coingeckoCoinId: "solana",
  };
  const r1 = analyzeTokenHolding(
    { mint: NATIVE_SOL_MINT, amount: 24_999, decimals: 9, program: "native" },
    solMarket
  );
  const r2 = analyzeTokenHolding(
    { mint: NATIVE_SOL_MINT, amount: 25_001, decimals: 9, program: "native" },
    solMarket
  );
  // No cliff drop at $2.5M
  assert.ok(r2.realizableValueUsd > r1.realizableValueUsd);
  assert.ok(Math.abs(r2.haircutPct - r1.haircutPct) < 0.05);

  // Canonical stablecoin mint check & non-self USDC swap link
  assert.equal(STABLE_MINTS.has(USDC_MINT), true);
  const usdcReport = analyzeTokenHolding(
    { mint: USDC_MINT, amount: 1000, decimals: 6, program: "spl-token" },
    { ...solMarket, mint: USDC_MINT, symbol: "USDC", name: "USD Coin", priceUsd: 1 }
  );
  assert.equal(
    usdcReport.jupiterSwapUrl,
    `https://jup.ag/swap/${USDC_MINT}-${NATIVE_SOL_MINT}`
  );
});
