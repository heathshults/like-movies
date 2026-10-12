import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  sessionCookieOptions,
  verifySessionToken,
} from "../session";

const SECRET = "x".repeat(40);
const user = { id: "user_1", name: "Ada", role: "admin" as const };
const key = (secret = SECRET) => new TextEncoder().encode(secret);

/** A token with chosen claims, signed with the app's secret. */
const sign = (claims: Record<string, unknown>, subject?: string) => {
  const jwt = new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("like-movies")
    .setAudience("like-movies-web")
    .setExpirationTime("1h");
  if (subject) jwt.setSubject(subject);
  return jwt.sign(key());
};

beforeEach(() => vi.stubEnv("AUTH_SECRET", SECRET));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("session tokens", () => {
  it("round-trips the user", async () => {
    const token = await createSessionToken(user);
    expect(await verifySessionToken(token)).toEqual(user);
  });

  it("returns undefined without a token", async () => {
    expect(await verifySessionToken(undefined)).toBeUndefined();
    expect(await verifySessionToken("")).toBeUndefined();
  });

  it("rejects garbage and tampered tokens", async () => {
    expect(await verifySessionToken("not.a.jwt")).toBeUndefined();
    const token = await createSessionToken(user);
    const [header, payload, signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload, "base64url").toString()),
        role: "admin",
        sub: "user_2",
      }),
    ).toString("base64url");
    expect(
      await verifySessionToken(`${header}.${forged}.${signature}`),
    ).toBeUndefined();
  });

  it("rejects a token signed with another secret", async () => {
    const other = await new SignJWT({ name: "Ada", role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuer("like-movies")
      .setAudience("like-movies-web")
      .setExpirationTime("1h")
      .sign(key("y".repeat(40)));
    expect(await verifySessionToken(other)).toBeUndefined();
  });

  it("rejects the wrong issuer or audience", async () => {
    const wrongIssuer = await new SignJWT({ name: "Ada", role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuer("someone-else")
      .setAudience("like-movies-web")
      .setExpirationTime("1h")
      .sign(key());
    const wrongAudience = await new SignJWT({ name: "Ada", role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuer("like-movies")
      .setAudience("elsewhere")
      .setExpirationTime("1h")
      .sign(key());
    expect(await verifySessionToken(wrongIssuer)).toBeUndefined();
    expect(await verifySessionToken(wrongAudience)).toBeUndefined();
  });

  it("rejects an unsigned token", async () => {
    const unsigned = [
      Buffer.from('{"alg":"none"}').toString("base64url"),
      Buffer.from(
        JSON.stringify({
          sub: "user_1",
          name: "Ada",
          role: "admin",
          iss: "like-movies",
          aud: "like-movies-web",
        }),
      ).toString("base64url"),
      "",
    ].join(".");
    expect(await verifySessionToken(unsigned)).toBeUndefined();
  });

  it("expires after the session lifetime", async () => {
    vi.useFakeTimers({ now: new Date("2026-10-12T12:00:00Z") });
    const token = await createSessionToken(user);

    vi.setSystemTime(Date.now() + (SESSION_MAX_AGE_SECONDS - 60) * 1000);
    expect(await verifySessionToken(token)).toEqual(user);

    vi.setSystemTime(Date.now() + 120 * 1000);
    expect(await verifySessionToken(token)).toBeUndefined();
  });

  it.each([
    ["an unknown role", { name: "Ada", role: "root" }, "user_1"],
    ["a missing name", { role: "admin" }, "user_1"],
    ["a non-string name", { name: 5, role: "admin" }, "user_1"],
    ["a missing subject", { name: "Ada", role: "admin" }, undefined],
  ])("rejects a token with %s", async (_name, claims, subject) => {
    expect(
      await verifySessionToken(await sign(claims, subject)),
    ).toBeUndefined();
  });
});

describe("AUTH_SECRET", () => {
  it.each([
    ["unset", ""],
    ["too short", "short"],
  ])("makes creating a token fail when it is %s", async (_name, secret) => {
    vi.stubEnv("AUTH_SECRET", secret);
    await expect(createSessionToken(user)).rejects.toThrow(
      "AUTH_SECRET must be set to at least 32 characters.",
    );
  });

  it("fails closed when verifying, and reports the problem only once", async () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const token = await createSessionToken(user);
    vi.stubEnv("AUTH_SECRET", "");

    expect(await verifySessionToken(token)).toBeUndefined();
    expect(await verifySessionToken(token)).toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe("sessionCookieOptions", () => {
  it("is httpOnly, lax and lasts as long as the token", () => {
    expect(sessionCookieOptions(true)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    expect(sessionCookieOptions(false).secure).toBe(false);
  });
});
