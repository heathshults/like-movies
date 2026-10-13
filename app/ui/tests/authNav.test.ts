import { describe, expect, it } from "vitest";
import {
  afterSignOutUrl,
  hasRole,
  navPagesFor,
  signinHref,
  type NavPage,
} from "../authNav";

const pages: NavPage[] = [
  { name: "Home", path: "/" },
  { name: "Admin", path: "/admin", adminOnly: true },
];

describe("hasRole", () => {
  it("matches only the needed role", () => {
    expect(hasRole("admin", "admin")).toBe(true);
    expect(hasRole("standard", "admin")).toBe(false);
    expect(hasRole(undefined, "admin")).toBe(false);
  });
});

describe("navPagesFor", () => {
  it("hides admin pages from guests and standard users", () => {
    expect(navPagesFor(pages, undefined).map((p) => p.name)).toEqual(["Home"]);
    expect(navPagesFor(pages, "standard").map((p) => p.name)).toEqual(["Home"]);
  });

  it("shows every page to admins", () => {
    expect(navPagesFor(pages, "admin")).toEqual(pages);
  });
});

describe("signinHref", () => {
  it("returns to the current page", () => {
    expect(signinHref("/profile", "?a=1")).toBe(
      "/signin?returnTo=%2Fprofile%3Fa%3D1",
    );
  });

  it("omits returnTo on the home page", () => {
    expect(signinHref("/", "")).toBe("/signin");
  });
});

describe("afterSignOutUrl", () => {
  it("stays on public pages", () => {
    expect(afterSignOutUrl("/", "?x=1")).toBe("/?x=1");
  });

  it("goes home from pages that need a login", () => {
    expect(afterSignOutUrl("/profile", "")).toBe("/");
    expect(afterSignOutUrl("/admin", "")).toBe("/");
  });
});
