import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GUEST_COOKIE, getOrCreateGuestId } from "../guestSession";

let jar: string;
let cookieWrites: string[];

beforeEach(() => {
  jar = "";
  cookieWrites = [];
  vi.stubGlobal("document", {
    get cookie() {
      return jar;
    },
    set cookie(value: string) {
      cookieWrites.push(value);
      jar = value.split(";")[0];
    },
  });
  vi.stubGlobal("location", { protocol: "http:" });
  vi.stubGlobal("crypto", {
    randomUUID: () => "123e4567-e89b-12d3-a456-426614174000",
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("getOrCreateGuestId", () => {
  it("creates a guest id and sets a lax cookie that lasts the session TTL", () => {
    const id = getOrCreateGuestId(7200);

    expect(id).toBe("guest_123e4567-e89b-12d3-a456-426614174000");
    expect(cookieWrites).toEqual([
      `${GUEST_COOKIE}=${id}; Path=/; Max-Age=7200; SameSite=Lax`,
    ]);
  });

  it("marks the cookie Secure on https", () => {
    vi.stubGlobal("location", { protocol: "https:" });
    getOrCreateGuestId(60);
    expect(cookieWrites[0]).toMatch(/; Secure$/);
  });

  it("works when location is unavailable", () => {
    vi.stubGlobal("location", undefined);
    getOrCreateGuestId(60);
    expect(cookieWrites[0]).not.toContain("Secure");
  });

  it("reuses a valid cookie among others without rewriting it", () => {
    jar = `theme=dark; ${GUEST_COOKIE}=guest_abcdef123456; other=1`;

    expect(getOrCreateGuestId(7200)).toBe("guest_abcdef123456");
    expect(cookieWrites).toEqual([]);
  });

  it("replaces a malformed cookie", () => {
    jar = `${GUEST_COOKIE}=not-a-guest-id`;

    const id = getOrCreateGuestId(7200);
    expect(id).toMatch(/^guest_/);
    expect(cookieWrites).toHaveLength(1);
  });

  it("creates one when the cookie is absent", () => {
    jar = "theme=dark";
    getOrCreateGuestId(7200);
    expect(cookieWrites).toHaveLength(1);
  });
});
