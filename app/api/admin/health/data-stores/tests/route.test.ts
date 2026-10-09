import { afterEach, describe, expect, it, vi } from "vitest";

const pingStore = vi.fn();
vi.mock("@/app/lib/dual-db-helper", () => ({ pingStore }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: vi.fn(async () => undefined),
}));

const { GET } = await import("../route");
const { isStoreMarkedDown, resetStoreHealth } =
  await import("@/app/lib/store-health");

afterEach(() => {
  pingStore.mockReset();
  resetStoreHealth();
});

describe("GET /api/health/data-stores", () => {
  it("reports both stores up", async () => {
    pingStore.mockResolvedValue(undefined);
    const response = await GET();
    expect(await response.json()).toEqual({
      mongo: { up: true },
      cosmos: { up: true },
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("reports a down store by error name only and marks it down", async () => {
    pingStore.mockImplementation(async (store: string) => {
      if (store === "cosmos") {
        throw Object.assign(new Error("secret host detail"), {
          name: "TimeoutError",
        });
      }
      if (store === "mongo") throw "not an error";
    });
    const body = await (await GET()).json();
    expect(body).toEqual({
      mongo: { up: false, error: "UnknownError" },
      cosmos: { up: false, error: "TimeoutError" },
    });
    expect(isStoreMarkedDown("cosmos")).toBe(true);
  });
});
