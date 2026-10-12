import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const findUserByEmail = vi.fn();
vi.mock("@/app/lib/auth/users", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/auth/users")>()),
  findUserByEmail,
}));
const verifyPasswordOrDummy = vi.fn();
vi.mock("@/app/lib/auth/password", () => ({ verifyPasswordOrDummy }));
const carryGuestState = vi.fn();
vi.mock("@/app/lib/auth/guest", () => ({ carryGuestState }));

const { POST } = await import("../route");
const { SESSION_COOKIE, verifySessionToken } =
  await import("@/app/lib/auth/session");

let ipCounter = 0;
/** A request from a fresh address, so rate limits never leak between tests. */
function signin(
  body: unknown,
  init: { ip?: string; headers?: Record<string, string>; raw?: string } = {},
) {
  return new NextRequest("http://localhost/api/auth/signin", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": init.ip ?? `10.0.0.${++ipCounter}`,
      ...init.headers,
    },
    body: init.raw ?? JSON.stringify(body),
  });
}

const record = {
  id: "user_1",
  name: "Ada",
  email: "ada@example.com",
  favoriteGenres: [],
  createdAt: "x",
  role: "admin" as const,
  passwordHash: "scrypt$stored",
};

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "k".repeat(40));
  findUserByEmail.mockReset().mockResolvedValue(record);
  verifyPasswordOrDummy.mockReset().mockResolvedValue(true);
  carryGuestState.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/auth/signin", () => {
  it("signs in, sets an httpOnly session cookie and says where to go", async () => {
    const response = await POST(
      signin({
        email: " Ada@Example.com ",
        password: "right",
        returnTo: "/movies?genre=Drama",
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({
      user: { id: "user_1", name: "Ada", role: "admin" },
      redirectTo: "/movies?genre=Drama",
    });
    expect(JSON.stringify(body)).not.toContain("scrypt");

    const cookie = response.cookies.get(SESSION_COOKIE)!;
    expect(cookie).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
    });
    expect(await verifySessionToken(cookie.value)).toEqual(body.user);
    expect(verifyPasswordOrDummy).toHaveBeenCalledWith(
      "right",
      "scrypt$stored",
    );
    expect(carryGuestState).toHaveBeenCalledWith(expect.anything(), "user_1");
  });

  it("marks the cookie Secure behind an https proxy", async () => {
    const response = await POST(
      signin(
        { email: "a@x.io", password: "p" },
        { headers: { "x-forwarded-proto": "https" } },
      ),
    );
    expect(response.cookies.get(SESSION_COOKIE)?.secure).toBe(true);
  });

  it.each([
    ["an absolute URL", "https://evil.example/"],
    ["a protocol-relative URL", "//evil.example"],
    ["the sign-in page", "/signin"],
    ["a non-string", 42],
    ["nothing", undefined],
  ])("sends %s home rather than following it", async (_name, returnTo) => {
    const response = await POST(
      signin({ email: "a@x.io", password: "p", returnTo }),
    );
    expect((await response.json()).redirectTo).toBe("/");
  });

  it("rejects non-JSON requests", async () => {
    const response = await POST(
      signin(
        {},
        {
          headers: { "content-type": "application/x-www-form-urlencoded" },
          raw: "email=a&password=b",
        },
      ),
    );
    expect(response.status).toBe(415);
  });

  it.each([
    ["malformed JSON", { raw: "{nope" }],
    ["a JSON array", { raw: "[]" }],
  ])("rejects %s", async (_name, init) => {
    expect((await POST(signin(undefined, init))).status).toBe(400);
  });

  it.each([
    ["no email", { password: "p" }],
    ["a blank email", { email: "   ", password: "p" }],
    ["no password", { email: "a@x.io" }],
    ["an empty password", { email: "a@x.io", password: "" }],
    ["non-string values", { email: 1, password: 2 }],
  ])("asks for both fields when there is %s", async (_name, body) => {
    const response = await POST(signin(body));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      "Enter your email and password.",
    );
    expect(findUserByEmail).not.toHaveBeenCalled();
  });

  it("gives the same answer for an unknown account and a wrong password", async () => {
    findUserByEmail.mockResolvedValueOnce(undefined);
    verifyPasswordOrDummy.mockResolvedValueOnce(false);
    const unknown = await POST(signin({ email: "nobody@x.io", password: "p" }));

    verifyPasswordOrDummy.mockResolvedValueOnce(false);
    const wrong = await POST(
      signin({ email: "ada@example.com", password: "bad" }),
    );

    for (const response of [unknown, wrong]) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        error: "Invalid email or password.",
      });
      expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
    }
    // Both took the same verification path, so timing doesn't reveal which was wrong.
    expect(verifyPasswordOrDummy).toHaveBeenNthCalledWith(1, "p", undefined);
  });

  it("refuses an account with no password (such as a GitHub-only one)", async () => {
    findUserByEmail.mockResolvedValueOnce({
      ...record,
      passwordHash: undefined,
    });
    verifyPasswordOrDummy.mockResolvedValueOnce(false);
    const response = await POST(
      signin({ email: "ada@example.com", password: "p" }),
    );
    expect(response.status).toBe(401);
    expect(verifyPasswordOrDummy).toHaveBeenCalledWith("p", undefined);
    expect(carryGuestState).not.toHaveBeenCalled();
  });

  it("does not even try an oversized password", async () => {
    const response = await POST(
      signin({ email: "ada@example.com", password: "a".repeat(129) }),
    );
    expect(response.status).toBe(401);
    expect(verifyPasswordOrDummy).not.toHaveBeenCalled();
  });

  it("limits attempts per account and sends Retry-After", async () => {
    verifyPasswordOrDummy.mockResolvedValue(false);
    const ip = "198.51.100.1";
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(
        (
          await POST(
            signin({ email: "ada@example.com", password: "x" }, { ip }),
          )
        ).status,
      ).toBe(401);
    }

    const blocked = await POST(
      signin({ email: "ADA@example.com", password: "x" }, { ip }),
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await blocked.json()).error).toMatch(/Too many attempts/);
    expect(findUserByEmail).toHaveBeenCalledTimes(5);
  });

  it("forgives earlier failures once the right password is used", async () => {
    const ip = "198.51.100.2";
    verifyPasswordOrDummy.mockResolvedValue(false);
    for (let attempt = 0; attempt < 4; attempt++) {
      await POST(signin({ email: "ada@example.com", password: "x" }, { ip }));
    }
    verifyPasswordOrDummy.mockResolvedValue(true);
    expect(
      (await POST(signin({ email: "ada@example.com", password: "ok" }, { ip })))
        .status,
    ).toBe(200);

    verifyPasswordOrDummy.mockResolvedValue(false);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(
        (
          await POST(
            signin({ email: "ada@example.com", password: "x" }, { ip }),
          )
        ).status,
      ).toBe(401);
    }
  });

  it("limits one address that tries many different accounts", async () => {
    verifyPasswordOrDummy.mockResolvedValue(false);
    const ip = "198.51.100.3";
    for (let attempt = 0; attempt < 30; attempt++) {
      expect(
        (
          await POST(
            signin({ email: `user${attempt}@x.io`, password: "x" }, { ip }),
          )
        ).status,
      ).toBe(401);
    }
    expect(
      (await POST(signin({ email: "user99@x.io", password: "x" }, { ip })))
        .status,
    ).toBe(429);
  });

  it("returns a generic 500 when the user store fails", async () => {
    findUserByEmail.mockRejectedValueOnce(
      new Error("cosmos exploded: secret detail"),
    );
    const response = await POST(signin({ email: "a@x.io", password: "p" }));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Something went wrong. Please try again.",
    });
  });

  it("returns a generic 500 when AUTH_SECRET is missing", async () => {
    vi.stubEnv("AUTH_SECRET", "");
    const response = await POST(signin({ email: "a@x.io", password: "p" }));
    expect(response.status).toBe(500);
    expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });
});
