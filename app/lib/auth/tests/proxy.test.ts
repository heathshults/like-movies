import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SESSION_COOKIE, createSessionToken } from "../session";
import { config, proxy } from "../../../../proxy";

const standard = { id: "u1", name: "Sam", role: "standard" as const };
const admin = { id: "u2", name: "Ada", role: "admin" as const };

async function call(
  path: string,
  {
    method = "GET",
    user,
  }: { method?: string; user?: typeof standard | typeof admin } = {},
) {
  const headers: Record<string, string> = {};
  if (user)
    headers.cookie = `${SESSION_COOKIE}=${await createSessionToken(user)}`;
  return proxy(new NextRequest(`http://localhost${path}`, { method, headers }));
}

const passesThrough = (response: Response) =>
  response.headers.get("x-middleware-next") === "1";

beforeEach(() => vi.stubEnv("AUTH_SECRET", "k".repeat(40)));
afterEach(() => vi.unstubAllEnvs());

describe("proxy", () => {
  it("lets guests browse public pages and call public APIs", async () => {
    for (const path of [
      "/",
      "/signin",
      "/docs/sessions-api",
      "/api/movies",
      "/api/auth/me",
    ]) {
      expect(passesThrough(await call(path))).toBe(true);
    }
    expect(
      passesThrough(
        await call("/api/sessions/fleet/guest_1", { method: "PATCH" }),
      ),
    ).toBe(true);
  });

  it("sends a guest to sign in and remembers the page, query included", async () => {
    const response = await call("/account?tab=security");

    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?returnTo=%2Faccount%3Ftab%3Dsecurity",
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("redirects to the host and scheme the browser used when behind a proxy", async () => {
    const response = await proxy(
      new NextRequest("http://cosmos-api:80/account", {
        headers: {
          "x-forwarded-host": "localhost:8443",
          "x-forwarded-proto": "https",
        },
      }),
    );
    expect(response.headers.get("Location")).toBe(
      "https://localhost:8443/signin?returnTo=%2Faccount",
    );
  });

  it("sends a guest who asks for an admin page to sign in too", async () => {
    const response = await call("/admin/movies");
    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe(
      "http://localhost/signin?returnTo=%2Fadmin%2Fmovies",
    );
  });

  it("answers API calls from guests with 401 JSON instead of a redirect", async () => {
    for (const [path, method] of [
      ["/api/admin/settings", "GET"],
      ["/api/movies", "POST"],
      ["/api/users/u1", "PATCH"],
    ]) {
      const response = await call(path, { method });
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        error: "Authentication required",
      });
    }
  });

  it("treats a forged or missing-secret cookie as a guest", async () => {
    const forged = await proxy(
      new NextRequest("http://localhost/account", {
        headers: { cookie: `${SESSION_COOKIE}=forged.token.here` },
      }),
    );
    expect(forged.status).toBe(307);
  });

  it("lets a standard user into Account and Profile but not the admin area", async () => {
    expect(passesThrough(await call("/account", { user: standard }))).toBe(
      true,
    );
    expect(passesThrough(await call("/profile", { user: standard }))).toBe(
      true,
    );

    const page = await call("/admin", { user: standard });
    expect(page.status).toBe(403);
    expect(await page.text()).toBe("Forbidden");

    const api = await call("/api/admin/settings", {
      method: "PATCH",
      user: standard,
    });
    expect(api.status).toBe(403);
    expect(await api.json()).toEqual({ error: "Forbidden" });

    expect(
      (await call("/api/movies", { method: "DELETE", user: standard })).status,
    ).toBe(403);
  });

  it("lets an admin into everything", async () => {
    for (const [path, method] of [
      ["/admin/movies", "GET"],
      ["/api/admin/settings", "PATCH"],
      ["/api/movies", "POST"],
      ["/account", "GET"],
    ]) {
      expect(passesThrough(await call(path, { method, user: admin }))).toBe(
        true,
      );
    }
  });

  it("is not fooled by encoded or oddly cased admin paths", async () => {
    for (const path of ["/%61dmin", "/Admin/Movies", "//admin"]) {
      expect(passesThrough(await call(path))).toBe(false);
    }
  });
});

describe("proxy matcher", () => {
  const [matcher] = config.matcher;
  const matched = (path: string) => new RegExp(`^${matcher}$`).test(path);

  it("runs for pages and APIs", () => {
    for (const path of [
      "/",
      "/admin",
      "/account",
      "/api/admin/settings",
      "/signin",
    ]) {
      expect(matched(path)).toBe(true);
    }
  });

  it("skips Next internals and static files", () => {
    for (const path of [
      "/_next/static/chunks/app.js",
      "/_next/image",
      "/favicon.ico",
      "/img/posters/poster-01.svg",
      "/video/sample.mov",
      "/logo.png",
      "/styles/site.css",
    ]) {
      expect(matched(path)).toBe(false);
    }
  });
});
