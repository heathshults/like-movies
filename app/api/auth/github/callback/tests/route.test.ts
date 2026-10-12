import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const exchangeCodeForToken = vi.fn();
const fetchGithubProfile = vi.fn();
vi.mock("@/app/lib/auth/github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/auth/github")>()),
  exchangeCodeForToken,
  fetchGithubProfile,
}));
const findUserByGithubId = vi.fn();
const findUserByEmail = vi.fn();
const createUser = vi.fn();
vi.mock("@/app/lib/auth/users", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/auth/users")>()),
  findUserByGithubId,
  findUserByEmail,
  createUser,
}));
const carryGuestState = vi.fn();
vi.mock("@/app/lib/auth/guest", () => ({ carryGuestState }));

const { GET } = await import("../route");
const {
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  createOAuthStateToken,
  verifySessionToken,
} = await import("@/app/lib/auth/session");

const profile = {
  id: "583231",
  login: "octocat",
  name: "The Octocat",
  email: "octo@example.com",
};
const stored = {
  id: "user_gh",
  name: "The Octocat",
  email: "octo@example.com",
  favoriteGenres: [],
  createdAt: "x",
  role: "standard" as const,
  githubId: "583231",
};

async function callback(
  query: Record<string, string> = { code: "the-code", state: "good-state" },
  options: {
    cookie?: string | null;
    returnTo?: string;
    headers?: Record<string, string>;
  } = {},
) {
  const cookie =
    options.cookie === null
      ? undefined
      : (options.cookie ??
        (await createOAuthStateToken(
          "good-state",
          options.returnTo ?? "/movies",
        )));
  const url = new URL("http://localhost/api/auth/github/callback");
  for (const [key, value] of Object.entries(query))
    url.searchParams.set(key, value);
  return GET(
    new NextRequest(url, {
      headers: {
        ...(cookie ? { cookie: `${OAUTH_STATE_COOKIE}=${cookie}` } : {}),
        ...options.headers,
      },
    }),
  );
}

