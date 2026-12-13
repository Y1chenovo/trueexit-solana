import { formatUsd } from "@/lib/format";
import { NATIVE_SOL_MINT, STABLE_MINTS } from "@/lib/liquidity-math";
import type {
  TokenRealityReport,
  VerdictLevel,
  WalletRealityResponse,
} from "@/lib/types";

export type Locale = "en" | "zh" | "ja" | "ko" | "es";

export const LOCALE_OPTIONS: Array<{
  code: Locale;
  short: string;
  label: string;
}> = [
  { code: "en", short: "EN", label: "English" },
  { code: "zh", short: "中文", label: "简体中文" },
  { code: "ja", short: "日本語", label: "日本語" },
  { code: "ko", short: "한국어", label: "한국어" },
  { code: "es", short: "ES", label: "Español" },
];

export function detectBrowserLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const lang = (navigator.language || "en").toLowerCase();
  if (lang.startsWith("zh")) return "zh";
  if (lang.startsWith("ja")) return "ja";
  if (lang.startsWith("ko")) return "ko";
  if (lang.startsWith("es")) return "es";
  return "en";
}

export const DICT = {
  en: {
    navWallet: "Portfolio",
    navStress: "Token Check",
    navPulse: "Pulse",
    methodology: "Methodology",
    connectWallet: "Connect Wallet",
    mainnet: "Mainnet",
    devnet: "Devnet",
    welcomeTitle1: "Know what your Solana wallet",
    welcomeTitle2: "is really worth to sell.",
    welcomeSub:
      "Real multi-pool DEX cash-out value, liquidity depth, and on-chain safety — read-only, zero signing.",
    inspectBtn: "Inspect",
    orConnect: "or",
    liveSnapshot: "Live Solana Exit Depth ($25K Sell)",
    viewAllPulse: "View all markets",
    searchPlaceholder: "Search address or .sol domain...",
    savedWallets: "Watchlist",
    recentWallets: "Recent",
    notableWallets: "Explore Solana Wallets",
    saveWallet: "Watch",
    savedWallet: "Watching",
    updatedJustNow: "Updated just now",
    updatedAgo: "Updated",
    paperValue: "Paper Value",
    walletShows: "Wallet shows",
    trueExit: "Realizable Value",
    trueExitSub: "Cashable across Solana DEXs",
    multiPoolSaved: "saved via routing",
    liquidityGap: "Exit Gap",
    healthScore: "Liquidity Score",
    solLiquid: "SOL liquid",
    whereMoneyGoes: "Immediate Exit Breakdown",
    realCash: "Cashable",
    slippageFees: "Slippage & Fees",
    liquidityTraps: "Illiquid",
    showCurve: "Exit Impact Curve",
    hideCurve: "Hide Curve",
    curveTitle: "Portfolio Exit Curve (10% → 100% Sale)",
    curveSub: "Dashed = Paper value · Solid = Realizable cash after impact & fees.",
    pricedAssets: "assets",
    dustFiltered: "dust hidden",
    filterAll: "All",
    filterTraps: "Illiquid",
    filterThin: "Thin",
    filterCaution: "Moderate",
    filterSafe: "Liquid",
    filterPlaceholder: "Search assets…",
    sortPaper: "Sort: Paper Value",
    sortCash: "Sort: Cash-Out",
    sortHaircut: "Sort: Highest Impact",
    sortDepth: "Sort: Pool Depth",
    colAsset: "Asset",
    colPaper: "Paper",
    colTrueExit: "Realizable",
    colImpact: "Impact",
    colVerdict: "Status",
    noMatch: "No holdings match this filter.",
    verdictSafe: "Liquid",
    verdictCaution: "Moderate",
    verdictThin: "Thin Pool",
    verdictTrap: "Illiquid",
    pulseDeep: "Liquid",
    pulseModerate: "Moderate",
    pulseThin: "Thin Pool",
    pulseTrap: "Illiquid",
    poolPrefix: "Depth",
    resPrefix: "Depth",
    freezeBadge: "Freeze Auth",
    revokedBadge: "Revoked",
    safeSingleSell: "Safe <2% order",
    vol24h: "24h Vol",
    jupiterLive: "Jupiter Executable Quote",
    hops: "hops",
    hop: "hop",
    smartRecipe: "Staggered Exit Plan",
    tranches: "tranches",
    estSaved: "Est. saved",
    staggeredHint: "by splitting into staggered orders instead of market dumping.",
    partialSim: "Sell Simulator",
    ofBag: "of position",
    sellPortion: "Selling",
    estCashOut: "Est. Proceeds",
    exitJupiter: "Swap on Jupiter",
    poolsBtn: "Pools",
    activePools: "Liquidity Venues",
    copyMint: "Copy address",
    copied: "Copied",
    shareBtn: "Share",
    shareReceipt: "Receipt Card",
    copyLink: "Copy Share Link",
    linkCopied: "Link Copied",
    copyBlink: "Copy Solana Blink",
    blinkCopied: "Blink Copied",
    receiptTitle: "Portfolio Liquidity Receipt",
    receiptSub: "Preview before saving or sharing.",
    copyX: "Copy X Post",
    copiedX: "Copied",
    downloadPng: "Save PNG",
    selectedForExit: "selected for Exit Plan",
    clearSelection: "Clear",
    openExitPlan: "Review Exit Plan",
    exitPlanTitle: "Staggered Exit Plan",
    noWalletExt: "No Solana wallet extension found. Search any address or .sol domain above.",
    walletCancel: "Wallet connection cancelled.",
    // Token Check
    stressTitle: "Token Liquidity Check",
    stressSub:
      "Check how much cash you can actually recover before buying any Solana token.",
    stressPlaceholder: "Search token by name, ticker (NVDAx, WIF, BONK) or address...",
    stressMatches: "Solana Tokens",
    stressCurveTitle: "Exit Curve by Order Size",
    stressCurveSub: "Estimated cash-out across active Solana DEX pools.",
    simulateExit: "Check",
    simulating: "Checking…",
    popular: "Popular:",
    plannedSize: "Order Size (USD)",
    ifYouSell: "Position Value",
    mintAuth: "Mint Authority",
    freezeAuth: "Freeze Authority",
    revoked: "Revoked",
    enabled: "Active",
    unknown: "Unknown",
    swapJupiter: "Swap on Jupiter",
    inspectPools: "View Pools",
    // Pulse
    pulseTitle: "Solana Liquidity Pulse",
    pulseSubPre: "Real-time exit depth across active Solana markets for a ",
    pulseSubPost: " market sell.",
    pulseAll: "All Markets",
    pulseLiquid: "Liquid",
    pulseTraps: "High Impact",
    refresh: "Refresh",
    sellReceive: "Est. Proceeds",
    stressTestBtn: "Inspect Token",
    // Footer & Methodology
    footerDesc: "Read-only Solana liquidity analytics. Never asks for seed phrases or signatures.",
    networkLabel: "Network",
    dataPowered: "Market data by",
    methodTitle: "How TrueExit Calculates Realizable Value",
    methodIntro:
      "Every estimate is computed directly from live on-chain Solana balances, DEX pool depth, and Jupiter routing:",
    method1Title: "1. Multi-Pool Constant-Product Routing",
    method1Body:
      "We fetch active pools across Raydium, Orca, Meteora, and PumpSwap via CoinGecko Onchain API & GeckoTerminal, split sells proportionally across quote-side depth (r = reserve / 2) net of venue fees, and conservatively discount stale zero-volume pools.",
    method2Title: "2. Live Jupiter v1 Quote Verification",
    method2Body:
      "For top holdings and single-token checks, TrueExit fetches live executable Jupiter v1 routes (token → USDC) in parallel so you can compare analytical pool impact directly against executable swap quotes.",
    method3Title: "3. On-Chain .sol Resolution & Authority Checks",
    method3Body:
      "Solana Name Service (.sol) domains are resolved directly via on-chain PDA lookup, and Mint/Freeze authorities are verified in batches via Solana RPC.",
    methodNote:
      "Note: Concentrated liquidity (CLMM) tick gaps, MEV, and Token-2022 transfer-fee hooks can affect final execution. Always review final slippage in Jupiter before confirming.",
    close: "Close",
  },
  zh: {
    navWallet: "资产组合",
    navStress: "代币体检",
    navPulse: "市场脉冲",
    methodology: "计算说明",
    connectWallet: "连接钱包",
    mainnet: "主网",
    devnet: "测试网",
    welcomeTitle1: "看清你的 Solana 钱包",
    welcomeTitle2: "卖出时真正能到手多少钱。",
    welcomeSub:
      "基于全网活跃 DEX 深度与 Jupiter 实盘路由，秒查真实可卖出净值与链上权限，纯只读无需签名。",
    inspectBtn: "查询净值",
    orConnect: "或",
    liveSnapshot: "Solana 实时市场变现深度（$25K 卖单）",
    viewAllPulse: "全部市场",
    searchPlaceholder: "搜索钱包地址或 .sol 域名...",
    savedWallets: "收藏钱包",
    recentWallets: "最近查看",
    notableWallets: "探索 Solana 地址",
    saveWallet: "收藏",
    savedWallet: "已收藏",
    updatedJustNow: "刚刚更新",
    updatedAgo: "更新于",
    paperValue: "账面估值",
    walletShows: "钱包显示",
    trueExit: "真实可变现净值",
    trueExitSub: "跨 Solana 主流 DEX 实算到手",
    multiPoolSaved: "多池拆单多省",
    liquidityGap: "流动性缺口",
    healthScore: "流动性评分",
    solLiquid: "SOL 高流动资产",
    whereMoneyGoes: "即时变现资金去向",
    realCash: "真实可到手",
    slippageFees: "滑点与手续费",
    liquidityTraps: "浅池不可变现",
    showCurve: "卖出冲击曲线",
    hideCurve: "收起曲线",
    curveTitle: "全组合卖出曲线（卖出 10% → 100%）",
    curveSub: "虚线 = 账面估值 · 实线 = 扣除滑点与手续费后的真实到手。",
    pricedAssets: "项资产",
    dustFiltered: "个粉尘已隐藏",
    filterAll: "全部",
    filterTraps: "难以变现",
    filterThin: "浅池",
    filterCaution: "注意滑点",
    filterSafe: "流动性好",
    filterPlaceholder: "搜索持仓代币…",
    sortPaper: "按账面估值",
    sortCash: "按可卖出净值",
    sortHaircut: "按滑点损耗",
    sortDepth: "按池子深度",
    colAsset: "资产",
    colPaper: "账面估值",
    colTrueExit: "可卖出净值",
    colImpact: "预估冲击",
    colVerdict: "流动性状态",
    noMatch: "当前筛选条件下暂无持仓。",
    verdictSafe: "流动性充沛",
    verdictCaution: "中等滑点",
    verdictThin: "浅池预警",
    verdictTrap: "难以变现",
    pulseDeep: "深池",
    pulseModerate: "中等",
    pulseThin: "浅池",
    pulseTrap: "高冲击",
    poolPrefix: "深度",
    resPrefix: "深度",
    freezeBadge: "可冻结",
    revokedBadge: "权限已弃",
    safeSingleSell: "<2% 冲击安全单",
    vol24h: "24h 成交",
    jupiterLive: "Jupiter 可执行实盘报价",
    hops: "跳路由",
    hop: "跳路由",
    smartRecipe: "分批安全退出方案",
    tranches: "批拆单",
    estSaved: "预计多保住",
    staggeredHint: "通过分批挂单卖出替代一次性砸盘。",
    partialSim: "卖出模拟器",
    ofBag: "持仓比例",
    sellPortion: "卖出估值",
    estCashOut: "预计到手",
    exitJupiter: "前往 Jupiter 兑换",
    poolsBtn: "池子",
    activePools: "活跃流动性池",
    copyMint: "复制合约地址",
    copied: "已复制",
    shareBtn: "分享",
    shareReceipt: "生成净值卡片",
    copyLink: "复制分享链接",
    linkCopied: "链接已复制",
    copyBlink: "复制 Solana Blink",
    blinkCopied: "Blink 已复制",
    receiptTitle: "钱包真实净值卡片",
    receiptSub: "预览确认后可保存高清图片或分享。",
    copyX: "复制 X 文案",
    copiedX: "已复制",
    downloadPng: "保存高清 PNG",
    selectedForExit: "项已加入退出计划",
    clearSelection: "清空",
    openExitPlan: "查看退出计划",
    exitPlanTitle: "分批退出执行清单",
    noWalletExt: "未检测到浏览器 Solana 钱包插件，可直接在顶部搜索任意地址或 .sol 域名。",
    walletCancel: "已取消钱包连接。",
    stressTitle: "单币流动性深度体检",
    stressSub: "买入任意 Solana 代币前，先查清不同仓位下的真实变现净值与合约权限。",
    stressPlaceholder: "输入代币名称、代号（如 NVDAx、WIF、BONK）或合约地址...",
    stressMatches: "Solana 代币匹配",
    stressCurveTitle: "不同卖出规模的实际到手曲线",
    stressCurveSub: "基于全网活跃 DEX 流动性池实时测算。",
    simulateExit: "测算",
    simulating: "测算中…",
    popular: "常用：",
    plannedSize: "计划卖出金额 (USD)",
    ifYouSell: "持仓估值",
    mintAuth: "增发权限",
    freezeAuth: "冻结权限",
    revoked: "已丢弃",
    enabled: "仍开启",
    unknown: "未知",
    swapJupiter: "前往 Jupiter 交易",
    inspectPools: "查看池子",
    pulseTitle: "Solana 市场流动性脉冲",
    pulseSubPre: "追踪活跃 Solana 市场，实时测算立即市价卖出 ",
    pulseSubPost: " 的实际到手金额。",
    pulseAll: "全部市场",
    pulseLiquid: "流动性好",
    pulseTraps: "高滑点预警",
    refresh: "刷新",
    sellReceive: "预计到手",
    stressTestBtn: "查看详情",
    footerDesc: "纯只读 Solana 流动性分析工具，绝不索取助记词或诱导签名。",
    networkLabel: "网络",
    dataPowered: "行情与池子数据：",
    methodTitle: "真实可变现净值的计算方式",
    methodIntro: "所有结果均直接来源于链上余额、DEX 资金池深度与 Jupiter 实时路由：",
    method1Title: "1. 多池恒定乘积拆单模型",
    method1Body:
      "通过 CoinGecko Onchain API 与 GeckoTerminal 拉取 Raydium、Orca、Meteora、PumpSwap 的活跃池子，按报价端深度（r = Reserve / 2）做最优比例拆单并扣除池子费率，同时对零成交僵尸池保守折价。",
    method2Title: "2. Jupiter v1 实时路由报价",
    method2Body:
      "针对头部持仓与单币体检目标，并发查询 Jupiter v1 可执行路由报价（Token → USDC），直接呈现链上可成交金额。",
    method3Title: "3. 链上 .sol 域名与权限核验",
    method3Body:
      "通过 Solana Name Service PDA 直接链上解析 .sol 域名，并批量读取链上 Mint 账户核验增发与冻结权限。",
    methodNote:
      "提示：集中流动性（CLMM）刻度断层、MEV 及 Token-2022 转账税可能导致实盘成交与估算存在细微偏差，交易前请以 Jupiter 最终报价为准。",
    close: "关闭",
  },
  ja: {
    navWallet: "ポートフォリオ",
    navStress: "トークン診断",
    navPulse: "マーケット",
    methodology: "算出ロジック",
    connectWallet: "ウォレット接続",
    mainnet: "Mainnet",
    devnet: "Devnet",
    welcomeTitle1: "Solana ウォレットを売ったら",
    welcomeTitle2: "実際にいくら残るかを可視化。",
    welcomeSub:
      "DEX流動性深度とJupiter実ルートから実質売却額と権限安全性を算出。読み取り専用・署名不要。",
    inspectBtn: "診断する",
    orConnect: "または",
    liveSnapshot: "Solana リアルタイム流動性（$25K売却）",
    viewAllPulse: "すべて表示",
    searchPlaceholder: "アドレスまたは .sol ドメインを検索...",
    savedWallets: "お気に入り",
    recentWallets: "最近見たウォレット",
    notableWallets: "注目の Solana ウォレット",
    saveWallet: "保存",
    savedWallet: "保存済",
    updatedJustNow: "たった今更新",
    updatedAgo: "更新",
    paperValue: "帳簿評価額",
    walletShows: "ウォレット表示",
    trueExit: "実質売却可能額",
    trueExitSub: "Solana DEX 全体での実効受取額",
    multiPoolSaved: "分割ルート節約",
    liquidityGap: "流動性ギャップ",
    healthScore: "流動性スコア",
    solLiquid: "SOL 流動資産",
    whereMoneyGoes: "即時売却時の内訳",
    realCash: "実質受取",
    slippageFees: "スリッページ・手数料",
    liquidityTraps: "流動性不足",
    showCurve: "売却インパクト曲線",
    hideCurve: "曲線を閉じる",
    curveTitle: "全体売却カーブ（10% → 100%）",
    curveSub: "点線 = 帳簿評価額 · 実線 = 衝撃控除後の実質受取額。",
    pricedAssets: "銘柄",
    dustFiltered: "件のダスト非表示",
    filterAll: "すべて",
    filterTraps: "換金困難",
    filterThin: "薄いプール",
    filterCaution: "注意",
    filterSafe: "良好",
    filterPlaceholder: "銘柄を検索…",
    sortPaper: "並替: 帳簿評価額",
    sortCash: "並替: 実質売却額",
    sortHaircut: "並替: 衝撃が大きい順",
    sortDepth: "並替: プール深さ",
    colAsset: "資産",
    colPaper: "帳簿評価",
    colTrueExit: "実質売却額",
    colImpact: "衝撃",
    colVerdict: "状態",
    noMatch: "該当する資産がありません。",
    verdictSafe: "流動性良好",
    verdictCaution: "中程度",
    verdictThin: "薄いプール",
    verdictTrap: "換金困難",
    pulseDeep: "良好",
    pulseModerate: "中程度",
    pulseThin: "薄い",
    pulseTrap: "高衝撃",
    poolPrefix: "深さ",
    resPrefix: "深さ",
    freezeBadge: "凍結権限あり",
    revokedBadge: "権限放棄済",
    safeSingleSell: "<2% 安全売却枠",
    vol24h: "24h 出来高",
    jupiterLive: "Jupiter 実執行見積",
    hops: "ホップ",
    hop: "ホップ",
    smartRecipe: "分割売却プラン",
    tranches: "回分割",
    estSaved: "推定節約",
    staggeredHint: "一括売却を避け分割注文することでスリッページを抑えます。",
    partialSim: "売却シミュレーター",
    ofBag: "保有比",
    sellPortion: "売却評価額",
    estCashOut: "推定受取額",
    exitJupiter: "Jupiterでスワップ",
    poolsBtn: "プール",
    activePools: "稼働流動性プール",
    copyMint: "アドレスをコピー",
    copied: "コピー済",
    shareBtn: "共有",
    shareReceipt: "レシート画像",
    copyLink: "共有リンクをコピー",
    linkCopied: "コピー済",
    copyBlink: "Solana Blinkをコピー",
    blinkCopied: "Blinkコピー済",
    receiptTitle: "流動性診断レシート",
    receiptSub: "保存または共有前にプレビューできます。",
    copyX: "X投稿文コピー",
    copiedX: "コピー済",
    downloadPng: "PNG保存",
    selectedForExit: "銘柄を選択中",
    clearSelection: "解除",
    openExitPlan: "売却プランを見る",
    exitPlanTitle: "分割売却プラン",
    noWalletExt: "Solanaウォレット拡張機能が見つかりません。上部から直接検索できます。",
    walletCancel: "接続がキャンセルされました。",
    stressTitle: "トークン流動性チェック",
    stressSub: "購入前に実際の売却受取額とオンチェーン権限を確認できます。",
    stressPlaceholder: "銘柄名・ティッカー（NVDAx, WIF, BONK）またはアドレス...",
    stressMatches: "Solana トークン候補",
    stressCurveTitle: "注文サイズ別の実質売却カーブ",
    stressCurveSub: "アクティブな Solana DEX プールから試算。",
    simulateExit: "確認",
    simulating: "確認中…",
    popular: "人気：",
    plannedSize: "売却サイズ (USD)",
    ifYouSell: "保有評価額",
    mintAuth: "発行権限",
    freezeAuth: "凍結権限",
    revoked: "放棄済",
    enabled: "有効",
    unknown: "不明",
    swapJupiter: "Jupiterで取引",
    inspectPools: "プール一覧",
    pulseTitle: "Solana 流動性パルス",
    pulseSubPre: "話題の Solana マーケットで ",
    pulseSubPost: " を即時売却した場合の実質受取額。",
    pulseAll: "すべて",
    pulseLiquid: "流動性良好",
    pulseTraps: "高衝撃",
    refresh: "更新",
    sellReceive: "推定受取",
    stressTestBtn: "詳細を見る",
    footerDesc: "読み取り専用の Solana 流動性分析ツール。秘密鍵や署名は不要です。",
    networkLabel: "ネットワーク",
    dataPowered: "データ提供：",
    methodTitle: "実質売却可能額の算出ロジック",
    methodIntro: "オンチェーン残高・DEXプール深さ・Jupiter実ルートから直接算出しています：",
    method1Title: "1. マルチプール最適分割モデル",
    method1Body:
      "CoinGecko Onchain APIとGeckoTerminalからRaydium・Orca・Meteora・PumpSwapのプールを取得し、深度に応じて分割売却を算出します。",
    method2Title: "2. Jupiter v1 実執行見積",
    method2Body: "主要保有資産と単体チェックに対しJupiter v1見積を並列取得して表示します。",
    method3Title: "3. オンチェーン .sol 解決 & 権限確認",
    method3Body: "SNS PDA導出による .sol 解決とMint/Freeze権限の一括確認を行います。",
    methodNote: "注意：CLMMティック段差・MEV・Token-2022転送手数料により実約定は前後する場合があります。",
    close: "閉じる",
  },
  ko: {
    navWallet: "포트폴리오",
    navStress: "토큰 진단",
    navPulse: "마켓 펄스",
    methodology: "계산 원리",
    connectWallet: "지갑 연결",
    mainnet: "Mainnet",
    devnet: "Devnet",
    welcomeTitle1: "내 솔라나 지갑을 지금 팔면",
    welcomeTitle2: "실제로 얼마를 받는지 확인하세요.",
    welcomeSub:
      "DEX 유동성 깊이와 Jupiter 실시간 라우팅으로 실수령액과 온체인 권한을 계산합니다. 읽기 전용.",
    inspectBtn: "조회하기",
    orConnect: "또는",
    liveSnapshot: "솔라나 실시간 유동성 깊이 ($25K 매도)",
    viewAllPulse: "전체 보기",
    searchPlaceholder: "지갑 주소 또는 .sol 도메인 검색...",
    savedWallets: "관심 지갑",
    recentWallets: "최근 조회",
    notableWallets: "솔라나 지갑 탐색",
    saveWallet: "저장",
    savedWallet: "저장됨",
    updatedJustNow: "방금 업데이트",
    updatedAgo: "업데이트",
    paperValue: "표시 평가액",
    walletShows: "지갑 표시",
    trueExit: "실질 현금화 가치",
    trueExitSub: "솔라나 DEX 실수령 추정치",
    multiPoolSaved: "분할 라우팅 절감",
    liquidityGap: "유동성 격차",
    healthScore: "유동성 점수",
    solLiquid: "SOL 고유동성",
    whereMoneyGoes: "즉시 매도 시 자금 내역",
    realCash: "현금화 가능",
    slippageFees: "슬리피지·수수료",
    liquidityTraps: "유동성 부족",
    showCurve: "매도 충격 곡선",
    hideCurve: "곡선 접기",
    curveTitle: "포트폴리오 매도 곡선 (10% → 100%)",
    curveSub: "점선 = 표시 평가액 · 실선 = 충격 차감 후 실수령액.",
    pricedAssets: "개 자산",
    dustFiltered: "개 먼지 숨김",
    filterAll: "전체",
    filterTraps: "출금 곤란",
    filterThin: "얇은 풀",
    filterCaution: "주의",
    filterSafe: "양호",
    filterPlaceholder: "자산 검색…",
    sortPaper: "정렬: 평가액순",
    sortCash: "정렬: 실수령순",
    sortHaircut: "정렬: 충격 큰순",
    sortDepth: "정렬: 풀 깊이순",
    colAsset: "자산",
    colPaper: "평가액",
    colTrueExit: "실수령액",
    colImpact: "충격",
    colVerdict: "상태",
    noMatch: "일치하는 자산이 없습니다.",
    verdictSafe: "유동성 양호",
    verdictCaution: "보통",
    verdictThin: "얇은 풀",
    verdictTrap: "출금 곤란",
    pulseDeep: "양호",
    pulseModerate: "보통",
    pulseThin: "얇음",
    pulseTrap: "고충격",
    poolPrefix: "깊이",
    resPrefix: "깊이",
    freezeBadge: "동결 권한",
    revokedBadge: "권한 포기",
    safeSingleSell: "<2% 안전 매도",
    vol24h: "24h 거래량",
    jupiterLive: "Jupiter 실체결 견적",
    hops: "홉",
    hop: "홉",
    smartRecipe: "분할 출구 플랜",
    tranches: "회 분할",
    estSaved: "예상 절감",
    staggeredHint: "일괄 매도 대신 분할 주문으로 슬리피지를 줄입니다.",
    partialSim: "매도 시뮬레이터",
    ofBag: "비중",
    sellPortion: "매도 규모",
    estCashOut: "예상 수령",
    exitJupiter: "Jupiter에서 스왑",
    poolsBtn: "풀",
    activePools: "활성 유동성 풀",
    copyMint: "주소 복사",
    copied: "복사됨",
    shareBtn: "공유",
    shareReceipt: "영수증 카드",
    copyLink: "공유 링크 복사",
    linkCopied: "복사됨",
    copyBlink: "Solana Blink 복사",
    blinkCopied: "Blink 복사됨",
    receiptTitle: "유동성 진단 영수증",
    receiptSub: "저장하거나 공유하기 전에 미리 확인하세요.",
    copyX: "X 문구 복사",
    copiedX: "복사됨",
    downloadPng: "PNG 저장",
    selectedForExit: "개 선택됨",
    clearSelection: "해제",
    openExitPlan: "출구 플랜 보기",
    exitPlanTitle: "분할 출구 실행 플랜",
    noWalletExt: "솔라나 지갑 확장이 없습니다. 상단에서 주소나 .sol 도메인을 직접 검색하세요.",
    walletCancel: "연결이 취소되었습니다.",
    stressTitle: "토큰 유동성 진단",
    stressSub: "매수 전 주문 규모별 실제 현금화 금액과 온체인 권한을 확인하세요.",
    stressPlaceholder: "토큰명, 티커(NVDAx, WIF, BONK) 또는 주소 검색...",
    stressMatches: "솔라나 토큰",
    stressCurveTitle: "주문 규모별 매도 곡선",
    stressCurveSub: "활성 솔라나 DEX 풀 기준 실시간 계산.",
    simulateExit: "확인",
    simulating: "조회 중…",
    popular: "인기:",
    plannedSize: "매도 규모 (USD)",
    ifYouSell: "포지션 가치",
    mintAuth: "발행 권한",
    freezeAuth: "동결 권한",
    revoked: "포기됨",
    enabled: "활성",
    unknown: "알 수 없음",
    swapJupiter: "Jupiter에서 거래",
    inspectPools: "풀 보기",
    pulseTitle: "솔라나 유동성 펄스",
    pulseSubPre: "활성 솔라나 마켓에서 ",
    pulseSubPost: " 즉시 매도 시 실제 수령액.",
    pulseAll: "전체",
    pulseLiquid: "유동성 양호",
    pulseTraps: "고충격",
    refresh: "새로고침",
    sellReceive: "예상 수령",
    stressTestBtn: "상세 진단",
    footerDesc: "읽기 전용 솔라나 유동성 분석 도구입니다. 시드나 서명을 요구하지 않습니다.",
    networkLabel: "네트워크",
    dataPowered: "데이터 제공:",
    methodTitle: "실질 현금화 가치 계산 원리",
    methodIntro: "온체인 잔고, DEX 풀 깊이, Jupiter 실시간 라우팅에서 직접 계산합니다:",
    method1Title: "1. 멀티풀 분할 AMM 모델",
    method1Body: "Raydium, Orca, Meteora, PumpSwap 풀 깊이에 비례해 최적 분할 매도를 계산합니다.",
    method2Title: "2. Jupiter v1 실시간 견적",
    method2Body: "상위 보유 종목과 단일 진단 토큰에 대해 Jupiter v1 실체결 견적을 병렬 조회합니다.",
    method3Title: "3. 온체인 .sol 해석 & 권한 점검",
    method3Body: "Solana Name Service PDA로 .sol 도메인을 직접 해석하고 Mint/Freeze 권한을 검증합니다.",
    methodNote: "참고: CLMM 틱 구간, MEV, Token-2022 전송 수수료에 따라 실제 체결액은 다소 달라질 수 있습니다.",
    close: "닫기",
  },
  es: {
    navWallet: "Portafolio",
    navStress: "Analizar Token",
    navPulse: "Pulso",
    methodology: "Metodología",
    connectWallet: "Conectar Wallet",
    mainnet: "Mainnet",
    devnet: "Devnet",
    welcomeTitle1: "Descubre cuánto vale tu wallet",
    welcomeTitle2: "de Solana al vender de verdad.",
    welcomeSub:
      "Efectivo real en DEXs de Solana, profundidad de liquidez y permisos on-chain — solo lectura, sin firmas.",
    inspectBtn: "Analizar",
    orConnect: "o",
    liveSnapshot: "Liquidez Real en Solana (Venta $25K)",
    viewAllPulse: "Ver todos",
    searchPlaceholder: "Buscar dirección o dominio .sol...",
    savedWallets: "Guardadas",
    recentWallets: "Recientes",
    notableWallets: "Explorar Wallets Solana",
    saveWallet: "Guardar",
    savedWallet: "Guardada",
    updatedJustNow: "Actualizado ahora",
    updatedAgo: "Actualizado",
    paperValue: "Valor en Papel",
    walletShows: "Tu wallet muestra",
    trueExit: "Valor Realizable",
    trueExitSub: "Efectivo real en DEXs de Solana",
    multiPoolSaved: "ahorrado en ruta",
    liquidityGap: "Brecha de Salida",
    healthScore: "Salud Liquidez",
    solLiquid: "SOL líquido",
    whereMoneyGoes: "Desglose de Salida Inmediata",
    realCash: "Realizable",
    slippageFees: "Slippage y Fees",
    liquidityTraps: "Ilíquido",
    showCurve: "Curva de Impacto",
    hideCurve: "Ocultar Curva",
    curveTitle: "Curva de Salida del Portafolio (10% → 100%)",
    curveSub: "Punteada = Papel · Sólida = Efectivo real tras impacto y comisiones.",
    pricedAssets: "activos",
    dustFiltered: "polvo oculto",
    filterAll: "Todos",
    filterTraps: "Ilíquidos",
    filterThin: "Delgados",
    filterCaution: "Moderados",
    filterSafe: "Líquidos",
    filterPlaceholder: "Filtrar activos…",
    sortPaper: "Orden: Papel",
    sortCash: "Orden: Realizable",
    sortHaircut: "Orden: Mayor Impacto",
    sortDepth: "Orden: Profundidad",
    colAsset: "Activo",
    colPaper: "Papel",
    colTrueExit: "Realizable",
    colImpact: "Impacto",
    colVerdict: "Estado",
    noMatch: "No hay activos que coincidan.",
    verdictSafe: "Líquido",
    verdictCaution: "Moderado",
    verdictThin: "Pool Delgado",
    verdictTrap: "Ilíquido",
    pulseDeep: "Líquido",
    pulseModerate: "Moderado",
    pulseThin: "Delgado",
    pulseTrap: "Alto Impacto",
    poolPrefix: "Fondo",
    resPrefix: "Fondo",
    freezeBadge: "Freeze Activo",
    revokedBadge: "Revocado",
    safeSingleSell: "Orden segura <2%",
    vol24h: "Vol 24h",
    jupiterLive: "Cotización Ejecutable Jupiter",
    hops: "saltos",
    hop: "salto",
    smartRecipe: "Plan de Salida Escalonada",
    tranches: "tramos",
    estSaved: "Ahorro est.",
    staggeredHint: "dividiendo la orden en tramos en lugar de vender de golpe.",
    partialSim: "Simulador de Venta",
    ofBag: "de la posición",
    sellPortion: "Vendiendo",
    estCashOut: "Efectivo Est.",
    exitJupiter: "Cambiar en Jupiter",
    poolsBtn: "Pools",
    activePools: "Pools de Liquidez",
    copyMint: "Copiar dirección",
    copied: "Copiado",
    shareBtn: "Compartir",
    shareReceipt: "Tarjeta Recibo",
    copyLink: "Copiar Enlace",
    linkCopied: "Enlace Copiado",
    copyBlink: "Copiar Solana Blink",
    blinkCopied: "Blink Copiado",
    receiptTitle: "Recibo de Liquidez",
    receiptSub: "Previsualiza antes de guardar o compartir.",
    copyX: "Copiar Post X",
    copiedX: "Copiado",
    downloadPng: "Guardar PNG",
    selectedForExit: "seleccionados",
    clearSelection: "Limpiar",
    openExitPlan: "Ver Plan de Salida",
    exitPlanTitle: "Plan de Salida Escalonada",
    noWalletExt: "No se detectó wallet de Solana. Busca cualquier dirección o dominio .sol arriba.",
    walletCancel: "Conexión cancelada.",
    stressTitle: "Análisis de Liquidez por Token",
    stressSub: "Verifica cuánto efectivo puedes recuperar antes de comprar en Solana.",
    stressPlaceholder: "Buscar por nombre, ticker (NVDAx, WIF, BONK) o dirección...",
    stressMatches: "Tokens en Solana",
    stressCurveTitle: "Curva de Salida por Tamaño",
    stressCurveSub: "Estimado sobre pools activos de Solana.",
    simulateExit: "Analizar",
    simulating: "Analizando…",
    popular: "Populares:",
    plannedSize: "Tamaño de Orden (USD)",
    ifYouSell: "Valor Posición",
    mintAuth: "Permiso Mint",
    freezeAuth: "Permiso Freeze",
    revoked: "Revocado",
    enabled: "Activo",
    unknown: "Desconocido",
    swapJupiter: "Cambiar en Jupiter",
    inspectPools: "Ver Pools",
    pulseTitle: "Pulso de Liquidez en Solana",
    pulseSubPre: "Profundidad de salida en mercados activos de Solana para una venta de ",
    pulseSubPost: ".",
    pulseAll: "Todos",
    pulseLiquid: "Líquidos",
    pulseTraps: "Alto Impacto",
    refresh: "Actualizar",
    sellReceive: "Efectivo Est.",
    stressTestBtn: "Inspeccionar",
    footerDesc: "Análisis de liquidez solo lectura en Solana. Nunca solicita semillas ni firmas.",
    networkLabel: "Red",
    dataPowered: "Datos de",
    methodTitle: "Cómo Calcula TrueExit el Valor Realizable",
    methodIntro: "Calculado directamente desde saldos on-chain, pools DEX y rutas reales de Jupiter:",
    method1Title: "1. Enrutamiento AMM Multi-Pool",
    method1Body: "Consultamos pools activos en Raydium, Orca, Meteora y PumpSwap vía CoinGecko y GeckoTerminal, dividiendo proporcionalmente por profundidad real.",
    method2Title: "2. Cotización Real en Jupiter v1",
    method2Body: "Consultamos rutas ejecutables reales de Jupiter v1 en paralelo para tus mayores posiciones.",
    method3Title: "3. Resolución .sol y Permisos On-Chain",
    method3Body: "Resolvemos dominios .sol directamente on-chain vía PDA y verificamos autoridades Mint y Freeze.",
    methodNote: "Nota: CLMM, MEV y comisiones Token-2022 pueden variar la ejecución final. Revisa siempre el slippage en Jupiter.",
    close: "Cerrar",
  },
} as const;

