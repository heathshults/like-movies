import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

function settingsResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

async function load() {
  vi.resetModules();
  return import("../clientFetch");
}

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("getPublicSettings", () => {
  it("loads settings once and caches them for 30 seconds", async () => {
    const { getPublicSettings } = await load();
    const settings = {
      sessionTtlMinutes: 30,
      fetchTimeoutEnabled: true,
      fetchTimeoutSeconds: 4,
    };
    fetchMock.mockResolvedValue(settingsResponse(settings));

    expect(await getPublicSettings()).toEqual(settings);
    expect(await getPublicSettings()).toEqual(settings);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/settings/public", {
      cache: "no-store",
    });

    vi.advanceTimersByTime(30_001);
    await getPublicSettings();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refetches after the cache is reset", async () => {
    const { getPublicSettings, resetPublicSettingsCache } = await load();
    fetchMock.mockResolvedValue(settingsResponse({}));

    await getPublicSettings();
    resetPublicSettingsCache();
    await getPublicSettings();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("falls back to the defaults on a bad response or network error", async () => {
    const { getPublicSettings, resetPublicSettingsCache } = await load();
    fetchMock.mockResolvedValueOnce(settingsResponse({}, false, 500));
    expect(await getPublicSettings()).toMatchObject({
      sessionTtlMinutes: 120,
      fetchTimeoutEnabled: false,
    });

    resetPublicSettingsCache();
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await getPublicSettings()).toMatchObject({
      fetchTimeoutEnabled: false,
    });
  });
});

describe("fetchWithAdminTimeout", () => {
  it("makes a plain request while timeouts are off", async () => {
    const { fetchWithAdminTimeout } = await load();
    const response = { ok: true } as Response;
    fetchMock
      .mockResolvedValueOnce(
        settingsResponse({
          fetchTimeoutEnabled: false,
          fetchTimeoutSeconds: 3,
        }),
      )
      .mockResolvedValueOnce(response);

    expect(await fetchWithAdminTimeout("/api/x", { method: "PATCH" })).toBe(
      response,
    );
    expect(fetchMock).toHaveBeenLastCalledWith("/api/x", { method: "PATCH" });
  });

  it("aborts when timeouts are on and the response is late", async () => {
    const { fetchWithAdminTimeout } = await load();
    fetchMock.mockResolvedValueOnce(
      settingsResponse({ fetchTimeoutEnabled: true, fetchTimeoutSeconds: 2 }),
    );
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) =>
          init.signal?.addEventListener("abort", () => reject(new Error("x"))),
        ),
    );

    const pending = fetchWithAdminTimeout("/api/slow");
    const assertion = expect(pending).rejects.toThrow(
      "Request timed out after 2s",
    );
    await vi.advanceTimersByTimeAsync(2000);
    await assertion;
  });
});
