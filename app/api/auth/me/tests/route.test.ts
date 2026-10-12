import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SESSION_COOKIE, createSessionToken } from "@/app/lib/auth/session";
import { GET } from "../route";

const me = (cookie?: string) =>
  new NextRequest("http://localhost/api/auth/me", {
    headers: cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : undefined,
  });

beforeEach(() => vi.stubEnv("AUTH_SECRET", "k".repeat(40)));
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/auth/me", () => {
  it("returns the signed-in user and is never cached", async () => {
    const user = { id: "u1", name: "Ada", role: "admin" as const };
    const response = await GET(me(await createSessionToken(user)));

    expect(await response.json()).toEqual({ user });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns null for guests and for an invalid cookie", async () => {
    expect(await (await GET(me())).json()).toEqual({ user: null });
    expect(await (await GET(me("forged.token.value"))).json()).toEqual({
      user: null,
    });
  });
});
