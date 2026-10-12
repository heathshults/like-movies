import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const settings = {
  sessionTtlMinutes: 120,
  cacheTtlHours: 24,
  fetchTimeoutEnabled: false,
  fetchTimeoutSeconds: 10,
};

const getAdminSettings = vi.fn();
const saveAdminSettings = vi.fn();
const clearMoviePageCache = vi.fn();
vi.mock("@/app/lib/admin-settings", () => ({
  getAdminSettings,
  saveAdminSettings,
}));
vi.mock("@/app/services/movieCatalogClient.svc", () => ({
  clearMoviePageCache,
}));

const container = { read: vi.fn(), replace: vi.fn() };
const createContainer = vi.fn(async () => ({ container }));
const createDatabase = vi.fn(async () => ({
  database: { containers: { createIfNotExists: createContainer } },
}));
const CosmosClient = vi.fn(function CosmosClient() {
  return { databases: { createIfNotExists: createDatabase } };
});
vi.mock("@azure/cosmos", () => ({ CosmosClient }));

async function load(cosmos: string | undefined) {
  vi.resetModules();
  vi.stubEnv("COSMOS_CONNECTION_STRING", cosmos ?? "");
  return import("../route");
}

const patch = (body: unknown) =>
  new Request("http://localhost/api/admin/settings", {
    method: "PATCH",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  container.read.mockReset();
  container.replace.mockReset();
  getAdminSettings.mockResolvedValue(settings);
  saveAdminSettings.mockResolvedValue(settings);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/admin/settings", () => {
  it("overlays the session TTL read from the Cosmos container", async () => {
    const { GET } = await load("AccountEndpoint=x;AccountKey=y");
    container.read.mockResolvedValue({ resource: { defaultTtl: 3600 } });

    expect(await (await GET()).json()).toEqual({
      ...settings,
      sessionTtlMinutes: 60,
    });
  });

  it("keeps the stored TTL when the container has none", async () => {
    const { GET } = await load("AccountEndpoint=x;AccountKey=y");
    container.read.mockResolvedValue({ resource: {} });
    expect(await (await GET()).json()).toEqual(settings);

    container.read.mockResolvedValue({ resource: undefined });
    expect(await (await GET()).json()).toEqual(settings);
  });

  it("skips Cosmos when it is not configured", async () => {
    const { GET } = await load(undefined);
    expect(await (await GET()).json()).toEqual(settings);
    expect(CosmosClient).not.toHaveBeenCalled();
  });

  it("ignores a Cosmos failure", async () => {
    const { GET } = await load("AccountEndpoint=x;AccountKey=y");
    container.read.mockRejectedValue(new Error("cosmos down"));

    expect(await (await GET()).json()).toEqual(settings);
    expect(console.warn).toHaveBeenCalled();
  });

  it("returns 500 when settings cannot be loaded", async () => {
    const { GET } = await load(undefined);
    getAdminSettings.mockRejectedValue(new Error("mongo down"));

    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Unable to load admin settings.",
    });
  });
});

describe("PATCH /api/admin/settings", () => {
  it.each([
    ["missing fields", { sessionTtlMinutes: 120, cacheTtlHours: 24 }],
    ["out of range", { ...settings, fetchTimeoutSeconds: 999 }],
  ])("rejects %s", async (_name, body) => {
    const { PATCH } = await load(undefined);
    const response = await PATCH(patch(body));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid admin settings." });
    expect(saveAdminSettings).not.toHaveBeenCalled();
  });

  it("updates the Cosmos TTL, saves, and clears the movie cache", async () => {
    const { PATCH } = await load("AccountEndpoint=x;AccountKey=y");
    const next = {
      ...settings,
      sessionTtlMinutes: 30,
      fetchTimeoutEnabled: true,
    };
    container.read.mockResolvedValue({
      resource: { id: "c", defaultTtl: 7200 },
    });

    const response = await PATCH(patch(next));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(next);
    expect(createContainer).toHaveBeenCalledWith(
      expect.objectContaining({ defaultTtl: 1800 }),
    );
    expect(container.replace).toHaveBeenCalledWith({
      id: "c",
      defaultTtl: 1800,
    });
    expect(saveAdminSettings).toHaveBeenCalledWith(next);
    expect(clearMoviePageCache).toHaveBeenCalled();
  });

  it("does not rewrite a container that already has the TTL", async () => {
    const { PATCH } = await load("AccountEndpoint=x;AccountKey=y");
    container.read.mockResolvedValue({ resource: { defaultTtl: 7200 } });
    await PATCH(patch(settings));
    expect(container.replace).not.toHaveBeenCalled();

    container.read.mockResolvedValue({ resource: undefined });
    await PATCH(patch(settings));
    expect(container.replace).not.toHaveBeenCalled();
  });

  it("saves without touching Cosmos when it is not configured", async () => {
    const { PATCH } = await load(undefined);
    const response = await PATCH(patch(settings));

    expect(response.status).toBe(200);
    expect(CosmosClient).not.toHaveBeenCalled();
    expect(saveAdminSettings).toHaveBeenCalledWith(settings);
  });

  it("returns 500 when saving fails", async () => {
    const { PATCH } = await load(undefined);
    saveAdminSettings.mockRejectedValue(new Error("mongo down"));

    const response = await PATCH(patch(settings));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Unable to save admin settings.",
    });
  });
});
