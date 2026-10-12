import { beforeEach, describe, expect, it, vi } from "vitest";

const getAdminSettings = vi.fn();
vi.mock("@/app/lib/admin-settings", () => ({ getAdminSettings }));

const { GET } = await import("../route");

beforeEach(() => {
  getAdminSettings.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("GET /api/settings/public", () => {
  it("returns only the settings the browser needs", async () => {
    getAdminSettings.mockResolvedValue({
      sessionTtlMinutes: 30,
      cacheTtlHours: 5,
      fetchTimeoutEnabled: true,
      fetchTimeoutSeconds: 4,
    });

    expect(await (await GET()).json()).toEqual({
      sessionTtlMinutes: 30,
      fetchTimeoutEnabled: true,
      fetchTimeoutSeconds: 4,
    });
  });

  it("falls back to the defaults when settings cannot be read", async () => {
    getAdminSettings.mockRejectedValue(new Error("mongo down"));

    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      sessionTtlMinutes: 120,
      fetchTimeoutEnabled: false,
      fetchTimeoutSeconds: 10,
    });
  });
});
