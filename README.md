# TrueExit — Realizable Solana Wallet Cash-Out Reality Check

> **Know what your Solana wallet is *actually* worth when you hit sell.**  
> Built for the **CoinGecko × Superteam Long Tail Hackathon — Consumer Apps Track**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-trueexit--solana.vercel.app-10B981?logo=vercel)](https://trueexit-solana.vercel.app)
[![Demo Video](https://img.shields.io/badge/Demo%20Video-YouTube%20(2m18s)-FF0000?logo=youtube)](https://youtu.be/P_i5CjIRXnI)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs)](https://nextjs.org/)
[![Solana Mainnet](https://img.shields.io/badge/Solana-Mainnet%20%2B%20Devnet-14F195?logo=solana)](https://solana.com/)
[![CoinGecko Onchain API](https://img.shields.io/badge/Data-CoinGecko%20Onchain%20API%20%26%20GeckoTerminal-8DC63F)](https://www.coingecko.com/en/api)
[![Languages](https://img.shields.io/badge/i18n-EN%20%7C%20%E4%B8%AD%E6%96%87%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%ED%95%9C%EA%B5%AD%EC%96%B4%20%7C%20ES-0F7A43)](#global-product-experience)

---

## The Consumer Problem: The "Paper Net Worth" Illusion on Solana

Every Solana wallet shows your portfolio value as `balance × last traded spot price`. On long-tail memecoins, micro-caps, and thinly traded tokenized equities, that headline number is often an illusion:

- A wallet displaying **\$166,491** may only yield **\$119,529** in real cash if liquidated today — a **-28.2% (\$46,963) liquidity gap**.
- Everyday consumers cannot tell whether a token has **Mint Authority** or **Freeze Authority** still enabled on-chain, uses **Token-2022 transfer-fee extensions**, or how much they save by splitting an exit into staggered tranches.

**TrueExit** turns complex AMM reserve math, multi-venue DEX routing, and on-chain token authority audits into a calm, read-only, zero-signing consumer experience — available in **5 languages** (`English`, `简体中文`, `日本語`, `한국어`, `Español`) and **Warm Ivory Light / Soft Charcoal Dark** themes.

---

## Product Showcase

### 1. Clean 2-Column Welcome Canvas & Live Solana Exit Depth (Dark)
![TrueExit Welcome Home Dark](docs/01-welcome-dark.png)

### 2. Realizable Portfolio Breakdown & Batch Exit Planner (`toly.sol` — Warm Ivory Light)
![TrueExit Portfolio Light](docs/02-portfolio-light.png)

### 3. Expanded Token Inspector: Live Jupiter Quote, Staggered Exit Tranches & Multi-Venue Pools (Dark)
![TrueExit Expanded Inspector](docs/03-dark-inspector-jupiter.png)

### 4. Before-You-Buy Token Liquidity Check (`NVDAx` Tokenized Equity — Light)
![TrueExit Token Check NVDAx](docs/04-token-check-nvdax.png)

---

## Key Features

- **Read-Only Wallet & `.sol` SNS Domain Lookup**: Paste any Base58 address or `.sol` domain (e.g., `toly.sol`, `mert.sol`, `bonfida.sol`), or connect Phantom / Solflare read-only without ever signing a transaction.
- **True Multi-Pool Cash-Out Modeling**: Computes optimal proportional multi-pool constant-product AMM splits across Raydium, Orca, Meteora, and PumpSwap, plus an interactive **25% / 50% / 75% / 100% Sell Simulator**.
- **Live Jupiter v1 Executable Quote Cross-Check**: Verifies top holdings and token checks against real Solana aggregator routing (`lite-api.jup.ag/swap/v1/quote`) with exact `BigInt` base-unit scaling up to `u64::MAX`.
- **Actionable Batch Exit Planner**: Check multiple holdings to assemble a combined staggered liquidation plan showing total paper vs. cashable value, estimated savings vs. single-shot market dumping, and direct Jupiter swap links.
- **Before-You-Buy Token Check & Market Pulse**: Search any Solana token by name, ticker, or mint address (including RWA xStocks like `NVDAx`) to inspect its `\$100–\$10,000,000` Exit Curve and active on-chain authorities before buying.
- **Shareable Liquidity Receipt PNG & Solana Blinks**: Generate a 1200×630 localized Liquidity Receipt card (`Save PNG` / `Copy X Post`) or copy a Solana Actions v2.1.3 Blink link (`/actions.json` + `/api/actions/trueexit`).

---

## How CoinGecko API Is Used

All CoinGecko requests execute **server-side** inside Next.js Route Handlers so API keys are never exposed to the browser, with automatic graceful tiering (**CoinGecko Pro API** → **CoinGecko Demo API** → **GeckoTerminal Public v2** fallback):

| Endpoint / Route | CoinGecko Onchain API Usage | Purpose in TrueExit |
| :--- | :--- | :--- |
| `GET /api/wallet` | `/onchain/networks/solana/tokens/multi/{mints}?include=top_pools` + `/onchain/networks/solana/tokens/{mint}/pools` + `/simple/price?ids=solana` | Batch-prices up to 90 wallet tokens in chunks of 30, extracts real multi-pool USD reserves & 24h volumes, and fetches deep pools for top holdings to model optimal multi-pool exit proceeds. |
| `GET /api/token` | `/onchain/networks/solana/tokens/multi/{mint}?include=top_pools` + `/onchain/networks/solana/tokens/{mint}/pools` | Powers Before-You-Buy Token Check: computes exact `\$100–\$10M` Exit Curve, max `<2%` safe order size, and staggered tranche exit plan. |
| `GET /api/search` | `/onchain/search/pools?query={q}&network=solana&include=base_token,dex` | Live ticker/name autocomplete for searching long-tail Solana tokens and RWA xStocks without pasting raw 44-character mint addresses. |
| `GET /api/trending` | `/onchain/networks/solana/trending_pools?include=base_token,dex` | Powers the Welcome Home **Live Solana Exit Depth (\$25K Sell)** panel and the **Market Pulse** tab to surface active liquidity traps in real time. |

*Market and pool liquidity data provided by **[CoinGecko API](https://www.coingecko.com/en/api)** & **[GeckoTerminal](https://www.geckoterminal.com/solana/pools)**.*

---

## How Solana Is Used

1. **Zero-Dependency On-Chain `.sol` SNS Domain Resolution** (`src/lib/solana.ts`): Derives Solana Name Service PDAs directly using pure Ed25519 off-curve math (`SHA-256` + curve check + Base58) and queries Solana Mainnet RPC `getAccountInfo` (`base64`) to resolve `.sol` domains like `toly.sol`, `mert.sol`, and `bonfida.sol` without brittle third-party REST proxies.
2. **SPL + Token-2022 Full Portfolio Ingestion**: Parallel Solana JSON-RPC calls (`getBalance` + `getTokenAccountsByOwner` for both `Tokenkeg...` and `TokenzQd...` Token-2022 programs) with multi-endpoint automatic failover and Devnet toggle support.
3. **Batch On-Chain Mint & Freeze Authority Audits**: Calls `getMultipleAccounts` (`jsonParsed`) in chunks of 100 to verify live on-chain `mintAuthority`, `freezeAuthority`, `decimals`, and `Token-2022` program ownership, protecting users via canonical mint allowlists (`STABLE_MINTS`) rather than spoofable token symbols.
4. **Live Jupiter v1 Swap Routing Cross-Check**: Fetches executable `token → USDC` quotes from `lite-api.jup.ag/swap/v1/quote` with exact decimal-shifted `BigInt` (`<= u64::MAX`) scaling.
5. **Solana Actions / Blinks (v2.1.3)**: Full `/actions.json` + `/api/actions/trueexit` (`GET`, `POST`, `OPTIONS`, `Access-Control-Expose-Headers`) returning standards-compliant `external-link` actions for Dialect / X Blinks.

---

## Setup & Local Development

### Prerequisites
- Node.js `>= 20.x` (tested on Node `24.x`)
- Optional: CoinGecko Pro or Demo API key (falls back cleanly to public GeckoTerminal v2 API when omitted)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` (never commit `.env.local`):
```bash
cp .env.example .env.local
```

```env
# Optional — CoinGecko Analyst/Pro API key (server-side only; never prefixed with NEXT_PUBLIC_)
COINGECKO_PRO_API_KEY=

# Optional — CoinGecko Demo API key fallback
COINGECKO_DEMO_API_KEY=

# Optional — Custom Solana Mainnet RPC endpoint (defaults to public Solana RPC pool)
SOLANA_RPC_URL=
```

### 3. Run Locally & Verify Tests
```bash
# Run real-source AMM math, BigInt u64 & Solana address regression tests (7/7)
npm test

# Type-check & build production bundle
npx tsc --noEmit
npm run build

# Start production server on http://localhost:3000
npm start
```

---

## Architecture Overview

```text
src/
├── app/
│   ├── actions.json/route.ts         # Solana Blinks rules manifest + CORS/OPTIONS
│   └── api/
│       ├── actions/trueexit/route.ts # Solana Actions v2.1.3 GET/POST/OPTIONS endpoint
│       ├── health/route.ts           # Runtime health & active CoinGecko tier
│       ├── search/route.ts           # Live Solana token search autocomplete
│       ├── token/route.ts            # Single-token liquidity, authorities & Jupiter check
│       ├── trending/route.ts         # Live Solana Market Pulse & $25K sell-depth feed
│       └── wallet/route.ts           # Full .sol / Base58 wallet reality analyzer
├── components/
│   ├── TrueExitApp.tsx               # 2-col Welcome Home, Portfolio ledger, Omni-Search
│   ├── TokenRowCard.tsx              # Expandable token inspector & interactive Sell Simulator
│   ├── TokenStressTester.tsx         # Before-You-Buy Token Check & Exit Curve chart
│   ├── TrendingPulseSection.tsx      # Real-time Market Pulse & trap filter
│   ├── ExitPlanDrawer.tsx            # Floating Batch Exit Plan bar & slide-over drawer
│   ├── ReceiptCardCanvas.tsx         # 1200x630 localized Receipt PNG portal & Share menu
│   ├── LanguagePopover.tsx           # Custom animated 5-language switcher
│   ├── MethodologyModal.tsx          # Formula & assumptions dialog
│   └── WalletAvatar.tsx              # Deterministic SVG identicon
└── lib/
    ├── coingecko.ts                  # CoinGecko Pro / Demo / GeckoTerminal client & cache
    ├── solana.ts                     # Pure Ed25519 .sol PDA resolver, RPC & Jupiter v1
    ├── liquidity-math.ts             # Constant-product multi-pool exit & tranche engine
    ├── i18n.ts                       # Full 5-language dictionary (143 keys each)
    └── format.ts / types.ts          # Strict currency formatters & TypeScript schemas
```

---

## Global Product Experience

- **5 Full Languages**: English (`EN`), 简体中文 (`中文`), 日本語 (`日本語`), 한국어 (`한국어`), Español (`ES`) with 100% key parity across UI, dynamic explanations, alerts, and Receipt PNG export.
- **Eye-Friendly Dual Themes**: Warm Ivory Light (`#F7F6F3`) & Soft Charcoal Dark (`#111317`).
- **Strictly Read-Only**: Zero seed phrases, zero transaction signing, zero wallet custody.