const stateCleared = (
  response: Response & { cookies: NextRequest["cookies"] },
) =>
  response.cookies.get(OAUTH_STATE_COOKIE)?.value === "" &&
  response.cookies.get(OAUTH_STATE_COOKIE)?.maxAge === 0;

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "g".repeat(40));
  vi.stubEnv("GITHUB_CLIENT_ID", "client-123");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret-456");
  exchangeCodeForToken.mockReset().mockResolvedValue("gho_token");
  fetchGithubProfile.mockReset().mockResolvedValue(profile);
  findUserByGithubId.mockReset().mockResolvedValue(undefined);
  findUserByEmail.mockReset().mockResolvedValue(undefined);
  createUser.mockReset().mockResolvedValue(stored);
  carryGuestState.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/auth/github/callback", () => {
  it("creates a standard account on first sign-in, signs it in and returns to the page", async () => {
    const response = await callback();

    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe("http://localhost/movies");
    expect(exchangeCodeForToken).toHaveBeenCalledWith(
      { clientId: "client-123", clientSecret: "secret-456" },
      "http://localhost/api/auth/github/callback",
      "the-code",
    );
    expect(fetchGithubProfile).toHaveBeenCalledWith("gho_token");
    expect(carryGuestState).toHaveBeenCalledWith(expect.anything(), "user_gh");
    expect(createUser).toHaveBeenCalledWith({
      name: "The Octocat",
      email: "octo@example.com",
      githubId: "583231",
    });

    const cookie = response.cookies.get(SESSION_COOKIE)!;
    expect(cookie).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
    });
    expect(await verifySessionToken(cookie.value)).toEqual({
      id: "user_gh",
      name: "The Octocat",
      role: "standard",
    });
    expect(stateCleared(response)).toBe(true);
  });

  it("uses a GitHub no-reply address when there is no verified email", async () => {
    fetchGithubProfile.mockResolvedValue({ ...profile, email: undefined });
    await callback();

    expect(createUser).toHaveBeenCalledWith({
      name: "The Octocat",
      email: "583231+octocat@users.noreply.github.com",
      githubId: "583231",
    });
    expect(findUserByEmail).not.toHaveBeenCalled();
  });

  it("signs a returning GitHub user in without creating anything, keeping their role", async () => {
    findUserByGithubId.mockResolvedValue({ ...stored, role: "admin" });
    const response = await callback();

    expect(createUser).not.toHaveBeenCalled();
    expect(findUserByEmail).not.toHaveBeenCalled();
    expect(
      await verifySessionToken(response.cookies.get(SESSION_COOKIE)!.value),
    ).toMatchObject({ role: "admin" });
  });

  it("does not take over an existing account that merely has the same email", async () => {
    findUserByEmail.mockResolvedValue({
      ...stored,
      id: "user_local",
      githubId: undefined,
    });
    const response = await callback();

    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?error=github_email_in_use",
    );
    expect(createUser).not.toHaveBeenCalled();
    expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
    expect(stateCleared(response)).toBe(true);
  });

  it("goes home when the remembered page isn't a safe local path, and honours https behind a proxy", async () => {
    const response = await callback(undefined, {
      returnTo: "https://evil.example/x",
      headers: {
        "x-forwarded-host": "localhost:8443",
        "x-forwarded-proto": "https",
      },
    });

    expect(response.headers.get("Location")).toBe("https://localhost:8443/");
    expect(response.cookies.get(SESSION_COOKIE)?.secure).toBe(true);
  });

  it("treats a cancelled GitHub prompt as a denial", async () => {
    const response = await callback({
      error: "access_denied",
      state: "good-state",
    });

    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?error=github_denied",
    );
    expect(exchangeCodeForToken).not.toHaveBeenCalled();
    expect(stateCleared(response)).toBe(true);
  });

  it.each([
    ["no state cookie", {}, { cookie: null }],
    ["a forged state cookie", {}, { cookie: "forged.cookie.value" }],
    ["a mismatched state", { code: "c", state: "other-state" }, {}],
    ["a state of a different length", { code: "c", state: "x" }, {}],
    ["no code", { state: "good-state" }, {}],
    ["no state", { code: "c" }, {}],
  ])(
    "refuses a callback with %s before talking to GitHub",
    async (_name, query, options) => {
      const response = await callback(
        Object.keys(query).length ? query : { code: "c", state: "good-state" },
        options as { cookie?: string | null },
      );

      expect(response.headers.get("Location")).toBe(
        "http://localhost/signin?error=github_failed",
      );
      expect(exchangeCodeForToken).not.toHaveBeenCalled();
      expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
      expect(stateCleared(response)).toBe(true);
    },
  );

  it("refuses an expired state cookie", async () => {
    vi.useFakeTimers({ now: new Date("2026-10-12T12:00:00Z") });
    try {
      const old = await createOAuthStateToken("good-state", "/");
      vi.setSystemTime(Date.now() + 11 * 60 * 1000);
      const response = await callback(undefined, { cookie: old });
      expect(response.headers.get("Location")).toContain("error=github_failed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports that GitHub isn't set up if the configuration vanished mid-flow", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "");
    const response = await callback();
    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?error=github_unavailable",
    );
  });

  it.each([
    [
      "the code exchange",
      () => exchangeCodeForToken.mockRejectedValue(new Error("bad code")),
    ],
    [
      "the profile request",
      () => fetchGithubProfile.mockRejectedValue(new Error("401")),
    ],
    [
      "the user store",
      () => findUserByGithubId.mockRejectedValue(new Error("cosmos down")),
    ],
    [
      "creating the account",
      () => createUser.mockRejectedValue(new Error("conflict")),
    ],
  ])("fails safely when %s throws", async (_name, arrange) => {
    arrange();
    const response = await callback();

    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?error=github_failed",
    );
    expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
    expect(stateCleared(response)).toBe(true);
  });

  it("fails safely when AUTH_SECRET is missing", async () => {
    vi.stubEnv("AUTH_SECRET", "");
    const response = await callback(undefined, { cookie: "anything" });
    expect(response.headers.get("Location")).toContain("error=github_failed");
  });
});
