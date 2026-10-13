import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "../route";
import {
  OAUTH_STATE_COOKIE,
  verifyOAuthStateToken,
} from "@/app/lib/auth/session";

const start = (
  path = "/api/auth/github",
  headers: Record<string, string> = {},
) => new NextRequest(`http://localhost${path}`, { headers });

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "g".repeat(40));
  vi.stubEnv("GITHUB_CLIENT_ID", "client-123");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret-456");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/auth/github", () => {
  it("sends the browser to GitHub with a random state it remembers in a signed cookie", async () => {
    const response = await GET(
      start("/api/auth/github?returnTo=%2Fdocs%2Fauth-api%3Fa%3D1"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const location = new URL(response.headers.get("Location")!);
    expect(location.origin + location.pathname).toBe(
      "https://github.com/login/oauth/authorize",
    );
    expect(location.searchParams.get("client_id")).toBe("client-123");
    expect(location.searchParams.get("redirect_uri")).toBe(
      "http://localhost/api/auth/github/callback",
    );
    expect(location.searchParams.get("scope")).toBe("read:user user:email");
    expect(location.toString()).not.toContain("secret-456");

    const state = location.searchParams.get("state")!;
    expect(state.length).toBeGreaterThanOrEqual(40);
    const cookie = response.cookies.get(OAUTH_STATE_COOKIE)!;
    expect(cookie).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/api/auth/github",
      secure: false,
    });
    expect(await verifyOAuthStateToken(cookie.value)).toEqual({
      state,
      returnTo: "/docs/auth-api?a=1",
    });
  });

  it("uses a different state every time", async () => {
    const states = await Promise.all(
      [1, 2].map(async () =>
        new URL((await GET(start())).headers.get("Location")!).searchParams.get(
          "state",
        ),
      ),
    );
    expect(states[0]).not.toBe(states[1]);
  });

  it.each([
    ["an absolute URL", "?returnTo=https%3A%2F%2Fevil.example"],
    ["the sign-in page", "?returnTo=%2Fsignin"],
    ["nothing", ""],
  ])("returns home rather than to %s", async (_name, query) => {
    const response = await GET(start(`/api/auth/github${query}`));
    expect(
      (
        await verifyOAuthStateToken(
          response.cookies.get(OAUTH_STATE_COOKIE)!.value,
        )
      )?.returnTo,
    ).toBe("/");
  });

  it("asks GitHub to come back to the host the browser used, and marks the cookie Secure behind https", async () => {
    const response = await GET(
      start("/api/auth/github", {
        "x-forwarded-host": "localhost:8443",
        "x-forwarded-proto": "https",
      }),
    );
    const location = new URL(response.headers.get("Location")!);

    expect(location.searchParams.get("redirect_uri")).toBe(
      "https://localhost:8443/api/auth/github/callback",
    );
    expect(response.cookies.get(OAUTH_STATE_COOKIE)?.secure).toBe(true);
  });

  it("uses AUTH_URL for the callback when it is set", async () => {
    vi.stubEnv("AUTH_URL", "https://registered.example");
    const response = await GET(start());
    expect(
      new URL(response.headers.get("Location")!).searchParams.get(
        "redirect_uri",
      ),
    ).toBe("https://registered.example/api/auth/github/callback");
  });

  it("sends the visitor back to sign in when GitHub isn't configured", async () => {
    vi.stubEnv("GITHUB_CLIENT_SECRET", "");
    const response = await GET(start());

    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?error=github_unavailable",
    );
    expect(response.cookies.get(OAUTH_STATE_COOKIE)).toBeUndefined();
  });

  it("reports a failure to start without leaking the cause", async () => {
    vi.stubEnv("AUTH_SECRET", "");
    const response = await GET(start());

    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?error=github_failed",
    );
    expect(response.cookies.get(OAUTH_STATE_COOKIE)).toBeUndefined();
  });
});
