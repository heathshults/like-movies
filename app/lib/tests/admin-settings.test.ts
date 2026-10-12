import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const findOne = vi.fn();
const updateOne = vi.fn(async () => ({}));
const collection = vi.fn(() => ({ findOne, updateOne }));
const db = vi.fn(() => ({ collection }));
const MongoClient = vi.fn(function MongoClient() {
  return { db };
});
vi.mock("mongodb", () => ({ MongoClient }));

async function load(
  connectionString: string | undefined,
  database: string | null = "Db",
) {
  vi.resetModules();
  vi.stubEnv("MONGO_CONNECTION_STRING", connectionString ?? "");
  if (database === null) delete process.env.MONGO_DATABASE;
  else vi.stubEnv("MONGO_DATABASE", database);
  return import("../admin-settings");
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("admin settings store", () => {
  it("fills missing stored values from the defaults", async () => {
    const { getAdminSettings } = await load("mongodb://x");
    findOne.mockResolvedValueOnce(null);
    expect(await getAdminSettings()).toEqual({
      sessionTtlMinutes: 120,
      cacheTtlHours: 24,
      fetchTimeoutEnabled: false,
      fetchTimeoutSeconds: 10,
    });
    expect(findOne).toHaveBeenCalledWith({ _id: "admin-settings" });
  });

  it("returns stored values", async () => {
    const { getAdminSettings } = await load("mongodb://x");
    const stored = {
      sessionTtlMinutes: 30,
      cacheTtlHours: 2,
      fetchTimeoutEnabled: true,
      fetchTimeoutSeconds: 4,
    };
    findOne.mockResolvedValueOnce({ _id: "admin-settings", ...stored });
    expect(await getAdminSettings()).toEqual(stored);
  });

  it("saves with an upsert and reuses one Mongo client", async () => {
    const { getAdminSettings, saveAdminSettings } = await load("mongodb://x");
    const settings = {
      sessionTtlMinutes: 60,
      cacheTtlHours: 1,
      fetchTimeoutEnabled: true,
      fetchTimeoutSeconds: 5,
    };
    findOne.mockResolvedValue(null);

    expect(await saveAdminSettings(settings)).toBe(settings);
    await getAdminSettings();

    expect(updateOne).toHaveBeenCalledWith(
      { _id: "admin-settings" },
      { $set: settings },
      { upsert: true },
    );
    expect(db).toHaveBeenCalledWith("Db");
    expect(collection).toHaveBeenCalledWith("systemSettings");
    expect(MongoClient).toHaveBeenCalledTimes(1);
  });

  it("uses EntertainmentSystemDB when no database is configured", async () => {
    const { getAdminSettings } = await load("mongodb://x", null);
    findOne.mockResolvedValueOnce(null);
    await getAdminSettings();
    expect(db).toHaveBeenCalledWith("EntertainmentSystemDB");
  });

  it("throws when no connection string is configured", async () => {
    const { getAdminSettings } = await load(undefined);
    await expect(getAdminSettings()).rejects.toThrow(
      "MONGO_CONNECTION_STRING must be set",
    );
  });
});
