import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  OAUTH_STATE_MAX_AGE_SECONDS,
  createOAuthStateToken,
  createSessionToken,
  oauthStateCookieOptions,
  verifyOAuthStateToken,
  verifySessionToken,
} from "../session";

const key = new TextEncoder().encode("o".repeat(40));
const signWith = (
  claims: Record<string, unknown>,
  audience = "like-movies-oauth",
) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("like-movies")
    .setAudience(audience)
    .setExpirationTime("10m")
    .sign(key);

beforeEach(() => vi.stubEnv("AUTH_SECRET", "o".repeat(40)));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("OAuth state tokens", () => {
  it("round-trip the state and where to return to", async () => {
    const token = await createOAuthStateToken("random-state", "/docs?x=1");
    expect(await verifyOAuthStateToken(token)).toEqual({
      state: "random-state",
      returnTo: "/docs?x=1",
    });
  });

  it("are rejected when missing, garbled or tampered with", async () => {
    expect(await verifyOAuthStateToken(undefined)).toBeUndefined();
    expect(await verifyOAuthStateToken("nope")).toBeUndefined();

    const [header, payload, signature] = (
      await createOAuthStateToken("a", "/")
    ).split(".");
    const forged = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload, "base64url").toString()),
        state: "b",
      }),
    ).toString("base64url");
    expect(
      await verifyOAuthStateToken(`${header}.${forged}.${signature}`),
    ).toBeUndefined();
  });

  it("expire after ten minutes", async () => {
    vi.useFakeTimers({ now: new Date("2026-10-12T12:00:00Z") });
    const token = await createOAuthStateToken("s", "/");

    vi.setSystemTime(Date.now() + (OAUTH_STATE_MAX_AGE_SECONDS - 30) * 1000);
    expect(await verifyOAuthStateToken(token)).toBeDefined();

    vi.setSystemTime(Date.now() + 60 * 1000);
    expect(await verifyOAuthStateToken(token)).toBeUndefined();
  });

  it.each([
    ["a missing state", { returnTo: "/" }],
    ["a non-string state", { state: 1, returnTo: "/" }],
    ["a missing returnTo", { state: "s" }],
    ["a non-string returnTo", { state: "s", returnTo: 2 }],
  ])("are rejected with %s", async (_name, claims) => {
    expect(await verifyOAuthStateToken(await signWith(claims))).toBeUndefined();
  });

  it("can't be swapped for a session token, or the other way round", async () => {
    const state = await createOAuthStateToken("s", "/");
    expect(await verifySessionToken(state)).toBeUndefined();

    const session = await createSessionToken({
      id: "u1",
      name: "Ada",
      role: "admin",
    });
    expect(await verifyOAuthStateToken(session)).toBeUndefined();
  });

  it("are rejected when signed for another audience", async () => {
    expect(
      await verifyOAuthStateToken(
        await signWith({ state: "s", returnTo: "/" }, "elsewhere"),
      ),
    ).toBeUndefined();
  });

  it("need AUTH_SECRET to be created, and fail closed when verifying", async () => {
    const token = await createOAuthStateToken("s", "/");
    vi.stubEnv("AUTH_SECRET", "");

    await expect(createOAuthStateToken("s", "/")).rejects.toThrow(
      "AUTH_SECRET",
    );
    expect(await verifyOAuthStateToken(token)).toBeUndefined();
  });
});

describe("oauthStateCookieOptions", () => {
  it("is short-lived, lax and scoped to the GitHub routes", () => {
    expect(oauthStateCookieOptions(true)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/api/auth/github",
      maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
    });
    expect(oauthStateCookieOptions(false).secure).toBe(false);
  });
});
