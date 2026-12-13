import { NextRequest, NextResponse } from "next/server";
import { getActiveDataSourceTier, searchSolanaTokens } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 80);
  if (q.length < 2) {
    return NextResponse.json({
      dataSourceTier: getActiveDataSourceTier(),
      results: [],
    });
  }

  const results = await searchSolanaTokens(q);
  return NextResponse.json({
    dataSourceTier: getActiveDataSourceTier(),
    results,
  });
}
