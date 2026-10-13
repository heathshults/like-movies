import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearSessionCookie,
  clientIp,
  getRequestUser,
  isJsonRequest,
  isSecureRequest,
  jsonError,
  publicOrigin,
  readJsonObject,
  setSessionCookie,
} from "../http";
import { SESSION_COOKIE, createSessionToken } from "../session";

const req = (init: RequestInit & { url?: string } = {}) =>
  new Request(init.url ?? "http://localhost/api/x", init);

describe("isJsonRequest", () => {
  it("accepts JSON content types, with parameters and any case", () => {
    expect(
      isJsonRequest(req({ headers: { "content-type": "application/json" } })),
    ).toBe(true);
    expect(
      isJsonRequest(
        req({ headers: { "content-type": "Application/JSON; charset=utf-8" } }),
      ),
    ).toBe(true);
  });

  it("rejects form posts and a missing content type", () => {
    expect(
      isJsonRequest(
        req({
          headers: { "content-type": "application/x-www-form-urlencoded" },
        }),
      ),
    ).toBe(false);
    expect(isJsonRequest(req())).toBe(false);
  });
});

describe("clientIp", () => {
  it("prefers the address the proxy set over anything the client sent", () => {
    expect(
      clientIp(
        req({
          headers: {
            "x-real-ip": "198.51.100.7",
            "x-forwarded-for": "1.2.3.4",
          },
        }),
      ),
    ).toBe("198.51.100.7");
  });

  it("otherwise uses the last forwarded hop, not the spoofable first one", () => {
    expect(
      clientIp(req({ headers: { "x-forwarded-for": "6.6.6.6, 203.0.113.5" } })),
    ).toBe("203.0.113.5");
    expect(
      clientIp(req({ headers: { "x-forwarded-for": "203.0.113.9" } })),
    ).toBe("203.0.113.9");
  });

  it("falls back to unknown", () => {
    expect(clientIp(req())).toBe("unknown");
  });
});

describe("isSecureRequest", () => {
  it("is true for https URLs and for requests forwarded as https", () => {
    expect(isSecureRequest(req({ url: "https://localhost/x" }))).toBe(true);
    expect(
      isSecureRequest(req({ headers: { "x-forwarded-proto": "https" } })),
    ).toBe(true);
  });

  it("is false for plain http", () => {
    expect(isSecureRequest(req())).toBe(false);
    expect(
      isSecureRequest(req({ headers: { "x-forwarded-proto": "http" } })),
    ).toBe(false);
  });
});

describe("publicOrigin", () => {
  it("uses the request's own origin when nothing is forwarded", () => {
    expect(publicOrigin(req({ url: "http://localhost:9999/x" }))).toBe(
      "http://localhost:9999",
    );
    expect(publicOrigin(req({ url: "https://example.test/x" }))).toBe(
      "https://example.test",
    );
  });

  it("uses the forwarded host and https, taking the first of a list", () => {
    expect(
      publicOrigin(
        req({
          url: "http://cosmos-api:80/x",
          headers: {
            "x-forwarded-host": "localhost:8443, other",
            "x-forwarded-proto": "https, http",
          },
        }),
      ),
    ).toBe("https://localhost:8443");
  });

  it("falls back to the Host header", () => {
    expect(
      publicOrigin(
        req({
          url: "http://cosmos-api:80/x",
          headers: { host: "app.internal:3000" },
        }),
      ),
    ).toBe("http://app.internal:3000");
  });

  it("ignores a forwarded host that is not a plain hostname", () => {
    for (const host of [
      "evil.example/path",
      "a b",
      "evil.example@good",
      "x:99999999",
    ]) {
      expect(
        publicOrigin(
          req({
            url: "http://localhost:9999/x",
            headers: { "x-forwarded-host": host },
          }),
        ),
      ).toBe("http://localhost:9999");
    }
  });

  it("does not downgrade an https request because of a forwarded http", () => {
    expect(
      publicOrigin(
        req({
          url: "https://example.test/x",
          headers: { "x-forwarded-proto": "http" },
        }),
      ),
    ).toBe("https://example.test");
  });
});

describe("jsonError", () => {
  it("builds an error body with status and headers", async () => {
    const response = jsonError("Nope", 429, { "Retry-After": "30" });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(await response.json()).toEqual({ error: "Nope" });
  });

  it("works without extra headers", () => {
    expect(jsonError("Bad", 400).status).toBe(400);
  });
});

describe("readJsonObject", () => {
  const post = (body: string) => req({ method: "POST", body });

  it("returns a JSON object", async () => {
    expect(await readJsonObject(post('{"a":1}'))).toEqual({ a: 1 });
  });

  it.each([
    ["invalid JSON", "{nope"],
    ["an array", "[1]"],
    ["null", "null"],
    ["a string", '"x"'],
  ])("returns undefined for %s", async (_name, body) => {
    expect(await readJsonObject(post(body))).toBeUndefined();
  });
});

describe("session cookie helpers", () => {
  it("sets an httpOnly lax cookie", () => {
    const response = setSessionCookie(NextResponse.json({}), "tok", true);
    const cookie = response.cookies.get(SESSION_COOKIE);
    expect(cookie).toMatchObject({
      value: "tok",
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
    });
  });

  it("clears the cookie by expiring it", () => {
    const response = clearSessionCookie(NextResponse.json({}), false);
    expect(response.cookies.get(SESSION_COOKIE)).toMatchObject({
      value: "",
      maxAge: 0,
    });
  });
});

describe("getRequestUser", () => {
  beforeEach(() => vi.stubEnv("AUTH_SECRET", "s".repeat(40)));
  afterEach(() => vi.unstubAllEnvs());

  it("reads the user from the session cookie", async () => {
    const user = { id: "u1", name: "Ada", role: "standard" as const };
    const token = await createSessionToken(user);
    const cookies = {
      get: (name: string) =>
        name === SESSION_COOKIE ? { value: token } : undefined,
    };
    expect(await getRequestUser({ cookies })).toEqual(user);
  });

  it("is undefined without a cookie", async () => {
    expect(
      await getRequestUser({ cookies: { get: () => undefined } }),
    ).toBeUndefined();
  });
});
