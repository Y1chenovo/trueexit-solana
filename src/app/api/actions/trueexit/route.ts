import { NextRequest, NextResponse } from "next/server";
import { isSolDomain, isValidSolanaAddress } from "@/lib/solana";

export const dynamic = "force-dynamic";

const ACTIONS_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.1.3",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTIONS_CORS_HEADERS });
}

function getBaseUrl(origin: string): string {
  return (process.env.NEXT_PUBLIC_APP_URL || origin).replace(/\/+$/, "");
}

/**
 * Solana Actions / Blink metadata endpoint so TrueExit can be embedded
 * directly inside X/Twitter Blinks or Dialect-compatible Solana wallets.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = new URL(request.url);
  const wallet = (
    searchParams.get("address") ||
    searchParams.get("wallet") ||
    ""
  ).trim();
  const baseUrl = getBaseUrl(origin);

  const isTargetValid = Boolean(
    wallet && (isValidSolanaAddress(wallet) || isSolDomain(wallet))
  );

  const actions: Array<Record<string, unknown>> = [];
  if (isTargetValid) {
    actions.push({
      type: "external-link",
      label: `Inspect ${isSolDomain(wallet) ? wallet : `${wallet.slice(0, 4)}…${wallet.slice(-4)}`}`,
      href: `${baseUrl}/api/actions/trueexit?wallet=${encodeURIComponent(wallet)}`,
    });
  }
  actions.push({
    type: "external-link",
    label: "Inspect Any Solana Wallet or .sol Domain",
    href: `${baseUrl}/api/actions/trueexit?wallet={wallet}`,
    parameters: [
      {
        name: "wallet",
        label: "Paste Solana address or .sol domain (e.g. toly.sol)",
        required: true,
      },
    ],
  });

  const payload = {
    type: "action",
    icon: `${baseUrl}/icon.svg`,
    title: isTargetValid
      ? `TrueExit Reality Check: ${isSolDomain(wallet) ? wallet : `${wallet.slice(0, 4)}…${wallet.slice(-4)}`}`
      : "TrueExit — Check Realizable Exit Value on Solana",
    description:
      "Compare paper net worth vs. real AMM realizable cash-out value across Raydium, Orca, Meteora & PumpSwap. Supports .sol SNS domains & Token-2022. Powered by CoinGecko Onchain API & GeckoTerminal.",
    label: "Check True Exit Value",
    links: { actions },
  };

  return NextResponse.json(payload, { headers: ACTIONS_CORS_HEADERS });
}

/**
 * Solana Actions v2.1+ external-link POST handler: validates target wallet/.sol
 * and returns a standards-compliant external-link redirect response.
 */
export async function POST(request: NextRequest) {
  const { origin, searchParams } = new URL(request.url);
  const baseUrl = getBaseUrl(origin);
  let wallet = (
    searchParams.get("wallet") ||
    searchParams.get("address") ||
    ""
  ).trim();

  if (!wallet) {
    try {
      const body = (await request.json()) as {
        account?: string;
        data?: { wallet?: string };
      };
      wallet = (body?.data?.wallet || body?.account || "").trim();
    } catch {
      // optional body
    }
  }

  if (!wallet || (!isValidSolanaAddress(wallet) && !isSolDomain(wallet))) {
    return NextResponse.json(
      { message: "Please provide a valid Solana address or .sol domain." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  return NextResponse.json(
    {
      type: "external-link",
      externalLink: `${baseUrl}/?wallet=${encodeURIComponent(wallet)}`,
    },
    { headers: ACTIONS_CORS_HEADERS }
  );
}
