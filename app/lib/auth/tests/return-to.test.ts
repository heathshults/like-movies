import { describe, expect, it } from "vitest";

import { buildSigninUrl, safeReturnTo } from "../return-to";

describe("safeReturnTo", () => {
  it("keeps same-origin paths and their query", () => {
    expect(safeReturnTo("/movies")).toBe("/movies");
    expect(safeReturnTo("/docs/sessions-api?tab=2&x=a%20b")).toBe(
      "/docs/sessions-api?tab=2&x=a%20b",
    );
  });

  it("drops the hash, which never reaches the server", () => {
    expect(safeReturnTo("/account#security")).toBe("/account");
  });

  it("uses the first value of a repeated query parameter", () => {
    expect(safeReturnTo(["/profile", "/account"])).toBe("/profile");
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["empty", ""],
    ["empty list", []],
    ["relative path", "movies"],
    ["absolute URL", "https://evil.example/"],
    ["protocol-relative URL", "//evil.example/path"],
    ["backslash trick", "/\\evil.example"],
    ["control character", "/a\u0000b"],
    ["newline", "/a\nb"],
    ["javascript URL", "javascript:alert(1)"],
    ["too long", `/${"a".repeat(2048)}`],
  ])("falls back for %s", (_name, value) => {
    expect(safeReturnTo(value as string | string[] | null | undefined)).toBe(
      "/",
    );
  });

  it("falls back for the sign-in page and raw API routes, even via dot segments", () => {
    expect(safeReturnTo("/signin")).toBe("/");
    expect(safeReturnTo("/signin?returnTo=/movies")).toBe("/");
    expect(safeReturnTo("/ui/Signin")).toBe("/");
    expect(safeReturnTo("/api/sessions/x/y")).toBe("/");
    expect(safeReturnTo("/movies/../signin")).toBe("/");
    expect(safeReturnTo("/%2e%2e/signin")).toBe("/");
  });

  it("does not block paths that merely start with the same letters", () => {
    expect(safeReturnTo("/signin-help")).toBe("/signin-help");
    expect(safeReturnTo("/apiary")).toBe("/apiary");
  });

  it("uses the given fallback", () => {
    expect(safeReturnTo("https://evil.example", "/home")).toBe("/home");
  });
});

describe("buildSigninUrl", () => {
  it("returns the bare sign-in URL when returning home", () => {
    expect(buildSigninUrl()).toBe("/signin");
    expect(buildSigninUrl("/")).toBe("/signin");
  });

  it("encodes the page to return to", () => {
    expect(buildSigninUrl("/movies?genre=Sci-Fi")).toBe(
      "/signin?returnTo=%2Fmovies%3Fgenre%3DSci-Fi",
    );
  });

  it("refuses unsafe targets", () => {
    expect(buildSigninUrl("https://evil.example")).toBe("/signin");
    expect(buildSigninUrl("/signin")).toBe("/signin");
  });
});
