import { describe, expect, it } from "vitest";

import { checkAccess, normalizePath, requirementFor } from "../policy";

const standard = { id: "u1", name: "Sam", role: "standard" as const };
const admin = { id: "u2", name: "Ada", role: "admin" as const };

describe("normalizePath", () => {
  it("decodes, lower-cases and collapses slashes and trailing slashes", () => {
    expect(normalizePath("/%41dmin//Movies/")).toBe("/admin/movies");
    expect(normalizePath("/admin%2Fsettings")).toBe("/admin/settings");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("//")).toBe("/");
  });

  it("keeps a path that is not valid percent-encoding", () => {
    expect(normalizePath("/Bad%zz")).toBe("/bad%zz");
  });
});

describe("requirementFor", () => {
  it.each([
    ["/", "GET"],
    ["/signin", "GET"],
    ["/ui/Signin", "GET"],
    ["/favicon.ico", "GET"],
    ["/docs", "GET"],
    ["/docs/sessions-api", "GET"],
    ["/api/auth/signin", "POST"],
    ["/api/auth/me", "GET"],
    ["/api/sessions/fleet/guest_1", "PATCH"],
    ["/api/sessions/fleet/guest_1", "POST"],
    ["/api/settings/public", "GET"],
    ["/api/movies", "GET"],
    ["/api/movies/genre/Action/page/1/size/15", "GET"],
    ["/api/movies", "HEAD"],
    ["/api/users/u1/recommendations", "GET"],
    ["/api/posters/a.jpg", "GET"],
    ["/api/health/data-stores", "GET"],
  ])("lets guests reach %s (%s)", (path, method) => {
    expect(requirementFor(path, method)).toBe("public");
  });

  it.each([
    ["/admin", "GET"],
    ["/admin/movies", "GET"],
    ["/Admin/Movies", "GET"],
    ["/%61dmin", "GET"],
    ["//admin", "GET"],
    ["/admin/", "GET"],
    ["/api/admin/settings", "GET"],
    ["/api/admin/settings", "PATCH"],
    ["/api/movies", "POST"],
    ["/api/movies/genre/Action/m1", "PATCH"],
    ["/api/movies/genre/Action/m1", "DELETE"],
    ["/api/movies/genre/Action/m1", "delete"],
  ])("requires an admin for %s (%s)", (path, method) => {
    expect(requirementFor(path, method)).toBe("admin");
  });

  it.each([
    ["/account", "GET"],
    ["/profile", "GET"],
    ["/ui/user/Account", "GET"],
    ["/api/users/u1", "PATCH"],
    ["/api/health/data-stores", "POST"],
    ["/api/something-new", "GET"],
    ["/signin-help", "GET"],
    ["/docsx", "GET"],
    ["/administrator", "GET"],
  ])(
    "fails closed for %s (%s): a signed-in user is required",
    (path, method) => {
      expect(requirementFor(path, method)).toBe("user");
    },
  );
});

describe("checkAccess", () => {
  it("allows public paths for everyone", () => {
    expect(checkAccess("/", "GET", undefined)).toBe("allow");
    expect(checkAccess("/", "GET", standard)).toBe("allow");
  });

  it("asks guests to sign in for protected paths", () => {
    expect(checkAccess("/account", "GET", undefined)).toBe("unauthenticated");
    expect(checkAccess("/admin", "GET", undefined)).toBe("unauthenticated");
  });

  it("lets a standard user in everywhere except admin paths", () => {
    expect(checkAccess("/account", "GET", standard)).toBe("allow");
    expect(checkAccess("/admin/movies", "GET", standard)).toBe("forbidden");
    expect(checkAccess("/api/admin/settings", "PATCH", standard)).toBe(
      "forbidden",
    );
    expect(checkAccess("/api/movies", "POST", standard)).toBe("forbidden");
  });

  it("lets an admin into everything", () => {
    expect(checkAccess("/admin/movies", "GET", admin)).toBe("allow");
    expect(checkAccess("/api/admin/settings", "PATCH", admin)).toBe("allow");
    expect(checkAccess("/account", "GET", admin)).toBe("allow");
  });
});
