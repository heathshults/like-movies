import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/app/lib/auth/http";

/** `{ user: null }` for guests, so the browser needs no special handling of a 401. */
export async function GET(request: NextRequest) {
  const user = (await getRequestUser(request)) ?? null;
  return NextResponse.json(
    { user },
    { headers: { "Cache-Control": "no-store" } },
  );
}
