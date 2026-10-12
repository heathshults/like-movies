import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { SESSION_COOKIE } from "@/app/lib/auth/session";
import { POST } from "../route";

describe("POST /api/auth/signout", () => {
  it("expires the session cookie", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/auth/signout", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE}=abc` },
      }),
    );

    expect(await response.json()).toEqual({ ok: true });
    expect(response.cookies.get(SESSION_COOKIE)).toMatchObject({
      value: "",
      maxAge: 0,
      httpOnly: true,
      secure: false,
    });
  });

  it("keeps the Secure flag on https so the browser accepts the expiry", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/auth/signout", {
        method: "POST",
        headers: { "x-forwarded-proto": "https" },
      }),
    );
    expect(response.cookies.get(SESSION_COOKIE)?.secure).toBe(true);
  });
});