export function localizeRootCause(
  walletData: WalletRealityResponse,
  locale: Locale
): string {
  if (walletData.totalPaperValueUsd <= 0) {
    if (locale === "zh")
      return "当前地址暂无有价 Solana 持仓，可在上方搜索其他地址或 .sol 域名。";
    if (locale === "ja")
      return "評価額のある Solana 資産は見つかりませんでした。";
    if (locale === "ko")
      return "평가된 솔라나 보유 자산을 찾지 못했습니다.";
    if (locale === "es")
      return "No se encontraron saldos valuados en esta red.";
    return "No priced SOL or SPL holdings found in this wallet.";
  }
  if (walletData.totalHaircutPct < 2.5) {
    const pct = (100 - walletData.totalHaircutPct).toFixed(1);
    if (locale === "zh")
      return `流动性良好：当前 ${pct}% 的账面资产均可随时接近零滑点变现。`;
    if (locale === "ja")
      return `良好な流動性：評価額の ${pct}% を低スリッページで即時現金化できます。`;
    if (locale === "ko")
      return `양호한 유동성: 보유 자산의 ${pct}%를 낮은 슬리피지로 즉시 현금화할 수 있습니다.`;
    if (locale === "es")
      return `Liquidez sólida: el ${pct}% de tu portafolio es realizable al instante.`;
    return `${pct}% of this portfolio is immediately cashable with minimal market impact.`;
  }

  const offenders = [...walletData.tokens]
    .filter((tok) => tok.haircutUsd > 1)
    .sort((a, b) => b.haircutUsd - a.haircutUsd)
    .slice(0, 2);
  const topSum = offenders.reduce((s, x) => s + x.haircutUsd, 0);
  const sharePct =
    walletData.totalHaircutUsd > 0
      ? Math.min(100, Math.round((topSum / walletData.totalHaircutUsd) * 100))
      : 0;
  const names = offenders.map((o) => o.symbol).join(", ");
  const gapStr = formatUsd(walletData.totalHaircutUsd);

  if (offenders.length > 0 && sharePct >= 40) {
    if (locale === "zh")
      return `${names} 这 ${offenders.length} 个浅池持仓造成了 ${sharePct}%（${gapStr} 中的主要部分）的变现折损。`;
    if (locale === "ja")
      return `${offenders.length} 銘柄（${names}）の流動性不足が ${gapStr} のギャップの ${sharePct}% を占めています。`;
    if (locale === "ko")
      return `${names} 등 ${offenders.length}개 저유동성 자산이 ${gapStr} 격차의 ${sharePct}%를 차지합니다.`;
    if (locale === "es")
      return `${offenders.length} posiciones ilíquidas (${names}) explican el ${sharePct}% de la brecha de ${gapStr}.`;
    return `${offenders.length} illiquid holding${offenders.length > 1 ? "s" : ""} (${names}) account for ${sharePct}% of your ${gapStr} exit gap.`;
  }

  const pctStr = walletData.totalHaircutPct.toFixed(1);
  if (locale === "zh")
    return `即时清仓预计因滑点与池深限制损失约 ${pctStr}%（${gapStr}）。`;
  if (locale === "ja")
    return `即時全量売却では約 ${pctStr}%（${gapStr}）の価格衝撃が見込まれます。`;
  if (locale === "ko")
    return `즉시 전량 매도 시 약 ${pctStr}%(${gapStr})의 가격 충격이 예상됩니다.`;
  if (locale === "es")
    return `Una liquidación inmediata perdería ~${pctStr}% (${gapStr}) por impacto de precio.`;
  return `Immediate full liquidation incurs ~${pctStr}% (${gapStr}) in market impact and fees.`;
}

