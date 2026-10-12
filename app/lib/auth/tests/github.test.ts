import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildAuthorizeUrl,
  exchangeCodeForToken,
  fetchGithubProfile,
  getGithubConfig,
  githubCallbackUrl,
  githubStartUrl,
} from "../github";

const config = { clientId: "cid", clientSecret: "csecret" };
const fetchMock = vi.fn();

const json = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("getGithubConfig", () => {
  it("needs both the id and the secret", () => {
    expect(
      getGithubConfig({ GITHUB_CLIENT_ID: " cid ", GITHUB_CLIENT_SECRET: "s" }),
    ).toEqual({
      clientId: "cid",
      clientSecret: "s",
    });
    expect(getGithubConfig({ GITHUB_CLIENT_ID: "cid" })).toBeUndefined();
    expect(getGithubConfig({ GITHUB_CLIENT_SECRET: "s" })).toBeUndefined();
    expect(
      getGithubConfig({ GITHUB_CLIENT_ID: "  ", GITHUB_CLIENT_SECRET: "s" }),
    ).toBeUndefined();
  });

  it("reads the process environment by default", () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "env-id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "env-secret");
    expect(getGithubConfig()).toEqual({
      clientId: "env-id",
      clientSecret: "env-secret",
    });
    vi.unstubAllEnvs();
  });
});

describe("githubStartUrl", () => {
  it("carries the page to return to, unless that is home", () => {
    expect(githubStartUrl("/")).toBe("/api/auth/github");
    expect(githubStartUrl("/docs/auth-api?x=1")).toBe(
      "/api/auth/github?returnTo=%2Fdocs%2Fauth-api%3Fx%3D1",
    );
  });
});

describe("githubCallbackUrl", () => {
  it("uses the browser's origin by default", () => {
    expect(githubCallbackUrl("https://localhost:8443", {})).toBe(
      "https://localhost:8443/api/auth/github/callback",
    );
  });

  it("lets AUTH_URL pin the registered origin, ignoring trailing slashes", () => {
    expect(
      githubCallbackUrl("http://internal:80", {
        AUTH_URL: " https://localhost// ",
      }),
    ).toBe("https://localhost/api/auth/github/callback");
  });

  it("reads the process environment by default", () => {
    vi.stubEnv("AUTH_URL", "https://pinned.example");
    expect(githubCallbackUrl("http://x")).toBe(
      "https://pinned.example/api/auth/github/callback",
    );
    vi.unstubAllEnvs();
  });
});

describe("buildAuthorizeUrl", () => {
  it("asks for the profile and email scopes, with the state and callback encoded", () => {
    const url = new URL(
      buildAuthorizeUrl(
        config,
        "https://localhost/api/auth/github/callback",
        "st+ate/1",
      ),
    );

    expect(url.origin + url.pathname).toBe(
      "https://github.com/login/oauth/authorize",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "cid",
      redirect_uri: "https://localhost/api/auth/github/callback",
      scope: "read:user user:email",
      state: "st+ate/1",
      allow_signup: "true",
    });
    expect(url.search).not.toContain("csecret");
  });
});

describe("exchangeCodeForToken", () => {
  it("posts the code and secret, and returns the access token", async () => {
    fetchMock.mockResolvedValue(json({ access_token: "gho_abc" }));

    expect(await exchangeCodeForToken(config, "https://x/cb", "the-code")).toBe(
      "gho_abc",
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://github.com/login/oauth/access_token");
    expect(init.method).toBe("POST");
    expect(init.headers.Accept).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({
      client_id: "cid",
      client_secret: "csecret",
      code: "the-code",
      redirect_uri: "https://x/cb",
    });
  });

  it("fails on an HTTP error", async () => {
    fetchMock.mockResolvedValue(json({}, 503));
    await expect(exchangeCodeForToken(config, "u", "c")).rejects.toThrow(
      "(503)",
    );
  });

  it.each([
    [
      "an error body",
      { error: "bad_verification_code" },
      "bad_verification_code",
    ],
    ["an empty token", { access_token: "" }, "unknown"],
    ["a non-string token", { access_token: 5 }, "unknown"],
  ])("fails when GitHub answers 200 with %s", async (_name, body, reason) => {
    fetchMock.mockResolvedValue(json(body));
    await expect(exchangeCodeForToken(config, "u", "c")).rejects.toThrow(
      reason,
    );
  });

  it("gives up when GitHub doesn't answer in time", async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) =>
            init.signal?.addEventListener("abort", () =>
              reject(new Error("aborted")),
            ),
          ),
      );
      const pending = exchangeCodeForToken(config, "u", "c");
      const assertion = expect(pending).rejects.toThrow("timed out after 10s");
      await vi.advanceTimersByTimeAsync(10_000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("fetchGithubProfile", () => {
  const user = { id: 583231, login: "octocat", name: "The Octocat" };
  const route = (emails: Response, profile: Response = json(user)) =>
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/user/emails") ? emails : profile,
    );

  it("returns the id, name and verified primary email", async () => {
    route(
      json([
        { email: "other@example.com", primary: false, verified: true },
        { email: "octo@example.com", primary: true, verified: true },
      ]),
    );

    expect(await fetchGithubProfile("tok")).toEqual({
      id: "583231",
      login: "octocat",
      name: "The Octocat",
      email: "octo@example.com",
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(init.headers["User-Agent"]).toBe("like-movies");
  });

  it("falls back to the login when there is no name", async () => {
    route(json([]), json({ id: 1, login: "ghost", name: null }));
    expect((await fetchGithubProfile("t")).name).toBe("ghost");

    route(json([]), json({ id: 1, login: "ghost", name: "   " }));
    expect((await fetchGithubProfile("t")).name).toBe("ghost");
  });

  it.each([
    [
      "an unverified primary",
      [{ email: "a@x.io", primary: true, verified: false }],
    ],
    ["no primary", [{ email: "a@x.io", primary: false, verified: true }]],
    ["a primary without an address", [{ primary: true, verified: true }]],
    ["an empty list", []],
    ["a non-list answer", { message: "nope" }],
    ["a list with a null entry", [null]],
  ])("has no email for %s", async (_name, emails) => {
    route(json(emails));
    expect((await fetchGithubProfile("t")).email).toBeUndefined();
  });

  it("has no email when the emails endpoint is refused (scope not granted)", async () => {
    route(json({ message: "forbidden" }, 403));
    expect((await fetchGithubProfile("t")).email).toBeUndefined();
  });

  it("fails when the profile request fails", async () => {
    route(json([]), json({}, 401));
    await expect(fetchGithubProfile("t")).rejects.toThrow("(401)");
  });

  it.each([
    ["a missing id", { login: "x" }],
    ["a string id", { id: "5", login: "x" }],
    ["a missing login", { id: 5 }],
    ["an empty login", { id: 5, login: "" }],
  ])("rejects a profile with %s", async (_name, profile) => {
    route(json([]), json(profile));
    await expect(fetchGithubProfile("t")).rejects.toThrow("unexpected profile");
  });
});
