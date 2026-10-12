import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCurrentUser, requestSignOut } from "../authClient";

const user = { id: "u1", name: "Ada", role: "standard" as const };

afterEach(() => vi.unstubAllGlobals());

describe("fetchCurrentUser", () => {
  it("returns the signed-in user", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ user }),
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchCurrentUser()).resolves.toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me", {
      cache: "no-store",
    });
  });

  it("returns null for a guest", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }),
    );
    await expect(fetchCurrentUser()).resolves.toBeNull();
  });

  it("returns null on a non-ok response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    await expect(fetchCurrentUser()).resolves.toBeNull();
  });

  it("returns null when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(fetchCurrentUser()).resolves.toBeNull();
  });
});

describe("requestSignOut", () => {
  it("posts to the signout endpoint and reports success", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await expect(requestSignOut()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/signout", {
      method: "POST",
    });
  });

  it("reports failure on a non-ok response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    await expect(requestSignOut()).resolves.toBe(false);
  });

  it("reports failure when the request throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(requestSignOut()).resolves.toBe(false);
  });
});