export function localizePulseBadge(v: VerdictLevel, locale: Locale): string {
  const t = DICT[locale];
  if (v === "safe") return t.pulseDeep;
  if (v === "trap") return t.pulseTrap;
  if (v === "thin") return t.pulseThin;
  return t.pulseModerate;
}

export function localizePlainSummary(
  token: TokenRealityReport,
  locale: Locale
): string {
  if (locale === "en") return token.plainSummary;
  const safeStr = formatUsd(token.maxSafeExitUsd, true);
  const hc1 = token.haircutPct.toFixed(1);
  const hc2 = token.haircutPct.toFixed(2);
  const isStable = STABLE_MINTS.has(token.mint);

  if (token.program === "native" || token.mint === NATIVE_SOL_MINT) {
    if (locale === "zh") return "原生 SOL — 全网流动性最深，大额卖出冲击极低。";
    if (locale === "ja") return "ネイティブ SOL — Solana最深の流動性で円滑に売却可能です。";
    if (locale === "ko") return "네이티브 SOL — 솔라나 최고 유동성으로 언제든 깔끔하게 매도 가능합니다.";
    return "SOL nativo — la mayor liquidez de Solana, salida limpia en cualquier momento.";
  }
  if (isStable) {
    if (locale === "zh") return "主流稳定币 — 深度充沛，接近 1:1 无损变现。";
    if (locale === "ja") return "主要ステーブルコイン — ほぼ 1:1 で換金可能です。";
    if (locale === "ko") return "주요 스테이블코인 — 거의 1:1 비율로 출금 가능합니다.";
    return "Stablecoin principal — salida 1:1 con impacto mínimo.";
  }
  if (token.verdict === "trap") {
    if (token.totalActiveLiquidityUsd < 1000) {
      if (locale === "zh") return "活跃池子深度不足，当前几乎无法在链上变现。";
      if (locale === "ja") return "有効な流動性プールが極小で、現在ほとんど換金できません。";
      if (locale === "ko") return "활성 풀 깊이가 너무 얕아 현재 사실상 매도가 어렵습니다.";
      return "La profundidad activa del pool es demasiado baja para liquidar esta posición.";
    }
    if (locale === "zh")
      return `一次性清仓将导致约 ${hc1}% 的价格砸盘损耗。建议拆分至单笔 ${safeStr} 以内分批退出。`;
    if (locale === "ja")
      return `一括売却すると約 ${hc1}% の価格衝撃が発生します。${safeStr} 以下の分割売却をご検討ください。`;
    if (locale === "ko")
      return `전량 매도 시 약 ${hc1}%의 충격이 발생합니다. ${safeStr} 이하로 분할 매도를 권장합니다.`;
    return `Vender todo de golpe impactaría el precio un ${hc1}%. Divide en órdenes menores a ${safeStr}.`;
  }
  if (token.verdict === "thin") {
    if (locale === "zh")
      return `池深偏浅：单笔 ${safeStr} 以内可将滑点控制在 2% 以下，全仓市价卖出预计损耗 ${hc1}%。`;
    if (locale === "ja")
      return `薄い流動性：${safeStr} までなら2%未満で売却可能ですが、全量売却は ${hc1}% のコストになります。`;
    if (locale === "ko")
      return `얇은 풀: ${safeStr} 이하는 2% 미만 충격으로 매도 가능하나, 전량 매도는 ${hc1}% 손실이 발생합니다.`;
    return `Liquidez delgada: vende hasta ${safeStr} con <2% impacto; vender todo cuesta ${hc1}%.`;
  }
  if (token.verdict === "caution") {
    if (locale === "zh")
      return `中等深度：全仓卖出预计损耗约 ${hc1}%，建议通过 Jupiter 聚合路由成交。`;
    if (locale === "ja")
      return `中程度の深度：全量売却で約 ${hc1}% のコストが見込まれます。Jupiterルートが有効です。`;
    if (locale === "ko")
      return `중간 깊이: 전량 매도 시 약 ${hc1}% 손실이 예상됩니다. Jupiter 라우팅을 활용하세요.`;
    return `Profundidad moderada: salida completa cuesta ~${hc1}%. Jupiter ayuda a optimizar la ruta.`;
  }
  if (locale === "zh")
    return `流动性充沛：全仓卖出预计滑点与手续费仅约 ${hc2}%。`;
  if (locale === "ja")
    return `良好な流動性：全量売却の推定コストは約 ${hc2}% です。`;
  if (locale === "ko")
    return `충분한 유동성: 전량 매도 시 예상 슬리피지 및 수수료는 약 ${hc2}%입니다.`;
  return `Liquidez saludable: salida completa con ~${hc2}% de impacto y comisiones.`;
}

