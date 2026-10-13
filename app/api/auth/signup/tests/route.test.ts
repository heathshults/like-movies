import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const findUserByEmail = vi.fn();
const createUser = vi.fn();
vi.mock("@/app/lib/auth/users", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/auth/users")>()),
  findUserByEmail,
  createUser,
}));
const hashPassword = vi.fn();
vi.mock("@/app/lib/auth/password", () => ({ hashPassword }));
const carryGuestState = vi.fn();
vi.mock("@/app/lib/auth/guest", () => ({ carryGuestState }));

const { POST } = await import("../route");
const { SESSION_COOKIE, verifySessionToken } =
  await import("@/app/lib/auth/session");

let ipCounter = 0;
function signup(
  body: unknown,
  init: { ip?: string; headers?: Record<string, string>; raw?: string } = {},
) {
  return new NextRequest("http://localhost/api/auth/signup", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": init.ip ?? `10.1.0.${++ipCounter}`,
      ...init.headers,
    },
    body: init.raw ?? JSON.stringify(body),
  });
}

const valid = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  password: "correct horse",
  confirmPassword: "correct horse",
};
const created = {
  id: "user_new",
  name: "Ada Lovelace",
  email: "ada@example.com",
  favoriteGenres: [],
  createdAt: "x",
  role: "standard" as const,
  passwordHash: "scrypt$hash",
};

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "k".repeat(40));
  findUserByEmail.mockReset().mockResolvedValue(undefined);
  createUser.mockReset().mockResolvedValue(created);
  hashPassword.mockReset().mockResolvedValue("scrypt$hash");
  carryGuestState.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/auth/signup", () => {
  it("creates a standard account, signs it in and says where to go", async () => {
    const response = await POST(
      signup({ ...valid, returnTo: "/docs/sessions-api" }),
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toEqual({
      user: { id: "user_new", name: "Ada Lovelace", role: "standard" },
      redirectTo: "/docs/sessions-api",
    });
    expect(createUser).toHaveBeenCalledWith({
      name: "Ada Lovelace",
      email: "ada@example.com",
      passwordHash: "scrypt$hash",
    });
    expect(hashPassword).toHaveBeenCalledWith("correct horse");
    expect(carryGuestState).toHaveBeenCalledWith(expect.anything(), "user_new");

    const cookie = response.cookies.get(SESSION_COOKIE)!;
    expect(cookie.httpOnly).toBe(true);
    expect(await verifySessionToken(cookie.value)).toEqual(body.user);
  });

  it("goes home when there is no safe returnTo, and marks https cookies Secure", async () => {
    const response = await POST(
      signup(
        { ...valid, returnTo: "https://evil.example" },
        { headers: { "x-forwarded-proto": "https" } },
      ),
    );
    expect((await response.json()).redirectTo).toBe("/");
    expect(response.cookies.get(SESSION_COOKIE)?.secure).toBe(true);

    const none = await POST(signup(valid));
    expect((await none.json()).redirectTo).toBe("/");
  });

  it("rejects non-JSON requests", async () => {
    const response = await POST(
      signup({}, { headers: { "content-type": "text/plain" }, raw: "x" }),
    );
    expect(response.status).toBe(415);
  });

  it.each([
    ["malformed JSON", "{nope"],
    ["a JSON array", "[]"],
  ])("rejects %s", async (_name, raw) => {
    expect((await POST(signup(undefined, { raw }))).status).toBe(400);
  });

  it("reports validation problems per field, without touching the store", async () => {
    const response = await POST(
      signup({
        name: "",
        email: "nope",
        password: "short",
        confirmPassword: "different",
      }),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(Object.keys(body.fields).sort()).toEqual([
      "confirmPassword",
      "email",
      "name",
      "password",
    ]);
    expect(typeof body.error).toBe("string");
    expect(findUserByEmail).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
  });

  it("treats non-string fields as empty", async () => {
    const response = await POST(
      signup({ name: 1, email: 2, password: 3, confirmPassword: 4 }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).fields.name).toBeDefined();
  });

  it("refuses an email that already has an account", async () => {
    findUserByEmail.mockResolvedValueOnce(created);
    const response = await POST(signup(valid));

    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe(
      "An account with that email already exists.",
    );
    expect(createUser).not.toHaveBeenCalled();
    expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });

  it("limits sign-ups per address", async () => {
    const ip = "203.0.113.50";
    for (let attempt = 0; attempt < 10; attempt++) {
      expect((await POST(signup(valid, { ip }))).status).toBe(201);
    }
    const blocked = await POST(signup(valid, { ip }));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("returns a generic 500 when creating the account fails", async () => {
    createUser.mockRejectedValueOnce(new Error("cosmos detail"));
    const response = await POST(signup(valid));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Something went wrong. Please try again.",
    });
  });
});
