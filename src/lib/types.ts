export type NetworkCluster = "mainnet-beta" | "devnet";

export type DataSourceTier =
  | "coingecko-pro"
  | "coingecko-demo"
  | "geckoterminal-public";

export type VerdictLevel = "safe" | "caution" | "thin" | "trap";

export interface PoolSnapshot {
  address: string;
  name: string;
  dex: string;
  reserveUsd: number;
  volume24hUsd: number;
  priceUsd: number;
  priceChange24hPct: number | null;
  txns24hBuys: number;
  txns24hSells: number;
  createdAt: string | null;
  feeRate: number;
  quoteSymbol: string;
  isSuspicious: boolean;
  suspicionReasons: string[];
}

export interface ExitCurvePoint {
  sellPct: number;
  paperUsd: number;
  realizableUsd: number;
  haircutPct: number;
}

export interface MintSecurityFlags {
  mintAuthorityEnabled: boolean | null;
  freezeAuthorityEnabled: boolean | null;
  decimals?: number;
  isToken2022?: boolean;
}

export interface JupiterLiveQuote {
  outUsdc: number;
  priceImpactPct: number | null;
  routeSteps: number;
}

export interface SmartExitRecipe {
  recommendedChunks: number;
  chunkSizeUsd: number;
  singleChunkImpactPct: number;
  estimatedSavingsVsDumpUsd: number;
  advice: string;
}

export interface TokenHoldingRaw {
  mint: string;
  amount: number;
  decimals: number;
  program: "native" | "spl-token" | "token-2022";
}

export interface TokenMetadataAndMarket {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsd: number;
  priceChange24hPct: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  totalReserveUsd: number;
  volume24hUsd: number;
  pools: PoolSnapshot[];
  coingeckoCoinId: string | null;
}

export interface TokenRealityReport {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  program: "native" | "spl-token" | "token-2022";
  amount: number;
  decimals: number;
  priceUsd: number;
  priceChange24hPct: number | null;
  paperValueUsd: number;
  realizableValueUsd: number;
  singleBestPoolValueUsd: number;
  multiPoolSavingsUsd: number;
  haircutUsd: number;
  haircutPct: number;
  maxSafeExitUsd: number;
  totalActiveLiquidityUsd: number;
  volume24hUsd: number;
  liquidityToHoldingRatio: number | null;
  healthScore: number;
  verdict: VerdictLevel;
  verdictLabel: string;
  plainSummary: string;
  warnings: string[];
  security: MintSecurityFlags;
  jupiterQuote: JupiterLiveQuote | null;
  exitRecipe: SmartExitRecipe | null;
  recommendedSlippageBps: number;
  jupiterSwapUrl: string;
  geckoTerminalUrl: string;
  pools: PoolSnapshot[];
  exitCurve: ExitCurvePoint[];
}

export interface WalletRealityResponse {
  address: string;
  resolvedDomain?: string | null;
  cluster: NetworkCluster;
  checkedAt: string;
  dataSourceTier: DataSourceTier;
  solBalance: number;
  solPriceUsd: number;
  totalTokensFound: number;
  analyzedTokensCount: number;
  dustTokensHidden: number;
  totalPaperValueUsd: number;
  totalRealizableValueUsd: number;
  totalHaircutUsd: number;
  totalHaircutPct: number;
  totalMultiPoolSavingsUsd: number;
  trapValueUsd: number;
  slippageLossUsd: number;
  overallHealthScore: number;
  overallVerdict: VerdictLevel;
  overallHeadline: string;
  verdictBreakdown: Record<VerdictLevel, number>;
  portfolioExitCurve: ExitCurvePoint[];
  tokens: TokenRealityReport[];
  rpcNotice: string | null;
}

export interface TrendingTokenStress {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  poolAddress: string;
  dex: string;
  priceUsd: number;
  priceChange24hPct: number | null;
  reserveUsd: number;
  volume24hUsd: number;
  buys24h: number;
  sells24h: number;
  createdAt: string | null;
  sell5kRealizableUsd: number;
  sell5kHaircutPct: number;
  sell25kRealizableUsd: number;
  sell25kHaircutPct: number;
  maxSafeExitUsd: number;
  verdictFor10k: VerdictLevel;
  geckoTerminalUrl: string;
  jupiterSwapUrl: string;
}

export interface TrendingPulseResponse {
  fetchedAt: string;
  dataSourceTier: DataSourceTier;
  solPriceUsd: number;
  solChange24hPct: number | null;
  items: TrendingTokenStress[];
}

export interface TokenSearchResult {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsd: number;
  reserveUsd: number;
  volume24hUsd: number;
  dex: string;
}