export function localizeExitAdvice(
  token: TokenRealityReport,
  locale: Locale
): string {
  if (!token.exitRecipe) return "";
  if (locale === "en") return token.exitRecipe.advice;
  const r = token.exitRecipe;
  const chunkStr = formatUsd(r.chunkSizeUsd, true);
  if (locale === "zh")
    return `建议拆成 ${r.recommendedChunks} 批、每批约 ${chunkStr}（单批冲击约 ${r.singleChunkImpactPct.toFixed(1)}%），代替一把砸盘（-${token.haircutPct.toFixed(1)}%），给池子留出套利回补空间。`;
  if (locale === "ja")
    return `一括売却（-${token.haircutPct.toFixed(1)}%）を避け、約 ${chunkStr} ずつ ${r.recommendedChunks} 回に分けて売却（1回あたり衝撃 ~${r.singleChunkImpactPct.toFixed(1)}%）する方が有利です。`;
  if (locale === "ko")
    return `일괄 매도(-${token.haircutPct.toFixed(1)}%) 대신 약 ${chunkStr}씩 ${r.recommendedChunks}회 분할 매도(회당 충격 ~${r.singleChunkImpactPct.toFixed(1)}%)를 권장합니다.`;
  return `Divide en ${r.recommendedChunks} órdenes de ~${chunkStr} (~${r.singleChunkImpactPct.toFixed(1)}% c/u) en vez de vender 100% (-${token.haircutPct.toFixed(1)}%).`;
}

