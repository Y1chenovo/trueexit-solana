import { NextResponse } from "next/server";
import { fetchTrendingPulse } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await fetchTrendingPulse();
    return NextResponse.json(data);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to fetch live Solana trending pools";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
