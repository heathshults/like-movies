import { describe, expect, it } from "vitest";

import { constantTimeEqual, redirectTo } from "../http";

describe("redirectTo", () => {
  it("redirects to a path on the host the browser used, uncached", () => {
    const response = redirectTo(
      new Request("http://cosmos-api:80/x", {
        headers: {
          "x-forwarded-host": "localhost:8443",
          "x-forwarded-proto": "https",
        },
      }),
      "/signin?error=github_failed",
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe(
      "https://localhost:8443/signin?error=github_failed",
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("constantTimeEqual", () => {
  it("is true only for identical strings", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abd")).toBe(false);
  });

  it("is false for different lengths without throwing", () => {
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
    expect(constantTimeEqual("", "a")).toBe(false);
  });
});
