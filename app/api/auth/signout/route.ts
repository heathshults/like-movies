import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, isSecureRequest } from "@/app/lib/auth/http";

export async function POST(request: NextRequest) {
  return clearSessionCookie(
    NextResponse.json({ ok: true }),
    isSecureRequest(request),
  );
}
