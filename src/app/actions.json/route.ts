import { NextResponse } from "next/server";

const ACTIONS_JSON_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding",
  "Content-Type": "application/json",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTIONS_JSON_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      rules: [
        {
          pathPattern: "/*",
          apiPath: "/api/actions/trueexit",
        },
      ],
    },
    { headers: ACTIONS_JSON_HEADERS }
  );
}