export function localizeWarning(warning: string, locale: Locale): string {
  if (locale === "en") return warning;
  if (warning.startsWith("Freeze Authority ENABLED")) {
    if (locale === "zh") return "冻结权限 (Freeze) 未丢弃 — 发行方具备冻结账户能力";
    if (locale === "ja") return "凍結権限 (Freeze) が有効";
    if (locale === "ko") return "동결 권한(Freeze) 활성";
    return "Autoridad Freeze activa";
  }
  if (warning.startsWith("Mint Authority ENABLED")) {
    if (locale === "zh") return "增发权限 (Mint) 未丢弃 — 供应量可被增发";
    if (locale === "ja") return "発行権限 (Mint) が有効";
    if (locale === "ko") return "발행 권한(Mint) 활성";
    return "Autoridad Mint activa";
  }
  if (warning.startsWith("No meaningful DEX pool depth")) {
    if (locale === "zh") return "活跃 DEX 池深不足（< $1,000）";
    if (locale === "ja") return "有効な DEX 流動性不足（<$1,000）";
    if (locale === "ko") return "유효 DEX 유동성 부족 (<$1,000)";
    return "Profundidad DEX insuficiente (<$1,000)";
  }
  if (warning.startsWith("Thin DEX liquidity")) {
    if (locale === "zh") return "池子深度偏浅（< $10,000）";
    if (locale === "ja") return "薄い流動性（<$10,000）";
    if (locale === "ko") return "얇은 유동성 (<$10,000)";
    return "Liquidez DEX delgada (<$10,000)";
  }
  const impactMatch = warning.match(/loses ~([\d.]+)%/i);
  if (impactMatch) {
    if (locale === "zh") return `全仓市价卖出预计损耗约 ${impactMatch[1]}%`;
    if (locale === "ja") return `一括売却で約 ${impactMatch[1]}% の価格衝撃`;
    if (locale === "ko") return `전량 매도 시 약 ${impactMatch[1]}% 가격 충격`;
    return `Venta inmediata pierde ~${impactMatch[1]}%`;
  }
  if (warning.startsWith("Very low 24h trading volume")) {
    if (locale === "zh") return "24 小时成交极低（< $250）";
    if (locale === "ja") return "24時間出来高が極少（<$250）";
    if (locale === "ko") return "24시간 거래량 극저 (<$250)";
    return "Volumen 24h muy bajo (<$250)";
  }
  if (warning.startsWith("Token-2022 standard")) {
    if (locale === "zh") return "Token-2022 标准（留意可能存在转账税扩展）";
    if (locale === "ja") return "Token-2022 規格（転送手数料拡張に注意）";
    if (locale === "ko") return "Token-2022 표준 (전송 수수료 확장 유의)";
    return "Estándar Token-2022 (revisar comisiones de transferencia)";
  }
  const ageMatch = warning.match(/\((\d+)h old\)/i);
  if (ageMatch) {
    if (locale === "zh") return `新池（上线 ${ageMatch[1]} 小时）`;
    if (locale === "ja") return `新規プール（${ageMatch[1]}時間前作成）`;
    if (locale === "ko") return `신규 풀 (${ageMatch[1]}시간 경과)`;
    return `Pool nuevo (${ageMatch[1]}h)`;
  }
  return warning;
}
